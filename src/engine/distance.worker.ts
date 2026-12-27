export interface DistanceRequest {
  id: number;
  /** RGBA pixels; only alpha is read. */
  pixels: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
  /** Source pixels per CSS px, a whole number. */
  scale: number;
}

export interface DistanceResponse {
  id: number;
  coverage: Uint8Array<ArrayBuffer>;
  /** Signed distance to the outline in CSS px, negative inside, one value per CSS px. */
  distance: Float32Array<ArrayBuffer>;
  width: number;
  height: number;
  /** Depth of the deepest point, which is half the widest stroke. */
  depth: number;
}

const FAR = 1e12;

/** Exact squared distance transform of one row or column (Felzenszwalb and Huttenlocher). */
function transformLine(
  grid: Float64Array,
  offset: number,
  stride: number,
  length: number,
  f: Float64Array,
  v: Uint32Array,
  z: Float64Array,
): void {
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  f[0] = grid[offset]!;
  for (let q = 1, k = 0; q < length; q++) {
    f[q] = grid[offset + q * stride]!;
    const q2 = q * q;
    let s: number;
    do {
      const r = v[k]!;
      s = (f[q]! - f[r]! + q2 - r * r) / (q - r) / 2;
    } while (s <= z[k]! && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  for (let q = 0, k = 0; q < length; q++) {
    while (z[k + 1]! < q) k++;
    const r = v[k]!;
    grid[offset + q * stride] = f[r]! + (q - r) * (q - r);
  }
}

function transform(grid: Float64Array, width: number, height: number): void {
  const longest = Math.max(width, height);
  const f = new Float64Array(longest);
  const v = new Uint32Array(longest);
  const z = new Float64Array(longest + 1);
  for (let x = 0; x < width; x++) transformLine(grid, x, width, height, f, v, z);
  for (let y = 0; y < height; y++) transformLine(grid, y * width, 1, width, f, v, z);
}

function solve({ id, pixels, width, height, scale }: DistanceRequest): DistanceResponse {
  const coverage = new Uint8Array(width * height);
  for (let i = 0; i < coverage.length; i++) coverage[i] = pixels[i * 4 + 3]!;

  const w = Math.floor(width / scale);
  const h = Math.floor(height / scale);
  const outer = new Float64Array(w * h);
  const inner = new Float64Array(w * h);
  const area = scale * scale * 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) sum += coverage[(y * scale + sy) * width + x * scale + sx]!;
      }
      const a = sum / area;
      const i = y * w + x;
      const d = 0.5 - a;
      // A partly covered pixel is that far from the outline, which keeps the result smooth.
      outer[i] = a === 1 ? 0 : a === 0 ? FAR : Math.max(0, d) ** 2;
      inner[i] = a === 1 ? FAR : a === 0 ? 0 : Math.max(0, -d) ** 2;
    }
  }
  transform(outer, w, h);
  transform(inner, w, h);

  const distance = new Float32Array(w * h);
  let depth = 1;
  for (let i = 0; i < distance.length; i++) {
    const d = Math.sqrt(outer[i]!) - Math.sqrt(inner[i]!);
    distance[i] = Math.min(d, 4000);
    if (-d > depth && -d < 4000) depth = -d;
  }
  return { id, coverage, distance, width: w, height: h, depth };
}

addEventListener('message', (event: MessageEvent<DistanceRequest>) => {
  const result = solve(event.data);
  postMessage(result, { transfer: [result.coverage.buffer, result.distance.buffer] });
});
