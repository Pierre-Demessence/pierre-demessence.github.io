import type { Ground, State } from './state';

import { drift, fallTime, G, JUMP, REACH, RUN } from './physics';
import { clamp, top } from './state';

export interface Step {
  b: Ground;
  cost: number;
  /** How close he must be before he jumps. */
  far: number;
  kind: 'drop' | 'jump' | 'walk';
  to: number;
}

/** Where he aims on a ground: as near as he can to `x`, without standing on its very edge. */
export function aim(b: Ground, x: number, width: number): number {
  const m = Math.min(b.w / 2, width * 0.3);
  return clamp(x, b.x + m, b.x + b.w - m);
}

/** One step from ground `a`, at `x`, to ground `b`: on foot, with a jump, or dropping down. */
export function reach(a: Ground, x: number, b: Ground, width: number): null | Step {
  const to = aim(b, x, width);
  const from = clamp(to, a.x, a.x + a.w);
  const gap = Math.abs(to - from);
  const rise = top(a) - top(b);
  const walk = Math.abs(from - x) / RUN;
  if (Math.abs(rise) < 14 && gap < width * 0.55)
    return { kind: 'walk', b, to, far: 0, cost: walk + gap / RUN };
  if (rise > REACH)
    return null;
  const drop = rise < -14 ? fallTime(-rise) : 0;
  if (drop && gap < drift(drop) * 0.9)
    return { kind: 'drop', b, to, far: 0, cost: walk + drop + 0.08 };
  const air = (JUMP + Math.sqrt(JUMP ** 2 - 2 * G * rise)) / G;
  const far = RUN * air * 0.75;
  return gap < far ? { kind: 'jump', b, to, far, cost: walk + air + 0.12 } : null;
}

/** The first step of the quickest way from where he stands to `goal`, or null. */
export function route({ grounds, me }: Pick<State, 'grounds' | 'me'>, goal: Ground): null | Step {
  if (!me.on)
    return null;
  const best = new Map<Ground, { closed: boolean; cost: number; first: null | Step; x: number }>([[me.on, { closed: false, cost: 0, x: me.x, first: null }]]);
  const open = new Set([me.on]);
  while (open.size) {
    let a: Ground | null = null;
    for (const g of open) {
      if (!a || best.get(g)!.cost < best.get(a)!.cost)
        a = g;
    }
    open.delete(a!);
    const at = best.get(a!)!;
    at.closed = true;
    if (a === goal)
      return at.first;
    for (const b of grounds) {
      if (b === a || b.sand > 0 || b.hidden || b.y < 0 || best.get(b)?.closed)
        continue;
      const step = reach(a!, at.x, b, me.w);
      if (!step)
        continue;
      const cost = at.cost + step.cost;
      if (cost < (best.get(b)?.cost ?? Infinity)) {
        best.set(b, { closed: false, cost, x: step.to, first: at.first ?? step });
        open.add(b);
      }
    }
  }
  return null;
}
