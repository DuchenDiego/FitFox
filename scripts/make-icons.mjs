// Generates the PWA icons in public/ with no dependencies: a plate (or lens) on an orange tile.
// Run: npm run icons
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "public");

const ORANGE = [249, 115, 22];
const CREAM = [255, 247, 237];
const RIM = [254, 215, 170];
const DARK = [12, 10, 9];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Colour at normalised coords (0..1). Returns [r,g,b,a] or null for transparent. */
function shade(x, y, { rounded, scale }) {
  if (rounded) {
    const r = 0.22, cx = Math.min(Math.max(x, r), 1 - r), cy = Math.min(Math.max(y, r), 1 - r);
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) return null;
  }
  const dx = (x - 0.5) / scale, dy = (y - 0.5) / scale;
  const d = Math.hypot(dx, dy);
  // Cutlery: two bars either side of the plate.
  if (Math.abs(Math.abs(dx) - 0.36) < 0.022 && Math.abs(dy) < 0.27) return [...CREAM, 255];
  // Plate rim, plate, and a dark centre that doubles as a camera lens.
  if (d < 0.11) return [...DARK, 255];
  if (d < 0.19) return [...CREAM, 255];
  if (d < 0.27) return [...RIM, 255];
  return [...ORANGE, 255];
}

function render(size, opts) {
  const SS = 4;
  const buf = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = shade((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size, opts);
          if (c) { r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; a += c[3]; }
        }
      }
      const i = (py * size + px) * 4;
      if (a > 0) { buf[i] = Math.round(r / a); buf[i + 1] = Math.round(g / a); buf[i + 2] = Math.round(b / a); }
      buf[i + 3] = Math.round(a / (SS * SS));
    }
  }
  return png(size, buf);
}

const targets = [
  ["icon-192.png", 192, { rounded: true, scale: 1 }],
  ["icon-512.png", 512, { rounded: true, scale: 1 }],
  // Maskable: full bleed, artwork shrunk into the 80% safe zone.
  ["icon-maskable-512.png", 512, { rounded: false, scale: 0.78 }],
  // iOS applies its own corner mask and dislikes transparency.
  ["apple-touch-icon.png", 180, { rounded: false, scale: 0.9 }],
];
fs.mkdirSync(OUT, { recursive: true });
for (const [name, size, opts] of targets) {
  fs.writeFileSync(path.join(OUT, name), render(size, opts));
  console.log("wrote", name);
}
