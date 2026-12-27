import { drawHero } from './hero.js';
import { COIN, drawCoin, drawMinion, drawShip } from './props.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (dt, k) => 1 - Math.exp(-dt * k);
const make = (tag, className) => Object.assign(document.createElement(tag), { className });
const box = (element) => { const r = element.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; };

/** The tricks of the four projects: gold, badge, phone and ship. `game` gives access to the world of `game.js`. */
export function createToys(game) {
  const { me, layer } = game;
  const idle = document.querySelector('[data-trick="idle"]'), phone = document.querySelector('.phone'), sky = document.querySelector('.stars');
  if (!idle || !phone || !sky) return null;
  const words = (trick, selector = 'h2') => [...document.querySelectorAll(`[data-trick="${trick}"] ${selector} .w`)].map(w => game.byElement.get(w));
  const gold = make('canvas', 'gold'), boat = make('canvas', 'boat'), bezel = make('div', 'bezel'), label = make('div', 'tag');
  label.textContent = '▲ Uses AI';
  layer.prepend(gold); layer.append(boat, bezel, label);
  let scale = 1;
  /** A small hop on the spot. A full jump would take him up to the line above. */
  const hopUp = (up = 520) => { let t = 0; return (dt) => { if (!t) { me.vy = -up; me.on = null; me.squash = -0.3; } t += dt; return t > 0.05 && !!me.on; }; };

  // ---- Idle LoL: gold piles up while he sleeps, and waves of minions walk along the text.
  const COLUMNS = 6, MOST = 42, PILE = { w: COLUMNS * (COIN.w + 1) + 10, h: 260 };
  let coins = [], heights = Array(COLUMNS).fill(0), snooze = 0;
  function addCoin() {
    if (coins.length >= MOST) return;
    let column = 0, best = Infinity;
    heights.forEach((h, i) => { const cost = h + Math.abs(i - (COLUMNS - 1) / 2) * 1.2 + Math.random() * 0.8; if (cost < best) { best = cost; column = i; } });
    coins.push({ column, x: 5 + (column + 0.5) * (COIN.w + 1) + Math.random() * 4 - 2, goal: PILE.h - heights[column]++ * (COIN.h - 1), y: 20 - Math.random() * 20, vy: 0 });
  }
  function loseCoin() { const coin = coins.pop(); if (coin) heights[coin.column]--; }
  let minions = [], wave = 0, calm = 0.6;
  function rows() {
    const lines = [];
    for (const g of [...words('idle'), ...words('idle', 'p')]) {
      const line = lines.find(l => Math.abs(l.baseline - g.baseline) < 6);
      if (line) { line.words.push(g); line.left = Math.min(line.left, g.x); line.right = Math.max(line.right, g.x + g.w); } else lines.push({ baseline: g.baseline, words: [g], left: g.x, right: g.x + g.w });
    }
    return lines.sort((a, b) => a.baseline - b.baseline);
  }
  let lines = [];
  const hop = (m, x, y, time) => { m.hop = { x0: m.x, y0: m.y, x, y, time, t: 0 }; };
  function moveMinions(dt) {
    const f = box(idle.querySelector('figure'));
    const near = f.y < scrollY + innerHeight * 0.85 && f.y + f.h > scrollY + innerHeight * 0.15;
    calm -= dt;
    if (!minions.length && near && calm < 0 && !game.finale) {
      wave++; lines = rows();
      for (let i = 0; i < Math.min(2 + wave, 7); i++) minions.push({ x: f.x + 24, y: f.y + f.h * 0.4, wait: i * 0.55, row: 0, walk: i, face: -1 });
    }
    for (const m of minions) {
      if ((m.wait -= dt) > 0) continue;
      const line = lines[m.row];
      if (!m.started) { m.started = true; hop(m, line.right - 12, line.words.at(-1).y, 0.55); }
      if (m.hop) {
        const h = m.hop; h.t = Math.min(1, h.t + dt / h.time);
        m.x = h.x0 + (h.x - h.x0) * h.t; m.y = h.y0 + (h.y - h.y0) * h.t - Math.sin(h.t * Math.PI) * 46;
        if (h.t === 1) { m.hop = null; m.face = m.row % 2 ? 1 : -1; }
      } else {
        m.x += m.face * 105 * dt; m.walk += dt * 13;
        const under = line.words.find(g => m.x > g.x - 4 && m.x < g.x + g.w + 4 && !(g.sand > 0));
        if (under) m.y += (under.y + under.push - m.y) * ease(dt, 22);
        if (m.face < 0 ? m.x < line.left + 8 : m.x > line.right - 8) {
          const next = lines[++m.row];
          if (next) hop(m, clamp(m.x, next.left + 12, next.right - 12), (m.face < 0 ? next.words[0] : next.words.at(-1)).y, 0.3);
          else { m.gone = true; puff(m, '#a98bf5'); }
        }
      }
      if (me.on?.ship || game.held || game.finale || m.gone) continue;
      const size = 34 * scale, dx = me.x - m.x;
      if (Math.abs(dx) > (size + me.w) * 0.5 || me.y < m.y - size || me.y - me.h > m.y) continue;
      if (!me.on && me.vy > 60 && me.y < m.y - size * 0.25) {
        m.gone = true; me.vy = game.jumping ? -980 : -560; me.leap = { from: m.y, hop: !game.jumping }; me.squash = -0.3; puff(m, '#a98bf5'); puff(m, '#ffc93c'); for (let i = 0; i < 3; i++) addCoin();
      } else if (me.on && Math.abs(dx) < (size + me.w) * 0.36 && !(me.hurt > 0)) {
        me.hurt = 0.8; me.on = null; me.thrown = true; me.leap = { from: m.y, hop: true }; me.vy = -520; me.vx = (Math.sign(dx) || 1) * 520;
        for (let i = 0; i < 4; i++) loseCoin(); puff({ x: me.x, y: me.y }, '#ffc93c');
      }
    }
    if (minions.some(m => m.gone)) { minions = minions.filter(m => !m.gone); if (!minions.length) calm = 2.2; }
  }
  function puff({ x, y }, color) { for (let i = 0; i < 10; i++) game.bit({ x, y: y - 14, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 380 - 60, life: 0.6, color, r: 6 }); }

  // ---- Steam AI Games Indicator: a badge pops out of the title and lands on his head.
  const tag = { state: 'off', x: 0, y: 0, w: 0, t: 0, angle: 0 };
  const head = () => me.y - me.h * (game.sitting ? 0.82 : 0.98) + 3;
  function moveTag(dt) {
    if (tag.state === 'fly') {
      tag.t = Math.min(1, tag.t + dt / 0.95); const k = tag.t;
      tag.x = tag.x0 + (me.x - tag.x0) * k; tag.y = tag.y0 + (head() - tag.y0) * k - Math.sin(k * Math.PI) * 190; tag.angle = (1 - k) * -9;
      if (k === 1) tag.state = 'on';
    } else if (tag.state === 'on') { tag.x = me.x; tag.y += (head() - tag.y) * ease(dt, 45); tag.angle = -0.1 + me.angle; }
    else if (tag.state === 'drop') { tag.vy += 1500 * dt; tag.x += tag.vx * dt; tag.y += tag.vy * dt; tag.angle += dt * 7; if (tag.vy > 1100) tag.state = 'off'; }
  }

  // ---- CareGame: the phone shows the game live, wherever he is, and he can go in.
  const screen = phone.firstElementChild, runner = { on: false, x: 0, speed: 0, words: [] }, camera = { x: 0, y: 0 };
  let inside = { x: 0, y: 0, w: 1, h: 1 }, shown = '', same = 0;
  const lid = () => game.grounds.find(g => g.element === phone);
  function run() {
    const g = lid(); let t = 0, leaving = false;
    Object.assign(runner, { on: false, x: 40 - (me.x - inside.x), speed: 0 });
    Object.assign(me, { on: null, auto: true, vx: 0, vy: -620, squash: -0.3, face: 1, gaze: null });
    const under = (x, reach) => runner.words.find(w => x + reach > w.x - runner.x && x - reach < w.x + w.w - runner.x);
    return (dt) => {
      const x = me.x - inside.x, before = me.vy;
      me.vy += game.G * dt; me.y += me.vy * dt;
      if (!leaving && me.vy > 0 && me.y > inside.y) runner.on = true;
      const floor = runner.on && under(x, me.w * 0.25), y = floor ? inside.y + floor.top : Infinity;
      let grounded = false;
      if (!leaving && before >= 0 && me.y >= y - 2 && me.y < y + 34) { grounded = true; if (before > 300) me.squash = Math.min(0.45, before / 2000); me.y = y; me.vy = 0; }
      if (grounded || t) { t += dt; runner.speed += (430 - runner.speed) * ease(dt, 4); }
      if (grounded) {
        const next = under(x + 46, 11);
        if (t > 4.6) { leaving = true; me.vy = -game.JUMP; me.squash = -0.35; } else if (!next || inside.y + next.top < me.y - 20) { me.vy = -640; me.squash = -0.25; }
      }
      if (!leaving && me.y > inside.y + inside.h) { me.y = inside.y + inside.h; me.vy = -860; }
      runner.x += runner.speed * dt; me.walk += runner.speed * dt * 0.055;
      me.show = { moving: grounded && runner.speed > 40, air: !grounded };
      if (!leaving || me.vy < 0 || me.y > g.y) return false;
      me.auto = false; me.show = null; runner.on = false; return true;
    };
  }
  function drawPhone(dt) {
    if (inside.y > scrollY + innerHeight || inside.y + inside.h < scrollY) return;
    const { edge } = game, zoom = inside.w / (edge.right - edge.left + 90);
    const goal = { x: (edge.left + edge.right) / 2, y: me.y - me.h * 1.4 };
    const k = Math.hypot(goal.x - camera.x, goal.y - camera.y) > 1500 ? 1 : ease(dt, 7);
    camera.x += (goal.x - camera.x) * k; camera.y += (goal.y - camera.y) * k;
    const now = [camera.x.toFixed(1), camera.y.toFixed(1), me.x.toFixed(1), me.y.toFixed(1), game.posed, runner.x, runner.on, ship.x.toFixed(1), coins.length, game.playing && game.time, game.grains].join();
    // A few frames more, for the phone inside the phone.
    if (now !== shown) { shown = now; same = 0; } else if (++same > 4) return;
    const c = screen.getContext('2d'), d = devicePixelRatio;
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#1b1740'; c.fillRect(0, 0, inside.w, inside.h); c.textBaseline = 'alphabetic';
    if (runner.on) {
      c.font = `400 ${runner.size}px Newsreader`; c.letterSpacing = '0px';
      for (const w of runner.words) {
        const x = w.x - runner.x; if (x > inside.w || x + w.w < 0) continue;
        c.fillStyle = '#fff3da'; c.fillText(w.text, x, runner.baseline);
        if (w.stop && x + w.w > me.x - inside.x + 10) { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(x + w.w + 7, runner.baseline - 6, 7, 0, 7); c.fill(); }
      }
      return;
    }
    c.translate(inside.w / 2, inside.h / 2); c.scale(zoom, zoom); c.translate(-camera.x, -camera.y);
    const high = inside.h / zoom / 2 + 60, seen = g => g.y0 < camera.y + high && g.y0 + g.h > camera.y - high;
    for (const g of game.grounds) {
      if (!seen(g) || g.hidden) continue;
      if (g.button) { c.fillStyle = '#ff6a3d'; c.beginPath(); c.roundRect(g.x, g.y + g.push, g.w, g.h, 16); c.fill(); continue; }
      if (g.word) {
        if (g.sand > 0) continue;
        c.font = `400 ${g.size}px Newsreader`; c.letterSpacing = g.size > 40 ? `${-g.size * (g.letter ? 0.035 : 0.025)}px` : '0px'; c.fillStyle = '#fff3da';
        c.fillText(g.text.replace(/\.$/, ''), g.x, g.baseline + g.dy + g.push);
      } else if (g.element?.tagName === 'FIGURE') {
        const f = box(g.element), img = g.element.querySelector('img');
        c.save(); c.beginPath(); c.roundRect(f.x, f.y, f.w, f.h, 20); c.clip();
        // The phone shows itself, with what it showed one frame ago.
        if (img) c.drawImage(img, f.x, f.y, f.w, f.h); else { c.fillStyle = '#0b0a20'; c.fillRect(f.x, f.y, f.w, f.h); c.drawImage(g.element.firstElementChild, ...(g.element === phone ? [inside.x, inside.y, inside.w, inside.h] : [f.x, f.y, f.w, f.h])); }
        c.restore();
      } else if (g.plain && g.element) { c.fillStyle = '#3a3474'; c.fillRect(g.x, g.y, g.w, 2); }
    }
    c.fillStyle = '#ffd23f';
    for (const s of game.stops) if (s.state === 'free' && seen(s.g) && !(s.g.sand > 0)) { c.beginPath(); c.arc(s.g.x + s.x, s.g.y + s.g.push + s.y - 2, s.r, 0, 7); c.fill(); }
    if (coins.length) c.drawImage(gold, pile().x, pile().y, PILE.w, PILE.h);
    for (const m of minions) if (m.started) { c.save(); c.translate(m.x, m.y); drawMinion(c, 32 * scale, 34 * scale, m); c.restore(); }
    c.save(); c.translate(me.x, me.y); drawHero(c, me.w, me.h, game.pose); c.restore();
    c.save(); c.translate(ship.x, ship.y); drawShip(c, scale, ship); c.restore();
  }

  // ---- Epitech R-Type: a ship to ride, which shoots words to pieces.
  const ship = { x: 0, y: 0, vx: 0, vy: 0, face: -1, mode: 'dock', goal: null, flame: 0, fuel: 0, cool: 0, fired: false }, FUEL = 12;
  const deck = () => game.grounds.find(g => g.ship);
  let shots = [], dock = { x: 0, y: 0 }, stars = { x: 0, speed: 0 }, painted = '';
  function fire() { shots.push({ x: ship.x + ship.face * 92 * scale, y: ship.y + 5 * scale, dir: ship.face, life: 0.9 }); ship.vx -= ship.face * 90; }
  const fly = (x, y) => () => { ship.goal = { x, y }; return Math.hypot(x - ship.x, y - ship.y) < 8 && Math.hypot(ship.vx, ship.vy) < 60; };
  function moveShip(dt) {
    if (ship.mode === 'trip' || ship.mode === 'home') {
      const { x, y } = ship.goal;
      ship.vx += ((x - ship.x) * 30 - ship.vx * 9.5) * dt; ship.vy += ((y - ship.y) * 30 - ship.vy * 9.5) * dt;
      ship.x += ship.vx * dt; ship.y += ship.vy * dt; ship.flame = clamp(Math.abs(ship.vx) / 260, 0.35, 1);
      if (ship.mode === 'home') { if (Math.abs(x - ship.x) > 60) ship.face = Math.sign(x - ship.x); if (fly(dock.x, dock.y)()) park(); }
    }
    const speed = ship.mode === 'dock' || ship.mode === 'home' ? 0 : 1;
    stars.speed += (speed - stars.speed) * ease(dt, 3); if (stars.speed < 0.01) stars.speed = 0; stars.x += stars.speed * dt * 160 * ship.face;
    const g = deck(); if (g) { g.w = 60 * scale; g.x = ship.x - g.w / 2; g.y = ship.mode === 'home' ? -1e4 : ship.y; }
    for (const s of shots) {
      s.x += s.dir * 1500 * dt; s.life -= dt;
      const hit = game.grounds.find(g => g.word && !g.button && !g.hidden && !(g.sand > 0) && s.x > g.x && s.x < g.x + g.w && s.y > g.y - 6 && s.y < g.y + g.h + 6);
      if (hit) { game.crumble(hit, game.playing ? 3.2 : 2.4); s.life = 0; }
      const m = minions.find(o => o.started && Math.abs(o.x - s.x) < 24 && s.y < o.y + 6 && s.y > o.y - 44);
      if (m) { m.gone = true; s.life = 0; puff(m, '#a98bf5'); for (let i = 0; i < 3; i++) addCoin(); }
    }
    if (shots.length) shots = shots.filter(s => s.life > 0);
  }
  function park() { Object.assign(ship, { ...dock, vx: 0, vy: 0, face: -1, mode: 'dock', goal: null, flame: 0 }); }
  function sendHome() { if (ship.mode === 'dock') return; ship.mode = 'home'; ship.goal = dock; if (me.on?.ship) me.on = null; }
  function drawSky() {
    const canvas = sky.firstElementChild, c = canvas.getContext('2d'), { width: w, height: h } = canvas;
    c.fillStyle = '#131035'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const near = 1 + i % 3, x = (((i * 0.6180339 % 1) * w - stars.x * near * 0.6 * devicePixelRatio) % w + w) % w, y = (i * 0.7548777 % 1) * h, r = near * 1.1 * devicePixelRatio;
      c.fillStyle = ['#6d63ab', '#b9aee0', '#fff3da'][near - 1]; c.fillRect(x, y, r * (1 + stars.speed * near * 2), r);
    }
  }

  const pile = () => { const g = words('idle')[0]; return { x: g.x + g.w * 0.5 - PILE.w / 2, y: g.y + g.push - PILE.h }; };
  function size(canvas, w, h) { canvas.width = w * devicePixelRatio; canvas.height = h * devicePixelRatio; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; }

  return {
    ship,
    get flying() { return ship.mode === 'flown' && !!me.on?.ship; },
    get busy() { return shots.length > 0; },
    get minions() { return minions; },
    get tag() { return tag; },
    get runner() { return runner; },
    get coins() { return coins; },
    /** Called each time the page has been measured. */
    read() {
      scale = me.h / 53; const p = box(phone), s = box(sky);
      Object.assign(bezel.style, { width: `${p.w}px`, height: `${p.h}px`, transform: `translate(${p.x}px, ${p.y}px)` });
      inside = { x: p.x + 14, y: p.y + 14, w: p.w - 28, h: p.h - 28 }; screen.width = inside.w * devicePixelRatio; screen.height = inside.h * devicePixelRatio; shown = '';
      const c = screen.getContext('2d'); runner.size = clamp(inside.h * 0.19, 26, 52); runner.baseline = Math.round(inside.h * 0.86);
      c.font = `400 ${runner.size}px Newsreader`; let x = 0;
      runner.words = [...document.querySelectorAll('[data-trick="phone"] p')][0].textContent.split(/\s+/).map((text, i) => {
        const m = c.measureText(text.replace(/\.$/, '')), w = { text: text.replace(/\.$/, ''), stop: text.endsWith('.'), x, w: m.width, top: runner.baseline - m.actualBoundingBoxAscent };
        x += m.width + (i % 4 === 3 ? 115 : 12); return w;
      });
      dock = { x: s.x + s.w / 2, y: s.y + s.h / 2 }; park();
      game.grounds.push(game.ground(null, dock.x, dock.y, 60, 1, { plain: true, ship: true }));
      const f = sky.firstElementChild; f.width = f.clientWidth * devicePixelRatio; f.height = f.clientHeight * devicePixelRatio; drawSky();
      size(boat, 260 * scale, 110 * scale); size(gold, PILE.w, PILE.h); painted = '';
    },
    /** Stops what he was doing. */
    cancel() { runner.on = false; me.show = null; me.nap = false; sendHome(); },
    /** Between reading and playing. */
    reset() {
      minions = []; shots = []; wave = 0; calm = 0.6; tag.state = 'off'; me.hurt = 0; if (me.on?.ship) me.on = null; park(); ship.fired = false;
      for (const g of game.grounds) g.badge = null;
    },
    leave(perch) { if (tag.state === 'on' && perch.trick !== 'ai') Object.assign(tag, { state: 'drop', vx: -me.face * 90, vy: -320 }); },
    landed(g, speed) {
      if (!game.playing || !speed) return;
      if (g.zone === 'ai' && !g.badge) g.badge = { at: game.time };
      if (g.ship && ship.mode === 'dock' && !game.finale) Object.assign(ship, { mode: 'flown', fuel: FUEL, cool: 0.15 });
    },
    /** The player flies. */
    fly(dt, { left, right, up, down, shoot }) {
      const x = (right ? 1 : 0) - (left ? 1 : 0), y = (down ? 1 : 0) - (up ? 1 : 0), k = ease(dt, 6);
      ship.vx += (x * 640 - ship.vx) * k; ship.vy += (y * 560 - ship.vy) * k; if (x) ship.face = me.face = x;
      ship.x = clamp(ship.x + ship.vx * dt, game.edge.left, game.edge.right); ship.y = clamp(ship.y + ship.vy * dt, 90, game.pageEnd - 50);
      ship.flame = x ? 1 : 0.35; ship.cool -= dt; ship.fuel -= dt; me.x = ship.x; me.y = ship.y; me.vx = me.vy = 0;
      if (shoot && ship.cool <= 0) { fire(); ship.cool = 0.19; ship.fired = true; }
      if (ship.fuel <= 0) { sendHome(); me.vy = -860; me.squash = -0.35; }
    },
    step(dt) {
      if (game.playing) moveMinions(dt); else if (game.asleep && me.goal?.trick === 'idle') { snooze -= dt; if (snooze < 0) { snooze = 1.6; addCoin(); } }
      for (const p of coins) if (p.y < p.goal) { p.vy += 1700 * dt; p.y = Math.min(p.goal, p.y + p.vy * dt); }
      me.hurt = Math.max(0, (me.hurt ?? 0) - dt);
      if (ship.mode === 'flown' && !me.on?.ship) sendHome();
      moveTag(dt); moveShip(dt);
    },
    /** What belongs to the page: these scroll with it. */
    place(dt) {
      const p = pile(); gold.style.transform = `translate(${p.x}px, ${p.y}px)`;
      const heap = coins.map(o => o.y | 0).join();
      if (heap !== gold.heap) { gold.heap = heap; const c = gold.getContext('2d'); c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); c.clearRect(0, 0, PILE.w, PILE.h); for (const o of coins) drawCoin(c, o.x, o.y); }
      const flame = ship.flame ? Math.round((ship.flame * (0.8 + Math.random() * 0.3)) * 10) / 10 : 0;
      boat.style.transform = `translate(${ship.x - 130 * scale}px, ${ship.y - 60 * scale}px)`;
      if (painted !== `${ship.face} ${flame}`) {
        painted = `${ship.face} ${flame}`; const c = boat.getContext('2d'), d = devicePixelRatio;
        c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, boat.width, boat.height); c.setTransform(d, 0, 0, d, 130 * scale * d, 60 * scale * d); drawShip(c, scale, { face: ship.face, flame });
      }
      label.style.visibility = tag.state === 'off' ? '' : 'visible';
      if (tag.state !== 'off') label.style.transform = `translate(${tag.x - label.offsetWidth / 2}px, ${tag.y - label.offsetHeight}px) rotate(${tag.angle}rad)`;
      if (stars.speed) drawSky();
      drawPhone(dt);
    },
    /** What moves over the page. */
    draw(c) {
      for (const s of shots) { c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(s.x - 17, s.y - 4, 34, 8, 4); c.fill(); }
      if (!game.playing) return;
      for (const m of minions) if (m.started) { c.save(); c.translate(m.x, m.y); drawMinion(c, 32 * scale, 34 * scale, m); c.restore(); }
      c.textBaseline = 'middle'; c.textAlign = 'center';
      for (const g of game.grounds) if (g.badge && !(g.sand > 0)) {
        const t = (game.time - g.badge.at) * 7, k = t < 1 ? t * 1.25 : Math.max(1, 1.25 - (t - 1) * 0.25);
        c.save(); c.translate(g.x + g.w, g.y + g.push - 4); c.rotate(-0.08); c.scale(k, k); c.fillStyle = '#ff6b66'; c.fillRect(-36, -10, 72, 20);
        c.fillStyle = '#1d1b18'; c.font = '600 11.5px system-ui, sans-serif'; c.fillText('▲ USES AI', 0, 0.5); c.restore();
      }
      if (ship.mode === 'flown') {
        const w = 90 * scale, x = ship.x - w / 2, y = ship.y + 34 * scale;
        c.fillStyle = '#3a3474'; c.beginPath(); c.roundRect(x, y, w, 6, 3); c.fill(); c.fillStyle = ship.fuel < 3 ? '#ff6b66' : '#ffd23f'; c.beginPath(); c.roundRect(x, y, w * Math.max(0, ship.fuel / FUEL), 6, 3); c.fill();
        if (!ship.fired) { c.fillStyle = '#fff3da'; c.beginPath(); c.roundRect(ship.x - 38, y + 16, 76, 28, 6); c.fill(); c.fillStyle = '#1b1740'; c.font = '600 15px system-ui, sans-serif'; c.fillText('Space', ship.x, y + 31); }
      }
      c.textAlign = 'start'; c.textBaseline = 'alphabetic';
    },
    tricks: {
      /** Sleeps on the title, and wakes up rich. */
      * idle(p) {
        const [first] = words('idle'); let t = 0, n = 0, z = 0; me.nap = true; me.face = -1;
        yield (dt) => {
          t += dt;
          if (t > 0.9 + n * 0.1 && n < 30) { addCoin(); n++; }
          if (t > 0.5 + z * 0.8) { z++; game.bit({ x: me.x + me.w * 0.5, y: me.y - me.h, vx: 16, vy: -46, g: 0, life: 1.5, color: '#6a645b', r: 15 + z * 2, text: 'z' }); }
          return t > 4.7;
        };
        me.nap = false; me.shock = 1.4; me.gaze = { x: first.x, y: first.y - 20, w: first.w * 0.8 }; yield game.wait(0.65);
        for (let i = 0; i < 2; i++) { yield hopUp(); }
        for (let i = 0; i < 12; i++) game.bit({ x: first.x + first.w * 0.4, y: first.y - 40, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 520 - 120, life: 0.8, color: '#ffc93c', r: 7 });
        me.shock = 0; yield game.wait(0.7); me.gaze = null; yield game.goTo(p.g, p.f);
      },
      /** The badge of the project comes out of the word "AI", and lands on him. */
      * ai(p) {
        const from = words('ai').find(g => g.text === 'AI') ?? p.g;
        yield hopUp(); from.speed -= 520;
        Object.assign(tag, { state: 'fly', t: 0, x0: from.x + from.w / 2, y0: from.y, x: from.x, y: from.y, w: 0 }); me.gaze = tag; me.shock = 0.7;
        yield () => tag.state === 'on';
        me.squash = 0.5; me.shock = 1.3; yield game.wait(0.7);
        for (let i = 0; i < 3; i++) { me.face *= -1; yield game.wait(0.16); }
        yield hopUp(); yield game.wait(0.5); me.gaze = null; me.shock = 0; yield game.goTo(p.g, p.f);
      },
      /** Drops into the phone, runs through the game it streams, and jumps back out. */
      * phone(p) {
        const g = lid(); yield game.goTo(g, 0.4, 6); if (me.on !== g) return;
        me.gaze = { x: me.x, y: g.y + 130, w: 0 }; yield game.wait(0.5);
        yield run(); yield game.fall(); yield game.wait(0.35); yield game.goTo(p.g, p.f);
      },
      /** Takes the ship, shoots the title to pieces, and brings the ship back. */
      * ship(p) {
        yield game.goTo(deck(), 0.5, 6); if (!me.on?.ship) return;
        me.face = -1; ship.goal = { ...dock }; yield game.wait(0.3); ship.mode = 'trip'; ship.goal = { ...dock };
        const title = words('ship'), x = Math.min(dock.x, Math.max(...title.map(g => g.x + g.w)) + 125 * scale);
        for (const g of title.toReversed()) {
          yield fly(x, g.y + g.h * 0.55); fire(); let t = 0;
          yield dt => (t += dt) > 0.9 || g.sand > 0; yield game.wait(0.14);
        }
        yield game.wait(0.55); ship.face = me.face = 1; yield fly(dock.x, dock.y); park(); me.face = -1;
        yield () => title.every(g => !(g.sand > 0)); yield game.wait(0.15); yield game.goTo(p.g, p.f);
      },
    },
  };
}
