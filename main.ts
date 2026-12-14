// Loaf Achieved — a small kitchen robot, flour-dusted and proud,
// holding a drooping sourdough overhead on a tilted board.
// Pure standard-library renderer: own rasterizer + own PNG encoder.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname } from "node:path";

const W = 1024, H = 1024;
const px = new Uint8Array(W * H * 4);
type RGB = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: RGB, b: RGB, t: number): RGB =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// deterministic speckle rng so every render is identical
let seed = 20261215;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

function blend(x: number, y: number, c: RGB, a: number) {
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 4;
  px[i] = px[i] * (1 - a) + c[0] * a;
  px[i + 1] = px[i + 1] * (1 - a) + c[1] * a;
  px[i + 2] = px[i + 2] * (1 - a) + c[2] * a;
  px[i + 3] = 255;
}

// paint any signed-distance shape inside its bounding box, anti-aliased
function paint(x0: number, y0: number, x1: number, y1: number,
               sdf: (x: number, y: number) => number, c: RGB, alpha = 1) {
  const lo = Math.max(0, Math.floor(x0)), hi = Math.min(W - 1, Math.ceil(x1));
  const to = Math.max(0, Math.floor(y0)), bo = Math.min(H - 1, Math.ceil(y1));
  for (let y = to; y <= bo; y++)
    for (let x = lo; x <= hi; x++) {
      const cov = clamp(0.5 - sdf(x + 0.5, y + 0.5));
      if (cov > 0) blend(x, y, c, cov * alpha);
    }
}

const rot = (x: number, y: number, cx: number, cy: number, deg: number) => {
  const r = (-deg * Math.PI) / 180, dx = x - cx, dy = y - cy;
  return [cx + dx * Math.cos(r) - dy * Math.sin(r),
          cy + dx * Math.sin(r) + dy * Math.cos(r)] as const;
};

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB,
                 deg = 0, alpha = 1) {
  const m = Math.max(rx, ry) + 3;
  paint(cx - m, cy - m, cx + m, cy + m, (x, y) => {
    const [lx, ly] = rot(x, y, cx, cy, deg);
    const q = Math.hypot((lx - cx) / rx, (ly - cy) / ry);
    return (q - 1) * Math.min(rx, ry);
  }, c, alpha);
}

function rrect(cx: number, cy: number, w: number, h: number, r: number,
               c: RGB, deg = 0, alpha = 1) {
  const m = Math.hypot(w, h) / 2 + 3;
  paint(cx - m, cy - m, cx + m, cy + m, (x, y) => {
    const [lx, ly] = rot(x, y, cx, cy, deg);
    const dx = Math.abs(lx - cx) - (w / 2 - r);
    const dy = Math.abs(ly - cy) - (h / 2 - r);
    return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
           Math.min(Math.max(dx, dy), 0) - r;
  }, c, alpha);
}

function capsule(x1: number, y1: number, x2: number, y2: number,
                 width: number, c: RGB, alpha = 1) {
  const r = width / 2, vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy;
  paint(Math.min(x1, x2) - r - 2, Math.min(y1, y2) - r - 2,
        Math.max(x1, x2) + r + 2, Math.max(y1, y2) + r + 2, (x, y) => {
    const t = clamp(((x - x1) * vx + (y - y1) * vy) / len2);
    return Math.hypot(x - (x1 + vx * t), y - (y1 + vy * t)) - r;
  }, c, alpha);
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number,
             width: number, c: RGB, alpha = 1) {
  const steps = 28;
  for (let i = 0; i < steps; i++) {
    const t0 = a0 + ((a1 - a0) * i) / steps, t1 = a0 + ((a1 - a0) * (i + 1)) / steps;
    capsule(cx + r * Math.cos(t0), cy + r * Math.sin(t0),
            cx + r * Math.cos(t1), cy + r * Math.sin(t1), width, c, alpha);
  }
}

// palette — warm kitchen, teal enamel against cream and amber
const INK: RGB = [74, 42, 28], CREAM: RGB = [250, 238, 214];
const TEAL: RGB = [62, 128, 122], TEAL_D: RGB = [40, 92, 90];
const COPPER: RGB = [196, 116, 64], APRON: RGB = [252, 246, 230];
const FLOUR: RGB = [255, 252, 244], CRUST: RGB = [196, 116, 52];
const CRUST_D: RGB = [146, 76, 34], CRUMB: RGB = [246, 220, 170];

// ---- background: warm wall, window glow, floor boards (uncluttered)
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const t = y / H;
    let c = mix([248, 205, 150], [214, 138, 92], t);
    const glow = Math.max(0, 1 - Math.hypot(x - 190, y - 210) / 620);
    c = mix(c, [255, 232, 180], glow * 0.55);
    if (y > 800) c = mix([168, 102, 62], [122, 68, 40], (y - 800) / 224);
    blend(x, y, c, 1);
  }
rrect(196, 252, 252, 330, 26, [255, 236, 186], 0, 0.85);      // window light
rrect(196, 252, 252, 330, 26, INK, 0, 0.0);
capsule(196, 92, 196, 412, 14, [150, 88, 54], 0.8);
capsule(74, 252, 318, 252, 14, [150, 88, 54], 0.8);
rrect(196, 252, 272, 350, 30, [150, 88, 54], 0, 0.18);
for (let i = 0; i < 5; i++)                                     // floor seams
  capsule(0, 848 + i * 44, W, 836 + i * 44, 5, [96, 54, 32], 0.35);
ellipse(500, 930, 360, 52, [90, 48, 28], 0, 0.35);              // ground shadow

// two quiet jars high on the right wall, no shelf line through the loaf
rrect(896, 150, 54, 78, 14, [236, 196, 150], 0, 0.55);
rrect(962, 138, 48, 102, 14, [222, 172, 124], 0, 0.5);
capsule(856, 196, 992, 196, 12, [150, 88, 54], 0.55);

// ---- tipped flour sack, bottom right: the opponent it just beat
ellipse(838, 884, 176, 44, FLOUR, -4, 0.95);                    // spill
ellipse(760, 902, 110, 30, FLOUR, 3, 0.9);
rrect(856, 806, 238, 168, 52, INK, 24);
rrect(856, 806, 224, 154, 48, [226, 196, 152], 24);
rrect(856, 772, 200, 96, 40, [240, 216, 176], 24);
ellipse(762, 858, 62, 40, [250, 240, 218], 24);                 // open mouth
ellipse(762, 858, 44, 26, FLOUR, 24);
for (let i = 0; i < 4; i++)                                     // wheat mark
  capsule(846 + i * 4, 852 - i * 20, 878 + i * 10, 824 - i * 20, 7, COPPER, 0.75);
capsule(856, 876, 856, 776, 7, COPPER, 0.75);

// ---- robot body: enamel torso, apron, stubby feet
ellipse(430, 922, 86, 30, INK); ellipse(596, 922, 86, 30, INK); // feet shadow rim
ellipse(430, 914, 80, 28, TEAL_D); ellipse(596, 914, 80, 28, TEAL_D);
rrect(512, 716, 356, 392, 96, INK);
rrect(512, 716, 340, 376, 90, TEAL);
rrect(512, 660, 340, 150, 70, mix(TEAL, CREAM, 0.25), 0, 0.55); // chest light
rrect(512, 748, 252, 322, 56, APRON);                           // apron
capsule(430, 566, 486, 640, 26, APRON);                         // straps
capsule(594, 566, 538, 640, 26, APRON);
rrect(512, 640, 252, 34, 16, mix(APRON, COPPER, 0.25));         // apron band
rrect(512, 812, 132, 92, 22, mix(APRON, INK, 0.12));            // pocket
capsule(452, 776, 572, 776, 7, mix(APRON, INK, 0.3), 0.8);
ellipse(512, 606, 26, 26, COPPER);                              // chest button
ellipse(512, 606, 13, 13, [255, 196, 96]);

// ---- arms raised overhead, straining under the board
capsule(356, 640, 262, 470, 74, INK); capsule(356, 640, 262, 470, 60, TEAL);
capsule(262, 470, 292, 292, 66, INK); capsule(262, 470, 292, 292, 52, TEAL);
capsule(668, 640, 762, 470, 74, INK); capsule(668, 640, 762, 470, 60, TEAL);
capsule(762, 470, 732, 292, 66, INK); capsule(762, 470, 732, 292, 52, TEAL);
ellipse(262, 470, 40, 40, COPPER); ellipse(762, 470, 40, 40, COPPER); // elbows
ellipse(292, 288, 48, 38, INK); ellipse(732, 288, 48, 38, INK);       // hands
ellipse(292, 284, 42, 32, CREAM); ellipse(732, 284, 42, 32, CREAM);
capsule(272, 276, 272, 252, 13, CREAM); capsule(298, 272, 298, 248, 13, CREAM);
capsule(712, 272, 712, 248, 13, CREAM); capsule(738, 276, 738, 252, 13, CREAM);

// ---- head: big cream dome, copper ears, bent antenna
capsule(512, 330, 560, 252, 16, COPPER);
ellipse(566, 244, 24, 24, [255, 196, 96]);
ellipse(566, 244, 44, 44, [255, 214, 130], 0, 0.3);
ellipse(322, 452, 44, 66, INK); ellipse(702, 452, 44, 66, INK);
ellipse(322, 452, 34, 54, COPPER); ellipse(702, 452, 34, 54, COPPER);
rrect(512, 452, 396, 330, 130, INK);
rrect(512, 452, 380, 314, 122, CREAM);
rrect(512, 392, 380, 180, 90, mix(CREAM, [255, 255, 255], 0.5), 0, 0.6);
// flour dusting across the face — it lost a round to the sack
ellipse(404, 372, 96, 44, FLOUR, -14, 0.85);
ellipse(618, 548, 110, 52, FLOUR, 10, 0.8);
ellipse(512, 596, 150, 40, FLOUR, 0, 0.55);

// eyes: left squeezed shut in effort, right glowing and squinting proud
arc(428, 452, 44, Math.PI * 1.08, Math.PI * 1.92, 17, INK);
ellipse(596, 452, 86, 86, [255, 190, 80], 0, 0.35);             // glow halo
ellipse(596, 452, 52, 52, INK);
ellipse(596, 452, 44, 44, [255, 176, 64]);                       // amber iris
ellipse(596, 458, 20, 24, INK);                                  // pupil
ellipse(582, 436, 11, 11, [255, 248, 220]);                      // sparkle
rrect(596, 414, 118, 52, 24, CREAM, -7);                         // heavy proud lid
capsule(540, 436, 652, 420, 13, INK);                            // lid line
capsule(538, 398, 648, 382, 15, INK, 0.85);                      // raised brow
capsule(386, 404, 470, 392, 14, INK, 0.7);

// surprise detail: a flour handprint slapped on its own cheek
ellipse(402, 532, 34, 40, FLOUR, -18, 0.96);
for (let i = 0; i < 4; i++)
  capsule(376 + i * 17, 508, 368 + i * 19, 466 - (i % 2) * 8, 15, FLOUR, 0.96);
capsule(432, 540, 462, 516, 15, FLOUR, 0.96);                    // thumb

// mouth: small, lopsided, absolutely certain it meant to do that
arc(512, 516, 52, Math.PI * 0.18, Math.PI * 0.72, 15, INK);
ellipse(640, 524, 34, 20, [244, 158, 110], 0, 0.55);             // warm cheek
ellipse(384, 524, 30, 18, [244, 158, 110], 0, 0.4);

// ---- board + drooping sourdough overhead, tilted like it might slide
rrect(512, 266, 648, 54, 24, INK, -7);
rrect(512, 266, 634, 42, 20, [186, 124, 72], -7);
capsule(216, 306, 816, 234, 6, [140, 88, 48], 0.7);
ellipse(500, 168, 272, 126, INK, -9);                            // loaf rim
ellipse(500, 168, 258, 114, CRUST, -9);
ellipse(738, 226, 96, 76, INK, 20);                              // drooping lobe
ellipse(738, 226, 84, 64, CRUST, 20);
ellipse(724, 204, 62, 42, mix(CRUST, CRUMB, 0.35), 20, 0.8);
ellipse(458, 124, 210, 72, mix(CRUST, CRUMB, 0.45), -9, 0.85);   // lit crown
ellipse(500, 92, 168, 42, FLOUR, -9, 0.75);                      // flour on top
for (let i = 0; i < 3; i++) {                                    // score slashes
  const sx = 380 + i * 118, sy = 168 - i * 16;
  capsule(sx - 38, sy + 20, sx + 38, sy - 22, 20, CRUMB, 0.95);
  capsule(sx - 38, sy + 20, sx + 38, sy - 22, 8, mix(CRUMB, FLOUR, 0.6));
}
ellipse(292, 210, 70, 44, mix(CRUST, CRUST_D, 0.4), -16, 0.8);   // baked shadow

// falling crumbs with motion streaks — timing you can see
for (const [cx, cy, s] of [[806, 356, 13], [846, 430, 10], [782, 470, 8],
                           [228, 392, 9], [196, 462, 7]] as const) {
  capsule(cx, cy - 58, cx + 6, cy - 22, 6, [255, 240, 210], 0.75);
  ellipse(cx, cy, s, s * 0.8, CRUST_D);
  ellipse(cx - s * 0.3, cy - s * 0.3, s * 0.45, s * 0.35, CRUMB);
}

// flour speckles on apron, arms and air
for (let i = 0; i < 260; i++) {
  const onApron = i < 150;
  const x = onApron ? 400 + rnd() * 224 : 180 + rnd() * 680;
  const y = onApron ? 620 + rnd() * 290 : 120 + rnd() * 760;
  ellipse(x, y, 2 + rnd() * 6, 2 + rnd() * 4, FLOUR, rnd() * 180,
          onApron ? 0.75 : 0.4);
}

// warm light wash + gentle vignette to finish
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - 512, y - 470) / 760;
    if (d > 0.72) blend(x, y, [70, 36, 20], clamp((d - 0.72) * 0.55));
  }

// ---- PNG encoder (zlib + CRC32, filter-none rows)
const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf: Buffer): number {
  let c = -1;
  for (const b of buf) c = (c >>> 8) ^ CRC_TABLE[(c ^ b) & 0xff];
  return (c ^ -1) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const out = (process.argv[2] ?? "output/entry.png").trim();
if (!out) throw new Error("output path must not be blank");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
// read-back verification: signature, IHDR dimensions, and the size gate
import { readFileSync, statSync } from "node:fs";
const back = readFileSync(out);
const signature = [137, 80, 78, 71, 13, 10, 26, 10];
if (!signature.every((b, i) => back[i] === b))
  throw new Error("read-back failed: bad PNG signature");
if (back.readUInt32BE(16) !== W || back.readUInt32BE(20) !== H)
  throw new Error(`read-back failed: expected ${W}x${H}`);
if (back.length !== png.length || statSync(out).size !== png.length)
  throw new Error("read-back failed: size mismatch after write");
if (png.length > 1024 * 1024) throw new Error("entry.png exceeds 1MiB gate");
console.log(`wrote ${out} ${W}x${H} ${png.length} bytes (verified)`);
