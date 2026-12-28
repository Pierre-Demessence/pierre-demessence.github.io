import type { Controls, Ground, Perch, Script, State } from '../state';

import { find } from '../page';

/** What a trick adds to the world. The article that has the trick may be missing, and then so is the toy. */
export interface Toy {
  busy?: () => boolean;
  /** He is taken away in the middle of the trick. */
  cancel?: () => void;
  /** Over the page. */
  draw?: (c: CanvasRenderingContext2D) => void;
  fly?: (dt: number, controls: Controls) => boolean;
  landed?: (g: Ground, speed: number) => void;
  /** He goes to another part of the page. */
  leave?: (perch: Perch) => void;
  /** On the page: this scrolls with it. */
  place?: (dt: number) => void;
  /** The page was measured again. */
  read?: () => void;
  /** Between reading and playing. */
  reset?: () => void;
  script: (perch: Perch) => Script;
  step?: (dt: number) => void;
}

/** He is drawn for a page of this height, and the things he meets grow with him. */
export const scaleOf = ({ me }: State): number => me.h / 53;

/** The words of a project, from its title or from another part of it. */
export function wordsOf(s: State, trick: string, selector = 'h2'): Ground[] {
  const elements = new Set(find(`[data-trick="${trick}"] ${selector} .w`));
  return s.grounds.filter(({ element }) => element && elements.has(element));
}

/** Gives a canvas a size on the page, and the pixels for it. */
export function fit(canvas: HTMLCanvasElement, w: number, h: number): void {
  canvas.width = w * devicePixelRatio;
  canvas.height = h * devicePixelRatio;
  Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` });
}

export function puff(s: State, x: number, y: number, color: string): void {
  for (let i = 0; i < 10; i++) s.bits.push({ x, y: y - 14, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 380 - 60, life: 0.6, color, r: 6 });
}
