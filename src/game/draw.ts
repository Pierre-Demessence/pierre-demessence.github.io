import type { Pose } from './hero';
import type { Point, State, Stop } from './state';

import { drawHero, lookAt } from './hero';
import { FONT, make } from './page';
import { clamp, ease } from './state';
import { spot } from './stops';

/** What draws more than him and his full stops: the tricks. */
export interface Extras {
  busy: () => boolean;
  draw: (c: CanvasRenderingContext2D) => void;
  place: (dt: number) => void;
}

/**
 * He is an element of the page, so that he scrolls with the words without lagging behind. The layer cuts him off at the
 * end of the page: if he hung out of it, the page would grow as he falls.
 */
export const layer = make('div', 'layer');
export const him = make('div', 'him');
const skin = document.createElement('canvas');
layer.setAttribute('aria-hidden', 'true');
him.append(skin);
layer.append(him);

let world: HTMLCanvasElement;
let posed = '';
let inked = false;
/** How he looks right now. The phone draws him again from it. */
export const looks: { asleep: boolean; pose: Pose } = { asleep: false, pose: {} };

export function setUpDrawing(): void {
  world = document.querySelector<HTMLCanvasElement>('.world')!;
  document.body.append(layer);
}

export function resizeWorld(): void {
  world.width = innerWidth * devicePixelRatio;
  world.height = innerHeight * devicePixelRatio;
}

export function resizeHim({ me, pageEnd }: State): void {
  const size = me.h * 3.2;
  skin.width = skin.height = size * devicePixelRatio;
  Object.assign(skin.style, { width: `${size}px`, height: `${size}px`, left: `${me.w / 2 + 8 - me.h * 1.6}px`, top: `${me.h + 6 - me.h * 2.2}px` });
  Object.assign(him.style, { width: `${me.w + 16}px`, height: `${me.h + 8}px` });
  layer.style.height = `${pageEnd}px`;
  posed = '';
}

function readPose(s: State): Pose {
  const { me, held, finale } = s;
  const sitting = (s.act === 'rest' && !s.playing && !!me.on && !s.script && !held && Math.abs(me.vx) < 12) || (me.nap && !!me.on);
  looks.asleep = (sitting && s.idle > 25 && !s.lost) || me.nap;
  const moving = me.show?.moving ?? (Math.abs(me.vx) > 30 && !!me.on);
  const rough = Math.abs(me.cling);
  const stretch = me.on || held ? 0 : Math.min(0.22, Math.abs(me.vy) / 6000);
  const dangles = !!held || me.tumble || (finale && !me.on) || (me.thrown && !me.on);
  return {
    face: me.face,
    look: [Math.round(me.look[0] * 24) / 24, Math.round(me.look[1] * 24) / 24],
    open: me.blink < 0 ? 0.12 : 1,
    wide: held || rough > 0.35 || me.hurt > 0 ? 1 : me.shock,
    squash: Math.round((me.squash - rough * 0.35 - stretch + (looks.asleep ? 0.12 : 0)) * 200) / 200,
    angle: Math.round((me.angle + me.cling * 0.35) * 100) / 100,
    walk: moving ? me.walk : 0,
    moving,
    sit: sitting && rough < 0.25,
    air: me.show?.air ?? !me.on,
    kick: dangles ? me.kick : null,
    pivot: me.tumble ? 0.5 : 0.8,
    sleep: looks.asleep,
    point: me.wave ?? me.point,
    reach: Math.round(me.reach * 20) / 20,
  };
}

export function draw(s: State, extras: Extras, dt: number): void {
  const { me } = s;
  const k = devicePixelRatio;
  him.style.transform = `translate(${me.x - me.w / 2 - 8}px, ${me.y - me.h - 6}px)`;
  looks.pose = readPose(s);
  const now = JSON.stringify(looks.pose);
  if (now !== posed) {
    posed = now;
    const c = skin.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, skin.width, skin.height);
    c.setTransform(k, 0, 0, k, me.h * 1.6 * k, me.h * 2.2 * k);
    drawHero(c, me.w, me.h, looks.pose);
  }
  extras.place(dt);

  const busy = s.playing || s.grains.length > 0 || s.bits.length > 0 || extras.busy();
  if (!busy && !inked)
    return;
  inked = busy;
  const c = world.getContext('2d')!;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.clearRect(0, 0, innerWidth, innerHeight);
  c.translate(0, -scrollY);
  if (s.playing) {
    c.fillStyle = 'rgb(255 210 63 / 0.28)';
    for (const g of s.grounds) {
      if (g.kind === 'mark')
        c.fillRect(g.x, g.y, g.w, g.h);
    }
  }
  const ink = s.playing ? '#fff3da' : '#1d1b18';
  for (const p of s.grains) {
    c.fillStyle = p.wait < 0 && p.home <= 0.75 ? '#e0a52f' : ink;
    c.fillRect(p.x, p.y, p.r, p.r);
  }
  for (const p of s.bits) {
    c.globalAlpha = Math.min(1, p.life * 2.5);
    c.fillStyle = p.color;
    if (p.text !== undefined) {
      c.font = `500 ${p.r}px ${FONT}`;
      c.fillText(p.text, p.x, p.y);
    }
    else {
      c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
    }
  }
  c.globalAlpha = 1;
  extras.draw(c);
  if (!s.playing)
    return;
  c.fillStyle = '#ffd23f';
  for (const stop of s.stops) {
    const p = stopAt(s, stop);
    if (!p)
      continue;
    c.beginPath();
    c.arc(p.x, p.y, stop.r, 0, 7);
    c.fill();
  }
}

/** Where a full stop is drawn over the page, or null when the text shows it. */
function stopAt({ time }: State, stop: Stop): null | Point {
  if (stop.g.sand > 0 || stop.state === 'got' || stop.state === 'home')
    return null;
  if (stop.state !== 'free')
    return stop.at;
  const { x, y } = spot(stop);
  return { x, y: y + stop.g.push - 2 - Math.sin(time * 3 + stop.x) * 2 };
}

let lastScroll = 0;
/** Where he looks: at the cursor, at the link under it, or ahead. Also how he blinks and clings to the page. */
export function notice(s: State, dt: number): void {
  const { me, mouse, link, view } = s;
  const x = me.x;
  const y = me.y - view.top - me.h * 0.6;
  let want: [number, number] = [me.face * 0.8, me.on ? 0 : clamp(me.vy / 1200, -0.7, 0.7)];
  let reach = me.wave === null ? 0 : 1;
  if (mouse && ((!s.playing && !s.script && !s.held) || (s.lost && !!link))) {
    want = lookAt(x, y, mouse.x, mouse.y);
    if (Math.abs(mouse.x - x) > me.w)
      me.face = Math.sign(mouse.x - x);
    if (link && me.on) {
      const r = link.getBoundingClientRect();
      me.point = Math.round(Math.atan2(r.top + r.height / 2 - y, r.left + r.width / 2 - x) * 20) / 20;
      reach = 1;
    }
  }
  if (me.gaze)
    want = lookAt(x, y, me.gaze.x + me.gaze.w / 2, me.gaze.y - view.top);
  const k = ease(dt, 14);
  me.look = [me.look[0] + (want[0] - me.look[0]) * k, me.look[1] + (want[1] - me.look[1]) * k];
  me.reach += (reach - me.reach) * k;
  if (Math.abs(me.reach - reach) < 0.02)
    me.reach = reach;
  me.blink -= dt;
  if (me.blink < -0.12)
    me.blink = 2 + Math.random() * 3;

  s.scrollSpeed += ((view.top - lastScroll) / Math.max(dt, 0.004) - s.scrollSpeed) * ease(dt, 18);
  lastScroll = view.top;
  if (Math.abs(s.scrollSpeed) < 1)
    s.scrollSpeed = 0;
  const grip = s.playing || !me.on || Math.abs(s.scrollSpeed) <= 1200 ? 0 : clamp(s.scrollSpeed / 5000, -1, 1);
  me.cling += (grip - me.cling) * ease(dt, 12);
  if (Math.abs(me.cling) < 0.01)
    me.cling = 0;
  s.idle += dt;
}
