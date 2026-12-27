/** The things he meets, drawn from plain blocks as he is. */

/** The ship, with the pilot's feet at the origin. He sits behind its rim. */
export function drawShip(c, s, { face = -1, flame = 0 } = {}) {
  const box = (color, x, y, w, h, r = 3) => { c.fillStyle = color; c.beginPath(); c.roundRect(x * s, y * s, w * s, h * s, r * s); c.fill(); };
  c.save(); c.scale(face, 1);
  if (flame) { box('#ffd23f', -88 - 26 * flame, -3, 30 * flame, 14); box('#fff3da', -88 - 12 * flame, 1, 14 * flame, 6); }
  box('#8a6fd1', -90, -9, 18, 26);
  box('#e4572e', -80, -40, 20, 44);
  box('#4a8fe7', -76, -14, 132, 36, 8);
  box('#2c5fb0', -76, 10, 132, 12, 6);
  box('#fff3da', 46, -7, 26, 22, 5);
  box('#e4572e', 60, 1, 28, 8);
  box('#fff3da', -44, 6, 54, 9);
  c.restore();
}

/** A minion of the wave, feet at the origin. */
export function drawMinion(c, w, h, { face = 1, walk = 0 } = {}) {
  const a = Math.sin(walk) * w * 0.2;
  c.save(); c.scale(face, 1);
  c.fillStyle = '#6a4bc4';
  c.fillRect(-w * 0.34 + a, -h * 0.22, w * 0.26, h * 0.22); c.fillRect(w * 0.08 - a, -h * 0.22, w * 0.26, h * 0.22);
  c.fillStyle = '#a98bf5'; c.beginPath(); c.roundRect(-w / 2, -h * 0.86, w, h * 0.7, w * 0.2); c.fill();
  c.fillStyle = '#6a4bc4'; c.beginPath(); c.roundRect(-w * 0.58, -h, w * 1.16, h * 0.32, w * 0.16); c.fill();
  for (const x of [-0.06, 0.28]) {
    c.fillStyle = '#fff'; c.fillRect(w * x - w * 0.1, -h * 0.62, w * 0.2, h * 0.2);
    c.fillStyle = '#1b1740'; c.fillRect(w * x, -h * 0.58, w * 0.1, h * 0.14);
  }
  c.restore();
}

export const COIN = { w: 19, h: 8 };
export function drawCoin(c, x, y) {
  c.fillStyle = '#c67c12'; c.beginPath(); c.roundRect(x - COIN.w / 2, y - COIN.h, COIN.w, COIN.h, 3); c.fill();
  c.fillStyle = '#ffc93c'; c.beginPath(); c.roundRect(x - COIN.w / 2, y - COIN.h, COIN.w, COIN.h - 2.5, 3); c.fill();
}
