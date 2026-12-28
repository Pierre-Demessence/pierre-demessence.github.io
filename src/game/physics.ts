import type { Controls, Ground, State } from './state';

import { clamp, ease, isSoft, top } from './state';

export const RUN = 500;
export const G = 2300;
const FALL = 1500;
/** How fast he takes up speed in the air. */
const STEER = 7;
/** Speed that would give the height of a full jump in one push. */
export const JUMP = 1120;
/** The highest line he can be sure to reach. */
export const REACH = JUMP ** 2 / 2 / G * 0.93;
// A jump rises for as long as the key is held, up to the height that JUMP would give. By himself he always holds.
// A short press is a hop: it brings him back to the line he left, since the next one is too close to jump under.
const LIFT = 760;
const HOLD = (JUMP ** 2 - LIFT ** 2) / 2 / G / LIFT;
const HOP = 0.12;
const EASY = 280;

/** How deep a word waits under its line in the opening. */
export const depth = (g: Ground): number => g.size * (g.kind === 'letter' ? 1.1 : 1.7);

/** Words sink under his feet, ripple, fall to pieces and come up in the opening. */
export function moveGrounds(s: State, dt: number): void {
  for (const g of s.grounds) {
    if (g.hidden && s.time >= g.at) {
      g.hidden = false;
      g.speed = -g.size * 8;
    }
    if (g.ripple && s.time >= g.ripple.at) {
      g.speed += g.ripple.speed;
      g.ripple = null;
    }
    const under = s.me.on === g && isSoft(g);
    const goal = g.hidden ? depth(g) : under ? g.kind === 'button' ? 3 : Math.min(6, g.size * 0.035) : 0;
    if (g.push !== goal || g.speed) {
      g.speed += ((goal - g.push) * 260 - g.speed * 17) * dt;
      g.push += g.speed * dt;
      if (Math.abs(g.push - goal) < 0.05 && Math.abs(g.speed) < 1) {
        g.push = goal;
        g.speed = 0;
      }
      if (isSoft(g))
        s.hooks.place(g);
      if (g.push === 0)
        g.rising = false;
    }
    if (g.sand > 0) {
      g.sand = Math.max(0, g.sand - dt);
      if (!g.sand)
        s.hooks.place(g);
    }
  }
}

export function stand(s: State, g: Ground, speed: number): void {
  const { me } = s;
  if (me.leap?.hop)
    speed *= 0.45;
  me.on = g;
  me.onX = g.x;
  me.vy = 0;
  me.leap = null;
  if (speed)
    me.squash = Math.min(0.5, speed / 2200);
  if (isSoft(g)) {
    if (!g.hidden)
      g.speed += Math.min(speed * 0.42, 560);
    // The shock runs along the line.
    if (speed > 500 && g.kind !== 'button') {
      for (const o of s.grounds) {
        const far = Math.abs(o.x + o.w / 2 - me.x);
        if (o === g || !isSoft(o) || o.kind === 'button' || Math.abs(o.baseline - g.baseline) >= 3 || far >= g.size * 2.6)
          continue;
        o.ripple = { at: s.time + far / 1900, speed: Math.min(speed * 0.4, 520) * Math.exp(-far / g.size) * (g.size > 60 ? 1 : 0.5) };
      }
    }
  }
  g.hidden = false;
  s.hooks.landed(g, speed);
}

/** How he lets go of a line: a little under it, already falling. */
const LET_GO = { y: 10, vy: 160 };
export function dropDown({ me }: State): void {
  me.on = null;
  me.y += LET_GO.y;
  me.vy = LET_GO.vy;
}
/** Seconds he falls to a line this far below. */
export const fallTime = (height: number): number => (Math.sqrt(LET_GO.vy ** 2 + 2 * G * Math.max(0, height - LET_GO.y)) - LET_GO.vy) / G;
/** How far to the side he gets in the air from a standstill. */
export const drift = (seconds: number): number => RUN * (seconds - (1 - Math.exp(-seconds * STEER)) / STEER);

export function move(s: State, dt: number, { left, right, down, holding }: Controls): void {
  const { me, edge, view } = s;
  const want = (Number(right) - Number(left)) * RUN;
  if (want) {
    me.thrown = false;
    me.face = Math.sign(want);
  }
  me.vx += (want - me.vx) * ease(dt, me.on ? me.thrown ? 7 : 16 : me.thrown ? 0.3 : STEER);
  me.x += me.vx * dt;

  // On the lost page he can run out of the window.
  const margin = s.lost ? view.width : 0;
  const a = edge.left + me.w * 0.3 - margin;
  const b = edge.right - me.w * 0.3 + margin;
  const inside = clamp(me.x, a, b);
  if (me.x !== inside) {
    if ((me.x < a) === (me.vx < 0))
      me.vx *= -0.55;
    me.x += (inside - me.x) * ease(dt, 14);
  }

  if (me.thrown && me.on && Math.abs(me.vx) < 15)
    me.thrown = false;
  me.buffer = Math.max(0, me.buffer - dt);
  me.coyote = me.on ? 0.09 : Math.max(0, me.coyote - dt);
  if (me.buffer && me.coyote) {
    me.vy = -LIFT;
    me.leap = { t: 0, from: Math.min(me.y, me.on?.y ?? me.y), rising: true, hop: false, brake: false };
    me.on = null;
    me.coyote = me.buffer = 0;
    me.squash = -0.35;
    me.thrown = false;
  }

  const before = me.y;
  if (me.on) {
    const g = me.on;
    me.y = g.y + g.push;
    if (me.x + me.w * 0.3 < g.x || me.x - me.w * 0.3 > g.x + g.w || g.sand > 0) {
      const next = s.grounds.find(o => o !== g && !(o.sand > 0) && !o.hidden && me.x + me.w * 0.3 > o.x && me.x - me.w * 0.3 < o.x + o.w && Math.abs(o.y - me.y) < 14);
      if (next)
        stand(s, next, 0);
      else me.on = null;
    }
  }
  if (me.on)
    return;

  // Once the key is up, he brakes to an easy speed, then floats over the top. The shorter the jump, the lighter he is.
  const { leap } = me;
  let pull = dt * (leap ? 0.78 + 0.22 * Math.min(1, leap.t / HOLD) : 1);
  if (leap?.rising) {
    leap.t += dt;
    if (!holding && leap.t > 0.04) {
      leap.rising = false;
      leap.brake = true;
      leap.hop = leap.t < HOP;
    }
    else {
      pull = clamp(leap.t - HOLD, 0, dt);
      if (me.vy >= 0)
        leap.rising = false;
    }
  }
  if (leap?.brake) {
    me.vy += Math.min(G * 3.7 * dt, Math.max(0, -EASY - me.vy));
    if (me.vy >= -EASY)
      leap.brake = false;
  }
  me.vy = Math.min(me.vy + G * pull, FALL);
  me.y += me.vy * dt;

  if (me.vy > 0 && !down) {
    let best: Ground | null = null;
    for (const g of s.grounds) {
      const y = top(g);
      if (g.sand > 0 || g.hidden || (leap?.hop && y < leap.from - 20) || me.x + me.w * 0.35 < g.x || me.x - me.w * 0.35 > g.x + g.w)
        continue;
      if (before <= y + 6 && me.y >= y && (!best || y < top(best)))
        best = g;
    }
    if (best)
      stand(s, best, me.vy);
  }
  if (s.lost && me.y > view.top + view.height + me.h * 1.5) {
    // Off the bottom, he comes back from the top.
    const first = s.letters[0];
    const last = s.letters[s.split - 1];
    Object.assign(me, { x: first.x + Math.random() * (last.x + last.w - first.x), y: view.top - 10, vx: 0, vy: 0 });
  }
  else if (!s.lost && me.y > s.pageEnd) {
    me.y = s.pageEnd - 20;
    me.vy = 0;
  }
}
