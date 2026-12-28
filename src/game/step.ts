import type { Controls, State } from './state';

import { move, moveGrounds } from './physics';
import { advance } from './pilot';
import { clamp, ease, smooth } from './state';
import { collect, spot } from './stops';

// By position on the keyboard: W, A, S and D are Z, Q, S and D on an AZERTY one.
export const JUMPS = ['Space', 'ArrowUp', 'KeyW'];
/** Seconds the grains of a word take to fly back into place. */
const BACK = 0.7;

/** What the player holds down, or what he presses himself. */
export function readControls({ keys, pilot, playing, finale }: State): Controls {
  const player = playing && !finale;
  const press = (...codes: string[]): boolean => player && codes.some(code => keys.has(code));
  return {
    left: pilot.left || press('ArrowLeft', 'KeyA'),
    right: pilot.right || press('ArrowRight', 'KeyD'),
    down: pilot.down || press('ArrowDown', 'KeyS'),
    up: press('ArrowUp', 'KeyW'),
    shoot: press('Space'),
    holding: !player || press(...JUMPS),
  };
}

/** One step of the whole world. */
export function step(s: State, dt: number): void {
  const { me } = s;
  s.time += dt;
  s.hooks.step(dt);
  moveGrounds(s, dt);
  if (me.on) {
    me.x += me.on.x - me.onX;
    me.onX = me.on.x;
  }
  if (s.held) {
    hang(s, dt);
  }
  else {
    advance(s, dt);
    if (!me.auto) {
      const controls = readControls(s);
      if (s.hooks.fly(dt, controls)) {
        me.buffer = 0;
        me.onX = me.on?.x ?? 0;
      }
      else {
        move(s, dt, controls);
      }
    }
  }
  me.walk += Math.abs(me.vx) * dt * 0.055;
  me.squash *= Math.exp(-dt * 11);
  me.hurt = Math.max(0, me.hurt - dt);
  if (!s.held && !s.finale && !me.tumble) {
    const lean = me.auto ? 0 : clamp(me.vx * (me.thrown ? 0.0005 : 0.00026), -0.8, 0.8);
    me.angle += (lean - me.angle) * ease(dt, 14);
  }
  if (s.playing && !s.finale) {
    const got = collect(s);
    for (const stop of got) {
      const { x, y } = spot(stop);
      burst(s, x, y);
    }
    if (got.length) {
      s.hooks.counted();
      if (s.stops.every(({ state }) => state === 'got'))
        s.hooks.won();
    }
  }
  moveGrains(s, dt);
  for (const p of s.bits) {
    p.life -= dt;
    p.vy += (p.gravity ?? 900) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (s.bits.length)
    s.bits = s.bits.filter(({ life }) => life > 0);
}

/** He dangles from the pointer. */
function hang({ me, held, view }: State, dt: number): void {
  const k = ease(dt, 30);
  const { x } = me;
  me.x += (held!.x - me.x) * k;
  me.y += (held!.y + view.top + me.h * 0.72 - me.y) * k;
  const vx = (me.x - x) / dt;
  me.angleSpeed += ((clamp(-vx * 0.0011, -1.1, 1.1) - me.angle) * 160 - me.angleSpeed * 9) * dt;
  me.angle += me.angleSpeed * dt;
  me.kick += dt * (9 + Math.min(14, Math.abs(vx) * 0.02));
}

function moveGrains(s: State, dt: number): void {
  if (!s.grains.length)
    return;
  for (const p of s.grains) {
    p.wait -= dt;
    if (p.g.sand > BACK) {
      if (p.wait > 0)
        continue;
      p.vy += 1300 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      continue;
    }
    p.from ??= { x: p.x, y: p.y };
    p.home = 1 - p.g.sand / BACK;
    const e = smooth(p.home);
    p.x = p.from.x + (p.g.x + p.hx - p.from.x) * e;
    p.y = p.from.y + (p.g.y + p.hy - p.from.y) * e;
  }
  s.grains = s.grains.filter(({ g }) => g.sand > 0);
}

export function burst(s: State, x: number, y: number): void {
  for (let i = 0; i < 14; i++) s.bits.push({ x, y, vx: Math.cos(i * 0.45) * 190, vy: Math.sin(i * 0.45) * 190 - 80, life: 0.6, color: '#ffd23f', r: 4 });
}

export function confetti(s: State, count: number): void {
  const colors = ['#ffd23f', '#ff6a3d', '#4a8fe7', '#3aa17e', '#fff3da'];
  for (let i = 0; i < count; i++) s.bits.push({ x: s.me.x, y: s.me.y - 20, vx: (Math.random() - 0.5) * 1100, vy: -Math.random() * 1200 - 200, life: 2.4, color: colors[i % 5], r: 7 });
}
