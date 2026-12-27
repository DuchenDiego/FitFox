import "server-only";
import { DICTS, fmt, type Dict } from "./i18n";

/**
 * Every supported provider speaks the OpenAI chat-completions protocol.
 * Keys and model lists come from .env; the UI only picks among what's configured.
 */

type ProviderId = "openai" | "gemini" | "openrouter" | "ollama";

type Provider = {
  id: ProviderId;
  label: string;
  baseUrl: () => string;
  keyEnv: string | null;
  models: (t: Dict) => Promise<{ models: string[]; error?: string }>;
  timeoutMs: number;
  noteKey: "noteOpenai" | "noteGemini" | "noteOpenrouter" | "noteOllama";
};

export type ModelOption = {
  id: string; // "provider:model"
  provider: ProviderId;
  providerLabel: string;
  model: string;
  available: boolean;
  reason?: string;
  note?: string;
};

export type ResolvedModel = {
  id: string;
  label: string;
  baseUrl: string;
  apiKey: string | null;
  model: string;
  timeoutMs: number;
};

const trimSlash = (s: string) => s.replace(/\/+$/, "");
const envList = (name: string) =>
  (process.env[name] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

function ollamaRoot() {
  // OLLAMA_BASE_URL points at the OpenAI-compatible /v1; the native API lives one level up.
  return trimSlash(PROVIDERS.ollama.baseUrl()).replace(/\/v1$/, "");
}

async function detectOllamaVisionModels(t: Dict): Promise<{ models: string[]; error?: string }> {
  const configured = envList("OLLAMA_MODELS");
  if (configured.length) return { models: configured };
  const root = ollamaRoot();
  try {
    const tags = (await (await fetch(`${root}/api/tags`, { signal: AbortSignal.timeout(1500), cache: "no-store" })).json()) as {
      models?: { name: string }[];
    };
    const names = (tags.models ?? []).map((m) => m.name);
    const checks = await Promise.all(
      names.map(async (name) => {
        try {
          const res = await fetch(`${root}/api/show`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ model: name }),
            signal: AbortSignal.timeout(1500),
            cache: "no-store",
          });
          const info = (await res.json()) as { capabilities?: string[] };
          return info.capabilities?.includes("vision") ? name : null;
        } catch {
          return null;
        }
      }),
    );
    const vision = checks.filter((n): n is string => n !== null);
    if (vision.length === 0) {
      return {
        models: [],
        error: names.length ? t.reasonOllamaNoVision : t.reasonOllamaNoModels,
      };
    }
    return { models: vision };
  } catch {
    return { models: [], error: fmt(t.reasonOllamaDown, { url: root }) };
  }
}

const PROVIDERS: Record<ProviderId, Provider> = {
  openai: {
    id: "openai",
    label: "OpenAI",
    baseUrl: () => process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
    keyEnv: "OPENAI_API_KEY",
    // Legacy single MODEL var from the first version is still honoured.
    models: async () => {
      const list = envList("OPENAI_MODELS");
      if (list.length) return { models: list };
      if (process.env.MODEL) return { models: [process.env.MODEL.trim()] };
      return { models: ["gpt-4o-mini", "gpt-4o"] };
    },
    timeoutMs: 90_000,
    noteKey: "noteOpenai",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    baseUrl: () => process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai",
    keyEnv: "GEMINI_API_KEY",
    models: async () => {
      const list = envList("GEMINI_MODELS");
      return { models: list.length ? list : ["gemini-2.5-flash"] };
    },
    timeoutMs: 90_000,
    noteKey: "noteGemini",
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: () => process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1",
    keyEnv: "OPENROUTER_API_KEY",
    // No default: free model IDs change too often to hardcode.
    models: async (t) => {
      const list = envList("OPENROUTER_MODELS");
      return list.length ? { models: list } : { models: [], error: t.reasonOpenrouterModels };
    },
    timeoutMs: 90_000,
    noteKey: "noteOpenrouter",
  },
  ollama: {
    id: "ollama",
    label: "Ollama (local)",
    baseUrl: () => process.env.OLLAMA_BASE_URL || "http://localhost:11434/v1",
    keyEnv: null,
    models: detectOllamaVisionModels,
    timeoutMs: 180_000,
    noteKey: "noteOllama",
  },
};

const ORDER: ProviderId[] = ["openai", "gemini", "openrouter", "ollama"];

/** All dropdown options, with notes and reasons in the UI language. */
export async function listModelOptions(t: Dict = DICTS.en): Promise<ModelOption[]> {
  const perProvider = await Promise.all(
    ORDER.map(async (pid): Promise<ModelOption[]> => {
      const p = PROVIDERS[pid];
      const missingKey = p.keyEnv && !process.env[p.keyEnv] ? fmt(t.reasonSetKey, { key: p.keyEnv }) : undefined;
      const { models, error } = await p.models(t);
      const note = t[p.noteKey];
      if (models.length === 0) {
        return [
          { id: `${pid}:`, provider: pid, providerLabel: p.label, model: "", available: false, reason: missingKey ?? error, note },
        ];
      }
      return models.map((m) => ({
        id: `${pid}:${m}`,
        provider: pid,
        providerLabel: p.label,
        model: m,
        available: !missingKey,
        reason: missingKey,
        note,
      }));
    }),
  );
  return perProvider.flat();
}

export function modelLabel(id: string): string {
  const i = id.indexOf(":");
  const pid = id.slice(0, i) as ProviderId;
  return PROVIDERS[pid] ? `${PROVIDERS[pid].label} · ${id.slice(i + 1)}` : id;
}

/** Turn a dropdown choice into connection details, or explain why it can't be used. */
export async function resolveModel(id: string, t: Dict = DICTS.en): Promise<ResolvedModel> {
  const options = await listModelOptions(t);
  const opt = options.find((o) => o.id === id && o.model);
  if (!opt) throw new Error(fmt(t.errModelGone, { id: id || "—" }));
  if (!opt.available) throw new Error(fmt(t.errModelUnusable, { label: modelLabel(id), reason: (opt.reason ?? "").replace(/\.$/, "") }));
  const p = PROVIDERS[opt.provider];
  return {
    id,
    label: modelLabel(id),
    baseUrl: trimSlash(p.baseUrl()),
    apiKey: p.keyEnv ? (process.env[p.keyEnv] as string) : null,
    model: opt.model,
    timeoutMs: p.timeoutMs,
  };
}

/** The saved choice if it is still usable, otherwise the first usable option. */
export function pickActive(options: ModelOption[], saved: string | null): ModelOption | null {
  const usable = options.filter((o) => o.available && o.model);
  return usable.find((o) => o.id === saved) ?? usable[0] ?? null;
}
