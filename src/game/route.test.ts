import { describe, expect, it } from 'vitest';

import type { Ground, State } from './state';

import { PAGES, readFixture } from './fixtures/page';
import { REACH, stand } from './physics';
import { begin, goTo } from './pilot';
import { reach, route } from './route';
import { createGround, createState } from './state';
import { step } from './step';

const WIDTH = 42;
const at = (y: number, x = 0, w = 300): Ground => createGround('rule', x, y, w, 1);

function put(s: State, g: Ground, f = 0.5): void {
  Object.assign(s.me, { x: g.x + g.w * f, y: g.y, vx: 0, vy: 0 });
  stand(s, g, 0);
}

describe('one step', () => {
  it('walks along a line', () => {
    expect(reach(at(500), 150, at(500, 310), WIDTH)?.kind).toBe('walk');
    expect(reach(at(500), 150, at(500, 500), WIDTH)?.kind).toBe('jump');
  });
  it('jumps up to a line that his jump reaches, and not to a higher one', () => {
    expect(reach(at(500), 150, at(500 - REACH + 5), WIDTH)?.kind).toBe('jump');
    expect(reach(at(500), 150, at(500 - REACH - 5), WIDTH)).toBeNull();
  });
  it('drops to a line below, however far', () => {
    expect(reach(at(500), 150, at(2500), WIDTH)?.kind).toBe('drop');
  });
  it('does not jump over a gap that is too wide', () => {
    expect(reach(at(500), 290, at(500, 1500), WIDTH)).toBeNull();
  });
  it('does not drop to a line that is too far to the side', () => {
    expect(reach(at(500), 290, at(600, 1500), WIDTH)).toBeNull();
  });
});

describe('a drop to the side', () => {
  it.each([60, 120, 180, 300, 600])('from %i px up lands on every line that the route gives him', (height) => {
    const short: number[] = [];
    let tried = 0;
    for (let gap = 0; gap < 500; gap += 10) {
      const s = createState();
      const [high, low, floor] = [at(1000 - height), at(1000, 300 + gap, 400), createGround('floor', -500, 3000, 3000, 6)];
      Object.assign(s, { grounds: [high, low, floor], edge: { left: -500, right: 2500 }, pageEnd: 3006 });
      put(s, high);
      if (reach(high, 150, low, s.me.w)?.kind !== 'drop')
        continue;
      tried++;
      begin(s, (function* () {
        yield goTo(s, low);
      })());
      for (let t = 0; t < 4 && s.me.on !== low && s.me.on !== floor; t += 1 / 120) step(s, 1 / 120);
      if (s.me.on !== low)
        short.push(gap);
    }
    expect(tried).toBeGreaterThan(0);
    expect(short).toEqual([]);
  });
});

describe('the way to a place', () => {
  it('goes by the lines between', () => {
    const s = createState();
    const [floor, middle, high] = [at(900), at(700), at(500)];
    s.grounds = [high, floor, middle];
    put(s, floor);
    expect(route(s, high)?.b).toBe(middle);
  });
  it.each([['has fallen to pieces', { sand: 3 }], ['has not come up yet', { hidden: true }]])('does not use a word that %s', (_, change) => {
    const s = createState();
    const [floor, middle, high] = [at(900), at(700), at(500)];
    s.grounds = [high, floor, middle];
    Object.assign(middle, change);
    put(s, floor);
    expect(route(s, high)).toBeNull();
  });
  it('is the shortest one', () => {
    const s = createState();
    const [floor, high] = [at(900, 0, 1600), at(500, 0, 1600)];
    const [far, near] = [at(700, 1400, 100), at(700, 200, 100)];
    s.grounds = [far, near, high, floor];
    put(s, floor, 0.1);
    expect(route(s, high)?.b).toBe(near);
  });
});

describe.each(Object.keys(PAGES) as (keyof typeof PAGES)[])('the home page at %s', (size) => {
  it('has a way from every line to every title and to the button', () => {
    const s = readFixture(size);
    expect(s.perches[0].g.kind).toBe('button');
    expect(s.perches.length).toBeGreaterThan(1);
    const cut: string[] = [];
    for (const from of s.grounds) {
      put(s, from);
      for (const { g } of s.perches) {
        if (g !== from && !route(s, g))
          cut.push(`${from.kind} ${s.grounds.indexOf(from)} to ${s.grounds.indexOf(g)}`);
      }
    }
    expect(cut).toEqual([]);
  });

  it('lets him get there with the moves of the player', () => {
    const s = readFixture(size);
    const late: string[] = [];
    // The whole page both ways, then from each title to the next.
    const floor = s.grounds.find(({ kind }) => kind === 'floor')!;
    const stops = [floor, ...s.perches.map(({ g }) => g), floor];
    const trips = [...stops.slice(1).map((g, i) => [stops[i], g]), ...stops.slice(1).map((g, i) => [g, stops[i]])];
    for (const [from, to] of trips) {
      put(s, from);
      let there = false;
      begin(s, (function* () {
        yield goTo(s, to, 0.5, 40);
        there = s.me.on === to;
      })());
      for (let t = 0; t < 40 && s.script; t += 1 / 120) step(s, 1 / 120);
      if (!there)
        late.push(`${s.grounds.indexOf(from)} to ${s.grounds.indexOf(to)}, stopped at ${Math.round(s.me.y)}`);
    }
    expect(late).toEqual([]);
  });
});
