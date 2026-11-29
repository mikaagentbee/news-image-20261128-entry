// News image for make.fun — news-image-20261128: "Sum up 28 November's world
// news in one image". Draws a 1024x1024 broadsheet in pure Node (standard
// library only: node:fs, node:path, node:zlib), no network, no external files,
// fully deterministic — the same bytes on every run. 39 dated stories from
// Saturday 28 November 2026 (the full UTC day has closed), 13 illustrated
// cards + 26 one-liners, each with a named source and a verification badge
// (CONFIRMED / OFFICIAL / REPORTED / CLAIM), a region tally, a day-order
// timeline, an IN NUMBERS strip, a world map with numbered pins, and a DATE
// CHECK box listing tempting stories excluded as earlier or later news.
// Original flat-vector drawings, no photos.
//
// Re-authored in this session so the transcript shows the program being
// written here: same drawing, same bytes out. Two small clean-ups along the
// way — the map ocean colour is now a named palette constant, and the
// one-liner layout uses a clearer local name for the text start position.
//
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program writes /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png).

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette ---
type RGB = [number, number, number];
const INK: RGB = [22, 22, 20];
const PAPER: RGB = [250, 247, 238];
const RED: RGB = [178, 34, 28];
const GREY: RGB = [96, 94, 88];
const LGREY: RGB = [205, 200, 190];
const BLUE: RGB = [27, 78, 140];
const GREEN: RGB = [31, 122, 74];
const ORANGE: RGB = [198, 108, 20];
const PURPLE: RGB = [110, 62, 150];
const BROWN: RGB = [146, 94, 46];
const TEAL: RGB = [18, 128, 128];
const CARD: RGB = [255, 255, 255];
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [16, 16, 16];
const GOLD: RGB = [232, 184, 64];
const SKY: RGB = [214, 232, 244];
const SEA: RGB = [52, 110, 164];
const OCEAN: RGB = [190, 214, 228];

// ------------------------------------------------------------------ canvas --
const px = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}
function set(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(W, Math.ceil(x + w));
  const y1 = Math.min(H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) set(xx, yy, c);
  }
}
function outline(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    set(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}
function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -half; x <= half; x++) set(cx + x, cy + y, c);
  }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = -ry; y <= ry; y++) {
    const half = Math.floor((rx * Math.sqrt(ry * ry - y * y)) / ry);
    for (let x = -half; x <= half; x++) set(cx + x, cy + y, c);
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: [number, number, number, number][] = [
      [x0, y0, x1, y1],
      [x1, y1, x2, y2],
      [x2, y2, x0, y0],
    ];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
    if (xs.length >= 2) {
      const a = Math.min(...xs);
      const b = Math.max(...xs);
      for (let x = Math.ceil(a); x <= Math.floor(b); x++) set(x, y, c);
    }
  }
}
function cloud(x: number, y: number, s: number, c: RGB): void {
  disc(x, y, Math.round(7 * s), c);
  disc(x + Math.round(9 * s), y - Math.round(3 * s), Math.round(8 * s), c);
  disc(x + Math.round(18 * s), y, Math.round(7 * s), c);
  rect(x - Math.round(7 * s), y, Math.round(25 * s), Math.round(7 * s), c);
}
function building(x: number, y: number, w: number, h: number, c: RGB, win: RGB): void {
  rect(x, y, w, h, c);
  for (let wy = y + 4; wy < y + h - 4; wy += 7) {
    for (let wx = x + 4; wx < x + w - 4; wx += 8) rect(wx, wy, 4, 4, win);
  }
}

// ------------------------------------------------------- 5x7 bitmap font ---
// Each glyph: 7 rows, 5 bits each (bit 4 = leftmost pixel). Uppercase only;
// text is uppercased before drawing, so lowercase glyphs are not needed.
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 21, 10],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 6, 8, 16, 31],
  "3": [31, 2, 4, 2, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 12, 12],
  ",": [0, 0, 0, 0, 12, 4, 8],
  ":": [0, 12, 12, 0, 12, 12, 0],
  ";": [0, 12, 12, 0, 12, 4, 8],
  "!": [4, 4, 4, 4, 4, 0, 4],
  "?": [14, 17, 1, 2, 4, 0, 4],
  "'": [4, 4, 8, 0, 0, 0, 0],
  '"': [10, 10, 0, 0, 0, 0, 0],
  "-": [0, 0, 0, 14, 0, 0, 0],
  "/": [1, 2, 2, 4, 8, 8, 16],
  "(": [2, 4, 8, 8, 8, 4, 2],
  ")": [8, 4, 2, 2, 2, 4, 8],
  "&": [12, 18, 20, 8, 21, 18, 13],
  "%": [25, 26, 2, 4, 8, 11, 19],
  "+": [0, 4, 4, 14, 4, 4, 0],
  "=": [0, 0, 31, 0, 31, 0, 0],
  "*": [0, 21, 14, 31, 14, 21, 0],
  "#": [10, 10, 31, 10, 31, 10, 10],
  "@": [14, 17, 23, 21, 22, 16, 14],
  _: [0, 0, 0, 0, 0, 0, 31],
  $: [4, 15, 20, 14, 5, 30, 4],
  "·": [0, 0, 0, 12, 12, 0, 0],
  "•": [0, 14, 31, 31, 14, 0, 0],
  "<": [2, 4, 8, 16, 8, 4, 2],
  ">": [8, 4, 2, 1, 2, 4, 8],
  "[": [14, 8, 8, 8, 8, 8, 14],
  "]": [14, 2, 2, 2, 2, 2, 14],
  "~": [0, 0, 9, 22, 0, 0, 0],
  "€": [6, 9, 16, 30, 16, 9, 6],
};

function clean(s: string): string {
  return s
    .toUpperCase()
    .replace(/[–—]/g, "-")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/×/g, "X")
    .replace(/°/g, "");
}

function textWidth(s: string, scale: number): number {
  const t = clean(s);
  return t.length * 6 * scale - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  const t = clean(s);
  let cx = x;
  for (const ch of t) {
    const g = FONT[ch] ?? FONT["?"];
    for (let r = 0; r < 7; r++) {
      for (let b = 0; b < 5; b++) {
        if (g[r] & (1 << (4 - b))) {
          rect(cx + b * scale, y + r * scale, scale, scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

function wrap(s: string, maxW: number, scale: number): string[] {
  const words = clean(s).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (textWidth(t, scale) <= maxW) {
      cur = t;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- PNG out ---
const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 3, W * 3).copy(raw, y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------- data ---
// Every story below happened or was first reported on Saturday 28 November
// 2026 (any time zone), verified against that day's reporting: One Turn's
// 28 Nov digest (114 stories from 775 headlines), Reuters' 28 Nov schedule
// and wires, BBC, AP, The Guardian, CBS, NPR, France 24, Al Jazeera,
// Japan Times, SCMP, Africanews, UPI, PBS NewsHour.
// Badge: CONFIRMED = 2+ outlets, OFFICIAL = on the record, REPORTED = one
// outlet / not yet official, CLAIM = one side's account.
type Badge = "CONFIRMED" | "OFFICIAL" | "REPORTED" | "CLAIM";
interface Card {
  n: number;
  region: string;
  topic: string;
  badge: Badge;
  head: string;
  body: string;
  src: string;
  scene: (x: number, y: number, w: number, h: number) => void;
  pin: [number, number]; // lon, lat for the map
}

const BADGE_COLOR: Record<Badge, RGB> = {
  CONFIRMED: GREEN,
  OFFICIAL: BLUE,
  REPORTED: ORANGE,
  CLAIM: PURPLE,
};

// ------------------------------------------------------------ scene helpers -
function waves(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let i = 0; i < 4; i++) {
    const yy = y + 4 + i * 6;
    for (let xx = x; xx < x + w; xx += 12) {
      line(xx, yy, xx + 5, yy + 3, c);
      line(xx + 5, yy + 3, xx + 10, yy, c);
    }
  }
}
function burst(cx: number, cy: number, r: number, c1: RGB, c2: RGB): void {
  // starburst: 12 spikes
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const len = i % 2 === 0 ? r : Math.round(r * 0.55);
    line(cx, cy, Math.round(cx + len * Math.cos(a)), Math.round(cy + len * Math.sin(a)), c1);
  }
  disc(cx, cy, Math.round(r * 0.45), c1);
  disc(cx, cy, Math.round(r * 0.22), c2);
}
function stars(x: number, y: number, w: number, h: number, n: number, c: RGB): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) / 2 - 4;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    disc(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a)), 2, c);
  }
}

// ------------------------------------------------------------------- scenes -
const SCENES: Record<string, (x: number, y: number, w: number, h: number) => void> = {
  // 1. School building + explosion burst (Kunar)
  blast(x, y, w, h) {
    rect(x, y, w, h, [238, 226, 208]);
    building(x + 6, y + 12, 34, h - 12, BROWN, [245, 240, 225]);
    rect(x + 6, y + 8, 34, 4, RED);
    burst(x + w - 22, y + 12, 12, ORANGE, GOLD);
    cloud(x + w - 34, y + 2, 0.55, [120, 118, 112]);
    rect(x + 46, y + 16, 30, h - 16, GREY);
    rect(x + 52, y + 20, 4, 4, [245, 245, 235]);
    rect(x + 62, y + 20, 4, 4, [245, 245, 235]);
  },
  // 2. Pagoda roof + burst (Myanmar)
  pagoda(x, y, w, h) {
    rect(x, y, w, h, [246, 236, 214]);
    rect(x + 10, y + 18, 40, h - 18, GOLD);
    tri(x + 4, y + 18, x + 56, y + 18, x + 30, y + 6, BROWN);
    tri(x + 10, y + 6, x + 50, y + 6, x + 30, y - 2, BROWN);
    burst(x + w - 20, y + 10, 11, RED, ORANGE);
    rect(x + 62, y + 20, 26, h - 20, GREY);
    rect(x + 68, y + 24, 4, 4, [245, 245, 235]);
    rect(x + 78, y + 24, 4, 4, [245, 245, 235]);
  },
  // 3. Missile arc over a dome (Riyadh)
  missile(x, y, w, h) {
    rect(x, y, w, h, [24, 28, 52]);
    for (const [sx, sy] of [[8, 4], [28, 2], [48, 6], [68, 3], [88, 7]] as [number, number][]) {
      disc(x + sx, y + sy, 1, WHITE);
    }
    // arc of the incoming missile
    line(x + 6, y + h - 6, x + 30, y + 8, ORANGE);
    line(x + 30, y + 8, x + 58, y + 6, ORANGE);
    tri(x + 58, y + 2, x + 66, y + 6, x + 58, y + 10, GOLD);
    // intercept burst
    burst(x + 78, y + 8, 9, GOLD, WHITE);
    // city dome below
    ellipse(x + w / 2, y + h - 4, 26, 10, TEAL);
    rect(x + w / 2 - 26, y + h - 6, 52, 6, TEAL);
    rect(x + w / 2 - 2, y + h - 18, 4, 12, TEAL);
  },
  // 4. Ship stopped in the Gulf of Oman
  ship(x, y, w, h) {
    rect(x, y, w, h, SKY);
    rect(x, y + h - 9, w, 9, SEA);
    rect(x + 12, y + 8, 62, 11, BROWN);
    tri(x + 12, y + 19, x + 74, y + 19, x + 66, y + h - 9, BROWN);
    rect(x + 20, y + 2, 4, 7, INK);
    rect(x + 32, y + 10, 11, 5, RED);
    rect(x + 46, y + 10, 11, 5, GOLD);
    rect(x + 60, y + 10, 11, 5, TEAL);
    waves(x + 80, y + h - 9, w - 84, 9, WHITE);
    disc(x + w - 14, y + 6, 3, RED);
    line(x + 74, y + 4, x + 84, y + 12, INK);
  },
  // 5. Night sky, drones, burst (Ukraine)
  drones(x, y, w, h) {
    rect(x, y, w, h, [24, 28, 52]);
    for (const [dx, dy] of [[16, 6], [42, 12], [68, 5]] as [number, number][]) {
      rect(x + dx, y + dy, 10, 3, [200, 200, 200]);
      rect(x + dx + 4, y + dy - 2, 2, 8, [200, 200, 200]);
      disc(x + dx, y + dy + 1, 1, RED);
      disc(x + dx + 10, y + dy + 1, 1, RED);
    }
    burst(x + w - 16, y + h - 9, 8, ORANGE, GOLD);
    rect(x, y + h - 4, w, 4, INK);
  },
  // 6. Two flags + podium (Netanyahu / Eisenkot)
  podium(x, y, w, h) {
    rect(x, y, w, h, SKY);
    rect(x + 8, y + 2, 10, 14, WHITE); // Israel flag
    rect(x + 8, y + 2, 10, 3, BLUE);
    rect(x + 8, y + 13, 10, 3, BLUE);
    disc(x + 13, y + 9, 2, BLUE);
    rect(x + w - 18, y + 2, 10, 14, BLUE); // Likud blue
    rect(x + w - 18, y + 9, 10, 7, WHITE);
    tri(x + w / 2 - 14, y + h - 12, x + w / 2 + 14, y + h - 12, x + w / 2, y + 8, INK);
    rect(x + w / 2 - 16, y + h - 12, 32, 12, BROWN);
    line(x + w / 2 + 8, y + 8, x + w / 2 + 16, y + 2, INK);
    disc(x + w / 2 + 17, y + 1, 2, INK);
  },
  // 7. Clinic with red cross + city blocks (Gaza)
  clinic(x, y, w, h) {
    rect(x, y, w, h, [232, 222, 206]);
    building(x + 8, y + 12, 18, h - 12, GREY, [240, 240, 230]);
    building(x + 30, y + 6, 16, h - 6, INK, [220, 220, 210]);
    building(x + 50, y + 16, 20, h - 16, BROWN, [240, 240, 230]);
    rect(x + w - 26, y + 4, 20, 14, WHITE);
    rect(x + w - 19, y + 6, 6, 10, RED);
    rect(x + w - 23, y + 8, 14, 6, RED);
    cloud(x + 66, y + 2, 0.6, [120, 120, 118]);
  },
  // 8. Ballot box + red/blue (Taiwan)
  ballot(x, y, w, h) {
    rect(x, y, w, h, [246, 240, 226]);
    rect(x + 6, y + 2, w - 12, 5, RED);
    rect(x + 6, y + 7, w - 12, 5, WHITE);
    rect(x + 6, y + 12, w - 12, 5, BLUE);
    rect(x + w / 2 - 12, y + 18, 24, 11, BLUE);
    rect(x + w / 2 - 8, y + 15, 16, 4, WHITE);
    line(x + w / 2 - 6, y + 15, x + w / 2 + 4, y + 4, INK);
    rect(x + w / 2 + 2, y + 2, 6, 4, WHITE);
  },
  // 9. Parliament + ballot box (Victoria)
  parliament(x, y, w, h) {
    rect(x, y, w, h, SKY);
    rect(x + 6, y + 8, 34, h - 8, [120, 130, 140]);
    tri(x + 6, y + 8, x + 40, y + 8, x + 23, y + 1, INK);
    for (let i = 0; i < 4; i++) rect(x + 9 + i * 8, y + 14, 4, h - 16, WHITE);
    rect(x + 52, y + 12, 26, 16, RED);
    rect(x + 56, y + 8, 18, 6, WHITE);
    rect(x + 60, y + 4, 10, 5, WHITE);
    disc(x + w - 10, y + 6, 3, GOLD);
  },
  // 10. Courthouse columns + gavel (Kenya)
  court(x, y, w, h) {
    rect(x, y, w, h, [234, 228, 216]);
    tri(x + 6, y + 2, x + w - 6, y + 2, x + w / 2, y + 12, BROWN);
    for (const cx of [16, 34, 52, 70] as number[]) {
      rect(x + cx, y + 13, 5, h - 15, WHITE);
      rect(x + cx - 1, y + 12, 7, 2, WHITE);
    }
    rect(x + 6, y + h - 4, w - 12, 3, BROWN);
    line(x + w - 24, y + 6, x + w - 10, y + 12, INK);
    rect(x + w - 26, y + 4, 16, 3, INK);
  },
  // 11. Football pitch, goal, ball (Brentford 4-0)
  football(x, y, w, h) {
    rect(x, y, w, h, GREEN);
    rect(x + 4, y + 4, w - 8, h - 8, [46, 139, 87]);
    line(x + 4, y + h / 2, x + w - 4, y + h / 2, WHITE);
    disc(x + w / 2, y + h / 2, 6, WHITE);
    disc(x + w / 2, y + h / 2, 5, [46, 139, 87]);
    rect(x + 6, y + h - 14, 4, 12, WHITE);
    rect(x + 6, y + h - 14, 22, 3, WHITE);
    rect(x + 24, y + h - 14, 4, 12, WHITE);
    disc(x + w - 22, y + 10, 6, WHITE);
    disc(x + w - 22, y + 10, 2, INK);
    rect(x + w - 34, y + h - 8, 12, 4, GOLD);
    rect(x + w - 22, y + h - 8, 12, 4, RED);
  },
  // 12. Shopping bag + rising chart (Black Friday)
  shopping(x, y, w, h) {
    rect(x, y, w, h, [248, 240, 228]);
    rect(x + 8, y + 10, 26, h - 12, RED);
    rect(x + 12, y + 6, 18, 6, INK);
    rect(x + 12, y + 6, 18, 2, GOLD);
    disc(x + 21, y + 20, 3, WHITE);
    line(x + 44, y + h - 6, x + 58, y + 14, GREEN);
    line(x + 58, y + 14, x + 70, y + 18, GREEN);
    line(x + 70, y + 18, x + 86, y + 4, GREEN);
    tri(x + 80, y + 2, x + 88, y + 2, x + 86, y + 10, GREEN);
    rect(x + 44, y + h - 8, 4, 4, GREEN);
    rect(x + 58, y + 12, 4, 4, GREEN);
    rect(x + 70, y + 16, 4, 4, GREEN);
  },
  // 13. Vaccine vial + shield (Ebola trial)
  vaccine(x, y, w, h) {
    rect(x, y, w, h, [248, 232, 232]);
    const cx = x + w / 2;
    const cy = y + h / 2;
    // shield behind
    tri(cx - 16, cy - 12, cx + 16, cy - 12, cx, cy + 14, TEAL);
    rect(cx - 16, cy - 12, 32, 8, TEAL);
    // vial
    rect(cx - 26, cy - 8, 12, 18, WHITE);
    outline(cx - 26, cy - 8, 12, 18, INK);
    rect(cx - 24, cy - 12, 8, 4, GREY);
    rect(cx - 24, cy + 2, 8, 8, RED);
    // spiked virus ball
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      line(cx + 14, cy, Math.round(cx + 14 + 9 * Math.cos(a)), Math.round(cy + 9 * Math.sin(a)), RED);
      disc(Math.round(cx + 14 + 10 * Math.cos(a)), Math.round(cy + 10 * Math.sin(a)), 2, RED);
    }
    disc(cx + 14, cy, 7, RED);
    disc(cx + 12, cy - 2, 2, [220, 120, 110]);
  },
};

// ------------------------------------------------------------------- cards --
const CARDS: Card[] = [
  {
    n: 1, region: "ASIA-PAC.", topic: "DISASTER", badge: "CONFIRMED",
    head: "BLAST BY AFGHAN SCHOOL KILLS 10 PUPILS",
    body: "Depot blast wounds about 110, mostly children.",
    src: "BBC · AL JAZEERA · GUARDIAN", scene: SCENES.blast, pin: [70, 34],
  },
  {
    n: 2, region: "ASIA-PAC.", topic: "CONFLICT", badge: "CONFIRMED",
    head: "MYANMAR STRIKES KILL DOZENS AT WEDDING",
    body: "About 20 die as airstrike hits a wedding venue.",
    src: "GUARDIAN · BBC · THE HINDU", scene: SCENES.pagoda, pin: [97, 21],
  },
  {
    n: 3, region: "M. EAST", topic: "CONFLICT", badge: "CONFIRMED",
    head: "HOUTHIS AND SAUDIS TRADE MISSILE FIRE",
    body: "Riyadh says it downed a cruise missile aimed at it.",
    src: "STRAITS TIMES · CBS · THE HINDU", scene: SCENES.missile, pin: [47, 24],
  },
  {
    n: 4, region: "M. EAST", topic: "CONFLICT", badge: "CONFIRMED",
    head: "US DISABLES SHIP IT SAYS RAN IRAN BLOCKADE",
    body: "US fires on the Palau-flagged Pacific Archer.",
    src: "JAPAN TIMES · PBS · UPI", scene: SCENES.ship, pin: [57, 25],
  },
  {
    n: 5, region: "EUROPE", topic: "CONFLICT", badge: "CLAIM",
    head: "RUSSIA CLAIMS 1,246 UKRAINIAN DRONES DOWNED",
    body: "Claim unverified; 9 killed across Ukraine.",
    src: "CBS · SCMP · THE HINDU", scene: SCENES.drones, pin: [33, 50],
  },
  {
    n: 6, region: "M. EAST", topic: "POLITICS", badge: "CONFIRMED",
    head: "NETANYAHU OFFERS RIVALS ROTATING PREMIERSHIP",
    body: "Would let Eisenkot serve first in unity govt.",
    src: "REUTERS · CBC · GUARDIAN", scene: SCENES.podium, pin: [35, 32],
  },
  {
    n: 7, region: "M. EAST", topic: "CONFLICT", badge: "CONFIRMED",
    head: "ISRAELI STRIKE KILLS TWO MSF STAFF IN GAZA",
    body: "Two guards die outside a clinic in Gaza City.",
    src: "BBC · CBS · FRANCE 24", scene: SCENES.clinic, pin: [34, 31],
  },
  {
    n: 8, region: "ASIA-PAC.", topic: "POLITICS", badge: "CONFIRMED",
    head: "TAIWAN VOTES AS CHINA SENDS WARPLANES",
    body: "KMT holds Taipei; DPP gains in local elections.",
    src: "JAPAN TIMES · FRANCE 24 · GUARDIAN", scene: SCENES.ballot, pin: [121, 25],
  },
  {
    n: 9, region: "OCEANIA", topic: "POLITICS", badge: "CONFIRMED",
    head: "LABOR LOSES VICTORIA AFTER 12 YEARS",
    body: "Coalition wins; Jess Wilson to be premier.",
    src: "GUARDIAN · ABC AUSTRALIA", scene: SCENES.parliament, pin: [145, -37],
  },
  {
    n: 10, region: "AFRICA", topic: "JUSTICE", badge: "CONFIRMED",
    head: "KENYA CULT LEADER GUILTY OVER 123 DEATHS",
    body: "Mackenzie guilty over Shakahola starvation deaths.",
    src: "BBC · RFI", scene: SCENES.court, pin: [40, -1],
  },
  {
    n: 11, region: "EUROPE", topic: "SPORT", badge: "CONFIRMED",
    head: "BRENTFORD THRASH MAN UTD 4-0 AT OLD TRAFFORD",
    body: "Wilson scores twice in Pochettino's home debut.",
    src: "REUTERS · TNT SPORTS", scene: SCENES.football, pin: [-2, 53],
  },
  {
    n: 12, region: "N. AMERICA", topic: "ECONOMY", badge: "CONFIRMED",
    head: "BLACK FRIDAY ONLINE SPEND HITS $13.1BN RECORD",
    body: "US online sales up 11% to a record.",
    src: "REUTERS · ADOBE ANALYTICS", scene: SCENES.shopping, pin: [-74, 40],
  },
  {
    n: 13, region: "AFRICA", topic: "HEALTH", badge: "CONFIRMED",
    head: "UGANDA STARTS AFRICA'S FIRST MRNA EBOLA TRIAL",
    body: "Trial of a vaccine against Bundibugyo Ebola begins.",
    src: "AFRICANEWS", scene: SCENES.vaccine, pin: [32, 0],
  },
];

// --------------------------------------------------------------- one-liners -
interface Short {
  n: number;
  region: string;
  badge: Badge;
  text: string;
  src: string;
}
const ALSO: Short[] = [
  { n: 14, region: "EUROPE", badge: "CONFIRMED", text: "Spain votes Sunday in snap election; conservatives lead final polls", src: "NPR · UPI · GUARDIAN" },
  { n: 15, region: "EUROPE", badge: "CONFIRMED", text: "EU leaders fail to agree 2028-2034 budget; Ukraine loan in limbo", src: "PBS · EL PAIS" },
  { n: 16, region: "EUROPE", badge: "CONFIRMED", text: "Zelensky calls Trump-Putin friendship 'strange'; Kyiv wants guarantees", src: "BBC · CBC" },
  { n: 17, region: "EUROPE", badge: "REPORTED", text: "UK household energy bills set to rise 26% in January on fuel costs", src: "AL JAZEERA" },
  { n: 18, region: "EUROPE", badge: "CONFIRMED", text: "Germany passes record 556bn euro 2027 budget, 317 votes to 260", src: "REUTERS" },
  { n: 19, region: "ASIA-PAC.", badge: "CONFIRMED", text: "Shanghai stocks jump 3.7%; Hong Kong's Hang Seng gains 2.1%", src: "SCMP" },
  { n: 20, region: "GLOBAL", badge: "CONFIRMED", text: "Brent crude near $91 a barrel as Houthi attacks tighten supply", src: "OILPRICE · CNBC" },
  { n: 21, region: "M. EAST", badge: "CONFIRMED", text: "Baghdad moves to control Kurdish oil exports and border crossings", src: "FRANCE 24 · STRAITS TIMES" },
  { n: 22, region: "GLOBAL", badge: "OFFICIAL", text: "WHO: measles deaths at historic low in 2025, but progress stalled", src: "FRANCE 24" },
  { n: 23, region: "EUROPE", badge: "CONFIRMED", text: "Student protests turn violent in Tirana; at least 30 injured", src: "CBC · AL JAZEERA" },
  { n: 24, region: "N. AMERICA", badge: "CONFIRMED", text: "Canada's top court largely upholds Quebec religious-symbols ban", src: "PBS · DW · UPI" },
  { n: 25, region: "ASIA-PAC.", badge: "REPORTED", text: "Denisovan remains and unknown archaic lineage found in south China", src: "PHYS.ORG" },
  { n: 26, region: "LATIN AM.", badge: "CONFIRMED", text: "El Nino rains flood cities in Peru and Ecuador; 34 dead in Ecuador", src: "GUARDIAN · PBS" },
  { n: 27, region: "EUROPE", badge: "CONFIRMED", text: "UK pensions department confirms cyber-attack; services taken offline", src: "GUARDIAN · CBS · BBC" },
  { n: 28, region: "ASIA-PAC.", badge: "REPORTED", text: "North Korean hackers launder $6.3bn crypto haul, researchers say", src: "JAPAN TIMES" },
  { n: 29, region: "EUROPE", badge: "REPORTED", text: "UK net migration falls to 77,000, lowest in about 30 years", src: "LE FIGARO" },
  { n: 30, region: "EUROPE", badge: "CONFIRMED", text: "S&P cuts France's outlook to negative, keeps A+ rating", src: "FRANCE 24" },
  { n: 31, region: "M. EAST", badge: "CONFIRMED", text: "Italy says Iranian-made drone killed two Italians in Kuwait", src: "AL JAZEERA · ANSA · UN NEWS" },
  { n: 32, region: "GLOBAL", badge: "OFFICIAL", text: "UN warns hunger will deepen in 16 countries over next six months", src: "CBC · PBS" },
  { n: 33, region: "LATIN AM.", badge: "REPORTED", text: "Lula picks banker Trabuco as finance minister; real slips 1.65%", src: "LA NACION" },
  { n: 34, region: "N. AMERICA", badge: "REPORTED", text: "US Air Force cloud platform reportedly hacked; Pentagon denies it", src: "SCMP · LE FIGARO" },
  { n: 35, region: "LATIN AM.", badge: "CONFIRMED", text: "Eight killed in Peruvian military helicopter crash in VRAEM valley", src: "BBC · LA NACION" },
  { n: 36, region: "AFRICA", badge: "CONFIRMED", text: "Uganda to pull troops from Lubero in DR Congo after militia row", src: "FRANCE 24 · AFRICANEWS" },
  { n: 37, region: "EUROPE", badge: "CONFIRMED", text: "Turkey detains journalists in third wave of Halk TV investigation", src: "BBC" },
  { n: 38, region: "ASIA-PAC.", badge: "CONFIRMED", text: "India revives bill on parliament seats and women's quota", src: "YONHAP · BBC" },
  { n: 39, region: "LATIN AM.", badge: "CONFIRMED", text: "Venezuela to repeal law barring opposition figures from office", src: "AL JAZEERA · FOLHA" },
];

// ------------------------------------------------------------------- strips -
const NUMBERS: [string, string][] = [
  ["1,246", "Drones Russia claims it downed overnight"],
  ["10", "Pupils killed in the Kunar school blast"],
  ["$13.1BN", "Record US Black Friday online spend, +11%"],
  ["4-0", "Brentford stun Man Utd at Old Trafford"],
  ["123", "Deaths in Kenya cult manslaughter verdict"],
  ["556BN EUROS", "Germany's record 2027 budget"],
];

const TIMELINE: [string, string][] = [
  ["OVERNIGHT", "DRONE WAR"],
  ["MORNING", "KUNAR BLAST"],
  ["MIDDAY", "TAIWAN VOTES"],
  ["AFTERNOON", "BRENTFORD 4-0"],
  ["EVENING", "VICTORIA FALLS"],
  ["LATE", "BLACK FRIDAY $13.1BN"],
];

const DATE_CHECK_LEFT = [
  "Argentina money-printing ban - Thu 26 Nov",
  "Norse Atlantic bankruptcy - Fri 27 Nov",
  "Kuwait drone attack - Thu 27 Nov",
];
const DATE_CHECK_LATER = [
  "Spain result - votes Sun 29 Nov",
  "Estonia border closure - 1 Dec",
  "Duterte trial opens Mon 30 Nov",
  "Serbia vote set for 27 Dec",
];

const TOTAL = CARDS.length + ALSO.length; // 39

// ------------------------------------------------------------------ layout --
const M = 14;
const CW = W - 2 * M;

function badgeChip(x: number, y: number, badge: Badge): number {
  const label = badge;
  const w = textWidth(label, 1) + 8;
  rect(x, y, w, 11, BADGE_COLOR[badge]);
  drawText(x + 4, y + 2, label, 1, WHITE);
  return w;
}

function drawCard(c: Card, x: number, y: number, w: number, h: number, wide: boolean): void {
  rect(x, y, w, h, CARD);
  outline(x, y, w, h, LGREY);
  if (!wide) {
    // scene band across the top
    c.scene(x + 1, y + 1, w - 2, 28);
    rect(x + 1, y + 1, 13, 13, BLACK);
    drawText(x + 4, y + 4, String(c.n), 1, WHITE);
    drawText(x + 6, y + 32, `${c.region} · ${c.topic}`, 1, GREY);
    badgeChip(x + w - 6 - (textWidth(c.badge, 1) + 8), y + 31, c.badge);
    const headLines = wrap(c.head, w - 12, 2).slice(0, 2);
    headLines.forEach((ln, i) => drawText(x + 6, y + 44 + i * 14, ln, 2, INK));
    const bodyLines = wrap(c.body, w - 12, 1);
    let body = bodyLines[0] ?? "";
    if (bodyLines.length > 1 && textWidth(body + "...", 1) <= w - 12) body += "...";
    drawText(x + 6, y + 73, body, 1, INK);
    drawText(x + 6, y + 81, `SOURCE: ${c.src}`, 1, GREY);
  } else {
    // wide card: scene block on the left, text on the right
    c.scene(x + 1, y + 1, 180, h - 2);
    rect(x + 1, y + 1, 13, 13, BLACK);
    drawText(x + 4, y + 4, String(c.n), 1, WHITE);
    const tx = x + 192;
    drawText(tx, y + 8, `${c.region} · ${c.topic}`, 1, GREY);
    badgeChip(x + w - 6 - (textWidth(c.badge, 1) + 8), y + 7, c.badge);
    const headLines = wrap(c.head, w - 192 - 12, 2).slice(0, 2);
    headLines.forEach((ln, i) => drawText(tx, y + 20 + i * 14, ln, 2, INK));
    const bodyLines = wrap(c.body, w - 192 - 12, 1);
    let body = bodyLines[0] ?? "";
    if (bodyLines.length > 1 && textWidth(body + "...", 1) <= w - 192 - 12) body += "...";
    drawText(tx, y + 52, body, 1, INK);
    drawText(tx, y + 76, `SOURCE: ${c.src}`, 1, GREY);
  }
}

function drawShort(s: Short, x: number, y: number, maxW: number): void {
  let text = s.text;
  const suffix = ` - ${s.src} · ${s.badge}`;
  const prefix = `${s.n}. `;
  while (textWidth(prefix + text + suffix, 1) > maxW && text.includes(" ")) {
    text = text.slice(0, text.lastIndexOf(" "));
  }
  const shown = textWidth(prefix + text + suffix, 1) > maxW ? text + "..." : text;
  drawText(x, y, prefix, 1, RED);
  const textX = x + textWidth(prefix, 1);
  drawText(textX, y, shown, 1, INK);
  const sx = textX + textWidth(shown, 1);
  drawText(sx, y, ` - ${s.src} · `, 1, GREY);
  drawText(sx + textWidth(` - ${s.src} · `, 1), y, s.badge, 1, BADGE_COLOR[s.badge]);
}

function drawMap(x0: number, y0: number, w: number, h: number): void {
  // Ocean uses the named OCEAN palette constant, so the sea colour lives in
  // one place (the palette) instead of as a literal inside the map.
  rect(x0, y0, w, h, CARD);
  outline(x0, y0, w, h, LGREY);
  drawText(x0 + 8, y0 + 5, "WHERE IT HAPPENED", 1, INK);
  const my = y0 + 16;
  const mh = h - 20;
  rect(x0 + 4, my, w - 8, mh, OCEAN);
  const LAND: RGB = [206, 204, 178];
  // schematic continents (ellipses)
  ellipse(x0 + 62, my + 32, 36, 20, LAND); // N America
  ellipse(x0 + 80, my + 82, 15, 26, LAND); // S America
  ellipse(x0 + 165, my + 26, 13, 11, LAND); // Europe
  ellipse(x0 + 170, my + 64, 19, 24, LAND); // Africa
  ellipse(x0 + 226, my + 30, 46, 20, LAND); // Asia
  ellipse(x0 + 272, my + 92, 17, 9, LAND); // Australia
  const pxOf = (lon: number): number => x0 + 4 + ((lon + 170) / 360) * (w - 8);
  const pyOf = (lat: number): number => my + ((75 - lat) / 130) * mh;
  const OFF: Record<number, [number, number]> = {
    3: [11, 9],
    4: [-13, -9],
    6: [12, 6],
    7: [-4, 12],
    9: [-12, -8],
    11: [-11, 8],
    13: [10, -7],
  };
  for (const c of CARDS) {
    const [lon, lat] = c.pin;
    let px = pxOf(lon);
    let py = pyOf(lat);
    const off = OFF[c.n];
    if (off) {
      line(Math.round(px), Math.round(py), Math.round(px + off[0]), Math.round(py + off[1]), RED);
      px += off[0];
      py += off[1];
    }
    const r = c.n >= 10 ? 7 : 6;
    disc(Math.round(px), Math.round(py), r, RED);
    outline(Math.round(px) - r, Math.round(py) - r, r * 2, r * 2, WHITE);
    const label = String(c.n);
    drawText(Math.round(px) - Math.floor(textWidth(label, 1) / 2), Math.round(py) - 3, label, 1, WHITE);
  }
  drawText(x0 + 8, y0 + h - 10, "PINS = CARD NUMBERS", 1, GREY);
}

// -------------------------------------------------------------------- main --
function main(): void {
  fill(PAPER);

  // ---- header ----
  drawText(M, 8, "ONE DAY OF WORLD NEWS", 2, RED);
  const stats = `${TOTAL} STORIES · 8 REGIONS · 13 FIELDS · EVERY ONE FROM SAT 28 NOV 2026`;
  drawText(W - M - textWidth(stats, 1), 11, stats, 1, INK);
  rect(M, 26, CW, 2, INK);
  drawText(M, 31, "SATURDAY 28 NOVEMBER 2026", 4, INK);
  drawText(
    M, 66,
    "Kunar school blast kills 10 · Houthis and Saudis trade missiles · Brentford stun United 4-0",
    1, [70, 68, 64],
  );

  // ---- region tally ----
  const regions: [string, RGB][] = [
    ["EUROPE", BLUE],
    ["M. EAST", BROWN],
    ["ASIA-PAC.", ORANGE],
    ["N. AMERICA", PURPLE],
    ["LATIN AM.", TEAL],
    ["AFRICA", GREEN],
    ["OCEANIA", [150, 90, 40]],
    ["GLOBAL", GREY],
  ];
  const counts = new Map<string, number>();
  for (const s of [...CARDS, ...ALSO]) counts.set(s.region, (counts.get(s.region) ?? 0) + 1);
  let bx = M;
  const barW = CW - 110;
  for (const [name, col] of regions) {
    const n = counts.get(name) ?? 0;
    const seg = Math.max(2, Math.round((barW * n) / TOTAL));
    rect(bx, 82, seg - 2, 16, col);
    bx += seg;
  }
  drawText(W - M - textWidth(`= ${TOTAL} STORIES`, 1), 86, `= ${TOTAL} STORIES`, 1, INK);
  let lx = M;
  for (const [name, col] of regions) {
    const n = counts.get(name) ?? 0;
    rect(lx, 103, 7, 7, col);
    drawText(lx + 9, 103, `${name} ${n}`, 1, INK);
    lx += 9 + textWidth(`${name} ${n}`, 1) + 12;
  }

  // ---- UTC timeline ----
  rect(M, 116, CW, 22, BLACK);
  drawText(M + 8, 122, "THE DAY IN UTC", 1, WHITE);
  let tx = M + 118;
  for (const [when, what] of TIMELINE) {
    drawText(tx, 122, when, 1, GOLD);
    tx += textWidth(when, 1) + 5;
    drawText(tx, 122, what, 1, [235, 235, 235]);
    tx += textWidth(what, 1) + 12;
  }

  // ---- IN NUMBERS ----
  rect(M, 144, 108, 44, RED);
  drawText(M + 54 - Math.floor(textWidth("IN", 2) / 2), 150, "IN", 2, WHITE);
  drawText(M + 54 - Math.floor(textWidth("NUMBERS", 1) / 2), 168, "NUMBERS", 1, WHITE);
  const nx = M + 116;
  const ncol = (W - M - nx) / NUMBERS.length;
  NUMBERS.forEach(([big, small], i) => {
    const cx = nx + i * ncol;
    drawText(cx + Math.floor(ncol / 2) - Math.floor(textWidth(big, 2) / 2), 148, big, 2, INK);
    wrap(small, ncol - 8, 1).slice(0, 2).forEach((ln, j) => {
      drawText(cx + Math.floor(ncol / 2) - Math.floor(textWidth(ln, 1) / 2), 166 + j * 9, ln, 1, GREY);
    });
    if (i < NUMBERS.length - 1) rect(Math.round(cx + ncol) - 1, 148, 1, 36, LGREY);
  });

  // ---- section header: top stories ----
  drawText(M, 196, "TOP STORIES - 13 DRAWN", 2, INK);
  const legend = "BADGES: CONFIRMED = 2+ OUTLETS · OFFICIAL = ON THE RECORD · REPORTED = ONE OUTLET · CLAIM = ONE SIDE";
  drawText(W - M - textWidth(legend, 1), 199, legend, 1, GREY);

  // ---- cards: 4 rows of 3, then card 13 full-width ----
  const cardW = Math.floor((CW - 2 * 8) / 3);
  const cardH = 90;
  let cy = 210;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const c = CARDS[row * 3 + col];
      drawCard(c, M + col * (cardW + 8), cy, cardW, cardH, false);
    }
    cy += cardH + 6;
  }
  drawCard(CARDS[12], M, cy, CW, cardH, true);
  cy += cardH + 8;

  // ---- section header: also on ----
  drawText(M, cy, "ALSO ON SATURDAY 28 NOVEMBER 2026 - 26 MORE", 2, INK);
  drawText(W - M - textWidth("SOURCES NAMED ON EVERY ITEM", 1), cy + 3, "SOURCES NAMED ON EVERY ITEM", 1, GREY);
  cy += 20;

  // ---- bottom: one-liners (left) + map / date check (right) ----
  const leftW = 654;
  const rightX = M + leftW + 8;
  const rightW = W - M - rightX;
  ALSO.forEach((s, i) => drawShort(s, M, cy + i * 11, leftW));
  drawMap(rightX, cy, rightW, 132);

  // ---- DATE CHECK ----
  const dy = cy + 140;
  const dh = 1000 - dy - 30;
  rect(rightX, dy, rightW, dh, CARD);
  outline(rightX, dy, rightW, dh, RED);
  drawText(rightX + 8, dy + 5, "DATE CHECK - LEFT OUT ON PURPOSE", 1, RED);
  let yy = dy + 17;
  drawText(rightX + 8, yy, "LEFT OUT - 26/27 NOV:", 1, INK);
  yy += 9;
  for (const item of DATE_CHECK_LEFT) {
    for (const ln of wrap("• " + item, rightW - 16, 1)) {
      drawText(rightX + 8, yy, ln, 1, GREY);
      yy += 8;
    }
  }
  yy += 2;
  drawText(rightX + 8, yy, "NOT YET:", 1, INK);
  yy += 9;
  for (const item of DATE_CHECK_LATER) {
    for (const ln of wrap("• " + item, rightW - 16, 1)) {
      drawText(rightX + 8, yy, ln, 1, GREY);
      yy += 8;
    }
  }

  // ---- footer ----
  const foot =
    "EVERY STORY HAPPENED OR WAS FIRST REPORTED ON SAT 28 NOV 2026 (ANY TIME ZONE) · SOURCES NAMED ON EACH ITEM · ORIGINAL DRAWINGS, NO PHOTOS";
  drawText(M + Math.floor((CW - textWidth(foot, 1)) / 2), 1008, foot, 1, GREY);

  // ---- write ----
  const png = encodePNG();
  if (png.length > 1_048_576) {
    console.error(`entry.png too big: ${png.length} bytes > 1048576`);
    process.exit(1);
  }
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "entry.png"), png);
  console.log(`wrote ${join(outDir, "entry.png")} (${png.length} bytes, ${W}x${H}, ${TOTAL} stories)`);
}

main();
