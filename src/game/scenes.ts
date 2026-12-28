import type { Tricks } from './follow';
import type { Point, Script, State, Stop, Task } from './state';

import { depth, G, RUN, stand } from './physics';
import { fall, goTo, jump, release, steer, wait } from './pilot';
import { clamp, ease, smooth } from './state';
import { confetti } from './step';
import { spot } from './stops';

/** Hides the words of the first screen, for the opening to throw them up. */
export function hideWords(s: State): void {
  for (const g of s.grounds) {
    if ((g.kind !== 'word' && g.kind !== 'letter') || g.y >= s.view.height + s.view.top)
      continue;
    Object.assign(g, { hidden: true, rising: true, push: depth(g), at: Infinity });
    s.hooks.place(g);
  }
}

/**
 * The opening. He falls out of the sky, and the shock throws the letters out of the page and him into the air.
 * He lands on his feet, wonders where he is, sees the button and jumps on it.
 */
export function* entrance(s: State, ready: () => void): Script {
  const { me, letters, split, view } = s;
  const second = letters.slice(split);
  const hit = letters[2 + Math.floor(Math.random() * 3)];
  const line = hit.baseline;
  // Out of reach of gravity and of the page's edges, which would pull him into view.
  me.auto = true;
  yield wait(0.25);
  Object.assign(me, { x: hit.x + hit.w / 2, y: view.top - 10, vx: 0, vy: 250, on: null, auto: true });
  yield (dt) => {
    me.vy += G * dt;
    me.y += me.vy * dt;
    return me.y >= line;
  };
  Object.assign(me, { y: line, vy: 0, squash: 0.75, shock: 1.5 });
  for (let k = 0; k < 16; k++) s.bits.push({ x: me.x + (k - 7.5) * 4, y: line, vx: (k - 7.5) * 48, vy: -90 - Math.random() * 230, life: 0.5, color: '#1d1b18', r: 3 });
  yield wait(0.09);

  for (const g of letters) g.at = s.time + Math.abs(g.x + g.w / 2 - me.x) / 3600 + (g.y0 > line ? 0.13 : 0);
  s.grounds.filter(g => g.hidden && g.kind !== 'letter').forEach((g, k) => {
    g.at = s.time + 0.5 + k * 0.022;
  });
  // Thrown towards the second line, with exactly one somersault on the way.
  const target = second[Math.min(second.length - 4, 4 + Math.floor(Math.random() * 3))];
  const up = 830;
  const air = (up + Math.sqrt(up ** 2 + 2 * G * (target.y0 - line))) / G;
  let t = 0;
  Object.assign(me, { vy: -up, vx: (target.x + target.w / 2 - me.x) / air, squash: -0.5, tumble: true });
  yield (dt) => {
    t += dt;
    me.vy += G * dt;
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    me.kick += dt * 17;
    me.angle = Math.PI * 2 * smooth(clamp(t / air, 0, 1));
    return t >= air;
  };
  me.tumble = me.auto = false;
  me.angle = 0;
  me.vx *= 0.35;
  stand(s, target, 1500);
  me.squash = 0.7;
  const [seat] = s.perches;
  s.act = 'rest';
  me.goal = seat;
  ready();

  yield wait(0.32);
  me.face = -1;
  yield wait(0.24);
  me.face = 1;
  me.shock = 0;
  me.gaze = seat.g;
  yield wait(0.26);
  const end = letters.at(-1)!.x + letters.at(-1)!.w + me.w * 0.6;
  const { g } = seat;
  if (end < g.x + g.w - me.w) {
    // One leap over the end of the name, with a run-up when it is long. He stays where he lands.
    const x = clamp(Math.max(end + me.w * 0.3, g.x + g.w * 0.5), g.x + me.w * 0.6, g.x + g.w - me.w * 0.6);
    seat.f = (x - g.x) / g.w;
    yield () => {
      s.pilot.right = true;
      if (me.x < end - RUN * 0.8)
        return !me.on;
      me.buffer = 0.1;
      return true;
    };
    yield () => {
      if (me.x < end) {
        s.pilot.right = true;
      }
      else {
        release(s);
        steer(s, x);
      }
      return !!me.on && !me.buffer;
    };
  }
  yield goTo(s, g, seat.f);
  me.gaze = null;
}

/** Shows him in his place at once, for a visitor who asked for less motion. */
export function sitStill(s: State): void {
  const [seat] = s.perches;
  const g = seat?.g ?? s.letters[0];
  Object.assign(s.me, { x: g.x + g.w * 0.5, y: g.y, vx: 0, vy: 0, angle: 0, squash: 0, face: 1, look: [0.8, 0], goal: seat ?? null });
  stand(s, g, 0);
}

export function createScenes(s: State): Tricks {
  const { me } = s;
  return {
    * hello(perch) {
      me.wave = -0.9;
      yield jump(s);
      yield goTo(s, perch.g, perch.f);
      yield wait(0.9);
      me.wave = null;
    },
    /** Runs along the letters, looks for the way, falls off the page and comes back from the top. */
    * lost() {
      while (true) {
        const row = Math.random() < 0.5 ? s.letters.slice(0, s.split) : s.letters.slice(s.split);
        yield goTo(s, row[0]);
        yield wait(0.3);
        yield goTo(s, row.at(-1)!, 0.7);
        for (let i = 0; i < 3; i++) {
          me.face *= -1;
          yield wait(0.45);
        }
        yield () => {
          s.pilot.right = true;
          return !me.on;
        };
        yield fall(s);
        yield wait(0.7);
      }
    },
  };
}

/** The ending: the full stops carry him through the page, and each one goes back to its sentence. */
export function* goHome(s: State, finish: () => void): Script {
  const { me, stops } = s;
  s.finale = true;
  s.keys.clear();
  yield wait(1.1);
  const height = (stop: Stop): number => spot(stop).y;
  const below = stops.filter(stop => height(stop) > me.y).sort((a, b) => height(a) - height(b));
  const above = stops.filter(stop => !below.includes(stop)).sort((a, b) => height(b) - height(a));
  stops.forEach((stop, i) => Object.assign(stop, { state: 'flock', from: { x: me.x, y: me.y - me.h / 2 }, k: -i * 0.05 }));
  yield (dt) => {
    for (const stop of stops) stop.k += dt * 2;
    return stops.every(({ k }) => k >= 1);
  };
  Object.assign(me, { on: null, auto: true, kick: 0 });
  yield glide(s, () => ({ x: me.x, y: me.y - 90 }), 0.6);
  for (const stop of [...below, ...above]) {
    yield glide(s, () => ({ x: spot(stop).x, y: spot(stop).y + me.h * 0.7 }));
    Object.assign(stop, { state: 'landing', from: { ...stop.at }, k: 0 });
    s.hooks.counted();
  }
  // Without a button to sit on, on the lost page, he ends on the title.
  const seat = s.perches[0] ?? { g: s.letters[0], f: 0.5 };
  yield glide(s, () => ({ x: seat.g.x + seat.g.w * seat.f, y: seat.g.y - 50 }));
  me.auto = s.finale = false;
  me.vy = me.angle = 0;
  confetti(s, 90);
  yield fall(s);
  yield wait(0.7);
  finish();
}

/** Flies to a place at a steady pace, swinging a little. */
function glide({ me }: State, to: () => Point, seconds = 0): Task {
  let from: null | Point = null;
  let goal: Point = { x: 0, y: 0 };
  let k = 0;
  return (dt) => {
    if (!from) {
      from = { x: me.x, y: me.y };
      goal = to();
      seconds ||= clamp(Math.hypot(goal.x - me.x, goal.y - me.y) / 1500, 0.3, 1);
    }
    k = Math.min(1, k + dt / seconds);
    const e = smooth(k);
    const { x } = me;
    me.x = from.x + (goal.x - from.x) * e;
    me.y = from.y + (goal.y - from.y) * e;
    me.angle += (clamp(-(me.x - x) / dt * 0.0007, -0.7, 0.7) - me.angle) * ease(dt, 8);
    me.kick += dt * 7;
    return k === 1;
  };
}
