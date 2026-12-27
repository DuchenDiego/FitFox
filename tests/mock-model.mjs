import http from "node:http";
let mode = "retry", rfReject = false, calls = 0, log = [];
const good = { items: [
  { name: "white rice", grams: 200, kcal: 260, protein_g: 5.4, carbs_g: 56, fat_g: 0.6, fiber_g: 0.8, confidence: 0.8 },
  { name: "chicken thigh", grams: 150, kcal: 300, protein_g: 36, carbs_g: 0, fat_g: 17, confidence: 0.4 },
], notes: "Assumed skin-on chicken." };
function jpegDims(b) { let i = 2; while (i < b.length) { if (b[i] !== 0xff) return null; const m = b[i+1], len = b.readUInt16BE(i+2); if (m >= 0xc0 && m <= 0xc3) return { h: b.readUInt16BE(i+5), w: b.readUInt16BE(i+7) }; i += 2 + len; } return null; }
const handler = (port) => (req, res) => {
  let body = ""; req.on("data", c => body += c); req.on("end", () => {
    const json = (o, s = 200) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url === "/mode") { mode = body; calls = 0; log = []; return res.end("ok"); }
    if (req.url === "/rfreject") { rfReject = body === "1"; return res.end("ok"); }
    if (req.url === "/log") return json(log);
    // Ollama-native endpoints (only meaningful on the "ollama" port)
    if (req.url === "/api/tags") return json({ models: [{ name: "llava-mock:latest" }, { name: "textonly:latest" }] });
    if (req.url === "/api/show") { const m = JSON.parse(body).model; return json({ capabilities: m.startsWith("llava") ? ["completion", "vision"] : ["completion"] }); }
    const j = JSON.parse(body); calls++;
    const img = j.messages[1].content.find(c => c.type === "image_url").image_url.url;
    const buf = Buffer.from(img.split(",")[1], "base64");
    log.push({ port, spanish: j.messages[0].content.includes("in Spanish"), auth: req.headers.authorization ?? null, model: j.model, rf: j.response_format ?? null, nmsg: j.messages.length, dims: jpegDims(buf), retryMsg: j.messages[3]?.content });
    if (rfReject && j.response_format) return json({ error: { message: "response_format is not supported by this model" } }, 400);
    let content;
    if (mode === "bad" || (mode === "retry" && calls === 1)) content = '{"items":[{"name":"rice","grams":"lots"}]}';
    else if (mode === "empty") content = '{"items":[],"notes":"A photo of a cat."}';
    else if (mode === "flagged") content = JSON.stringify({ items: [
      { name: "queso fresco", grams: 100, kcal: 264, protein_g: 18, carbs_g: 3, fat_g: 21, fiber_g: 0, confidence: 0.7 },
      { name: "café con leche", grams: 250, kcal: 60, protein_g: 3, carbs_g: 5, fat_g: 3, fiber_g: 0, confidence: 0.8 },
      { name: "ensalada de lentejas", grams: 250, kcal: 290, protein_g: 18, carbs_g: 40, fat_g: 6, fiber_g: 12, confidence: 0.6 },
    ], notes: "" });
    else content = JSON.stringify(good);
    json({ choices: [{ message: { content } }] });
  });
};
http.createServer(handler(4010)).listen(4010);
http.createServer(handler(4011)).listen(4011, () => console.log("mock on 4010 + 4011"));
