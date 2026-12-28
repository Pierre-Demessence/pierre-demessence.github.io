import type { State, Task } from '../state';
import type { Gold } from './gold';
import type { Ship } from './ship';
import type { Toy } from './toy';

import { layer, looks } from '../draw';
import { drawHero } from '../hero';
import { box, find, FONT, make } from '../page';
import { G, JUMP } from '../physics';
import { fall, goTo, wait } from '../pilot';
import { clamp, ease, isSoft } from '../state';
import { spot } from '../stops';

interface Word { stop: boolean; text: string; top: number; w: number; x: number }

const NIGHT = '#1b1740';
const CREAM = '#fff3da';

/** CareGame: the phone streams the page live, wherever he is, and he can go in. */
export function createPhone(s: State, article: HTMLElement, gold: Gold | null, ship: Ship | null): Toy {
  const { me } = s;
  const phone = article.querySelector<HTMLElement>('.phone')!;
  const screen = phone.querySelector('canvas')!;
  // The frame is drawn over him, so that he passes behind it on his way in.
  const bezel = make('div', 'bezel');
  layer.append(bezel);
  const runner = { on: false, x: 0, speed: 0, size: 0, baseline: 0, words: [] as Word[] };
  const camera = { x: 0, y: 0 };
  let inside = { x: 0, y: 0, w: 1, h: 1 };
  let shown = '';
  let same = 0;
  /** The pictures of the other projects, and where they are. */
  let pictures: { b: ReturnType<typeof box>; source: HTMLCanvasElement | HTMLImageElement }[] = [];

  /** Drops in, runs over the words of the text, and jumps back out of the top. */
  function run(top: number): Task {
    let t = 0;
    let leaving = false;
    Object.assign(runner, { on: false, x: 40 - (me.x - inside.x), speed: 0 });
    Object.assign(me, { on: null, auto: true, vx: 0, vy: -620, squash: -0.3, face: 1, gaze: null });
    const under = (x: number, reach: number): undefined | Word => runner.words.find(w => x + reach > w.x - runner.x && x - reach < w.x + w.w - runner.x);
    return (dt) => {
      const x = me.x - inside.x;
      const before = me.vy;
      me.vy += G * dt;
      me.y += me.vy * dt;
      if (!leaving && me.vy > 0 && me.y > inside.y)
        runner.on = true;
      const floor = runner.on ? under(x, me.w * 0.25) : undefined;
      const y = floor ? inside.y + floor.top : Infinity;
      const grounded = !leaving && before >= 0 && me.y >= y - 2 && me.y < y + 34;
      if (grounded) {
        if (before > 300)
          me.squash = Math.min(0.45, before / 2000);
        me.y = y;
        me.vy = 0;
      }
      if (grounded || t) {
        t += dt;
        runner.speed += (430 - runner.speed) * ease(dt, 4);
      }
      if (grounded) {
        const next = under(x + 46, 11);
        if (t > 4.6) {
          leaving = true;
          me.vy = -JUMP;
          me.squash = -0.35;
        }
        else if (!next || inside.y + next.top < me.y - 20) {
          me.vy = -640;
          me.squash = -0.25;
        }
      }
      if (!leaving && me.y > inside.y + inside.h) {
        me.y = inside.y + inside.h;
        me.vy = -860;
      }
      runner.x += runner.speed * dt;
      me.walk += runner.speed * dt * 0.055;
      me.show = { moving: grounded && runner.speed > 40, air: !grounded };
      if (!leaving || me.vy < 0 || me.y > top)
        return false;
      me.auto = false;
      me.show = null;
      runner.on = false;
      return true;
    };
  }

  function drawRunner(c: CanvasRenderingContext2D): void {
    c.font = `400 ${runner.size}px ${FONT}`;
    c.letterSpacing = '0px';
    for (const w of runner.words) {
      const x = w.x - runner.x;
      if (x > inside.w || x + w.w < 0)
        continue;
      c.fillStyle = CREAM;
      c.fillText(w.text, x, runner.baseline);
      if (!w.stop || x + w.w <= me.x - inside.x + 10)
        continue;
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.arc(x + w.w + 7, runner.baseline - 6, 7, 0, 7);
      c.fill();
    }
  }

  function drawPage(c: CanvasRenderingContext2D, zoom: number): void {
    c.translate(inside.w / 2, inside.h / 2);
    c.scale(zoom, zoom);
    c.translate(-camera.x, -camera.y);
    const high = inside.h / zoom / 2 + 60;
    const near = (y: number, h: number): boolean => y < camera.y + high && y + h > camera.y - high;
    for (const g of s.grounds) {
      if (!near(g.y0, g.h) || g.hidden)
        continue;
      if (g.kind === 'button') {
        c.fillStyle = '#ff6a3d';
        c.beginPath();
        c.roundRect(g.x, g.y + g.push, g.w, g.h, 16);
        c.fill();
      }
      else if (isSoft(g) && !(g.sand > 0)) {
        c.font = `400 ${g.size}px ${FONT}`;
        c.letterSpacing = g.size > 40 ? `${-g.size * (g.kind === 'letter' ? 0.035 : 0.025)}px` : '0px';
        c.fillStyle = CREAM;
        c.fillText(g.text.replace(/\.$/, ''), g.x, g.baseline + g.dy + g.push);
      }
      else if (g.kind === 'rule') {
        c.fillStyle = '#3a3474';
        c.fillRect(g.x, g.y, g.w, 2);
      }
    }
    for (const { b, source } of pictures) {
      if (!near(b.y, b.h) || (source instanceof HTMLImageElement && !source.naturalWidth))
        continue;
      c.save();
      c.beginPath();
      c.roundRect(b.x, b.y, b.w, b.h, 20);
      c.clip();
      if (source === screen) {
        // The phone shows itself, with what it showed one frame ago.
        c.fillStyle = '#0b0a20';
        c.fillRect(b.x, b.y, b.w, b.h);
        c.drawImage(screen, inside.x, inside.y, inside.w, inside.h);
      }
      else {
        c.drawImage(source, b.x, b.y, b.w, b.h);
      }
      c.restore();
    }
    c.fillStyle = '#ffd23f';
    for (const stop of s.stops) {
      if (stop.state !== 'free' || stop.g.sand > 0 || !near(stop.g.y0, stop.g.h))
        continue;
      const { x, y } = spot(stop);
      c.beginPath();
      c.arc(x, y + stop.g.push - 2, stop.r, 0, 7);
      c.fill();
    }
    gold?.copy(c);
    c.save();
    c.translate(me.x, me.y);
    drawHero(c, me.w, me.h, looks.pose);
    c.restore();
    ship?.copy(c);
  }

  return {
    read() {
      const b = box(phone);
      // The width of its frame comes from the style sheet, which makes it thinner on a phone.
      const frame = screen.offsetLeft;
      Object.assign(bezel.style, { width: `${b.w}px`, height: `${b.h}px`, borderWidth: `${frame}px`, borderRadius: getComputedStyle(phone).borderRadius, transform: `translate(${b.x}px, ${b.y}px)` });
      inside = { x: b.x + frame, y: b.y + frame, w: b.w - frame * 2, h: b.h - frame * 2 };
      screen.width = inside.w * devicePixelRatio;
      screen.height = inside.h * devicePixelRatio;
      shown = '';
      pictures = find('figure').map(figure => ({ b: box(figure), source: figure.querySelector<HTMLCanvasElement | HTMLImageElement>('img, canvas')! }));
      runner.size = clamp(inside.h * 0.19, 26, 52);
      runner.baseline = Math.round(inside.h * 0.86);
      const c = screen.getContext('2d')!;
      c.font = `400 ${runner.size}px ${FONT}`;
      let x = 0;
      runner.words = article.querySelector('p .spoken')!.textContent.split(/\s+/).map((part, i) => {
        const text = part.replace(/\.$/, '');
        const m = c.measureText(text);
        const word = { text, stop: part.endsWith('.'), x, w: m.width, top: runner.baseline - m.actualBoundingBoxAscent };
        x += m.width + (i % 4 === 3 ? 115 : 12);
        return word;
      });
    },
    cancel() {
      runner.on = false;
    },
    place(dt) {
      if (inside.y > s.view.top + s.view.height || inside.y + inside.h < s.view.top)
        return;
      const { edge } = s;
      const goal = { x: (edge.left + edge.right) / 2, y: me.y - me.h * 1.4 };
      const k = Math.hypot(goal.x - camera.x, goal.y - camera.y) > 1500 ? 1 : ease(dt, 7);
      camera.x += (goal.x - camera.x) * k;
      camera.y += (goal.y - camera.y) * k;
      const now = [camera.x.toFixed(1), camera.y.toFixed(1), me.x.toFixed(1), me.y.toFixed(1), JSON.stringify(looks.pose), runner.x, runner.on, ship?.x.toFixed(1), gold?.count, s.playing && s.time, s.grains.length].join();
      // A few frames more, for the phone inside the phone.
      if (now !== shown) {
        shown = now;
        same = 0;
      }
      else if (++same > 4) {
        return;
      }
      const c = screen.getContext('2d')!;
      c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      c.fillStyle = NIGHT;
      c.fillRect(0, 0, inside.w, inside.h);
      if (runner.on)
        drawRunner(c);
      else drawPage(c, inside.w / (edge.right - edge.left + 90));
    },
    /** Drops into the phone, runs through the game it streams, and jumps back out. */
    * script(perch) {
      const lid = s.grounds.find(({ element }) => element === phone)!;
      yield goTo(s, lid, 0.4, 6);
      if (me.on !== lid)
        return;
      me.gaze = { x: me.x, y: lid.y + 130, w: 0 };
      yield wait(0.5);
      yield run(lid.y);
      yield fall(s);
      yield wait(0.35);
      yield goTo(s, perch.g, perch.f);
    },
  };
}
