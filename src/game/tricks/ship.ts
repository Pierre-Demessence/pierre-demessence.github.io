import type { Point, State, Task } from '../state';
import type { Gold } from './gold';
import type { Toy } from './toy';

import { layer } from '../draw';
import { box, crumble, make } from '../page';
import { goTo, wait } from '../pilot';
import { drawShip, drawStars } from '../props';
import { clamp, createGround, ease } from '../state';
import { wordAt } from './gold';
import { fit, scaleOf, wordsOf } from './toy';

/** Seconds of flight for the player. */
const FUEL = 12;

export interface Ship extends Toy {
  /** Draws it again, for the phone. */
  readonly x: number;
  copy: (c: CanvasRenderingContext2D) => void;
}

/** Epitech R-Type: a ship to ride, which shoots words to pieces. */
export function createShip(s: State, article: HTMLElement, gold: Gold | null): Ship {
  const { me } = s;
  const boat = make('canvas', 'boat');
  const sky = article.querySelector<HTMLCanvasElement>('.stars canvas')!;
  layer.append(boat);
  const ship = { x: 0, y: 0, vx: 0, vy: 0, face: -1, mode: 'dock' as 'dock' | 'flown' | 'home' | 'trip', goal: { x: 0, y: 0 }, flame: 0, fuel: 0, cool: 0, fired: false };
  const deck = createGround('ship', 0, 0, 60, 1);
  const stars = { x: 0, speed: 0 };
  let dock: Point = { x: 0, y: 0 };
  let shots: { dir: number; life: number; x: number; y: number }[] = [];
  let painted = '';

  function fire(): void {
    const k = scaleOf(s);
    shots.push({ x: ship.x + ship.face * 92 * k, y: ship.y + 5 * k, dir: ship.face, life: 0.9 });
    ship.vx -= ship.face * 90;
  }
  function flyTo(x: number, y: number): Task {
    return () => {
      ship.goal = { x, y };
      return Math.hypot(x - ship.x, y - ship.y) < 8 && Math.hypot(ship.vx, ship.vy) < 60;
    };
  }
  function park(): void {
    Object.assign(ship, { ...dock, vx: 0, vy: 0, face: -1, mode: 'dock', flame: 0 });
  }
  function sendHome(): void {
    if (ship.mode === 'dock')
      return;
    ship.mode = 'home';
    ship.goal = dock;
    if (me.on === deck)
      me.on = null;
  }
  function moveShots(dt: number): void {
    for (const shot of shots) {
      shot.x += shot.dir * 1500 * dt;
      shot.life -= dt;
      const hit = wordAt(s, shot.x, shot.y);
      if (hit)
        crumble(s, hit, s.playing ? 3.2 : 2.4);
      if (hit || gold?.hit(shot.x, shot.y))
        shot.life = 0;
    }
    if (shots.length)
      shots = shots.filter(({ life }) => life > 0);
  }

  return {
    get x() {
      return ship.x;
    },
    busy: () => shots.length > 0,
    copy(c) {
      c.save();
      c.translate(ship.x, ship.y);
      drawShip(c, scaleOf(s), ship);
      c.restore();
    },
    read() {
      const k = scaleOf(s);
      const b = box(sky);
      dock = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
      park();
      s.grounds.push(deck);
      sky.width = sky.clientWidth * devicePixelRatio;
      sky.height = sky.clientHeight * devicePixelRatio;
      drawStars(sky);
      fit(boat, 260 * k, 110 * k);
      painted = '';
    },
    cancel: sendHome,
    reset() {
      shots = [];
      if (me.on === deck)
        me.on = null;
      park();
      ship.fired = false;
    },
    landed(g, speed) {
      if (g === deck && s.playing && speed && ship.mode === 'dock' && !s.finale)
        Object.assign(ship, { mode: 'flown', fuel: FUEL, cool: 0.15 });
    },
    /** The player flies, with the keys or towards his finger. */
    fly(dt, { left, right, up, down, shoot }) {
      if (ship.mode !== 'flown' || me.on !== deck)
        return false;
      const { edge, finger, view, pageEnd } = s;
      let x = Number(right) - Number(left);
      let y = Number(down) - Number(up);
      if (finger) {
        // A little over the finger, which would hide it.
        x = clamp((finger.x - ship.x) / 60, -1, 1);
        y = clamp((finger.y - 60 + view.top - ship.y) / 60, -1, 1);
      }
      const k = ease(dt, 6);
      ship.vx += (x * 640 - ship.vx) * k;
      ship.vy += (y * 560 - ship.vy) * k;
      if (Math.abs(x) > 0.4)
        ship.face = me.face = Math.sign(x);
      ship.x = clamp(ship.x + ship.vx * dt, edge.left, edge.right);
      ship.y = clamp(ship.y + ship.vy * dt, 90, pageEnd - 50);
      ship.flame = x ? 1 : 0.35;
      ship.cool -= dt;
      ship.fuel -= dt;
      Object.assign(me, { x: ship.x, y: ship.y, vx: 0, vy: 0 });
      if ((shoot || finger) && ship.cool <= 0) {
        fire();
        ship.cool = 0.19;
        ship.fired = true;
      }
      if (ship.fuel <= 0) {
        sendHome();
        me.vy = -860;
        me.squash = -0.35;
      }
      return true;
    },
    step(dt) {
      if (ship.mode === 'flown' && me.on !== deck)
        sendHome();
      if (ship.mode === 'trip' || ship.mode === 'home') {
        const { x, y } = ship.goal;
        ship.vx += ((x - ship.x) * 30 - ship.vx * 9.5) * dt;
        ship.vy += ((y - ship.y) * 30 - ship.vy * 9.5) * dt;
        ship.x += ship.vx * dt;
        ship.y += ship.vy * dt;
        ship.flame = clamp(Math.abs(ship.vx) / 260, 0.35, 1);
        if (ship.mode === 'home') {
          if (Math.abs(x - ship.x) > 60)
            ship.face = Math.sign(x - ship.x);
          if (flyTo(dock.x, dock.y)(dt))
            park();
        }
      }
      const speed = ship.mode === 'dock' || ship.mode === 'home' ? 0 : 1;
      stars.speed += (speed - stars.speed) * ease(dt, 3);
      if (stars.speed < 0.01)
        stars.speed = 0;
      stars.x += stars.speed * dt * 160 * ship.face;
      deck.w = 60 * scaleOf(s);
      deck.x = ship.x - deck.w / 2;
      deck.y = ship.mode === 'home' ? -1e4 : ship.y;
      moveShots(dt);
    },
    place() {
      const k = scaleOf(s);
      const d = devicePixelRatio;
      const flame = ship.flame ? Math.round(ship.flame * (0.8 + Math.random() * 0.3) * 10) / 10 : 0;
      boat.style.transform = `translate(${ship.x - 130 * k}px, ${ship.y - 60 * k}px)`;
      if (painted !== `${ship.face} ${flame}`) {
        painted = `${ship.face} ${flame}`;
        const c = boat.getContext('2d')!;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, boat.width, boat.height);
        c.setTransform(d, 0, 0, d, 130 * k * d, 60 * k * d);
        drawShip(c, k, { face: ship.face, flame });
      }
      if (stars.speed)
        drawStars(sky, stars.x, stars.speed);
    },
    draw(c) {
      const pill = (color: string, x: number, y: number, w: number, h: number, r: number): void => {
        c.fillStyle = color;
        c.beginPath();
        c.roundRect(x, y, w, h, r);
        c.fill();
      };
      for (const { x, y } of shots) pill('#ffd23f', x - 17, y - 4, 34, 8, 4);
      if (ship.mode !== 'flown' || !s.playing)
        return;
      const w = 90 * scaleOf(s);
      const x = ship.x - w / 2;
      const y = ship.y + 34 * scaleOf(s);
      pill('#3a3474', x, y, w, 6, 3);
      pill(ship.fuel < 3 ? '#ff6b66' : '#ffd23f', x, y, w * Math.max(0, ship.fuel / FUEL), 6, 3);
      if (ship.fired)
        return;
      const hint = matchMedia('(pointer: coarse)').matches ? 'Hold the screen' : 'Space';
      c.font = '600 15px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const wide = c.measureText(hint).width + 32;
      pill('#fff3da', ship.x - wide / 2, y + 16, wide, 28, 6);
      c.fillStyle = '#1b1740';
      c.fillText(hint, ship.x, y + 31);
      c.textAlign = 'start';
      c.textBaseline = 'alphabetic';
    },
    /** Takes the ship, shoots the title to pieces, and brings the ship back. */
    * script(perch) {
      yield goTo(s, deck, 0.5, 6);
      if (me.on !== deck)
        return;
      me.face = -1;
      ship.goal = { ...dock };
      yield wait(0.3);
      ship.mode = 'trip';
      const title = wordsOf(s, 'ship');
      const x = Math.min(s.edge.right, Math.max(...title.map(g => g.x + g.w)) + 125 * scaleOf(s));
      for (const g of title.reverse()) {
        yield flyTo(x, g.y + g.h * 0.55);
        fire();
        let t = 0;
        yield (dt) => {
          t += dt;
          return t > 0.9 || g.sand > 0;
        };
        yield wait(0.14);
      }
      yield wait(0.55);
      ship.face = me.face = 1;
      yield flyTo(dock.x, dock.y);
      park();
      me.face = -1;
      yield () => title.every(g => !(g.sand > 0));
      yield wait(0.15);
      yield goTo(s, perch.g, perch.f);
    },
  };
}
