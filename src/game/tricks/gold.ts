import type { Ground, State } from '../state';
import type { Toy } from './toy';

import { layer, looks } from '../draw';
import { box, make } from '../page';
import { goTo, hopUp, wait } from '../pilot';
import { COIN, drawCoin, drawMinion } from '../props';
import { clamp, ease, isSoft } from '../state';
import { JUMPS } from '../step';
import { fit, puff, scaleOf, wordsOf } from './toy';

interface Coin { column: number; goal: number; vy: number; x: number; y: number }
interface Line { baseline: number; left: number; right: number; words: Ground[] }
interface Hop { t: number; time: number; x: number; x0: number; y: number; y0: number }
export interface Minion { face: number; gone: boolean; hop: Hop | null; row: number; started: boolean; wait: number; walk: number; x: number; y: number }

const COLUMNS = 6;
const MOST = 42;
const PILE = { w: COLUMNS * (COIN.w + 1) + 10, h: 260 };

export interface Gold extends Toy {
  /** Draws the pile and the wave again, for the phone. */
  readonly count: number;
  copy: (c: CanvasRenderingContext2D) => void;
  /** Blows up the minion at this place, if there is one. */
  readonly minions: Minion[];
  hit: (x: number, y: number) => boolean;
}

/** Idle LoL: gold piles up while he sleeps, and waves of minions walk along the text. */
export function createGold(s: State, article: HTMLElement): Gold {
  const { me } = s;
  const canvas = make('canvas', 'gold');
  const figure = article.querySelector('figure')!;
  layer.prepend(canvas);
  const coins: Coin[] = [];
  const heights = Array.from<number>({ length: COLUMNS }).fill(0);
  let snooze = 0;
  let heap = '';
  let minions: Minion[] = [];
  let lines: Line[] = [];
  let wave = 0;
  let calm = 0.6;
  let title: Ground[] = [];

  function addCoin(): void {
    if (coins.length >= MOST)
      return;
    let column = 0;
    let best = Infinity;
    heights.forEach((height, i) => {
      const cost = height + Math.abs(i - (COLUMNS - 1) / 2) * 1.2 + Math.random() * 0.8;
      if (cost < best) {
        best = cost;
        column = i;
      }
    });
    coins.push({ column, x: 5 + (column + 0.5) * (COIN.w + 1) + Math.random() * 4 - 2, goal: PILE.h - heights[column]++ * (COIN.h - 1), y: 20 - Math.random() * 20, vy: 0 });
  }
  function loseCoin(): void {
    const coin = coins.pop();
    if (coin)
      heights[coin.column]--;
  }
  const pile = (): { x: number; y: number } => ({ x: title[0].x + title[0].w * 0.5 - PILE.w / 2, y: title[0].y + title[0].push - PILE.h });

  function readLines(): Line[] {
    const found: Line[] = [];
    for (const g of [...wordsOf(s, 'idle'), ...wordsOf(s, 'idle', 'p')]) {
      const line = found.find(({ baseline }) => Math.abs(baseline - g.baseline) < 6);
      if (line) {
        line.words.push(g);
        line.left = Math.min(line.left, g.x);
        line.right = Math.max(line.right, g.x + g.w);
      }
      else {
        found.push({ baseline: g.baseline, words: [g], left: g.x, right: g.x + g.w });
      }
    }
    return found.sort((a, b) => a.baseline - b.baseline);
  }
  function hop(m: Minion, x: number, y: number, time: number): void {
    m.hop = { x0: m.x, y0: m.y, x, y, time, t: 0 };
  }

  function sendWave(): void {
    const f = box(figure);
    const near = f.y < s.view.top + s.view.height * 0.85 && f.y + f.h > s.view.top + s.view.height * 0.15;
    if (!near)
      return;
    wave++;
    lines = readLines();
    for (let i = 0; i < Math.min(2 + wave, 7); i++) minions.push({ x: f.x + 24, y: f.y + f.h * 0.4, wait: i * 0.55, row: 0, walk: i, face: -1, started: false, gone: false, hop: null });
  }

  function walk(m: Minion, dt: number): void {
    const line = lines[m.row];
    if (!m.started) {
      m.started = true;
      hop(m, line.right - 12, line.words.at(-1)!.y, 0.55);
    }
    if (m.hop) {
      const h = m.hop;
      h.t = Math.min(1, h.t + dt / h.time);
      m.x = h.x0 + (h.x - h.x0) * h.t;
      m.y = h.y0 + (h.y - h.y0) * h.t - Math.sin(h.t * Math.PI) * 46;
      if (h.t === 1) {
        m.hop = null;
        m.face = m.row % 2 ? 1 : -1;
      }
      return;
    }
    m.x += m.face * 105 * dt;
    m.walk += dt * 13;
    const under = line.words.find(g => m.x > g.x - 4 && m.x < g.x + g.w + 4 && !(g.sand > 0));
    if (under)
      m.y += (under.y + under.push - m.y) * ease(dt, 22);
    if (m.face < 0 ? m.x >= line.left + 8 : m.x <= line.right - 8)
      return;
    const next = lines.at(++m.row);
    if (next) {
      hop(m, clamp(m.x, next.left + 12, next.right - 12), (m.face < 0 ? next.words[0] : next.words.at(-1)!).y, 0.3);
    }
    else {
      m.gone = true;
      puff(s, m.x, m.y, '#a98bf5');
    }
  }

  /** He lands on a minion, or bumps into it. */
  function meet(m: Minion): void {
    if (me.on?.kind === 'ship' || s.held || s.finale || m.gone)
      return;
    const size = 34 * scaleOf(s);
    const dx = me.x - m.x;
    if (Math.abs(dx) > (size + me.w) * 0.5 || me.y < m.y - size || me.y - me.h > m.y)
      return;
    if (!me.on && me.vy > 60 && me.y < m.y - size * 0.25) {
      const high = JUMPS.some(code => s.keys.has(code));
      m.gone = true;
      me.vy = high ? -980 : -560;
      me.leap = { t: 0, from: m.y, hop: !high, rising: false, brake: false };
      me.squash = -0.3;
      puff(s, m.x, m.y, '#a98bf5');
      puff(s, m.x, m.y, '#ffc93c');
      for (let i = 0; i < 3; i++) addCoin();
    }
    else if (me.on && Math.abs(dx) < (size + me.w) * 0.36 && !me.hurt) {
      Object.assign(me, { hurt: 0.8, on: null, thrown: true, vy: -520, vx: (Math.sign(dx) || 1) * 520 });
      me.leap = { t: 0, from: m.y, hop: true, rising: false, brake: false };
      for (let i = 0; i < 4; i++) loseCoin();
      puff(s, me.x, me.y, '#ffc93c');
    }
  }

  function moveMinions(dt: number): void {
    calm -= dt;
    if (!minions.length && calm < 0 && !s.finale)
      sendWave();
    for (const m of minions) {
      m.wait -= dt;
      if (m.wait > 0)
        continue;
      walk(m, dt);
      meet(m);
    }
    if (!minions.some(({ gone }) => gone))
      return;
    minions = minions.filter(({ gone }) => !gone);
    if (!minions.length)
      calm = 2.2;
  }

  function drawMinions(c: CanvasRenderingContext2D): void {
    const k = scaleOf(s);
    for (const m of minions) {
      if (!m.started)
        continue;
      c.save();
      c.translate(m.x, m.y);
      drawMinion(c, 32 * k, 34 * k, m);
      c.restore();
    }
  }

  return {
    get count() {
      return coins.length;
    },
    get minions() {
      return minions;
    },
    hit(x, y) {
      const m = minions.find(o => o.started && !o.gone && Math.abs(o.x - x) < 24 && y < o.y + 6 && y > o.y - 44);
      if (!m)
        return false;
      m.gone = true;
      puff(s, m.x, m.y, '#a98bf5');
      for (let i = 0; i < 3; i++) addCoin();
      return true;
    },
    copy(c) {
      if (coins.length)
        c.drawImage(canvas, pile().x, pile().y, PILE.w, PILE.h);
      drawMinions(c);
    },
    read() {
      title = wordsOf(s, 'idle');
      minions = [];
      fit(canvas, PILE.w, PILE.h);
      heap = '';
    },
    reset() {
      minions = [];
      wave = 0;
      calm = 0.6;
    },
    step(dt) {
      if (s.playing) {
        moveMinions(dt);
      }
      else if (looks.asleep && me.goal?.trick === 'idle') {
        snooze -= dt;
        if (snooze < 0) {
          snooze = 1.6;
          addCoin();
        }
      }
      for (const coin of coins) {
        if (coin.y >= coin.goal)
          continue;
        coin.vy += 1700 * dt;
        coin.y = Math.min(coin.goal, coin.y + coin.vy * dt);
      }
    },
    place() {
      const { x, y } = pile();
      canvas.style.transform = `translate(${x}px, ${y}px)`;
      const now = coins.map(coin => Math.floor(coin.y)).join();
      if (now === heap)
        return;
      heap = now;
      const c = canvas.getContext('2d')!;
      c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      c.clearRect(0, 0, PILE.w, PILE.h);
      for (const coin of coins) drawCoin(c, coin.x, coin.y);
    },
    draw(c) {
      if (s.playing)
        drawMinions(c);
    },
    /** Sleeps on the title, and wakes up rich. */
    * script(perch) {
      const [first] = title;
      let t = 0;
      let paid = 0;
      let snores = 0;
      me.nap = true;
      me.face = -1;
      yield (dt) => {
        t += dt;
        if (t > 0.9 + paid * 0.1 && paid < 30) {
          addCoin();
          paid++;
        }
        if (t > 0.5 + snores * 0.8) {
          snores++;
          s.bits.push({ x: me.x + me.w * 0.5, y: me.y - me.h, vx: 16, vy: -46, gravity: 0, life: 1.5, color: '#6a645b', r: 15 + snores * 2, text: 'z' });
        }
        return t > 4.7;
      };
      me.nap = false;
      me.shock = 1.4;
      me.gaze = { x: first.x, y: first.y - 20, w: first.w * 0.8 };
      yield wait(0.65);
      for (let i = 0; i < 2; i++) yield hopUp(s);
      for (let i = 0; i < 12; i++) s.bits.push({ x: first.x + first.w * 0.4, y: first.y - 40, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 520 - 120, life: 0.8, color: '#ffc93c', r: 7 });
      me.shock = 0;
      yield wait(0.7);
      me.gaze = null;
      yield goTo(s, perch.g, perch.f);
    },
  };
}

/** The word a shot flies into, if any. */
export const wordAt = (s: State, x: number, y: number): Ground | undefined => s.grounds.find(g => isSoft(g) && g.kind !== 'button' && !g.hidden && !(g.sand > 0) && x > g.x && x < g.x + g.w && y > g.y - 6 && y < g.y + g.h + 6);
