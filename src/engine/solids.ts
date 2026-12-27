import type { DistanceRequest, DistanceResponse } from './distance.worker';
import DistanceWorker from './distance.worker?worker';
import { createTexture } from './gl';

/** Room around a solid in which its distance is known, CSS px. Farther than this counts as this far. */
export const SOLID_REACH = 48;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Raster {
  /** Page area the textures cover, CSS px. */
  rect: Rect;
  distance: WebGLTexture;
  coverage: WebGLTexture;
  depth: number;
}

export interface Solid extends Raster {
  albedo: readonly [number, number, number];
  ambient: number;
  /** 1 shows the solid cut open, with a molten core. */
  core: number;
}

const materials = {
  stone: { albedo: [0.95, 0.92, 0.87], ambient: 0.13, core: 0 },
  planet: { albedo: [0.8, 0.66, 0.52], ambient: 0.1, core: 1 },
  hole: { albedo: [0.02, 0.02, 0.025], ambient: 0, core: 0 },
} as const;

export type Draw = (context: CanvasRenderingContext2D) => void;

/** Page position of an element, CSS px. */
export function pageRect(element: Element): Rect {
  const box = element.getBoundingClientRect();
  return { x: box.left + scrollX, y: box.top + scrollY, w: box.width, h: box.height };
}

/** Draws an element's text at the exact place the browser laid it out, glyph by glyph. */
function drawText(element: HTMLElement): Draw {
  return (context) => {
    const range = document.createRange();
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent) continue;
      const style = getComputedStyle(parent);
      const stretch = Number.parseFloat(style.fontStretch) <= 65 ? 'extra-condensed' : 'normal';
      context.font = `${style.fontWeight} ${stretch} ${style.fontSize} ${style.fontFamily}`;
      const ascent = context.measureText('H').fontBoundingBoxAscent;
      const text = node.nodeValue ?? '';
      for (let i = 0; i < text.length; i++) {
        if (text[i]!.trim() === '') continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const box = range.getClientRects()[0];
        if (!box) continue;
        const glyph = style.textTransform === 'uppercase' ? text[i]!.toUpperCase() : text[i]!;
        context.fillText(glyph, box.left + scrollX, box.top + scrollY + ascent);
      }
    }
  };
}

function drawBox(rect: Rect): Draw {
  return (context) => {
    context.beginPath();
    context.roundRect(rect.x, rect.y, rect.w, rect.h, Math.min(rect.h, rect.w) / 2);
    context.fill();
  };
}

/** A planet cut in half: a round core with mountains and basins on its rim. */
function drawPlanet(rect: Rect): Draw {
  return (context) => {
    const radius = Math.min(rect.w, rect.h) * 0.5;
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    context.beginPath();
    for (let i = 0; i <= 360; i++) {
      const a = (i / 180) * Math.PI;
      const land = Math.sin(a * 2 + 0.6) * 0.42 + Math.sin(a * 3 + 2.1) * 0.33;
      const ridges = Math.abs(Math.sin(a * 9 + 1.3)) * 0.16 + Math.abs(Math.sin(a * 23)) * 0.06;
      const r = radius * (0.74 + 0.24 * (land + ridges * (land > 0 ? 1 : 0.2)));
      context.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    context.closePath();
    context.fill();
  };
}

export class SolidBuilder {
  private readonly gl: WebGL2RenderingContext;
  private readonly worker = new DistanceWorker();
  private readonly canvas = document.createElement('canvas');
  private readonly waiting = new Map<number, (result: DistanceResponse) => void>();
  /** Rejects when the worker cannot run. */
  private readonly broken: Promise<never>;
  private readonly scale = Math.min(2, Math.max(1, Math.round(devicePixelRatio)));
  private nextId = 0;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.worker.addEventListener('message', (event: MessageEvent<DistanceResponse>) => {
      this.waiting.get(event.data.id)?.(event.data);
      this.waiting.delete(event.data.id);
    });
    this.broken = new Promise((_, reject) => {
      this.worker.addEventListener('error', () => reject(new Error('The distance worker failed')));
    });
    this.broken.catch(() => {});
  }

  async rasterize(area: Rect, draw: Draw): Promise<Raster> {
    const { gl } = this;
    const x = Math.floor(area.x);
    const y = Math.floor(area.y);
    const w = Math.ceil(area.x + area.w) - x;
    const h = Math.ceil(area.y + area.h) - y;
    const limit = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const scale = Math.max(w, h) * this.scale <= limit ? this.scale : 1;

    this.canvas.width = w * scale;
    this.canvas.height = h * scale;
    const context = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('No 2D canvas');
    context.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
    context.textBaseline = 'alphabetic';
    draw(context);

    const { data, width, height } = context.getImageData(0, 0, w * scale, h * scale);
    const id = this.nextId++;
    const answer = new Promise<DistanceResponse>((resolve) => {
      this.waiting.set(id, resolve);
      const request: DistanceRequest = { id, pixels: data, width, height, scale };
      this.worker.postMessage(request, [data.buffer]);
    });
    const result = await Promise.race([answer, this.broken]);

    const coverage = createTexture(gl, width, height, {
      internal: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR,
    }, result.coverage);
    const distance = createTexture(gl, result.width, result.height, {
      internal: gl.R16F, format: gl.RED, type: gl.FLOAT, filter: gl.LINEAR,
    }, result.distance);
    return { rect: { x, y, w, h }, distance, coverage, depth: result.depth };
  }

  async build(element: HTMLElement): Promise<Solid> {
    const kind = element.dataset.solid;
    const box = pageRect(element);
    const area = {
      x: box.x - SOLID_REACH,
      y: box.y - SOLID_REACH,
      w: box.w + SOLID_REACH * 2,
      h: box.h + SOLID_REACH * 2,
    };
    const draw = kind === 'box' || kind === 'hole' ? drawBox(box) : kind === 'planet' ? drawPlanet(box) : drawText(element);
    const raster = await this.rasterize(area, draw);
    return { ...raster, ...materials[kind === 'planet' || kind === 'hole' ? kind : 'stone'] };
  }

  free(raster: Raster): void {
    this.gl.deleteTexture(raster.distance);
    this.gl.deleteTexture(raster.coverage);
  }
}
