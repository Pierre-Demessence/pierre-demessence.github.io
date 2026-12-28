import { drawHero } from './hero';
import { drawShip, drawStars } from './props';

/**
 * A still picture of the page, to choose the layout before the game exists. B1.3 and B1.4 replace this file.
 * `?play` shows the page as it is while playing, and `?menu=follow` a menu that stays in view.
 */
const root = document.documentElement;
const options = new URLSearchParams(location.search);
const scale = Math.max(0.8, Math.min(1.1, document.querySelector('main')!.clientWidth / 1238));
const size = { w: 42 * scale, h: 53 * scale };

/** A word never breaks at its hyphen, and its full stop has a colour of its own while playing. */
for (const element of document.querySelectorAll('[data-solid]')) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    node.replaceWith(...node.data.split(/(\s+)/).map((part) => {
      if (!part.trim())
        return part;
      const word = Object.assign(document.createElement('span'), { className: 'w', textContent: part.replace(/\.$/, '') });
      if (part.endsWith('.'))
        word.append(Object.assign(document.createElement('span'), { className: 'stop', textContent: '.' }));
      return word;
    }));
  }
}

function fit(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  canvas.width = w * devicePixelRatio;
  canvas.height = h * devicePixelRatio;
  const c = canvas.getContext('2d')!;
  c.scale(devicePixelRatio, devicePixelRatio);
  return c;
}

const him = Object.assign(document.createElement('canvas'), { className: 'him' });
document.body.append(him);
function drawHim(): void {
  const button = document.querySelector('.invite');
  const r = (button ?? document.querySelector('h1 .line')!).getBoundingClientRect();
  // On the lost page he sits on the end of "Page", a little under the top of its line.
  const seat = button ? { x: r.left + r.width / 2, y: r.top } : { x: r.left + r.height * 1.76, y: r.top + r.height * 0.22 };
  const [w, h] = [size.w * 2, size.h * 2];
  Object.assign(him.style, { width: `${w}px`, height: `${h}px`, left: `${seat.x - w / 2}px`, top: `${seat.y + scrollY - size.h * 1.5}px` });
  const c = fit(him, w, h);
  c.translate(w / 2, size.h * 1.5);
  drawHero(c, size.w, size.h, { sit: true, face: -1, look: [-0.7, -0.3] });
}

function drawPhone(canvas: HTMLCanvasElement): void {
  const { clientWidth: w, clientHeight: h } = canvas;
  const c = fit(canvas, w, h);
  c.fillStyle = '#1b1740';
  c.fillRect(0, 0, w, h);
  const font = Math.max(26, Math.min(52, h * 0.19));
  const floor = Math.round(h * 0.86);
  c.font = `400 ${font}px "Newsreader Variable"`;
  c.fillStyle = '#fff3da';
  let x = 24;
  for (const word of canvas.closest('article')!.querySelector('p')!.textContent.trim().split(/\s+/)) {
    c.fillText(word, x, floor);
    x += c.measureText(word).width + 12;
  }
  c.translate(w * 0.36, floor - font * 0.7);
  drawHero(c, size.w, size.h, { moving: true, walk: 1 });
}

function drawSky(canvas: HTMLCanvasElement): void {
  const { clientWidth: w, clientHeight: h } = canvas;
  const c = fit(canvas, w, h);
  drawStars(canvas);
  c.translate(w / 2, h / 2);
  drawShip(c, scale);
}

function draw(): void {
  drawHim();
  document.querySelectorAll<HTMLCanvasElement>('.phone canvas').forEach(drawPhone);
  document.querySelectorAll<HTMLCanvasElement>('.stars canvas').forEach(drawSky);
}

root.classList.add('ready');
root.classList.toggle('menu-follows', options.get('menu') === 'follow');
if (options.has('play')) {
  root.classList.add('play');
  document.querySelector('.invite span')?.replaceChildren('Back to reading');
  document.querySelector('.leave')!.textContent = matchMedia('(pointer: coarse)').matches ? 'Read' : 'Esc';
  document.querySelector('.dots')!.replaceChildren(...Array.from({ length: 9 }, (_, i) => Object.assign(document.createElement('i'), { className: i < 3 ? 'full' : '' })));
}
function deep(): void {
  root.classList.toggle('deep', scrollY > innerHeight * 0.6);
}
addEventListener('scroll', deep, { passive: true });
addEventListener('resize', draw);
deep();
void document.fonts.load('400 20px "Newsreader Variable"').then(draw);
