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
});

describe('the way to a place', () => {
  it('goes by the lines between', () => {
    const s = createState();
    const [floor, middle, high] = [at(900), at(700), at(500)];
    s.grounds = [high, floor, middle];
    put(s, floor);
    expect(route(s, high)?.b).toBe(middle);
  });
  it('does not use a word that has fallen to pieces', () => {
    const s = createState();
    const [floor, middle, high] = [at(900), at(700), at(500)];
    s.grounds = [high, floor, middle];
    middle.sand = 3;
    put(s, floor);
    expect(route(s, high)).toBeNull();
  });
});

describe.each(Object.keys(PAGES) as (keyof typeof PAGES)[])('the home page at %s', (size) => {
  it('has a way from every line to every title and to the button', () => {
    const s = readFixture(size);
    expect(s.perches).toHaveLength(7);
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
