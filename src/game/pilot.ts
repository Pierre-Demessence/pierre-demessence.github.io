import type { Step } from './route';
import type { Ground, Script, State, Task } from './state';

import { dropDown } from './physics';
import { aim, route } from './route';
import { clamp, top } from './state';

// What he does by himself, written as small scripts. Each `yield` hands over a task, called until it returns true.

export const wait = (seconds: number): Task => dt => (seconds -= dt) <= 0;
export const fall = ({ me }: State): Task => () => !!me.on;

export function release({ pilot }: State): void {
  pilot.left = pilot.right = pilot.down = false;
}

/** Runs towards `x`, and lets go early enough to slide to a stop there. */
export function steer({ me, pilot }: State, x: number): boolean {
  const d = x - me.x;
  const slide = Math.max(3, Math.abs(me.vx) / (me.on ? 16 : 7) * 0.85);
  pilot.right = d > slide;
  pilot.left = -d > slide;
  return Math.abs(d) < 7 && Math.abs(me.vx) < 60;
}

export function jump({ me }: State): Task {
  let up = false;
  return () => {
    if (!up && me.on) {
      me.buffer = 0.1;
      up = true;
      return false;
    }
    return !!me.on && !me.buffer;
  };
}

/** A small hop on the spot. A full jump would take him up to the line above. */
export function hopUp({ me }: State): Task {
  let t = 0;
  return (dt) => {
    if (!t)
      Object.assign(me, { vy: -520, on: null, squash: -0.3 });
    t += dt;
    return t > 0.05 && !!me.on;
  };
}

/** Goes to a place on a word, `f` along it, with the moves of the player. Gives up after `limit` seconds. */
export function goTo(s: State, g: Ground, f = 0.5, limit = 15): Task {
  const { me } = s;
  let step: null | Step = null;
  let from: Ground | null = null;
  let t = 0;
  return (dt) => {
    release(s);
    t += dt;
    if (t > limit)
      return true;
    if (me.on === g) {
      step = null;
      return steer(s, g.x + g.w * f);
    }
    if (me.on) {
      if (from !== me.on) {
        from = me.on;
        step = route(s, g);
      }
      if (!step) {
        dropDown(s);
        from = null;
        return false;
      }
      const { b } = step;
      const to = aim(b, me.x, me.w);
      if (step.kind === 'walk') {
        steer(s, b.x + b.w / 2);
      }
      else if (step.kind === 'jump') {
        steer(s, to);
        if (Math.abs(to - me.x) < step.far)
          me.buffer = 0.1;
      }
      else {
        const edge = clamp(to, me.on.x, me.on.x + me.on.w);
        if (steer(s, edge) || Math.abs(edge - me.x) < 12)
          dropDown(s);
      }
      return false;
    }
    if (step) {
      const { b } = step;
      steer(s, aim(b, me.x, me.w));
      s.pilot.down = me.vy > 0 && me.y < top(b) - 28;
      from = null;
    }
    return false;
  };
}

export function begin(s: State, script: Script): void {
  cancel(s);
  s.script = script;
}

export function cancel(s: State): void {
  s.script = s.task = null;
  Object.assign(s.me, { auto: false, tumble: false, wave: null, gaze: null, shock: 0, nap: false, show: null });
  release(s);
  s.hooks.cancel();
}

export function advance(s: State, dt: number): void {
  // Lost, he stops as soon as someone shows him the way.
  if (!s.script || (s.lost && s.link && s.me.on && !s.playing))
    return;
  if (!s.task) {
    const { value, done } = s.script.next();
    if (done) {
      s.script = null;
      return;
    }
    s.task = value;
  }
  if (s.task(dt)) {
    s.task = null;
    release(s);
  }
}
