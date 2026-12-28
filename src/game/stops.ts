import type { Point, State, Stop } from './state';

import { clamp, smooth } from './state';

export const spot = ({ g, x, y }: Stop): Point => ({ x: g.x + x, y: g.y + y });

/** Takes the full stops he touches, and returns them. */
export function collect({ me, stops }: Pick<State, 'me' | 'stops'>): Stop[] {
  const got = stops.filter((stop) => {
    if (stop.state !== 'free' || stop.g.sand > 0)
      return false;
    const { x, y } = spot(stop);
    return Math.abs(x - me.x) < me.w * 0.6 + stop.r && y > me.y - me.h && y < me.y + stop.size;
  });
  for (const stop of got) stop.state = 'got';
  return got;
}

/** One entry per full stop, in the order of the page: true once he has it. */
export const carried = (stops: Stop[]): boolean[] => stops.map(({ state }) => state === 'got' || state === 'flock');

/** In the ending, the full stops circle over him, then each one goes back to its sentence. */
export function moveStops(s: State, dt: number): Stop[] {
  const { me, stops, time } = s;
  const flock = stops.filter(({ state }) => state === 'flock');
  flock.forEach((stop, i) => {
    const a = time * 2.4 + i / flock.length * Math.PI * 2;
    const r = me.w * (0.35 + flock.length * 0.055);
    const x = me.x + Math.cos(a) * r;
    const y = me.y - me.h * 1.75 + Math.sin(a) * r * 0.55;
    const e = smooth(clamp(stop.k, 0, 1));
    stop.at = { x: stop.from.x + (x - stop.from.x) * e, y: stop.from.y + (y - stop.from.y) * e };
  });
  const home: Stop[] = [];
  for (const stop of stops) {
    if (stop.state !== 'landing')
      continue;
    stop.k = Math.min(1, stop.k + dt / 0.38);
    const { x, y } = spot(stop);
    stop.at = { x: stop.from.x + (x - stop.from.x) * stop.k, y: stop.from.y + (y - stop.from.y) * stop.k - Math.sin(stop.k * Math.PI) * 30 };
    if (stop.k === 1) {
      stop.state = 'home';
      stop.g.speed += 260;
      home.push(stop);
    }
  }
  return home;
}
