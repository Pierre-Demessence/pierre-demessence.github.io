import type { Ground, Perch, State } from './state';

import { REACH } from './physics';
import { clamp, createGround } from './state';

export const FONT = '"Newsreader Variable"';
const measure = document.createElement('canvas').getContext('2d')!;

export const find = (selector: string, from: ParentNode = document): HTMLElement[] => [...from.querySelectorAll<HTMLElement>(selector)];
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}
/** Where an element is on the page, not in the window. */
export function box(element: Element): { h: number; w: number; x: number; y: number } {
  const r = element.getBoundingClientRect();
  return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height };
}

/** The same, without the scale of an animation that is still running. */
function laidOut(element: HTMLElement): { h: number; w: number; x: number; y: number } {
  let [x, y] = [0, 0];
  for (let e: Element | null = element; e instanceof HTMLElement; e = e.offsetParent) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return { x, y, w: element.offsetWidth, h: element.offsetHeight };
}

/** Every word becomes something to stand on. A screen reader gets the sentence as it was. */
export function splitWords(): void {
  for (const line of find('h1 .line')) line.replaceChildren(...[...line.textContent].map(c => c === ' ' ? ' ' : make('span', 'l', c)));
  for (const element of find('[data-solid]')) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    for (const node of nodes) {
      if (!node.data.trim())
        continue;
      const words = make('span', '');
      words.setAttribute('aria-hidden', 'true');
      words.append(...node.data.trim().split(/(\s+)/).map((part) => {
        if (!part.trim())
          return ' ';
        const word = make('span', 'w', part.replace(/\.$/, ''));
        if (part.endsWith('.'))
          word.append(make('span', 'stop', '.'));
        return word;
      }));
      node.replaceWith(make('span', 'spoken', node.data.trim()), words);
    }
  }
}

/** He is a little smaller on a narrow page. */
const scaleOf = (width: number): number => clamp(width / 1238, 0.8, 1.1);

/** Reads where the words are. Tops follow the ink of each word, not its line box. */
export function readPage(s: State): void {
  const words = find('.w, .l');
  const invite = document.querySelector<HTMLElement>('.invite');
  for (const element of words) Object.assign(element.style, { transform: '', visibility: '', clipPath: '', zIndex: '' });
  if (invite)
    invite.style.transform = '';
  const column = box(document.querySelector('main')!);
  s.edge = { left: column.x, right: Math.max(column.x + column.w, ...find('.hero').map(hero => box(hero).x + hero.offsetWidth)) };
  s.pageEnd = column.y + column.h;
  s.grounds = [];
  s.stops = [];

  const last = new Map<Element, Ground>();
  for (const element of words) {
    const style = getComputedStyle(element);
    const text = element.textContent;
    const b = box(element);
    const size = Number.parseFloat(style.fontSize);
    measure.font = `${style.fontWeight} ${style.fontSize} ${FONT}`;
    const m = measure.measureText(text);
    const baseline = b.y + (element.offsetHeight - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
    const g = createGround(element.classList.contains('l') ? 'letter' : 'word', b.x, baseline - m.actualBoundingBoxAscent, b.w, m.actualBoundingBoxAscent, {
      element,
      text,
      size,
      baseline,
      trick: element.closest<HTMLElement>('[data-trick]')?.dataset.trick ?? null,
    });
    s.grounds.push(g);
    const title = element.closest('h2');
    if (title)
      last.set(title, g);
    const stop = element.querySelector<HTMLElement>('.stop');
    if (stop) {
      const r = box(stop);
      s.stops.push({ element: stop, g, x: r.x + r.w / 2 - b.x, y: baseline - size * 0.06 - g.y, r: Math.max(7, size * 0.1), size, state: 'free', from: { x: 0, y: 0 }, at: { x: 0, y: 0 }, k: 0 });
    }
  }
  s.letters = s.grounds.filter(({ kind }) => kind === 'letter');
  s.split = document.querySelector('h1 .line')!.querySelectorAll('.l').length;

  for (const element of find('article, .about, .end')) {
    const b = box(element);
    s.grounds.push(createGround('rule', b.x, b.y, b.w, 1, { element }));
  }
  for (const element of find('figure')) {
    const b = box(element);
    if (!b.h)
      continue;
    s.grounds.push(createGround('figure', b.x, b.y, b.w, 8, { element }));
    // Under the text, a tall picture is too high to jump on from the line below it. Ledges across it make steps.
    const article = box(element.closest('article')!);
    if (Math.abs(b.x - article.x) > 1)
      continue;
    const drop = article.y + article.h - b.y;
    const steps = Math.ceil(drop / (REACH * 0.8));
    for (let i = 1; i < steps; i++) s.grounds.push(createGround('ledge', b.x, b.y + drop * i / steps, b.w, 1));
  }
  if (invite) {
    // Its size is kept when its text changes, since he may be standing on it.
    if (!s.playing) {
      invite.style.minWidth = invite.style.minHeight = '';
      invite.style.minWidth = `${Math.ceil(invite.offsetWidth)}px`;
      invite.style.minHeight = `${invite.offsetHeight}px`;
    }
    const b = laidOut(invite);
    s.grounds.push(createGround('button', b.x, b.y, b.w, b.h, { element: invite }));
  }
  if (!s.lost)
    s.grounds.push(createGround('floor', s.edge.left - 200, s.pageEnd - 6, s.edge.right - s.edge.left + 400, 6));

  // Where he sits in each part of the page, and the trick he shows there once.
  const done = s.perches.map(perch => perch.done);
  const perches: Perch[] = [...last].map(([title, g]) => ({ g, f: 0.6, done: false, trick: title.closest<HTMLElement>('[data-trick]')?.dataset.trick ?? null }));
  const button = s.grounds.find(({ kind }) => kind === 'button');
  if (button)
    perches.unshift({ g: button, f: 0.5, done: false, trick: null });
  s.perches = perches.map((perch, i) => ({ ...perch, done: done[i] ?? false }));

  s.me.w = 42 * scaleOf(column.w);
  s.me.h = 53 * scaleOf(column.w);
}

/** Shows a word where it was dragged to, plus its bounce. */
export function place(g: Ground): void {
  g.x = g.x0 + g.dx;
  g.y = g.y0 + g.dy;
  if (!g.element)
    return;
  const { style } = g.element;
  style.transform = g.dx || g.dy || g.push ? `translate(${g.dx}px, ${g.dy + g.push}px)` : '';
  style.visibility = g.sand > 0 ? 'hidden' : '';
  if (g.rising)
    style.clipPath = g.push ? `inset(-40% -40% ${Math.max(0, g.push)}px)` : '';
}

/** A word falls apart into grains taken from its own pixels, which then fly back into place. */
export function crumble(s: State, g: Ground, seconds: number): void {
  g.sand = seconds;
  place(g);
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.ceil(g.w) + 8;
  const h = canvas.height = Math.ceil(g.size * 1.4);
  const c = canvas.getContext('2d')!;
  c.font = `400 ${g.size}px ${FONT}`;
  c.fillText(g.text, 0, g.size);
  const { data } = c.getImageData(0, 0, w, h);
  const r = g.size > 50 ? 3 : 2;
  for (let y = 0; y < h; y += r) {
    for (let x = 0; x < w; x += r) {
      if (data[(x + y * w) * 4 + 3] <= 110)
        continue;
      const hy = g.baseline - g.y0 - g.size + y;
      s.grains.push({ g, hx: x, hy, x: g.x + x, y: g.y + hy, vx: (Math.random() - 0.5) * 60, vy: Math.random() * 60, wait: Math.random() * 0.3 + (h - y) / h * 0.12, r, from: null, home: 0 });
    }
  }
}
