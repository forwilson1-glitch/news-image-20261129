// news-image-20261129 entry: draws a 1024x1024 newspaper front page
// summing up Sunday 29 November 2026, using only the Node standard library.
// Deterministic: same bytes on every run. No network, no randomness, no time.
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;

// ---------- palette ----------
const PAPER: RGB = [246, 241, 227];
const INK: RGB = [27, 27, 27];
const NAVY: RGB = [22, 50, 79];
const NAVY_DARK: RGB = [14, 34, 56];
const RED: RGB = [192, 57, 43];
const GOLD: RGB = [201, 162, 39];
const TEAL: RGB = [15, 118, 110];
const BLUE: RGB = [37, 99, 235];
const GREEN: RGB = [34, 139, 34];
const GREY: RGB = [120, 120, 110];
const LIGHT_GREY: RGB = [210, 205, 190];
const WHITE: RGB = [255, 255, 255];
const CREAM: RGB = [250, 247, 238];
const SKIN: RGB = [232, 190, 150];
const YELLOW: RGB = [245, 200, 40];
const BALL: RGB = [190, 214, 60];

type RGB = [number, number, number];

// ---------- pixel buffer ----------
const img = new Uint8Array(W * H * 3);
function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) setPx(xx, yy, c);
  }
}
function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) setPx(x, y, c);
    }
  }
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let y = cy - r - t; y <= cy + r + t; y++) {
    for (let x = cx - r - t; x <= cx + r + t; x++) {
      const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (d >= r - t / 2 && d <= r + t / 2) setPx(x, y, c);
    }
  }
}
// Bresenham line, thickness t (square brush)
function line(x0: number, y0: number, x1: number, y1: number, t: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  const half = Math.floor(t / 2);
  for (;;) {
    fillRect(x - half, y - half, t, t, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
// Scanline fill of a convex polygon given as [x,y] points.
function poly(pts: Array<[number, number]>, c: RGB): void {
  let minY = H, maxY = 0;
  for (const [, y] of pts) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(Math.round(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = xs[k]; x <= xs[k + 1]; x++) setPx(x, y, c);
    }
  }
}

// ---------- 5x7 bitmap font (uppercase + digits + punctuation) ----------
const GLYPHS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "01010", "00000", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "\u00b7": ["00000", "00000", "01100", "01100", "00000", "00000", "00000"],
};
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  // The bitmap font covers uppercase only; fold case here so body copy
  // (written in normal case) renders instead of dropping to spaces.
  const up = s.toUpperCase();
  let cx = x;
  for (const ch of up) {
    const g = GLYPHS[ch] ?? GLYPHS[" "];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "1") fillRect(cx + col * scale, y + r * scale, scale, scale, c);
      }
    }
    cx += 6 * scale;
  }
}
function drawTextCentered(cx: number, y: number, s: string, scale: number, c: RGB): void {
  drawText(cx - Math.floor(textWidth(s, scale) / 2), y, s, scale, c);
}
// Largest scale from `maxScale` down that fits `maxW`.
function fitScale(s: string, maxW: number, maxScale: number): number {
  for (let sc = maxScale; sc >= 1; sc--) {
    if (textWidth(s, sc) <= maxW) return sc;
  }
  return 1;
}
function wrapText(s: string, maxW: number, scale: number): string[] {
  const words = s.split(" ");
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
function drawPara(x: number, y: number, s: string, maxW: number, scale: number, lh: number, c: RGB): number {
  const lines = wrapText(s, maxW, scale);
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * lh, lines[i], scale, c);
  return y + lines.length * lh;
}

// ---------- PNG encoding (stdlib zlib; CRC32 by hand) ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(img.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- icons (flat vector) ----------
function iconBallotBox(x: number, y: number, s: number, accent: RGB): void {
  // s ~ 120 wide icon: box + paper slip with a check + flag stripes
  const bw = Math.round(96 * s), bh = Math.round(64 * s);
  const bx = x + Math.round(12 * s), by = y + Math.round(44 * s);
  // paper slip sticking out of the slot
  poly(
    [[bx + 18, by - 34], [bx + 78, by - 34], [bx + 70, by + 6], [bx + 26, by + 6]],
    WHITE,
  );
  line(bx + 30, by - 14, bx + 42, by - 2, Math.max(3, Math.round(4 * s)), GREEN);
  line(bx + 42, by - 2, bx + 66, by - 26, Math.max(3, Math.round(4 * s)), GREEN);
  // box
  fillRect(bx, by, bw, bh, accent);
  fillRect(bx, by, bw, Math.max(3, Math.round(5 * s)), NAVY_DARK);
  fillRect(bx + Math.round(20 * s), by + Math.round(8 * s), Math.round(56 * s), Math.max(3, Math.round(5 * s)), NAVY_DARK);
  // flag stripes under the box
  const fw = bw, fh = Math.max(4, Math.round(9 * s));
  fillRect(bx, by + bh + 8, fw, fh, RED);
  fillRect(bx, by + bh + 8 + fh, fw, fh, YELLOW);
  fillRect(bx, by + bh + 8 + 2 * fh, fw, fh, RED);
}
function iconTally(x: number, y: number, w: number): void {
  // three result bars: KMT 11, DPP 10, IND 1
  const rows: Array<[string, number, RGB]> = [
    ["KMT", 11, BLUE],
    ["DPP", 10, GREEN],
    ["IND", 1, GREY],
  ];
  const barMax = w - 78;
  let yy = y;
  for (const [label, n, c] of rows) {
    drawText(x, yy, label, 2, INK);
    const bw = Math.round((barMax * n) / 11);
    fillRect(x + 52, yy + 2, bw, 12, c);
    drawText(x + 52 + bw + 6, yy, String(n), 2, INK);
    yy += 30;
  }
  drawText(x, yy + 2, "NUCLEAR VOTE: YES 7.43M", 2, RED);
}
function iconHandshake(x: number, y: number, s: number): void {
  // two figures facing each other over a table, olive branch above
  const cx = x + Math.round(60 * s);
  // olive branch
  line(cx - 34, y + 8, cx + 34, y + 8, Math.max(2, Math.round(3 * s)), GREEN);
  for (const [lx, ly] of [[-26, 2], [-10, -4], [8, -4], [24, 2]] as Array<[number, number]>) {
    poly([[cx + lx - 8, y + 10 + ly], [cx + lx + 8, y + 10 + ly], [cx + lx, y + 22 + ly]], GREEN);
  }
  // left figure
  fillCircle(cx - 38, y + 34, Math.round(13 * s), SKIN);
  poly([[cx - 56, y + 92], [cx - 20, y + 92], [cx - 28, y + 50], [cx - 48, y + 50]], NAVY);
  // right figure
  fillCircle(cx + 38, y + 34, Math.round(13 * s), SKIN);
  poly([[cx + 20, y + 92], [cx + 56, y + 92], [cx + 48, y + 50], [cx + 28, y + 50]], TEAL);
  // table + clasped hands
  fillRect(cx - 52, y + 92, 104, Math.max(4, Math.round(6 * s)), GOLD);
  fillCircle(cx, y + 84, Math.round(9 * s), SKIN);
}
function iconTrophy(x: number, y: number, s: number): void {
  const cx = x + Math.round(60 * s);
  // tennis ball behind the cup
  fillCircle(cx + 34, y + 22, Math.round(20 * s), BALL);
  ring(cx + 34, y + 22, Math.round(13 * s), Math.max(2, Math.round(3 * s)), WHITE);
  // cup
  poly([[cx - 34, y + 14], [cx + 34, y + 14], [cx + 24, y + 56], [cx - 24, y + 56]], GOLD);
  fillRect(cx - 34, y + 14, 68, Math.max(3, Math.round(5 * s)), YELLOW);
  line(cx - 34, y + 22, cx - 48, y + 40, Math.max(3, Math.round(5 * s)), GOLD);
  line(cx + 34, y + 22, cx + 48, y + 40, Math.max(3, Math.round(5 * s)), GOLD);
  fillRect(cx - 5, y + 56, 10, 18, GOLD);
  fillRect(cx - 22, y + 74, 44, Math.max(4, Math.round(7 * s)), GOLD);
}
function iconShield(x: number, y: number, s: number): void {
  const cx = x + Math.round(60 * s);
  // virus dots
  for (const [dx, dy, r] of [[-46, 8, 5], [46, 14, 6], [-40, 66, 5], [44, 62, 5], [0, -6, 4]] as Array<[number, number, number]>) {
    fillCircle(cx + dx, y + dy, r, RED);
  }
  // shield
  poly(
    [
      [cx - 34, y + 14], [cx + 34, y + 14], [cx + 34, y + 52],
      [cx, y + 88], [cx - 34, y + 52],
    ],
    TEAL,
  );
  // white cross
  fillRect(cx - 5, y + 28, 10, 34, WHITE);
  fillRect(cx - 17, y + 36, 34, 10, WHITE);
}

// ---------- page ----------
function card(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, CREAM);
  fillRect(x, y, w, 3, RED);
  fillRect(x, y, 3, h, NAVY);
  fillRect(x + w - 3, y, 3, h, NAVY);
  fillRect(x, y + h - 3, w, 3, NAVY);
}

function drawPage(): void {
  fillRect(0, 0, W, H, PAPER);

  // ---- masthead ----
  fillRect(0, 0, W, 170, NAVY);
  fillRect(0, 170, W, 4, GOLD);
  drawTextCentered(W / 2, 22, "29 NOVEMBER 2026", 4, WHITE);
  drawTextCentered(W / 2, 62, "THE WORLD IN ONE DAY", 6, WHITE);
  fillRect(212, 124, 600, 2, GOLD);
  drawTextCentered(W / 2, 138, "SUNDAY - FIVE STORIES FROM AROUND THE WORLD", 2, [200, 210, 225]);

  // ---- row 1: Spain (lead) + Taiwan ----
  const r1y = 190, r1h = 300;
  card(24, r1y, 636, r1h);
  card(676, r1y, 324, r1h);

  // Spain
  drawText(48, r1y + 22, "SNAP ELECTION", 2, RED);
  const spSc = fitScale("SPAIN VOTES", 380, 6);
  drawText(48, r1y + 48, "SPAIN VOTES", spSc, NAVY);
  iconBallotBox(48, r1y + 106, 1.0, NAVY);
  drawPara(
    204, r1y + 118,
    "38.7 million voters choose all 350 seats in Congress today. Polls put the PP ahead; Vox could enter the cabinet for the first time.",
    432, 2, 19, INK,
  );
  drawText(48, r1y + 262, "POLLS OPEN 09:00-20:00 CET", 2, GREY);

  // Taiwan
  drawText(700, r1y + 22, "LOCAL ELECTIONS", 2, RED);
  const twSc = fitScale("TAIWAN DECIDES", 276, 4);
  drawText(700, r1y + 48, "TAIWAN DECIDES", twSc, NAVY);
  iconTally(700, r1y + 104, 276);
  drawPara(
    700, r1y + 214,
    "KMT takes 11 of 22 mayor and county posts; DPP 10, one independent.",
    276, 2, 19, INK,
  );

  // ---- row 2: three cards ----
  const r2y = 506, r2h = 312, cw = 312;
  const xs = [24, 356, 688];
  const cards: Array<{
    kicker: string; head: string; body: string;
    icon: (x: number, y: number) => void;
  }> = [
    {
      kicker: "ISRAEL", head: "UNITY TALKS",
      body: "Netanyahu offers rival Eisenkot the first turn as PM. They meet in Herzliya this morning.",
      icon: (x, y) => iconHandshake(x, y, 1),
    },
    {
      kicker: "TENNIS - BOLOGNA", head: "DAVIS CUP FINAL",
      body: "Italy v Spain today, 15:00. Alcaraz leads Spain's bid for a first title since 2019.",
      icon: (x, y) => iconTrophy(x, y, 1),
    },
    {
      kicker: "HEALTH - ASIA", head: "MEASLES WARNING",
      body: "WHO: South-East Asia holds 47% of world measles cases - 4.6m in 2025. 1.1m infants missed a first dose.",
      icon: (x, y) => iconShield(x, y, 1),
    },
  ];
  for (let i = 0; i < 3; i++) {
    const x = xs[i];
    card(x, r2y, cw, r2h);
    const c = cards[i];
    drawText(x + 24, r2y + 20, c.kicker, 2, RED);
    const hsc = fitScale(c.head, cw - 48, 4);
    drawText(x + 24, r2y + 46, c.head, hsc, NAVY);
    c.icon(x + (cw - 120) / 2, r2y + 92);
    drawPara(x + 24, r2y + 206, c.body, cw - 48, 2, 19, INK);
  }

  // ---- footer ----
  const fy = 834;
  fillRect(24, fy, 976, 2, NAVY);
  drawTextCentered(W / 2, fy + 18, "REPORTED ON SUNDAY 29 NOVEMBER 2026", 3, NAVY);
  drawTextCentered(
    W / 2, fy + 62,
    "SPAIN - TAIWAN - ISRAEL - ITALY - SOUTH-EAST ASIA",
    2, INK,
  );
  drawTextCentered(
    W / 2, fy + 92,
    "SOURCES: FOCUS TAIWAN - THE JERUSALEM POST - REUTERS - ANI - WHO",
    2, GREY,
  );
  drawTextCentered(W / 2, fy + 122, "FIVE STORIES - ONE DAY - ONE WORLD", 2, RED);
}

drawPage();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? ".";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), encodePNG());
