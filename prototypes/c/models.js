// Voxel miniatures. Materials: 255 matte, 200 bright light, 160 soft light, 100 glossy.
export const N = 64;
export const H = 96;

const MATTE = 255, LIGHT = 200, SOFT = 160, GLOSS = 100;

const hash = (x, y, z) => {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const u = smooth(x - X), v = smooth(y - Y), w = smooth(z - Z);
  const h = (a, b, c) => hash(X + a, Y + b, Z + c);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v),
    mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15;
const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];

class Model {
  cells = new Map();
  set(x, y, z, color, material = MATTE, vary = 0.07) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (x < 0 || z < 0 || y < 0 || x >= N || z >= N || y >= H) return;
    const k = 1 + (hash(x, y, z) - 0.5) * 2 * (material === MATTE ? vary : 0);
    const [r, g, b] = typeof color === 'number' ? rgb(color) : color;
    this.cells.set(x + z * N + y * N * N, { x, y, z, c: [r * k, g * k, b * k].map(v => Math.max(0, Math.min(255, v))), m: material });
  }
  box(x0, y0, z0, w, h, d, color, material, vary) {
    for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++)
      this.set(x0 + x, y0 + y, z0 + z, typeof color === 'function' ? color(x, y, z) : color, material, vary);
  }
  clear(x0, y0, z0, w, h, d) {
    for (let y = y0; y < y0 + h; y++) for (let z = z0; z < z0 + d; z++) for (let x = x0; x < x0 + w; x++)
      this.cells.delete(x + z * N + y * N * N);
  }
  ball(cx, cy, cz, r, color, material, vary) {
    for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++)
      if (x * x + y * y + z * z <= r * r + 0.5) this.set(cx + x, cy + y, cz + z, color, material, vary);
  }
  get list() { return [...this.cells.values()]; }
}

function room() {
  const m = new Model();
  const a = 9, s = 46;
  m.box(a - 1, 0, a - 1, s + 2, 2, s + 2, 0xf3ede2, MATTE, 0.02);
  m.box(a, 2, a, s, 1, s, (x, _, z) => (Math.floor(x / 5) % 2 ? 0xb9773f : 0xc6854b) && rgb([0xb9773f, 0xc78a52, 0xad6c38][(Math.floor(x / 5) + Math.floor((z + x * 7) / 17)) % 3]));
  // Two walls at the back.
  m.box(a - 1, 2, a - 1, s + 2, 34, 2, 0x2f6f73, MATTE, 0.03);
  m.box(a - 1, 2, a - 1, 2, 34, s + 2, 0x2a6468, MATTE, 0.03);
  m.box(a + 1, 3, a + 1, s, 2, 1, 0xf3ede2, MATTE, 0.02);
  m.box(a + 1, 3, a + 1, 1, 2, s, 0xf3ede2, MATTE, 0.02);
  // Window on the left wall.
  m.box(a - 1, 15, a + 22, 3, 16, 16, 0xf3ede2, MATTE, 0.02);
  m.clear(a - 1, 16, a + 23, 3, 14, 14);
  m.box(a - 1, 16, a + 23, 1, 14, 14, (_, y) => [255, 178 + y * 3, 120 + y * 7], SOFT);
  m.box(a, 22, a + 23, 1, 1, 14, 0xf3ede2);
  m.box(a, 16, a + 30, 1, 14, 1, 0xf3ede2);
  // Rug.
  for (let z = -11; z <= 11; z++) for (let x = -11; x <= 11; x++) {
    const r = Math.hypot(x, z);
    if (r < 11.4) m.set(a + 27 + x, 3, a + 29 + z, r > 9.6 ? 0xf6d9a8 : r > 6.5 ? 0xe2603c : r > 5.4 ? 0xf6d9a8 : 0xd9512f, MATTE, 0.12);
  }
  // Desk.
  m.box(a + 9, 14, a + 2, 30, 2, 13, 0xe9c796, MATTE, 0.04);
  for (const [x, z] of [[10, 3], [36, 3], [10, 13], [36, 13]]) m.box(a + x, 3, a + z, 2, 11, 1, 0x3a2a22);
  m.box(a + 28, 5, a + 3, 9, 9, 11, 0xf3ede2, MATTE, 0.02);
  m.box(a + 31, 7, a + 14, 3, 1, 1, 0x3a2a22); m.box(a + 31, 11, a + 14, 3, 1, 1, 0x3a2a22);
  // Screen with lines of code.
  m.box(a + 14, 18, a + 5, 18, 12, 1, 0x1b1b22, MATTE, 0.02);
  m.box(a + 21, 16, a + 5, 4, 2, 1, 0x1b1b22); m.box(a + 19, 16, a + 4, 8, 1, 4, 0x1b1b22);
  const code = ['22221111000000', '..333.1111100.', '..33311..2222.', '....11144444..', '....3333.111..', '..222.........', '22............', '3333.111144...', '..11112222....', '..444.........'];
  const ink = { 1: 0x9fe8ff, 2: 0xff8fa3, 3: 0xffd67a, 4: 0x9dffb0, 0: 0x7f8cff };
  code.forEach((row, y) => [...row.padEnd(16, '.')].forEach((c, x) => m.set(a + 15 + x, 28 - y, a + 6, c === '.' ? 0x14304a : ink[c], SOFT)));
  m.box(a + 17, 16, a + 10, 11, 1, 3, 0xf3ede2); m.box(a + 18, 17, a + 11, 9, 1, 1, 0xd9512f);
  m.box(a + 30, 16, a + 11, 2, 1, 2, 0xf3ede2);
  m.box(a + 34, 16, a + 10, 2, 3, 2, 0xe2603c); // Mug.
  // Lamp.
  m.box(a + 34, 16, a + 4, 3, 1, 3, 0x1b1b22); m.box(a + 35, 17, a + 5, 1, 8, 1, 0x1b1b22);
  m.box(a + 33, 25, a + 3, 5, 3, 5, 0xffc36b, LIGHT);
  // Chair.
  m.box(a + 18, 9, a + 18, 9, 2, 8, 0xf2b134); m.box(a + 18, 11, a + 25, 9, 11, 2, 0xf2b134);
  m.box(a + 22, 4, a + 21, 1, 5, 1, 0x1b1b22); m.box(a + 19, 4, a + 21, 7, 1, 1, 0x1b1b22); m.box(a + 22, 4, a + 18, 1, 1, 7, 0x1b1b22);
  // Shelf and books.
  for (const [y, w] of [[34 - 6, 24], [34 + -14, 0]]) if (w) m.box(a + 14, y + 4, a + 1, w, 1, 5, 0xe9c796);
  let x = a + 15;
  const covers = [0xe2603c, 0xf6d9a8, 0xf2b134, 0x7fb7a3, 0xf3ede2, 0xd9512f, 0x8fa8d6];
  for (let i = 0; x < a + 33; i++) { const w = 1 + (i % 3 === 0), h = 3 + Math.floor(hash(i, 3, 1) * 3); m.box(x, 33, a + 2, w, h - 1, 3, covers[i % 7]); x += w; }
  // Plant.
  m.box(a + 40, 3, a + 4, 5, 5, 5, 0xf3ede2, MATTE, 0.03);
  for (let i = 0; i < 190; i++) {
    const t = hash(i, 1, 9) * 6.28, r = hash(i, 2, 9) ** 0.6 * 6, y = 9 + hash(i, 3, 9) * 14;
    const k = 1 - Math.abs(y - 15) / 12;
    m.set(a + 41.5 + Math.cos(t) * r * k * 0.8, y, a + 6.5 + Math.sin(t) * r * k, hash(i, 4, 9) > 0.5 ? 0x3f8f4e : 0x67b25a, MATTE, 0.15);
  }
  // Cat on the rug.
  m.box(a + 30, 4, a + 30, 4, 3, 8, 0x2a2730); m.box(a + 30, 5, a + 36, 4, 4, 4, 0x2a2730);
  m.set(a + 30, 9, a + 37, 0x2a2730); m.set(a + 33, 9, a + 37, 0x2a2730);
  m.set(a + 31, 7, a + 40, 0xffd23f, SOFT); m.set(a + 33, 7, a + 40, 0xffd23f, SOFT);
  m.box(a + 34, 4, a + 28, 4, 1, 1, 0x2a2730); m.box(a + 37, 4, a + 29, 1, 1, 3, 0x2a2730);
  return m;
}

function universe() {
  const m = new Model();
  const c = 31.5, cy = 30;
  const tilt = 0.42;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const dx = x - c, dz = z - c, r = Math.hypot(dx, dz);
    if (r < 12.5 || r > 30) continue;
    const a = Math.atan2(dz, dx);
    const band = noise(r * 0.9, 5, 5) * 0.6 + noise(Math.cos(a) * 3 + r * 0.25, Math.sin(a) * 3, 2) * 0.6;
    const edge = (r - 12.5) / 17.5;
    if (band < 0.32 + edge * 0.42) continue;
    const y = cy + dx * tilt * 0.55 + dz * tilt * 0.35;
    const hot = Math.max(0, 1 - edge * 1.5);
    const color = edge < 0.6 ? [255, mix(70, 215, hot), mix(60, 150, hot * hot)] : [mix(255, 110, (edge - 0.6) * 2.5), mix(70, 60, edge), mix(80, 220, (edge - 0.6) * 2.5)];
    m.set(x, y, z, color, edge < 0.22 ? LIGHT : edge < 0.8 ? SOFT : MATTE);
  }
  m.ball(31, 30, 31, 8, 0x010102, MATTE);
  m.ball(8, 41, 47, 3, 0x7fd0e8); m.ball(54, 14, 13, 4, 0xf0a060, MATTE, 0.15);
  m.ball(14, 50, 12, 2, 0xf4eee3);
  for (let i = 0; i < 60; i++) { const t = i / 60 * 6.28; m.set(54 + Math.cos(t) * 7, 14 + Math.cos(t) * 2, 13 + Math.sin(t) * 7, 0xf6d9a8); }
  return m;
}

function sand() {
  const m = new Model();
  const a = 10, s = 44;
  const layers = [0x7c3b2a, 0xb5532f, 0xdb8a3c, 0xf0bd62, 0xf8dc9a];
  for (let z = 0; z < s; z++) for (let x = 0; x < s; x++) {
    const top = 17 + fbm(x * 0.07, 3, z * 0.07) * 14 + 7 * Math.exp(-((x - 27) ** 2 + (z - 16) ** 2) / 60);
    const lake = Math.hypot(x - 12, (z - 33) * 0.9) < 9.5 + noise(x * 0.3, 1, z * 0.3) * 2;
    for (let y = 0; y < (lake ? 17 : top); y++) {
      const wave = y + fbm(x * 0.09, 9, z * 0.09) * 9;
      m.set(a + x, y, a + z, layers[Math.min(4, Math.floor(wave / 6.2))], MATTE, 0.1);
    }
    if (lake) for (let y = 17; y < 20; y++) m.set(a + x, y, a + z, y === 19 ? 0x35b8c9 : 0x1d8fae, GLOSS);
    // Lava pocket on the cut face.
    for (let y = 2; y < 12; y++) if (Math.hypot(x - 33, (y - 6) * 1.5, (z - 43) * 0.8) < 9) m.set(a + x, y, a + z, y > 8 ? 0xc85010 : 0xb02000, LIGHT);
  }
  // A stream of sand falling onto the hill.
  for (let y = 30; y < 58; y++) for (let i = 0; i < 4; i++) if (hash(i, y, 4) > 0.15) m.set(a + 26 + (i & 1) + (hash(i, y, 8) > 0.85), y, a + 15 + (i >> 1), 0xf8dc9a, MATTE, 0.1);
  m.box(a + 23, 58, a + 12, 8, 6, 8, 0x2b2a33); m.box(a + 25, 57, a + 14, 4, 1, 4, 0x2b2a33); m.box(a + 23, 61, a + 19, 8, 1, 1, 0xffd23f, SOFT);
  const cactus = (x, y, z, h) => {
    m.box(x, y, z, 3, h, 3, 0x3f8f4e, MATTE, 0.12); m.box(x + 3, y + h - 6, z + 1, 2, 1, 1, 0x3f8f4e); m.box(x + 4, y + h - 6, z + 1, 1, 4, 1, 0x4ba35a);
    m.box(x - 2, y + h - 8, z + 1, 2, 1, 1, 0x3f8f4e); m.box(x - 2, y + h - 8, z + 1, 1, 4, 1, 0x4ba35a); m.set(x + 1, y + h, z + 1, 0xff6f91);
  };
  cactus(a + 37, 22, a + 32, 13); cactus(a + 5, 23, a + 10, 9);
  return m;
}

function planet() {
  const m = new Model();
  const c = 31.5, cy = 30, R = 24;
  for (let y = 2; y < 60; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const dx = x - c, dy = y - cy, dz = z - c, r = Math.hypot(dx, dy, dz);
    if (r > R + 3) continue;
    const cut = dx > 0.5 && dz > 0.5 && dy > -0.5;
    if (cut) continue;
    const u = [dx / r * 1.7 + 4.2, dy / r * 1.7 + 7, dz / r * 1.7 + 1.5];
    const h = fbm(...u);
    const land = h > 0.52;
    const surface = R - 1.5 + (land ? Math.min(3.4, (h - 0.52) * 24) : 0);
    if (r > surface) continue;
    if (r < 7) m.set(x, y, z, 0xffe9a8, LIGHT);
    else if (r < 13) m.set(x, y, z, r < 10 ? 0xffa030 : 0xf2641f, SOFT);
    else if (r < 19.5) m.set(x, y, z, r < 16 ? 0xa5382a : 0x7c2f2a, MATTE, 0.12);
    else if (r < surface - 1.6 && r < R - 2.6) m.set(x, y, z, 0x5b3a30, MATTE, 0.12);
    else if (Math.abs(dy) / r > 0.86) m.set(x, y, z, 0xf7fbff, MATTE, 0.03);
    else if (!land) m.set(x, y, z, h > 0.48 ? 0x35b8c9 : 0x1c6fb0, GLOSS);
    else m.set(x, y, z, h < 0.545 ? 0xf0d28c : h < 0.62 ? 0x58a84f : h < 0.67 ? 0x3c7f42 : h < 0.7 ? 0x8b7a68 : 0xf7fbff, MATTE, 0.14);
  }
  for (let y = 0; y < 62; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const dx = x - c, dy = y - cy, dz = z - c, r = Math.hypot(dx, dy, dz);
    if (Math.abs(r - 28.2) > 0.9 || (dx > -3 && dz > -3 && dy > -4)) continue;
    if (fbm(dx * 0.11 + 9, dy * 0.2 + 3, dz * 0.11) > 0.6) m.set(x, y, z, 0xffffff, MATTE, 0.01);
  }
  return m;
}

// `back`: floor colour. `sky`: fill light. `key`: main light. Linear RGB.
export const scenes = [
  { model: room(), back: [0.86, 0.45, 0.27], sky: [0.50, 0.46, 0.50], key: [23, 18, 13.5] },
  { model: universe(), back: [0.055, 0.04, 0.17], sky: [0.15, 0.13, 0.34], key: [2.6, 2.6, 5] },
  { model: sand(), back: [0.93, 0.50, 0.13], sky: [0.46, 0.42, 0.40], key: [21, 17.5, 13] },
  { model: planet(), back: [0.10, 0.42, 0.44], sky: [0.40, 0.46, 0.50], key: [20, 19, 17] },
];

for (const scene of scenes) {
  scene.cells = scene.model.list.map(v => ({ ...v, order: v.y / 64 * 0.62 + hash(v.x, v.y, v.z + 77) * 0.38 }));
}
