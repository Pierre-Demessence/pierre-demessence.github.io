import { drawHero, lookAt } from './hero.js';
import { createToys } from './toys.js';

await document.fonts.ready;
await Promise.all([document.fonts.load('400 100px Newsreader'), document.fonts.load('400 20px Newsreader')]);
const root = document.documentElement;
const $ = (s, from = document) => [...from.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** On the "page not found" page he wanders around instead of following the reader. */
const LOST = document.body.dataset.page === 'lost';
history.scrollRestoration = 'manual'; scrollTo(0, 0);

// ---- The page as a world: every word is something to stand on, every full stop something to collect.
for (const line of $('h1 .line')) line.replaceChildren(...[...line.textContent].map(c => c === ' ' ? ' ' : Object.assign(document.createElement('span'), { className: 'l', textContent: c })));
for (const element of $('[data-solid]')) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const piece = document.createDocumentFragment();
    for (const part of node.textContent.split(/(\s+)/)) {
      if (!part.trim()) { piece.append(part); continue; }
      const word = document.createElement('span');
      word.className = 'w';
      if (part.endsWith('.')) { word.append(part.slice(0, -1)); const stop = document.createElement('span'); stop.className = 'stop'; stop.textContent = '.'; word.append(stop); }
      else word.textContent = part;
      piece.append(word);
    }
    node.replaceWith(piece);
  }
}

const measure = document.createElement('canvas').getContext('2d');
const space = document.querySelector('[data-world="space"]');
let grounds = [], stops = [], zones = [], perches = [], byElement = new Map(), edge = { left: 0, right: 0 }, pageEnd = 0;
const ground = (element, x, y, w, h, more) => ({ element, x, y, w, h, x0: x, y0: y, dx: 0, dy: 0, push: 0, speed: 0, sand: 0, ...more });

/** Reads where the words are. Tops follow the ink of each word, not its line box. */
function readPage() {
  for (const element of $('.w, .l, .invite')) element.style.transform = '';
  grounds = []; stops = []; zones = []; byElement = new Map(); const column = document.querySelector('main').getBoundingClientRect(), right = Math.max(column.right, ...$('.hero').map(h => h.getBoundingClientRect().right)); edge = { left: column.left, right, width: right - column.left }; pageEnd = column.bottom + scrollY;
  for (const element of $('.w, .l')) {
    const style = getComputedStyle(element), text = element.textContent, box = element.getBoundingClientRect();
    measure.font = `${style.fontWeight} ${style.fontSize} Newsreader`;
    const m = measure.measureText(text), size = parseFloat(style.fontSize);
    const baseline = box.top + scrollY + (element.offsetHeight - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
    const g = ground(element, box.left, baseline - m.actualBoundingBoxAscent, box.width, m.actualBoundingBoxAscent, { text, size, baseline, letter: element.classList.contains('l'), word: true, zone: element.closest('[data-world]')?.dataset.world });
    grounds.push(g); byElement.set(element, g);
    const stop = element.querySelector('.stop');
    if (stop) { const r = stop.getBoundingClientRect(); stops.push({ element: stop, g, x: r.left + r.width / 2 - box.left, y: baseline - size * 0.06 - g.y, r: Math.max(7, size * 0.1), size, state: 'free' }); }
  }
  for (const rule of $('article, .about, .end')) { const r = rule.getBoundingClientRect(); grounds.push(ground(rule, r.left, r.top + scrollY, r.width, 1, { plain: true })); }
  if (space) bodies.forEach((_, i) => grounds.push(ground(null, 0, -1e4, 0, 1, { plain: true, body: i })));
  for (const bar of $('.bars i')) { const r = bar.getBoundingClientRect(); grounds.push(ground(bar, r.left, r.top + scrollY, r.width, r.height, { bar: true, phase: grounds.length })); }
  for (const f of $('figure')) { const r = f.getBoundingClientRect(); zones.push({ kind: f.dataset.world, x: r.left, y: r.top + scrollY, w: r.width, h: r.height }); if (!f.classList.contains('bars')) grounds.push(ground(f, r.left, r.top + scrollY, r.width, 8, { plain: true })); }
  // The button that starts the game is something to stand on, and so is the end of the page.
  const invite = document.querySelector('.invite');
  // Its size is kept when its text changes, since he may be standing on it.
  if (invite) { if (!playing) { invite.style.minWidth = ''; invite.style.minWidth = `${Math.ceil(invite.offsetWidth)}px`; } invite.style.minHeight = `${invite.offsetHeight}px`; invite.style.scale = 1; const r = invite.getBoundingClientRect(); invite.style.scale = ''; grounds.push(ground(invite, r.left, r.top + scrollY, r.width, r.height, { word: true, button: true })); }
  if (!LOST) grounds.push(ground(null, edge.left - 200, pageEnd - 6, edge.width + 400, 6, { plain: true }));
  layer.style.height = `${pageEnd}px`; toys?.read();
  // Where he sits in each part of the page, and the trick he shows there once.
  const done = perches.map(p => p.done);
  perches = $('article h2, .about h2, .end h2').map(title => ({ g: byElement.get($('.w', title).at(-1)), f: 0.6, trick: title.closest('[data-trick]')?.dataset.trick }));
  if (invite) perches.unshift({ g: grounds.find(g => g.button), f: 0.5 });
  perches.forEach((p, i) => { p.done = done[i]; });
}
const top = g => g.y + (g.hidden ? 0 : g.push);
/** Puts a word where it was dragged to, plus its bounce. */
/** How deep a word waits under its line in the opening, in font sizes. */
const depth = g => g.letter ? 1.1 : 1.7;
function place(g) { g.x = g.x0 + g.dx; g.y = g.y0 + g.dy; g.element.style.transform = g.dx || g.dy || g.push ? `translate(${g.dx}px, ${g.dy + g.push}px)` : ''; if (g.rising) g.element.style.clipPath = g.push ? `inset(-40% -40% ${Math.max(0, g.push)}px)` : ''; }

// ---- Drawings at rest: planets on their orbits, and dunes.
const bodies = [[0.5, 0.5, 0.115, '#ffb347'], [0.5, 0.5, 0.022, '#e4572e', 0.19, 0.6], [0.5, 0.5, 0.036, '#4a8fe7', 0.29, 2.5], [0.5, 0.5, 0.027, '#8a6fd1', 0.385, 4.4], [0.5, 0.5, 0.055, '#3aa17e', 0.52, 5.7]];
const orbit = { time: 0, rate: 0, goal: 0, solid: false };
function fit(figure) { figure.width = figure.clientWidth * devicePixelRatio; figure.height = figure.clientHeight * devicePixelRatio; return [figure.getContext('2d'), figure.width, figure.height]; }
function drawDunes() {
  for (const figure of $('[data-dunes]')) {
    const [c, w, h] = fit(figure);
    ['#f3c969', '#eaa93f', '#dc8330', '#b9562a'].forEach((color, i) => {
      c.fillStyle = color; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.42 + i * 0.145 + 0.07 * Math.sin(x / w * 5.2 + i * 1.9) + 0.02 * Math.sin(x / w * 13 + i)));
      c.lineTo(w, h); c.fill();
    });
  }
}
function drawSpace() {
  if (!space) return;
  const [c, w, h] = fit(space.firstElementChild);
  c.strokeStyle = playing ? '#b9aee0' : '#6a645b'; c.globalAlpha = 0.45; c.lineWidth = 1.25 * devicePixelRatio;
  for (const [x, y, , , far] of bodies) if (far) { c.beginPath(); c.ellipse(x * w, y * h, far * h * 1.25, far * h * 0.82, -0.25, 0, 7); c.stroke(); }
  c.globalAlpha = 1;
  bodies.forEach((b, i) => { const p = bodyAt(i, w, h); c.fillStyle = b[3]; c.beginPath(); c.arc(p.x, p.y, b[2] * h, 0, 7); c.fill(); });
}
function bodyAt(i, w, h) {
  const [x, y, , , far, start = 0] = bodies[i];
  if (!far) return { x: x * w, y: y * h };
  const a = start + orbit.time * 0.048 / far ** 1.5, u = Math.cos(a) * far * h * 1.25, v = Math.sin(a) * far * h * 0.82;
  return { x: x * w + u * Math.cos(0.25) + v * Math.sin(0.25), y: y * h - u * Math.sin(0.25) + v * Math.cos(0.25) };
}

// ---- The character. He is an element of the page, so that he scrolls with the words without lagging behind.
// The layer cuts him off at the end of the page: if he hung out of it, the page would grow as he falls.
const layer = Object.assign(document.createElement('div'), { className: 'layer' });
const him = Object.assign(document.createElement('div'), { className: 'him' });
const skin = document.createElement('canvas'); him.append(skin); layer.setAttribute('aria-hidden', 'true'); layer.append(him); document.body.append(layer);
const world = document.querySelector('.world'), view = world.getContext('2d');
const me = { x: 0, y: 0, vx: 0, vy: 0, on: null, onX: 0, face: 1, walk: 0, squash: 0, w: 30, h: 38, blink: 2, coyote: 0, look: [0, 0], angle: 0, kick: 0, cling: 0, reach: 0, auto: false, camera: 0, free: false, goal: null, thrown: false };
/** The keys he presses when he moves by himself. He has the same legs as the player. */
const pilot = { left: false, right: false, down: false };
const keys = new Set(), mouse = { x: -1, y: -1 };
let playing = false, act = LOST ? 'rest' : 'enter', grains = [], bits = [], time = 0, buffer = 0, idle = 0, scrollSpeed = 0, lastScroll = 0;
let script = null, task = null, held = null, drag = null, link = null, finale = false;
let pose = {}, asleep = false, resting = false;
const toys = createToys({
  me, layer, ground, crumble, goTo, wait: s => wait(s), fall: () => fall(), jump: () => jump(), bit: b => bits.push(b),
  get G() { return G; }, get JUMP() { return JUMP; }, get byElement() { return byElement; }, get grounds() { return grounds; }, get stops() { return stops; }, get edge() { return edge; }, get pageEnd() { return pageEnd; },
  get playing() { return playing; }, get finale() { return finale; }, get held() { return !!held; }, get jumping() { return JUMPS.some(code => keys.has(code)); }, get time() { return time; }, get grains() { return grains.length; }, get pose() { return pose; }, get posed() { return posed; }, get asleep() { return asleep; }, get sitting() { return resting; },
});

function resize() {
  world.width = innerWidth * devicePixelRatio; world.height = innerHeight * devicePixelRatio;
  const s = clamp(document.querySelector('main').clientWidth / 1238, 0.8, 1.1); me.w = 42 * s; me.h = 53 * s;
  skin.width = skin.height = me.h * 3.2 * devicePixelRatio; skin.style.width = skin.style.height = `${me.h * 3.2}px`;
  skin.style.left = `${me.w / 2 + 8 - me.h * 1.6}px`; skin.style.top = `${me.h + 6 - me.h * 2.2}px`;
  him.style.width = `${me.w + 16}px`; him.style.height = `${me.h + 8}px`; posed = '';
  readPage(); drawDunes(); drawSpace();
}
let posed = '';
resize();
addEventListener('resize', () => {
  if (act === 'enter') return;
  cancel(); for (const s of stops) s.element.classList.remove('gone');
  const got = stops.map(s => s.state); resize(); stops.forEach((s, i) => { s.state = got[i]; s.element.classList.toggle('gone', got[i] === 'got'); });
  const p = perches.find(o => seen(o.g)) ?? perches[0]; Object.assign(me, { x: p.g.x + p.g.w * p.f, y: p.g.y, vx: 0, vy: 0, goal: null }); stand(p.g, 0);
});

const letters = grounds.filter(g => g.letter);
const split = $('h1 .line')[0].children.length, seconds = letters.slice(split);
if (LOST) { Object.assign(me, { x: letters[0].x + letters[0].w / 2, y: letters[0].y }); stand(letters[0], 0); root.classList.add('ready'); }
else {
  for (const g of grounds) if (g.word && !g.button && g.y < innerHeight + scrollY) { g.hidden = g.rising = true; g.push = g.size * depth(g); g.at = Infinity; place(g); }
  Object.assign(me, { x: -200, y: -20 });
}
root.classList.add('set');

/** A word falls apart into grains taken from its own pixels, which then fly back into place. */
function crumble(g, seconds) {
  g.sand = seconds; g.element.style.visibility = 'hidden';
  const w = Math.ceil(g.w) + 8, h = Math.ceil(g.size * 1.4), c = document.createElement('canvas'); c.width = w; c.height = h;
  const p = c.getContext('2d'); p.font = `400 ${g.size}px Newsreader`; p.fillText(g.text, 0, g.size);
  const data = p.getImageData(0, 0, w, h).data, step = g.size > 50 ? 3 : 2;
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (data[(x + y * w) * 4 + 3] > 110) {
    const hy = g.baseline - g.y0 - g.size + y;
    grains.push({ g, hx: x, hy, x: g.x + x, y: g.y + hy, vx: (Math.random() - 0.5) * 60, vy: Math.random() * 60, wait: Math.random() * 0.3 + (h - y) / h * 0.12, r: step });
  }
}
const BACK = 0.7;

// ---- What he does by himself, written as small scripts. Each `yield` hands over a task, called until it returns true.
const wait = seconds => dt => (seconds -= dt) <= 0;
const fall = () => () => !!me.on;
const RUN = 500, JUMP = 1120, G = 2300, FALL = 1500, REACH = JUMP ** 2 / 2 / G * 0.93;
// A jump rises for as long as the key is held, up to the height that JUMP would give. By himself he always holds.
// A short press is a hop: it brings him back to the line he left, since the next one is too close to jump under.
const LIFT = 760, HOLD = (JUMP ** 2 - LIFT ** 2) / 2 / G / LIFT, HOP = 0.12, EASY = 280, JUMPS = ['Space', 'ArrowUp', 'KeyW'];
const release = () => { pilot.left = pilot.right = pilot.down = false; };
/** Runs towards `x`, and lets go early enough to slide to a stop there. */
function steer(x) {
  const d = x - me.x, slide = Math.abs(me.vx) / (me.on ? 16 : 7) * 0.85;
  pilot.right = d > Math.max(3, slide); pilot.left = -d > Math.max(3, slide);
  return Math.abs(d) < 7 && Math.abs(me.vx) < 60;
}
/** One step from ground `a`, at `x`, to ground `b`: on foot, with a jump, or dropping down. */
function reach(a, x, b) {
  const m = Math.min(b.w / 2, me.w * 0.3), to = clamp(x, b.x + m, b.x + b.w - m), from = clamp(to, a.x, a.x + a.w), gap = Math.abs(to - from), rise = top(a) - top(b), walk = Math.abs(from - x) / RUN;
  if (Math.abs(rise) < 14 && gap < me.w * 0.55) return { kind: 'walk', b, to, cost: walk + gap / RUN };
  if (rise > REACH) return null;
  const drop = rise < -14 ? Math.sqrt(-2 * rise / G) : 0;
  if (drop && gap < RUN * drop * 0.7) return { kind: 'drop', b, to, cost: walk + drop + 0.08 };
  const air = (JUMP + Math.sqrt(JUMP ** 2 - 2 * G * rise)) / G;
  return gap < RUN * air * 0.75 ? { kind: 'jump', b, to, far: RUN * air * 0.75, cost: walk + air + 0.12 } : null;
}
/** The first step of the quickest way to `goal`, or null. */
function route(goal) {
  const best = new Map([[me.on, { cost: 0, x: me.x, first: null }]]), open = new Set([me.on]);
  while (open.size) {
    let a = null; for (const g of open) if (!a || best.get(g).cost < best.get(a).cost) a = g;
    open.delete(a); const at = best.get(a); at.closed = true;
    if (a === goal) return at.first;
    for (const b of grounds) {
      if (b === a || b.sand > 0 || b.hidden || b.y < 0 || best.get(b)?.closed) continue;
      const step = reach(a, at.x, b); if (!step) continue;
      const cost = at.cost + step.cost;
      if (cost < (best.get(b)?.cost ?? Infinity)) { best.set(b, { cost, x: step.to, first: at.first ?? step }); open.add(b); }
    }
  }
  return null;
}
/** Goes to a place on a word, `f` along it, with the moves of the player. */
function goTo(g, f = 0.5, limit = 15) {
  let step = null, from = null, t = 0;
  return (dt) => {
    release(); t += dt;
    if (t > limit) return true;
    if (me.on === g) { step = null; return steer(clamp(g.x + g.w * f, g.x, g.x + g.w)); }
    if (me.on) {
      if (from !== me.on) { from = me.on; step = route(g); }
      if (!step) { dropDown(); from = null; return false; }
      const { b } = step, m = Math.min(b.w / 2, me.w * 0.3), to = clamp(me.x, b.x + m, b.x + b.w - m);
      if (step.kind === 'walk') steer(b.x + b.w / 2);
      else if (step.kind === 'jump') { steer(to); if (Math.abs(to - me.x) < step.far) buffer = 0.1; }
      else { const edgeX = clamp(to, me.on.x, me.on.x + me.on.w); if (steer(edgeX) || Math.abs(edgeX - me.x) < 12) dropDown(); }
      return false;
    }
    if (step) {
      const { b } = step, m = Math.min(b.w / 2, me.w * 0.3);
      steer(clamp(me.x, b.x + m, b.x + b.w - m)); pilot.down = me.vy > 0 && me.y < top(b) - 28; from = null;
    }
    return false;
  };
}
function dropDown() { me.on = null; me.y += 10; me.vy = 160; }
const jump = () => { let up = false; return () => { if (!up && me.on) { buffer = 0.1; up = true; return false; } return !!me.on && !buffer; }; };
function begin(generator) { cancel(); script = generator; }
function cancel() {
  script = task = null; me.auto = me.tumble = false; me.wave = me.gaze = null; me.shock = 0; release(); toys?.cancel();
  orbit.goal = playing ? 1 : 0; orbit.solid = playing;
  if (!playing && me.on?.body !== undefined) me.on = null;
}
function advance(dt) {
  // Lost, he stops as soon as someone shows him the way.
  if (!script || LOST && link && me.on && !playing) return;
  if (!task) { const { value, done } = script.next(); if (done) { script = null; return; } task = value; }
  if (task(dt)) { task = null; release(); }
}

/**
 * The opening. He falls out of the sky, and the shock throws the letters out of the page and him into the air.
 * He lands on his feet, wonders where he is, sees the button and jumps on it.
 */
function* entrance() {
  const i = 2 + Math.floor(Math.random() * 3), hit = letters[i], line = hit.baseline;
  // Out of reach of gravity and of the page's edges, which would pull him into view.
  me.auto = true; yield wait(0.25);
  Object.assign(me, { x: hit.x + hit.w / 2, y: scrollY - 10, vx: 0, vy: 250, on: null, auto: true });
  yield (dt) => { me.vy += G * dt; me.y += me.vy * dt; return me.y >= line; };
  me.y = line; me.vy = 0; me.squash = 0.75; me.shock = 1.5;
  for (let k = 0; k < 16; k++) bits.push({ x: me.x + (k - 7.5) * 4, y: line, vx: (k - 7.5) * 48, vy: -90 - Math.random() * 230, life: 0.5, color: '#1d1b18', r: 3 });
  yield wait(0.09);

  const words = grounds.filter(g => g.hidden && !g.letter);
  letters.forEach((g) => { g.at = time + Math.abs(g.x + g.w / 2 - me.x) / 3600 + (g.y0 > line ? 0.13 : 0); });
  words.forEach((g, k) => { g.at = time + 0.5 + k * 0.022; });
  // Thrown towards the second line, with exactly one somersault on the way.
  const target = seconds[Math.min(seconds.length - 4, 4 + Math.floor(Math.random() * 3))], up = 830, to = target.x + target.w / 2;
  const air = (up + Math.sqrt(up ** 2 + 2 * G * (target.y0 - line))) / G; let t = 0;
  me.vy = -up; me.vx = (to - me.x) / air; me.squash = -0.5; me.tumble = true;
  yield (dt) => {
    t += dt; me.vy += G * dt; me.x += me.vx * dt; me.y += me.vy * dt; me.kick += dt * 17;
    const k = clamp(t / air, 0, 1); me.angle = Math.PI * 2 * (k * k * (3 - 2 * k)); return t >= air;
  };
  me.tumble = me.auto = false; me.angle = 0; me.vx *= 0.35; stand(target, 1500); me.squash = 0.7;
  act = 'rest'; root.classList.add('ready'); me.goal = perches[0];

  yield wait(0.32); me.face = -1; yield wait(0.24); me.face = 1; me.shock = 0; me.gaze = perches[0].g; yield wait(0.26);
  // One leap over the end of the name, with a run-up when it is long. He stays where he lands.
  const end = letters.at(-1).x + letters.at(-1).w + me.w * 0.6, { g } = perches[0];
  const x = clamp(Math.max(end + me.w * 0.3, g.x + g.w * 0.5), g.x + me.w * 0.6, g.x + g.w - me.w * 0.6);
  perches[0].f = (x - g.x) / g.w;
  yield () => { pilot.right = true; if (me.x < end - RUN * 0.8) return !me.on; buffer = 0.1; return true; };
  yield () => { if (me.x < end) pilot.right = true; else { release(); steer(x); } return !!me.on && !buffer; };
  yield goTo(g, perches[0].f); me.gaze = null;
}

const seen = g => g.y - me.h > scrollY + 4 && g.y < scrollY + innerHeight - 24;
/** Goes to where the reader is. From far away he starts just outside the window, so that nobody waits for him. */
function* travel(p) {
  if (me.y < scrollY - innerHeight * 0.5) { me.on = null; me.vy = 0; me.x = clamp(p.g.x + p.g.w * p.f + innerWidth * 0.12, edge.left + me.w, edge.right - me.w); me.y = scrollY - 4; }
  else if (me.y - me.h > scrollY + innerHeight * 1.4) {
    const under = grounds.filter(g => g.y > scrollY + innerHeight + me.h && g.y < me.y && g.body === undefined).sort((a, b) => a.y - b.y)[0];
    if (under) { me.x = clamp(me.x, under.x, under.x + under.w); me.y = under.y; stand(under, 0); }
  }
  toys?.leave(p);
  yield goTo(p.g, p.f);
  if (p.trick && !p.done) { yield wait(0.35); p.done = true; yield* tricks[p.trick](p); }
}
const tricks = {
  /** Rides the planets, which move only for as long as he is there. */
  * space(p) {
    orbit.goal = 4; orbit.solid = true;
    const planet = i => grounds.find(g => g.body === i);
    yield goTo(planet(0), 0.5, 6); yield wait(0.3); yield goTo(planet(4), 0.5, 2.5); yield wait(1.2); yield goTo(p.g, p.f);
    orbit.goal = 0; orbit.solid = false;
  },
  /** The title gives way under him, then builds itself again. */
  * sand(p) {
    crumble(p.g, 2.1); yield fall(); yield () => p.g.sand <= 0; yield wait(0.15); yield goTo(p.g, p.f);
  },
  /** Bounces along the chart. */
  * bars(p) {
    for (const g of grounds.filter(o => o.bar)) yield goTo(g, 0.5, 6);
    yield jump(); yield goTo(p.g, p.f);
  },
  ...toys?.tricks,
  * hello(p) {
    me.wave = -0.9; yield jump(); yield goTo(p.g, p.f); yield wait(0.9); me.wave = null;
  },
  /** Runs along the letters, looks for the way, falls off the page and comes back from the top. */
  * lost() {
    while (true) {
      const row = Math.random() < 0.5 ? letters.slice(0, split) : seconds;
      yield goTo(row[0], 0.5); yield wait(0.3); yield goTo(row.at(-1), 0.7);
      for (let i = 0; i < 3; i++) { me.face *= -1; yield wait(0.45); }
      yield () => { pilot.right = true; return !me.on; };
      yield fall(); yield wait(0.7);
    }
  },
};

/** Keeps him near what is being read. He moves only when the reader has moved on. */
function follow() {
  if (playing || held || act !== 'rest') return;
  if (LOST) { if (!script && me.on && !me.free) begin(tricks.lost()); if (me.free && idle > 4) me.free = false; return; }
  if (Math.abs(scrollSpeed) > 1600) return;
  if (me.thrown && !me.on && me.y < scrollY + innerHeight + 200) return;
  const near = me.y > scrollY + 10 && me.y - me.h < scrollY + innerHeight;
  if (me.free && near && Math.abs(scrollY - me.freeAt) < innerHeight * 0.45) return;
  // The place being read slides down to the last lines as the page runs out.
  const reading = 0.42 + 0.45 * clamp(1 - (pageEnd - innerHeight - scrollY) / (innerHeight * 0.15), 0, 1);
  const cost = p => Math.abs(p.g.y - scrollY - innerHeight * reading);
  let best = null;
  for (const p of perches) if (seen(p.g) && (!best || cost(p) < cost(best))) best = p;
  if (!best || best === me.goal || !script && !me.on && near) return;
  if (me.goal && seen(me.goal.g) && cost(me.goal) < cost(best) + innerHeight * 0.2) return;
  begin(travel(best)); me.goal = best; me.free = false;
}

// ---- Movement
function moveGrounds(dt) {
  orbit.rate += (orbit.goal - orbit.rate) * (1 - Math.exp(-dt * 3)); if (!orbit.goal && orbit.rate < 0.01) orbit.rate = 0;
  orbit.time += dt * orbit.rate;
  for (const g of grounds) {
    if (g.body !== undefined) {
      const z = zones.find(o => o.kind === 'space'), p = bodyAt(g.body, z.w, z.h), r = bodies[g.body][2] * z.h;
      g.x = z.x + p.x - r * 0.8; g.y = orbit.solid ? z.y + p.y - r * 0.92 : -1e4; g.w = r * 1.6; continue;
    }
    if (g.hidden && time >= g.at) { g.hidden = false; g.speed = -g.size * 8; }
    if (g.ripple && time >= g.ripple.at) { g.speed += g.ripple.speed; g.ripple = null; }
    // A word gives way a little under his feet.
    const goal = g.hidden ? g.size * depth(g) : me.on === g && g.word ? g.button ? 3 : Math.min(6, g.size * 0.035) : 0;
    if (g.push !== goal || g.speed) {
      g.speed += ((goal - g.push) * 260 - g.speed * 17) * dt; g.push += g.speed * dt;
      if (Math.abs(g.push - goal) < 0.05 && Math.abs(g.speed) < 1) { g.push = goal; g.speed = 0; }
      if (g.word) { place(g); if (g.push === 0) g.rising = false; }
    }
    if (g.bar) {
      g.y = playing ? g.y0 - 60 - Math.sin(time * 1.1 + g.phase * 1.3) * 90 : g.y0;
      const move = g.y - g.y0 + g.push;
      if (move !== g.move) { g.move = move; g.element.style.transform = move ? `translateY(${move}px)` : ''; g.element.style.boxShadow = move ? '0 150px 0 #e4572e' : ''; }
    }
    if (g.sand > 0) { g.sand -= dt; if (g.sand <= 0) { g.sand = 0; g.element.style.visibility = ''; } }
  }
}

function physics(dt) {
  const control = playing && !finale;
  const press = (name, ...codes) => pilot[name] || control && codes.some(code => keys.has(code));
  const left = press('left', 'ArrowLeft', 'KeyA'), down = press('down', 'ArrowDown', 'KeyS'), right = press('right', 'ArrowRight', 'KeyD');
  if (toys?.flying) { buffer = 0; toys.fly(dt, { left, right, down, up: press('up', 'ArrowUp', 'KeyW'), shoot: keys.has('Space') }); me.onX = me.on?.x ?? 0; return; }
  const want = ((right ? 1 : 0) - (left ? 1 : 0)) * RUN;
  if (want) me.thrown = false;
  me.vx += (want - me.vx) * (1 - Math.exp(-dt * (me.on ? me.thrown ? 7 : 16 : me.thrown ? 0.3 : 7)));
  if (want) me.face = Math.sign(want);
  me.x += me.vx * dt;
  {
    const a = edge.left + me.w * 0.3 - (LOST ? innerWidth : 0), b = edge.right - me.w * 0.3 + (LOST ? innerWidth : 0), inside = clamp(me.x, a, b);
    if (me.x !== inside) { if ((me.x < a) === (me.vx < 0)) me.vx *= -0.55; me.x += (inside - me.x) * (1 - Math.exp(-dt * 14)); }
  }

  if (me.thrown && me.on && Math.abs(me.vx) < 15) me.thrown = false;
  buffer = Math.max(0, buffer - dt); me.coyote = me.on ? 0.09 : Math.max(0, me.coyote - dt);
  const holding = !control || JUMPS.some(code => keys.has(code));
  if (buffer && me.coyote) { me.vy = -LIFT; me.leap = { t: 0, from: Math.min(me.y, me.on?.y ?? me.y), rising: true, hop: false }; me.on = null; me.coyote = 0; buffer = 0; me.squash = -0.35; me.thrown = false; }
  const before = me.y;
  if (me.on) {
    const g = me.on; me.y = g.y + g.push;
    if (me.x + me.w * 0.3 < g.x || me.x - me.w * 0.3 > g.x + g.w || g.sand > 0) {
      const next = grounds.find(o => o !== g && !(o.sand > 0) && me.x + me.w * 0.3 > o.x && me.x - me.w * 0.3 < o.x + o.w && Math.abs(o.y - me.y) < 14);
      if (next) stand(next, 0); else me.on = null;
    } else if (g.zone === 'sand' && playing && !drag) { g.weight = (g.weight ?? 0) + dt; if (g.weight > 0.28) { crumble(g, 3.2); g.weight = 0; me.on = null; } }
  }
  if (!me.on) {
    // Once the key is up, he brakes to an easy speed, then floats over the top. The shorter the jump, the lighter he is.
    const { leap } = me; let pull = dt * (leap ? 0.78 + 0.22 * Math.min(1, (leap.t ?? 0) / HOLD) : 1);
    if (leap?.rising) {
      leap.t += dt;
      if (!holding && leap.t > 0.04) { leap.rising = false; leap.brake = true; leap.hop = leap.t < HOP; }
      else { pull = clamp(leap.t - HOLD, 0, dt); if (me.vy >= 0) leap.rising = false; }
    }
    if (leap?.brake) { me.vy += Math.min(G * 3.7 * dt, Math.max(0, -EASY - me.vy)); if (me.vy >= -EASY) leap.brake = false; }
    me.vy = Math.min(me.vy + G * pull, FALL); me.y += me.vy * dt;
    if (me.vy > 0 && !down) {
      let best = null;
      for (const g of grounds) { const y = top(g); if (g.sand > 0 || g.hidden || leap?.hop && y < leap.from - 20 || me.x + me.w * 0.35 < g.x || me.x - me.w * 0.35 > g.x + g.w) continue; if (before <= y + 6 && me.y >= y && (!best || y < best.y)) best = { g, y }; }
      if (best) stand(best.g, me.vy);
    }
    if (LOST && me.y > scrollY + innerHeight + me.h * 1.5) { me.y = scrollY - 10; me.x = letters[0].x + Math.random() * (letters[split - 1].x + letters[split - 1].w - letters[0].x); me.vx = 0; me.vy = 0; }
    else if (!LOST && me.y > pageEnd) { me.y = pageEnd - 20; me.vy = 0; }
  }
}
function stand(g, speed) {
  if (me.leap?.hop) speed *= 0.45;
  me.on = g; me.onX = g.x; me.vy = 0; me.leap = null; if (speed) me.squash = Math.min(0.5, speed / 2200);
  if (!g.hidden && !g.plain) g.speed += Math.min(speed * 0.42, 560);
  // The shock runs along the line.
  if (speed > 500 && g.word && !g.button) for (const o of grounds) {
    const far = Math.abs(o.x + o.w / 2 - me.x);
    if (o !== g && o.word && !o.button && Math.abs(o.baseline - g.baseline) < 3 && far < g.size * 2.6) o.ripple = { at: time + far / 1900, speed: Math.min(speed * 0.4, 520) * Math.exp(-far / g.size) * (g.size > 60 ? 1 : 0.5) };
  }
  g.hidden = false; if (speed) g.weight = 0;
  toys?.landed(g, speed);
  if (g.button && speed) { g.element.classList.remove('hit'); void g.element.offsetWidth; g.element.classList.add('hit'); }
}
function hang(dt) {
  const k = 1 - Math.exp(-dt * 30), x = me.x, tx = held.x, ty = held.y + scrollY + me.h * 0.72;
  me.x += (tx - me.x) * k; me.y += (ty - me.y) * k;
  const vx = (me.x - x) / dt; me.angleSpeed = (me.angleSpeed ?? 0) + ((clamp(-vx * 0.0011, -1.1, 1.1) - me.angle) * 160 - (me.angleSpeed ?? 0) * 9) * dt;
  me.angle += me.angleSpeed * dt; me.kick += dt * (9 + Math.min(14, Math.abs(vx) * 0.02));
}

function step(dt) {
  time += dt;
  toys?.step(dt); moveGrounds(dt);
  if (me.on) { me.x += me.on.x - me.onX; me.onX = me.on.x; }
  if (held) hang(dt);
  else { advance(dt); if (!me.auto) physics(dt); }
  me.walk += Math.abs(me.vx) * dt * 0.055; me.squash *= Math.exp(-dt * 11);
  if (!held && !finale && !me.tumble) me.angle += ((me.auto ? 0 : clamp(me.vx * (me.thrown ? 0.0005 : 0.00026), -0.8, 0.8)) - me.angle) * (1 - Math.exp(-dt * 14));
  if (playing && !finale) for (const s of stops) {
    const x = s.g.x + s.x, y = s.g.y + s.y;
    if (s.state === 'free' && !(s.g.sand > 0) && Math.abs(x - me.x) < me.w * 0.6 + s.r && y > me.y - me.h && y < me.y + s.size) {
      s.state = 'got'; s.element.classList.add('gone'); count(); burst(x, y);
      if (stops.every(o => o.state === 'got')) { confetti(170); begin(goHome()); }
    }
  }
  for (const p of grains) {
    p.wait -= dt;
    if (p.g.sand > BACK) { if (p.wait < 0) { p.vy += 1300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; } } else {
      p.from ??= { x: p.x, y: p.y }; const k = 1 - p.g.sand / BACK, e = k * k * (3 - 2 * k);
      p.x = p.from.x + (p.g.x + p.hx - p.from.x) * e; p.y = p.from.y + (p.g.y + p.hy - p.from.y) * e; p.home = k;
    }
  }
  if (grains.length) grains = grains.filter(p => p.g.sand > 0);
  for (const p of bits) { p.life -= dt; p.vy += (p.g ?? 900) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  if (bits.length) bits = bits.filter(p => p.life > 0);
}
function burst(x, y) { for (let i = 0; i < 14; i++) bits.push({ x, y, vx: Math.cos(i * 0.45) * 190, vy: Math.sin(i * 0.45) * 190 - 80, life: 0.6, color: '#ffd23f', r: 4 }); }
function confetti(n) { for (let i = 0; i < n; i++) bits.push({ x: me.x, y: me.y - 20, vx: (Math.random() - 0.5) * 1100, vy: -Math.random() * 1200 - 200, life: 2.4, color: ['#ffd23f', '#ff6a3d', '#4a8fe7', '#3aa17e', '#fff3da'][i % 5], r: 7 }); }

// ---- The ending: the full stops carry him through the page, and each one goes back to its sentence.
const flockAt = (i, n) => { const a = time * 2.4 + i / n * Math.PI * 2, r = me.w * (0.35 + n * 0.055); return { x: me.x + Math.cos(a) * r, y: me.y - me.h * 1.75 + Math.sin(a) * r * 0.55 }; };
function* goHome() {
  finale = true; keys.clear();
  yield wait(1.1);
  const spot = s => ({ x: s.g.x + s.x, y: s.g.y + s.y });
  const below = stops.filter(s => spot(s).y > me.y).sort((a, b) => spot(a).y - spot(b).y), above = stops.filter(s => !below.includes(s)).sort((a, b) => spot(b).y - spot(a).y);
  stops.forEach((s, i) => { s.state = 'flock'; s.from = { x: me.x, y: me.y - me.h / 2 }; s.k = -i * 0.05; });
  yield (dt) => { for (const s of stops) s.k += dt * 2; return stops.every(s => s.k >= 1); };
  me.on = null; me.auto = true; me.kick = 0;
  yield glide(() => ({ x: me.x, y: me.y - 90 }), 0.6);
  for (const s of [...below, ...above]) {
    yield glide(() => ({ x: spot(s).x, y: spot(s).y + me.h * 0.7 }));
    s.state = 'landing'; s.from = { x: s.at.x, y: s.at.y }; s.k = 0; count();
  }
  const last = perches[0], g = last.g;
  yield glide(() => ({ x: g.x + g.w * last.f, y: g.y - 50 }));
  me.auto = false; finale = false; me.vy = 0; me.angle = 0; confetti(90);
  yield fall(); yield wait(0.7);
  won = true;
  toggle(false);
}
/** Flies to a place at a steady pace, swinging a little. */
function glide(to, seconds) {
  let from = null, k = 0;
  return (dt) => {
    const goal = from?.goal ?? to();
    if (!from) { from = { x: me.x, y: me.y, goal }; seconds ??= clamp(Math.hypot(goal.x - me.x, goal.y - me.y) / 1500, 0.3, 1); }
    k = Math.min(1, k + dt / seconds); const e = k * k * (3 - 2 * k), x = me.x;
    me.x = from.x + (goal.x - from.x) * e; me.y = from.y + (goal.y - from.y) * e;
    me.angle += (clamp(-(me.x - x) / dt * 0.0007, -0.7, 0.7) - me.angle) * (1 - Math.exp(-dt * 8)); me.kick += dt * 7;
    return k === 1;
  };
}
function moveStops(dt) {
  const flock = stops.filter(s => s.state === 'flock');
  flock.forEach((s, i) => { const p = flockAt(i, flock.length), k = clamp(s.k, 0, 1), e = k * k * (3 - 2 * k); s.at = { x: s.from.x + (p.x - s.from.x) * e, y: s.from.y + (p.y - s.from.y) * e }; });
  for (const s of stops) if (s.state === 'landing') {
    s.k = Math.min(1, s.k + dt / 0.38); const x = s.g.x + s.x, y = s.g.y + s.y;
    s.at = { x: s.from.x + (x - s.from.x) * s.k, y: s.from.y + (y - s.from.y) * s.k - Math.sin(s.k * Math.PI) * 30 };
    if (s.k === 1) { s.state = 'home'; s.element.classList.remove('gone'); s.g.speed += 260; burst(x, y); }
  }
}
const dots = document.querySelector('.dots');
function count() {
  const got = stops.map(s => s.state === 'got' || s.state === 'flock');
  dots.replaceChildren(...got.map(full => Object.assign(document.createElement('i'), { className: full ? 'full' : '' })));
  dots.setAttribute('aria-label', `${got.filter(Boolean).length} of ${stops.length} full stops`);
}

// ---- Drawing
let inked = false;
function draw(dt) {
  him.style.transform = `translate(${me.x - me.w / 2 - 8}px, ${me.y - me.h - 6}px)`;
  resting = act === 'rest' && !playing && me.on && !script && !held && Math.abs(me.vx) < 12 || !!me.nap && !!me.on; asleep = resting && idle > 25 && !LOST || !!me.nap;
  const moving = me.show?.moving ?? (Math.abs(me.vx) > 30 && !!me.on), rough = Math.abs(me.cling);
  pose = {
    face: me.face, look: me.look.map(v => Math.round(v * 24) / 24), open: me.blink < 0 ? 0.12 : 1, wide: held || rough > 0.35 || me.hurt > 0 ? 1 : me.shock ?? 0,
    squash: Math.round((me.squash - rough * 0.35 - (me.on || held ? 0 : Math.min(0.22, Math.abs(me.vy) / 6000)) + (asleep ? 0.12 : 0)) * 200) / 200, angle: Math.round((me.angle + me.cling * 0.35) * 100) / 100,
    walk: moving ? me.walk : 0, moving, sit: resting && rough < 0.25, air: me.show?.air ?? !me.on, kick: held || me.tumble || finale && !me.on || me.thrown && !me.on ? me.kick : null, pivot: me.tumble ? 0.5 : 0.8, sleep: asleep,
    point: me.wave ?? me.point ?? null, reach: Math.round(me.reach * 20) / 20,
  };
  const now = JSON.stringify(pose);
  if (now !== posed) {
    posed = now; const c = skin.getContext('2d'), k = devicePixelRatio;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, skin.width, skin.height); c.setTransform(k, 0, 0, k, me.h * 1.6 * k, me.h * 2.2 * k);
    drawHero(c, me.w, me.h, pose);
  }

  toys?.place(dt);
  const marks = playing && grounds.some(g => g.mark);
  if (!(playing || grains.length || bits.length || toys?.busy || inked)) return;
  inked = playing || grains.length > 0 || bits.length > 0 || !!toys?.busy;
  const c = view, k = devicePixelRatio;
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight); c.translate(0, -scrollY);
  if (marks) { c.fillStyle = 'rgb(255 210 63 / 0.28)'; for (const g of grounds) if (g.mark) c.fillRect(g.x, g.y, g.w, g.h); }
  const ink = playing ? '#fff3da' : '#1d1b18';
  for (const p of grains) { c.fillStyle = p.wait < 0 && !(p.home > 0.75) ? '#e0a52f' : ink; c.fillRect(p.x, p.y, p.r, p.r); }
  for (const p of bits) { c.globalAlpha = Math.min(1, p.life * 2.5); c.fillStyle = p.color; if (p.text) { c.font = `500 ${p.r}px Newsreader`; c.fillText(p.text, p.x, p.y); } else c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); }
  c.globalAlpha = 1; toys?.draw(c); c.fillStyle = '#ffd23f';
  if (playing) for (const s of stops) {
    if (s.g.sand > 0) continue;
    const p = s.state === 'free' ? { x: s.g.x + s.x, y: s.g.y + s.g.push + s.y - 2 - Math.sin(time * 3 + s.x) * 2 } : s.state === 'flock' || s.state === 'landing' ? s.at : null;
    if (p) { c.beginPath(); c.arc(p.x, p.y, s.r, 0, 7); c.fill(); }
  }
}

/** Where he looks: at the cursor, at the link under it, or ahead. */
function notice(dt) {
  const hx = me.x, hy = me.y - scrollY - me.h * 0.6;
  let want = [me.face * 0.8, me.on ? 0 : clamp(me.vy / 1200, -0.7, 0.7)], reach = me.wave ? 1 : 0;
  if (!playing && !script && !held && mouse.x >= 0 || LOST && link) {
    want = lookAt(hx, hy, mouse.x, mouse.y); if (Math.abs(mouse.x - hx) > me.w) me.face = Math.sign(mouse.x - hx);
    if (link && me.on) { const r = link.getBoundingClientRect(); me.point = Math.round(Math.atan2(r.top + r.height / 2 - hy, r.left + r.width / 2 - hx) * 20) / 20; reach = 1; }
  }
  if (me.gaze) want = lookAt(hx, hy, me.gaze.x + me.gaze.w / 2, me.gaze.y - scrollY);
  const k = 1 - Math.exp(-dt * 14); me.look = me.look.map((v, i) => v + (want[i] - v) * k);
  me.reach += (reach - me.reach) * k; if (Math.abs(me.reach - reach) < 0.02) me.reach = reach;
  me.blink -= dt; if (me.blink < -0.12) me.blink = 2 + Math.random() * 3;
  scrollSpeed += ((scrollY - lastScroll) / Math.max(dt, 0.004) - scrollSpeed) * (1 - Math.exp(-dt * 18)); lastScroll = scrollY; if (Math.abs(scrollSpeed) < 1) scrollSpeed = 0;
  const grip = playing || !me.on ? 0 : clamp(scrollSpeed / 5000, -1, 1) * (Math.abs(scrollSpeed) > 1200 ? 1 : 0);
  me.cling += (grip - me.cling) * (1 - Math.exp(-dt * 12)); if (Math.abs(me.cling) < 0.01) me.cling = 0;
  idle += dt;
}

let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const frame = clamp((now - last) / 1000, 0, 0.04); last = now;
  if (!frame) return;
  notice(frame); follow();
  for (let dt = frame; dt > 1e-5; dt -= 1 / 120) step(Math.min(dt, 1 / 120));
  if (playing) moveStops(frame);
  if (playing && !drag && !held) {
    // It follows the ground, not the jump, so that every jump looks as high as the others.
    if (me.on || finale || me.y > me.camera) me.camera = me.y; else me.camera = Math.min(me.camera, me.y + innerHeight * 0.4);
    const goal = clamp(me.camera - innerHeight * 0.52, 0, pageEnd - innerHeight);
    scrollTo(0, scrollY + (goal - scrollY) * (1 - Math.exp(-frame * (finale ? 7 : 5))));
  }
  if (orbit.rate) drawSpace();
  draw(frame);
}

// ---- Reading and playing
let won = false;
const corner = document.querySelector('.leave');
function label() {
  const text = document.querySelector('.invite span'); if (text) text.textContent = playing ? 'Back to reading' : won ? 'Play again' : 'Play this page';
  corner.textContent = playing ? 'Esc' : 'Play';
}
const deep = () => root.classList.toggle('deep', LOST || scrollY > innerHeight * 0.6);
addEventListener('scroll', deep, { passive: true }); deep(); label();
async function toggle(on) {
  if (on === playing || act === 'enter') return;
  if (held) letGo();
  const swap = () => {
    playing = on; finale = false; drag = null; root.classList.toggle('play', on); keys.clear(); cancel(); toys?.reset();
    for (const s of stops) { s.state = 'free'; s.element.classList.remove('gone'); } count();
    for (const g of grounds) { if (g.word) { g.sand = 0; g.dx = g.dy = g.push = g.speed = 0; g.element.style.visibility = ''; g.element.style.zIndex = ''; place(g); } if (g.bar) { g.push = g.speed = 0; } }
    grains = [];
    me.camera = me.y;
    if (on) { getSelection().removeAllRanges(); if (me.y < scrollY || me.y - me.h > scrollY + innerHeight) { me.on = null; me.vy = 0; me.y = scrollY + 10; } }
    else { unmark(); me.on = null; me.auto = false; me.thrown = false; me.goal = null; me.free = false; bits = []; moveGrounds(0); }
    drawSpace(); label();
  };
  root.style.setProperty('--cx', `${me.x}px`); root.style.setProperty('--cy', `${clamp(me.y - scrollY, 0, innerHeight)}px`);
  if (document.startViewTransition) await document.startViewTransition(swap).ready; else swap();
}
// By position on the keyboard: these four are WASD on a QWERTY keyboard and ZQSD on an AZERTY one.
const START = ['Space', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
let starting = false;
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  idle = 0;
  if (e.code === 'Escape') { toggle(false); return; }
  if (!playing) {
    // PROTOTYPE: the keys 1 to 4 replay the trick of a project, to compare them.
    const p = toys && act === 'rest' && !held && /^Digit[1-4]$/.test(e.code) && perches[+e.code.at(-1)];
    if (p) { p.done = false; me.free = false; scrollTo({ top: p.g.y - innerHeight * 0.42, behavior: 'smooth' }); if (me.goal === p) begin(travel(p)); return; }
    if (act === 'enter' && e.code === 'Space') e.preventDefault();
    if (!START.includes(e.code) || act === 'enter') return;
    // On a button, Space presses it. With Shift, it still scrolls up.
    if (e.code === 'Space' && (e.shiftKey || e.target.closest?.('button'))) return;
    e.preventDefault(); keys.add(e.code); if (starting) return;
    starting = true; const down = keys; toggle(true).then(() => { starting = false; if (pressed.has(e.code)) down.add(e.code); if (e.code === 'Space') buffer = 0.12; }); pressed.add(e.code); return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (!e.repeat && JUMPS.includes(e.code)) buffer = 0.12;
  if ((e.code === 'ArrowDown' || e.code === 'KeyS') && me.on && !e.repeat && !finale && !toys?.flying) dropDown();
  keys.add(e.code); pressed.add(e.code);
});
const pressed = new Set();
addEventListener('keyup', (e) => { keys.delete(e.code); pressed.delete(e.code); });
addEventListener('blur', () => { keys.clear(); pressed.clear(); });
document.querySelector('.invite')?.addEventListener('click', (e) => { e.currentTarget.blur(); toggle(!playing); });
corner.addEventListener('click', (e) => { e.currentTarget.blur(); toggle(!playing); });

// ---- The mouse: he can be picked up anywhere, and in the game the words can be too.
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; idle = 0; });
root.addEventListener('pointerleave', () => { mouse.x = -1; });
addEventListener('scroll', () => { if (!playing) idle = 0; }, { passive: true });
him.addEventListener('pointerdown', (e) => {
  if (act === 'enter' || finale || e.button) return;
  e.preventDefault(); him.setPointerCapture(e.pointerId); cancel();
  held = { x: e.clientX, y: e.clientY, trail: [[e.timeStamp, e.clientX, e.clientY]] }; me.on = me.leap = null; me.thrown = false; root.classList.add('holding');
});
him.addEventListener('pointermove', (e) => { if (held) { held.x = e.clientX; held.y = e.clientY; held.trail.push([e.timeStamp, e.clientX, e.clientY]); held.trail = held.trail.filter(p => e.timeStamp - p[0] < 90); held.now = e.timeStamp; } });
function letGo(e) {
  if (!held) return;
  const [t, x, y] = held.trail[0], span = Math.max(0.016, ((e?.timeStamp ?? held.now ?? t) - t) / 1000);
  me.vx = clamp((held.x - x) / span, -1900, 1900); me.vy = clamp((held.y - y) / span, -1700, 1400);
  held = null; me.angleSpeed = 0; me.thrown = true; me.free = true; me.freeAt = scrollY; me.goal = null; root.classList.remove('holding');
}
him.addEventListener('pointerup', letGo); him.addEventListener('pointercancel', letGo);

addEventListener('pointerdown', (e) => {
  const g = playing && !finale && !e.button && byElement.get(e.target.closest?.('.w, .l'));
  if (g) drag = { g, x: e.pageX - g.dx, y: e.pageY - g.dy, moved: false, sx: e.pageX, sy: e.pageY };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.pageX - drag.sx, e.pageY - drag.sy) < 5) return;
  const { g } = drag; drag.moved = true; g.element.style.zIndex = 2; root.classList.add('holding');
  g.dx = e.pageX - drag.x; g.dy = e.pageY - drag.y; place(g);
});
addEventListener('pointerup', () => { if (drag?.moved) { dropped = performance.now(); root.classList.remove('holding'); drag.g.speed += 60; } drag = null; });
let dropped = -1e3;
addEventListener('click', (e) => { if (performance.now() - dropped < 60) { e.preventDefault(); e.stopPropagation(); } }, true);
addEventListener('dragstart', (e) => { if (playing) e.preventDefault(); });
addEventListener('pointerover', (e) => { link = e.target.closest?.('main a') ?? null; });

// ---- Selected text is a platform too. He walks along it, and it stays when the game starts.
function unmark() { if (me.on?.mark) me.on = null; grounds = grounds.filter(g => !g.mark); }
addEventListener('pointerup', () => setTimeout(() => {
  const selection = getSelection();
  if (playing || held || act !== 'rest' || LOST || selection.isCollapsed || !selection.toString().trim()) return;
  const lines = [];
  for (const element of $('.w, .l').filter(w => selection.containsNode(w, true))) {
    const r = element.getBoundingClientRect(), line = lines.find(l => Math.abs(l.bottom - r.bottom) < r.height * 0.4);
    if (line) { line.left = Math.min(line.left, r.left); line.right = Math.max(line.right, r.right); line.top = Math.min(line.top, r.top); } else lines.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
  }
  unmark(); if (!lines.length) return;
  const marks = lines.map(l => ground(null, l.left, l.top + scrollY, l.right - l.left, l.bottom - l.top, { plain: true, mark: true }));
  grounds.push(...marks); marks.sort((a, b) => a.y - b.y);
  if (!seen(marks[0])) return;
  begin((function* () { const f = Math.min(0.5, me.w * 0.5 / marks[0].w); yield goTo(marks[0], f); yield goTo(marks[0], 1 - f); me.goal = null; me.free = true; me.freeAt = scrollY; })());
  me.goal = null; me.free = true; me.freeAt = scrollY;
}));
document.addEventListener('selectionchange', () => { if (!playing && getSelection().isCollapsed && grounds.some(g => g.mark)) { unmark(); if (!me.on && script) cancel(); } });

count();
/** For the test scripts. */
window.game = { me, get stops() { return stops; }, get act() { return act; }, get playing() { return playing; }, get finale() { return finale; }, get script() { return !!script; }, get grounds() { return grounds; }, get perches() { return perches; }, pilot, route, toys, pageEnd: () => pageEnd };
if (act === 'enter') begin(entrance());
requestAnimationFrame(tick);
