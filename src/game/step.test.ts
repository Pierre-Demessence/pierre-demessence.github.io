import { describe, expect, it } from 'vitest';

import type { Ground, State, Stop } from './state';

import { REACH, stand } from './physics';
import { begin, goTo, jump } from './pilot';
import { createGround, createState } from './state';
import { step } from './step';

const STEP = 1 / 120;

function world(...more: Ground[]): State {
  const s = createState();
  const floor = createGround('floor', -500, 1000, 1000, 6);
  s.grounds = [floor, ...more];
  s.edge = { left: -500, right: 500 };
  s.pageEnd = 1006;
  s.playing = true;
  Object.assign(s.me, { x: 0, y: 1000 });
  stand(s, floor, 0);
  return s;
}
const word = (): Ground => createGround('word', 100, 980, 60, 20, { size: 20, baseline: 1000 });
const stopOf = (g: Ground, x: number): Stop => ({ element: null, g, x, y: 18, r: 7, size: 20, state: 'free', from: { x: 0, y: 0 }, at: { x: 0, y: 0 }, k: 0 });

/** Runs the page's loop at a frame rate. It cuts each frame into steps. */
function run(s: State, seconds: number, fps = 60, each?: (t: number) => void): void {
  for (let t = 0; t < seconds; t += 1 / fps) {
    each?.(t);
    for (let dt = 1 / fps; dt > 1e-5; dt -= STEP) step(s, Math.min(dt, STEP));
  }
}

/** How high he goes when the key is held for this long. */
function heightOf(held: number, fps = 60): number {
  const s = world();
  let high = 0;
  s.keys.add('Space');
  s.me.buffer = 0.12;
  run(s, 1.6, fps, (t) => {
    if (t >= held)
      s.keys.delete('Space');
    high = Math.max(high, 1000 - s.me.y);
  });
  expect(s.me.on).toBe(s.grounds[0]);
  return high;
}

describe('the jump', () => {
  it.each([30, 60, 144, 240])('is as high for the player as for him at %i frames per second', (fps) => {
    const s = world();
    s.playing = false;
    let his = 0;
    begin(s, (function* () {
      yield jump(s);
    })());
    run(s, 1.6, 120, () => {
      his = Math.max(his, 1000 - s.me.y);
    });
    expect(Math.abs(heightOf(1, fps) - his)).toBeLessThan(his * 0.03);
    expect(heightOf(1, fps)).toBeGreaterThan(REACH);
  });

  it('is higher when the key is held longer', () => {
    const heights = [0.05, 0.12, 0.2, 0.3].map(held => heightOf(held));
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(heights[3] - heights[0]).toBeGreaterThan(100);
  });

  it('brings him back to the same line after a short press, under a line close above', () => {
    const s = world(createGround('rule', -500, 960, 1000, 1));
    s.keys.add('Space');
    s.me.buffer = 0.12;
    run(s, 1.2, 60, (t) => {
      if (t > 0.05)
        s.keys.delete('Space');
    });
    expect(s.me.on).toBe(s.grounds[0]);
  });
});

describe('the full stops', () => {
  it('are taken when he touches them, and all of them end the game', () => {
    const g = word();
    const s = world(g);
    let counted = 0;
    let won = 0;
    Object.assign(s.hooks, { counted: () => counted++, won: () => won++ });
    s.stops = [stopOf(g, 0), stopOf(g, 40)];
    run(s, 0.2);
    expect(s.stops.map(({ state }) => state)).toEqual(['free', 'free']);
    s.keys.add('ArrowRight');
    run(s, 0.6);
    expect(s.stops.map(({ state }) => state)).toEqual(['got', 'got']);
    expect(won).toBe(1);
    expect(counted).toBeGreaterThan(0);
  });

  it('are not taken while he moves by himself', () => {
    const g = word();
    const s = world(g);
    s.playing = false;
    s.stops = [stopOf(g, 20)];
    begin(s, (function* () {
      yield goTo(s, g);
    })());
    run(s, 2);
    expect(s.me.on).toBe(g);
    expect(s.stops[0].state).toBe('free');
  });
});
