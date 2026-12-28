import type { Look } from './hero';

import { drawHero, lookAt } from './hero';

/** He sits on the rule under the name. Only his eyes move, and on paper he looks at the text. */
const canvas = document.querySelector<HTMLCanvasElement>('canvas.him')!;
const c = canvas.getContext('2d')!;
const scale = 4;
canvas.width = 110 * scale;
canvas.height = 150 * scale;

function draw(look: Look): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.setTransform(scale, 0, 0, scale, 55 * scale, 110 * scale);
  drawHero(c, 60, 76, { face: -1, look, sit: true });
}

draw([-0.8, 0.6]);
// A canvas prints on a white box that hides the rule, a picture does not.
canvas.after(Object.assign(new Image(), { src: canvas.toDataURL(), className: 'him paper', alt: '' }));
addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  draw(lookAt(r.left + 55, r.top + 65, e.clientX, e.clientY));
});
document.querySelector('.contact button')!.addEventListener('click', () => print());
