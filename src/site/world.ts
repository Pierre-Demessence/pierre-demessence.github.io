import type { Chapter, Color, View } from '../engine/engine';
import { Engine } from '../engine/engine';
import { isScene, scenes } from '../engine/scenes';
import { shapes } from './shapes';

const root = document.documentElement;

function all(selector: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(selector)];
}

function chapterOf(section: HTMLElement): Chapter {
  const name = section.dataset.scene;
  const tint = (section.dataset.tint ?? '1,0.17,0.015').split(',').map(Number) as unknown as Color;
  return {
    physics: isScene(name) ? scenes[name] : scenes.pour,
    tint,
    stage: section.querySelector<HTMLElement>('[data-stage]'),
    shapes: (name && shapes[name]) || [],
  };
}

function followChapters(engine: Engine): void {
  const sections = all('[data-scene]');
  const first = sections[0];
  if (first) engine.setChapter(chapterOf(first));
  // A section becomes current when it reaches the middle of the window.
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) engine.setChapter(chapterOf(entry.target as HTMLElement));
    }
  }, { rootMargin: '-50% 0px -50% 0px' });
  sections.forEach(section => observer.observe(section));
}

function followPointer(engine: Engine): void {
  const { pointer } = engine;
  const place = (event: PointerEvent): void => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  };
  const leave = (): void => {
    pointer.active = false;
    pointer.down = false;
  };
  addEventListener('pointermove', place, { passive: true });
  addEventListener('pointerdown', (event) => {
    place(event);
    const target = event.target as HTMLElement;
    // Body text stays selectable and links stay links: only the rest of the page grabs the liquid.
    if (event.button !== 0 || target.closest('a, button, aside, [data-calm]')) return;
    pointer.down = true;
    root.classList.add('holding');
    root.dataset.held = '';
  });
  const release = (event: PointerEvent): void => {
    pointer.down = false;
    root.classList.remove('holding');
    if (event.pointerType !== 'mouse') leave();
  };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  root.addEventListener('pointerleave', leave);
  addEventListener('blur', leave);
}

type AskableOrientation = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<PermissionState> };

function followTilt(engine: Engine, button: HTMLButtonElement): void {
  if (!matchMedia('(pointer: coarse)').matches || !('DeviceOrientationEvent' in window)) return;
  const tilt = ({ beta, gamma }: DeviceOrientationEvent): void => {
    if (beta === null || gamma === null) return;
    const radians = Math.PI / 180;
    const right = Math.sin(gamma * radians) * Math.cos(beta * radians * 0.5) * 1.3;
    const down = Math.sin(beta * radians) * 1.15;
    const turn = -(screen.orientation?.angle ?? 0) * radians;
    engine.tilt = [
      right * Math.cos(turn) - down * Math.sin(turn),
      // A phone lying flat would leave the liquid weightless, so some pull always stays.
      Math.max(0.35, right * Math.sin(turn) + down * Math.cos(turn)),
    ];
  };
  let on = false;
  const set = (value: boolean): void => {
    on = value;
    button.setAttribute('aria-pressed', String(on));
    if (on) {
      addEventListener('deviceorientation', tilt);
    } else {
      removeEventListener('deviceorientation', tilt);
      engine.tilt = [0, 1];
    }
  };
  button.hidden = false;
  const ask = (DeviceOrientationEvent as AskableOrientation).requestPermission;
  if (!ask) set(true);
  button.addEventListener('click', async () => {
    if (on || !ask || await ask.call(DeviceOrientationEvent) === 'granted') set(!on);
    else button.hidden = true;
  });
}

/** On a small window the dock would cover the text being read, so it leaves while scrolling down. */
function clearTheWay(dock: HTMLElement): void {
  let last = scrollY;
  addEventListener('scroll', () => {
    const moved = scrollY - last;
    if (Math.abs(moved) < 6) return;
    dock.toggleAttribute('data-away', moved > 0);
    last = scrollY;
  }, { passive: true });
}

function setUpDock(engine: Engine): void {
  const dock = document.querySelector<HTMLElement>('[data-dock]');
  if (!dock) return;
  dock.hidden = false;

  const pause = dock.querySelector<HTMLButtonElement>('[data-pause]')!;
  pause.addEventListener('click', () => {
    engine.paused = !engine.paused;
    root.classList.toggle('paused', engine.paused);
    pause.textContent = engine.paused ? 'Resume' : 'Pause';
  });

  const toggle = dock.querySelector<HTMLButtonElement>('[data-inspect]')!;
  const panel = dock.querySelector<HTMLElement>('[data-panel]')!;
  const figures = dock.querySelector<HTMLElement>('[data-figures]')!;
  const show = (view: View): void => {
    engine.view = view;
    root.classList.toggle('inspecting', view !== 'final');
  };
  const open = (opened: boolean): void => {
    panel.hidden = !opened;
    toggle.setAttribute('aria-expanded', String(opened));
    const checked = panel.querySelector<HTMLInputElement>('input:checked');
    show(opened && checked ? checked.value as View : 'final');
  };
  toggle.addEventListener('click', () => {
    open(panel.hidden === true);
    if (!panel.hidden) panel.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true });
  });
  panel.addEventListener('change', event => show((event.target as HTMLInputElement).value as View));
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden) return;
    open(false);
    toggle.focus();
  });
  setInterval(() => {
    if (panel.hidden) return;
    const { particles, cells, fps } = engine.stats;
    figures.textContent = `${particles.toLocaleString('en')} particles, ${cells.toLocaleString('en')} grid cells, ${fps} fps`;
  }, 500);

  followTilt(engine, dock.querySelector<HTMLButtonElement>('[data-tilt]')!);
  clearTheWay(dock);
}

async function wake(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-world]');
  if (!canvas) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  await Promise.all([
    document.fonts.load('800 extra-condensed 100px "Archivo Variable"', 'Pierre'),
    document.fonts.load('400 16px "Archivo Variable"', 'ab'),
  ]);
  root.classList.toggle('still', still);

  const awake = new AbortController();
  const { signal } = awake;
  const sleep = (error: unknown): void => {
    if (signal.aborted) return;
    awake.abort();
    engine.stop();
    fallBack(error);
  };
  const engine = new Engine(canvas, { still, onFail: sleep });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    sleep('The browser took the graphics context back');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    // A page that loses its context as soon as it opens would otherwise reload forever.
    if (performance.now() > 10_000) location.reload();
  });
  await engine.ready();

  const read = (): Promise<void> => engine.readPage(all('[data-solid]'), all('[data-calm]')).catch(sleep);
  const layout = (): string => `${root.clientWidth}x${document.body.offsetHeight}`;
  let size = layout();
  let timer = 0;
  const observer = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (signal.aborted) return;
      engine.resize();
      if (layout() !== size) void read().then(() => followStage(engine));
      size = layout();
    }, 160);
  });
  observer.observe(document.body);
  signal.addEventListener('abort', () => observer.disconnect());
  addEventListener('resize', () => engine.resize(), { signal });

  followChapters(engine);
  followPointer(engine);
  void read();
  await engine.shown;
  if (signal.aborted) return;
  root.classList.add('lit');
  if (!still) setUpDock(engine);
}

/** Tells the engine where the current stage went after the page was laid out again. */
function followStage(engine: Engine): void {
  const current = all('[data-scene]').find((section) => {
    const { top, bottom } = section.getBoundingClientRect();
    return top <= innerHeight / 2 && bottom > innerHeight / 2;
  });
  if (current) engine.setChapter(chapterOf(current));
}

/** Without a capable GPU the page stays as the browser drew it. */
function fallBack(error: unknown): void {
  root.classList.remove('lit', 'inspecting');
  document.querySelector<HTMLElement>('[data-dock]')?.setAttribute('hidden', '');
  console.info('The simulation is off:', error);
}

wake().catch(fallBack);
