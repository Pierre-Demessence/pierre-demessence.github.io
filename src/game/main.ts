import type { Ground, State } from './state';

import { draw, layer, notice, resizeHim, resizeWorld, setUpDrawing } from './draw';
import { follow } from './follow';
import { letGo, listen, unmark } from './input';
import { find, FONT, make, place, readPage, splitWords } from './page';
import { stand } from './physics';
import { begin, cancel } from './pilot';
import { createScenes, entrance, goHome, hideWords, sitStill } from './scenes';
import { clamp, createState, ease, isSoft } from './state';
import { burst, confetti, step } from './step';
import { carried, moveStops, spot } from './stops';
import { createToys } from './tricks';

const root = document.documentElement;
const NIGHT = '#1b1740';
/** The physics take steps of this length at most, so that a slow frame does not change a jump. */
const STEP = 1 / 120;

/** Turns the page into a game. Until it has run, and if it fails, the page is plain text with its links. */
export async function start(): Promise<void> {
  // Without the font the page still works, in another one.
  await Promise.all([document.fonts.load(`400 100px ${FONT}`), document.fonts.load(`400 20px ${FONT}`)]).catch(() => {});
  const s = createState(document.body.dataset.page === 'lost');
  let running = true;
  function fail(error: unknown): void {
    running = false;
    s.playing = false;
    root.className = '';
    layer.remove();
    for (const element of find('.w, .l')) element.removeAttribute('style');
    for (const element of find('.stop')) element.classList.remove('gone');
    for (const element of find('main a')) element.removeAttribute('tabindex');
    console.error(error);
  }
  try {
    run(s, () => running, fail);
  }
  catch (error) {
    fail(error);
  }
}

function run(s: State, running: () => boolean, fail: (error: unknown) => void): void {
  const { me } = s;
  const main = document.querySelector('main')!;
  const invite = document.querySelector<HTMLElement>('.invite');
  const corner = document.querySelector<HTMLElement>('.leave')!;
  const dots = document.querySelector<HTMLElement>('.dots')!;
  const links = find('main a');
  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
  const paper = theme.content;
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  /** Nothing moves: the visitor asked for less motion and has not started the game, or the game has failed. */
  const calm = (): boolean => !running() || (lessMotion.matches && !s.playing);
  /** On a slow connection the page is already shown, and being read. */
  const late = !root.classList.contains('js');
  let won = false;
  let shape = '';

  const look = (): void => {
    s.view = { top: scrollY, width: innerWidth, height: innerHeight };
  };
  root.classList.add('js');
  look();
  splitWords();
  setUpDrawing();
  const toys = createToys(s);
  const tricks = { ...createScenes(s), ...toys.tricks };
  Object.assign(s.hooks, {
    place,
    counted: count,
    won() {
      confetti(s, 170);
      begin(s, goHome(s, () => {
        won = true;
        void toggle(false);
      }));
    },
  });

  function measure(): void {
    readPage(s);
    resizeWorld();
    resizeHim(s);
    toys.read();
    shape = shapeOf();
  }
  function shapeOf(): string {
    const { width, height } = main.getBoundingClientRect();
    return [innerWidth, width, height, devicePixelRatio].join();
  }

  /** Shows the full stops he has in the margin, and takes them out of the text. */
  function count(): void {
    const got = carried(s.stops);
    for (const { element, state } of s.stops) element!.classList.toggle('gone', state !== 'free' && state !== 'home');
    dots.replaceChildren(...got.map(full => make('i', full ? 'full' : '')));
    dots.setAttribute('aria-label', `${got.filter(Boolean).length} of ${got.length} full stops`);
  }
  function label(): void {
    if (invite)
      invite.querySelector('span')!.textContent = s.playing ? 'Back to reading' : won ? 'Play again' : 'Play this page';
    corner.textContent = s.playing ? matchMedia('(pointer: coarse)').matches ? 'Read' : 'Esc' : 'Play';
    corner.setAttribute('aria-label', s.playing ? `${corner.textContent}, back to reading` : 'Play this page');
    theme.content = s.playing ? NIGHT : paper;
    // The camera follows him, so the keyboard cannot lead to a link that is out of view.
    for (const element of [...links, ...invite ? [invite] : []]) {
      if (s.playing)
        element.tabIndex = -1;
      else element.removeAttribute('tabindex');
    }
  }
  function ready(): void {
    s.act = 'rest';
    root.classList.add('ready');
    history.scrollRestoration = 'auto';
  }

  /** Puts every word back in its place, whole. */
  function tidy(): void {
    for (const g of s.grounds) {
      Object.assign(g, { hidden: false, rising: false, sand: 0, dx: 0, dy: 0, push: 0, speed: 0, ripple: null });
      if (!isSoft(g))
        continue;
      place(g);
      g.element!.style.zIndex = '';
    }
    s.grains = [];
  }

  async function toggle(on: boolean): Promise<void> {
    if (on === s.playing || s.act === 'enter' || !running())
      return;
    letGo(s);
    const swap = (): void => {
      look();
      s.playing = on;
      s.finale = false;
      s.drag = s.finger = null;
      s.keys.clear();
      root.classList.toggle('play', on);
      root.classList.remove('holding');
      cancel(s);
      toys.reset();
      for (const stop of s.stops) stop.state = 'free';
      count();
      tidy();
      // The ground he stands on no longer bounces, and may have been put back.
      if (me.on)
        me.y = me.on.y;
      me.hurt = 0;
      me.leap = null;
      me.camera = me.y;
      if (on) {
        getSelection()?.removeAllRanges();
        if (me.y < s.view.top || me.y - me.h > s.view.top + s.view.height)
          Object.assign(me, { on: null, vy: 0, y: s.view.top + 10 });
      }
      else {
        unmark(s);
        if (me.on?.kind === 'ship')
          me.on = null;
        Object.assign(me, { thrown: false, goal: null, free: false });
        s.bits = [];
        if (lessMotion.matches)
          sitStill(s);
      }
      label();
      // The corner button goes away when the large one is in view. The focus must not go with it.
      if (!on && document.activeElement === corner && !root.classList.contains('deep'))
        invite?.focus({ preventScroll: true });
    };
    root.style.setProperty('--cx', `${me.x}px`);
    root.style.setProperty('--cy', `${clamp(me.y - scrollY, 0, innerHeight)}px`);
    if ('startViewTransition' in document && !lessMotion.matches)
      await document.startViewTransition(swap).ready.catch(() => {});
    else swap();
  }

  /** The words have moved: he goes to the nearest place that is in view. */
  function remeasure(): void {
    resizeWorld();
    if (shape === shapeOf())
      return;
    look();
    letGo(s);
    cancel(s);
    const states = s.stops.map(({ state }) => state);
    s.grains = [];
    s.drag = null;
    if (s.act === 'enter')
      ready();
    measure();
    if (s.finale) {
      won = true;
      void toggle(false);
      return;
    }
    s.stops.forEach((stop, i) => {
      stop.state = states[i];
    });
    count();
    const seat = s.perches.find(({ g }) => g.y > s.view.top && g.y < s.view.top + s.view.height) ?? s.perches[0];
    const g = seat?.g ?? s.letters[0];
    Object.assign(me, { x: g.x + g.w * (seat?.f ?? 0.5), y: g.y, vx: 0, vy: 0, goal: null });
    stand(s, g, 0);
  }

  measure();
  // The opening is for someone who arrives at the top. A link to a part of the page, or the Back button, skips it.
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (visit?.type === 'reload' && !location.hash) {
    history.scrollRestoration = 'manual';
    scrollTo(0, 0);
    look();
  }
  if (s.lost || calm()) {
    sitStill(s);
    ready();
  }
  else if (late || location.hash || visit?.type === 'back_forward' || scrollY > 0) {
    Object.assign(me, { x: s.edge.right - 100, y: scrollY - 20 });
    ready();
  }
  else {
    s.act = 'enter';
    hideWords(s);
    begin(s, entrance(s, ready));
  }
  root.classList.add('set');
  count();
  label();
  listen(s, { calm, toggle });
  const button = (): Ground | undefined => s.grounds.find(({ kind }) => kind === 'button');
  /** The corner button is there when the large one is out of view. */
  const deep = (): void => {
    const g = button();
    root.classList.toggle('deep', !g || scrollY > g.y + g.h);
  };
  addEventListener('scroll', deep, { passive: true });
  deep();
  addEventListener('resize', remeasure);
  new ResizeObserver(remeasure).observe(main);
  lessMotion.addEventListener('change', () => {
    if (!calm())
      return;
    cancel(s);
    toys.reset();
    tidy();
    if (s.act === 'enter')
      ready();
    s.bits = [];
    sitStill(s);
  });

  let last = performance.now();
  function tick(now: number): void {
    if (!running())
      return;
    requestAnimationFrame(tick);
    const frame = clamp((now - last) / 1000, 0, 0.04);
    last = now;
    if (!frame)
      return;
    try {
      look();
      if (!calm()) {
        notice(s, frame);
        follow(s, tricks);
        for (let dt = frame; dt > 1e-5; dt -= STEP) step(s, Math.min(dt, STEP));
        if (s.playing)
          play(frame);
      }
      draw(s, toys.extras, frame);
    }
    catch (error) {
      fail(error);
    }
  }
  function play(frame: number): void {
    const home = moveStops(s, frame);
    for (const stop of home) {
      const { x, y } = spot(stop);
      burst(s, x, y);
    }
    if (home.length)
      count();
    if (s.drag || s.held)
      return;
    // The camera follows the ground, not the jump, so that every jump looks as high as the others.
    const { view } = s;
    me.camera = me.on || s.finale || me.y > me.camera ? me.y : Math.min(me.camera, me.y + view.height * 0.4);
    const goal = clamp(me.camera - view.height * 0.52, 0, Math.max(0, s.pageEnd - view.height));
    scrollTo(0, scrollY + (goal - scrollY) * ease(frame, s.finale ? 7 : 5));
    look();
  }
  requestAnimationFrame(tick);
  // For the browser checks, on the dev server or on a build made with `--mode check`.
  if (import.meta.env.MODE !== 'production')
    Object.assign(window, { game: s });
}
