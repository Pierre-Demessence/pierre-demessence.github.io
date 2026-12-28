import type { State } from './state';

import { him } from './draw';
import { seen } from './follow';
import { find, place } from './page';
import { dropDown } from './physics';
import { begin, cancel, goTo } from './pilot';
import { clamp, createGround } from './state';
import { JUMPS } from './step';

const root = document.documentElement;
/** These start the game from anywhere on the page. */
const START = ['Space', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'];
const SCROLLING = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];
const TOUCH = { left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', jump: 'Space' };

export interface Options {
  /** The visitor asked their system for less motion. */
  calm: () => boolean;
  toggle: (on: boolean) => Promise<void>;
}

export function listen(s: State, options: Options): void {
  listenToKeys(s, options);
  listenToTouch(s);
  dragHim(s);
  dragWords(s);
  walkOnSelection(s, options);

  for (const button of find('.invite, .leave')) button.addEventListener('click', () => void options.toggle(!s.playing));
  addEventListener('scroll', () => {
    if (!s.playing)
      s.idle = 0;
  }, { passive: true });
  addEventListener('pointermove', (e) => {
    s.idle = 0;
    s.mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null;
  });
  root.addEventListener('pointerleave', () => {
    s.mouse = null;
  });
  addEventListener('pointerover', (e) => {
    s.link = (e.target as Element).closest?.('main a') ?? null;
  });
}

function listenToKeys(s: State, { calm, toggle }: Options): void {
  const { me, keys } = s;
  const pressed = new Set<string>();
  let starting = false;

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey)
      return;
    s.idle = 0;
    if (e.code === 'Escape') {
      void toggle(false);
      return;
    }
    if (!s.playing) {
      if (calm() || !START.includes(e.code))
        return;
      if (s.act === 'enter') {
        if (e.code === 'Space')
          e.preventDefault();
        return;
      }
      // On a button, Space presses it. With Shift, it still scrolls up.
      if (e.code === 'Space' && (e.shiftKey || (e.target as Element).closest?.('button')))
        return;
      e.preventDefault();
      pressed.add(e.code);
      if (starting)
        return;
      starting = true;
      void toggle(true).then(() => {
        starting = false;
        for (const code of pressed) keys.add(code);
        if (e.code === 'Space')
          me.buffer = 0.12;
      });
      return;
    }
    if (SCROLLING.includes(e.code))
      e.preventDefault();
    if (!e.repeat && JUMPS.includes(e.code))
      me.buffer = 0.12;
    if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !e.repeat)
      letDown(s);
    keys.add(e.code);
    pressed.add(e.code);
  });
  addEventListener('keyup', (e) => {
    // The button that started the game may still have the focus, and Space would press it.
    if (s.playing && e.code === 'Space')
      e.preventDefault();
    keys.delete(e.code);
    pressed.delete(e.code);
  });
  addEventListener('blur', () => {
    keys.clear();
    pressed.clear();
  });
}

/** He drops through the line he stands on. In the ship, down is a direction. */
function letDown(s: State): void {
  if (s.me.on && !s.finale && s.me.on.kind !== 'ship')
    dropDown(s);
}

/** Each finger presses the control under it, also when it slides from one to the next. */
function listenToTouch(s: State): void {
  const pad = document.querySelector<HTMLElement>('.touch')!;
  const fingers = new Map<number, string>();
  function press(id: number, code: string | undefined): void {
    const before = fingers.get(id);
    if (before === code)
      return;
    if (code !== undefined)
      fingers.set(id, code);
    else fingers.delete(id);
    const down = new Set(fingers.values());
    if (before !== undefined && !down.has(before))
      s.keys.delete(before);
    if (code !== undefined)
      s.keys.add(code);
    if (code === TOUCH.jump)
      s.me.buffer = 0.12;
    if (code === TOUCH.down)
      letDown(s);
    for (const button of find('button', pad)) button.classList.toggle('down', down.has(TOUCH[button.dataset.key as keyof typeof TOUCH]));
  }
  const under = (e: PointerEvent): string | undefined => {
    const button = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.touch button');
    return button ? TOUCH[button.dataset.key as keyof typeof TOUCH] : undefined;
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    press(e.pointerId, under(e));
  });
  pad.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId))
      press(e.pointerId, under(e) ?? fingers.get(e.pointerId));
  });
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, e => press(e.pointerId, undefined));
  addEventListener('contextmenu', (e) => {
    if (s.playing && (e).pointerType === 'touch')
      e.preventDefault();
  });

  // A finger anywhere else leads the ship.
  let leader = -1;
  addEventListener('pointerdown', (e) => {
    if (!s.playing || e.pointerType !== 'touch' || (e.target as Element).closest('button'))
      return;
    leader = e.pointerId;
    s.finger = { x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', (e) => {
    if (s.finger && e.pointerId === leader)
      s.finger = { x: e.clientX, y: e.clientY };
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    addEventListener(type, (e) => {
      if (e.pointerId === leader)
        s.finger = null;
    });
  }
}

let trail: { t: number; x: number; y: number }[] = [];

/** He can be picked up anywhere, and thrown. */
function dragHim(s: State): void {
  const { me } = s;
  let holder = -1;
  him.addEventListener('pointerdown', (e) => {
    if (s.act === 'enter' || s.finale || s.held || e.button)
      return;
    e.preventDefault();
    holder = e.pointerId;
    him.setPointerCapture(e.pointerId);
    cancel(s);
    s.held = { x: e.clientX, y: e.clientY };
    trail = [{ t: e.timeStamp, x: e.clientX, y: e.clientY }];
    Object.assign(me, { on: null, leap: null, thrown: false });
    root.classList.add('holding');
  });
  him.addEventListener('pointermove', (e) => {
    if (!s.held || e.pointerId !== holder)
      return;
    s.held = { x: e.clientX, y: e.clientY };
    trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY });
    trail = trail.filter(({ t }) => e.timeStamp - t < 90);
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    him.addEventListener(type, (e) => {
      if (e.pointerId === holder)
        letGo(s, e.timeStamp);
    });
  }
}

export function letGo(s: State, now = trail.at(-1)?.t ?? 0): void {
  const { me, held } = s;
  if (!held)
    return;
  const { t, x, y } = trail[0] ?? { t: now, ...held };
  const seconds = Math.max(0.016, (now - t) / 1000);
  s.held = null;
  Object.assign(me, {
    vx: clamp((held.x - x) / seconds, -1900, 1900),
    vy: clamp((held.y - y) / seconds, -1700, 1400),
    angleSpeed: 0,
    thrown: true,
    free: true,
    freeAt: scrollY,
    goal: null,
  });
  root.classList.remove('holding');
}

/** In the game, the words can be moved too. */
function dragWords(s: State): void {
  let dropped = -1e3;
  addEventListener('pointerdown', (e) => {
    if (!s.playing || s.finale || s.drag || e.button || s.me.on?.kind === 'ship')
      return;
    const element = (e.target as Element).closest?.('.w, .l');
    const g = element && s.grounds.find(o => o.element === element);
    if (g)
      s.drag = { g, id: e.pointerId, x: e.pageX - g.dx, y: e.pageY - g.dy, moved: false, sx: e.pageX, sy: e.pageY };
  });
  addEventListener('pointermove', (e) => {
    const { drag } = s;
    if (drag?.id !== e.pointerId || (!drag.moved && Math.hypot(e.pageX - drag.sx, e.pageY - drag.sy) < 5))
      return;
    const { g } = drag;
    drag.moved = true;
    g.element!.style.zIndex = '2';
    root.classList.add('holding');
    g.dx = e.pageX - drag.x;
    g.dy = e.pageY - drag.y;
    place(g);
  });
  for (const type of ['pointerup', 'pointercancel'] as const) {
    addEventListener(type, (e) => {
      if (s.drag?.id !== e.pointerId)
        return;
      if (s.drag.moved) {
        dropped = performance.now();
        root.classList.remove('holding');
        s.drag.g.speed += 60;
      }
      s.drag = null;
    });
  }
  // Dropping a link does not follow it.
  addEventListener('click', (e) => {
    if (performance.now() - dropped >= 60)
      return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  addEventListener('dragstart', (e) => {
    if (s.playing)
      e.preventDefault();
  });
}

export function unmark(s: State): void {
  if (s.me.on?.kind === 'mark')
    s.me.on = null;
  s.grounds = s.grounds.filter(({ kind }) => kind !== 'mark');
}

/** Selected text is a platform too. He walks along it, and it stays when the game starts. */
function walkOnSelection(s: State, { calm }: Options): void {
  const { me } = s;
  addEventListener('pointerup', () => setTimeout(() => {
    const selection = getSelection();
    if (calm() || s.playing || s.held || s.act !== 'rest' || s.lost || !selection || selection.isCollapsed || !selection.toString().trim())
      return;
    const lines: { bottom: number; left: number; right: number; top: number }[] = [];
    for (const element of find('.w, .l').filter(word => selection.containsNode(word, true))) {
      const r = element.getBoundingClientRect();
      const line = lines.find(({ bottom }) => Math.abs(bottom - r.bottom) < r.height * 0.4);
      if (line) {
        line.left = Math.min(line.left, r.left);
        line.right = Math.max(line.right, r.right);
        line.top = Math.min(line.top, r.top);
      }
      else {
        lines.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom });
      }
    }
    unmark(s);
    if (!lines.length)
      return;
    const marks = lines.map(l => createGround('mark', l.left, l.top + scrollY, l.right - l.left, l.bottom - l.top)).sort((a, b) => a.y - b.y);
    s.grounds.push(...marks);
    const [mark] = marks;
    if (!seen(s, mark))
      return;
    const stay = (): void => {
      Object.assign(me, { goal: null, free: true, freeAt: scrollY });
    };
    begin(s, (function* () {
      const f = Math.min(0.5, me.w * 0.5 / mark.w);
      yield goTo(s, mark, f);
      yield goTo(s, mark, 1 - f);
      stay();
    })());
    stay();
  }));
  document.addEventListener('selectionchange', () => {
    if (s.playing || !getSelection()?.isCollapsed || !s.grounds.some(({ kind }) => kind === 'mark'))
      return;
    unmark(s);
    if (!me.on && s.script)
      cancel(s);
  });
}
