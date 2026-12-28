import { beforeEach, describe, expect, it } from 'vitest';

import type { Ground, Perch, State } from './state';

import { follow } from './follow';
import { stand } from './physics';
import { begin, cancel, goTo, wait } from './pilot';
import { createGround, createState } from './state';
import { step } from './step';

let s: State;
let shows: number;

/** Three titles, one under the other, with a line between them, in a window of 800 px. */
beforeEach(() => {
  s = createState();
  shows = 0;
  const line = (y: number): Ground => createGround('rule', 0, y, 800, 1);
  const titles = [300, 1100, 1900].map(y => createGround('word', 100, y, 200, 60, { size: 60, baseline: y + 60 }));
  s.perches = titles.map((g, i): Perch => ({ g, f: 0.5, done: false, trick: i === 1 ? 'show' : null }));
  s.grounds = [...titles, ...[500, 700, 900, 1300, 1500, 1700, 2100].map(line)];
  s.edge = { left: 0, right: 800 };
  s.pageEnd = 2400;
  s.view = { top: 0, width: 800, height: 800 };
  Object.assign(s.me, { x: 200, y: 300 });
  stand(s, titles[0], 0);
});

function read(seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 120) {
    follow(s, { * show() {
      shows++;
      yield wait(0.1);
    } });
    step(s, 1 / 120);
  }
}

describe('following the reader', () => {
  it('goes to the title being read', () => {
    s.view.top = 800;
    read(4);
    expect(s.me.on).toBe(s.perches[1].g);
    s.view.top = 0;
    read(4);
    expect(s.me.on).toBe(s.perches[0].g);
  });

  it('stays where he is for a small scroll', () => {
    read(1);
    s.view.top = 150;
    read(2);
    expect(s.me.on).toBe(s.perches[0].g);
  });

  it('shows a trick once', () => {
    for (const top of [800, 0, 800]) {
      s.view.top = top;
      read(4);
    }
    expect(s.me.on).toBe(s.perches[1].g);
    expect(shows).toBe(1);
  });

  it('leaves him alone in the game', () => {
    s.playing = true;
    s.view.top = 800;
    read(2);
    expect(s.me.on).toBe(s.perches[0].g);
  });

  it('comes from above when there is no way to the title', () => {
    s.view.top = 800;
    read(4);
    s.grounds = s.grounds.filter(({ kind, y }) => kind !== 'rule' || y > 1100);
    s.view.top = 0;
    read(4);
    expect(s.me.on).toBe(s.perches[0].g);
  });
});

describe('a script', () => {
  it('leaves no key pressed when it is cancelled', () => {
    begin(s, (function* () {
      yield goTo(s, s.grounds[4]);
    })());
    s.me.x = 110;
    step(s, 1 / 120);
    s.pilot.right = true;
    cancel(s);
    expect(s.pilot).toEqual({ down: false, left: false, right: false });
  });
});
