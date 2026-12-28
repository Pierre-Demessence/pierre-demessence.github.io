/** The ship, with the pilot's feet at the origin. He sits behind its rim. */
export function drawShip(c: CanvasRenderingContext2D, s: number, { face = -1, flame = 0 } = {}): void {
  const box = (color: string, x: number, y: number, w: number, h: number, r = 3): void => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x * s, y * s, w * s, h * s, r * s);
    c.fill();
  };
  c.save();
  c.scale(face, 1);
  if (flame) {
    box('#ffd23f', -88 - 26 * flame, -3, 30 * flame, 14);
    box('#fff3da', -88 - 12 * flame, 1, 14 * flame, 6);
  }
  box('#8a6fd1', -90, -9, 18, 26);
  box('#e4572e', -80, -40, 20, 44);
  box('#4a8fe7', -76, -14, 132, 36, 8);
  box('#2c5fb0', -76, 10, 132, 12, 6);
  box('#fff3da', 46, -7, 26, 22, 5);
  box('#e4572e', 60, 1, 28, 8);
  box('#fff3da', -44, 6, 54, 9);
  c.restore();
}

/** A minion of the wave, with its feet at the origin. */
export function drawMinion(c: CanvasRenderingContext2D, w: number, h: number, { face = 1, walk = 0 } = {}): void {
  const a = Math.sin(walk) * w * 0.2;
  c.save();
  c.scale(face, 1);
  c.fillStyle = '#6a4bc4';
  c.fillRect(-w * 0.34 + a, -h * 0.22, w * 0.26, h * 0.22);
  c.fillRect(w * 0.08 - a, -h * 0.22, w * 0.26, h * 0.22);
  c.fillStyle = '#a98bf5';
  c.beginPath();
  c.roundRect(-w / 2, -h * 0.86, w, h * 0.7, w * 0.2);
  c.fill();
  c.fillStyle = '#6a4bc4';
  c.beginPath();
  c.roundRect(-w * 0.58, -h, w * 1.16, h * 0.32, w * 0.16);
  c.fill();
  for (const x of [-0.06, 0.28]) {
    c.fillStyle = '#fff';
    c.fillRect(w * x - w * 0.1, -h * 0.62, w * 0.2, h * 0.2);
    c.fillStyle = '#1b1740';
    c.fillRect(w * x, -h * 0.58, w * 0.1, h * 0.14);
  }
  c.restore();
}

export const COIN = { w: 19, h: 8 };
export function drawCoin(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.fillStyle = '#c67c12';
  c.beginPath();
  c.roundRect(x - COIN.w / 2, y - COIN.h, COIN.w, COIN.h, 3);
  c.fill();
  c.fillStyle = '#ffc93c';
  c.beginPath();
  c.roundRect(x - COIN.w / 2, y - COIN.h, COIN.w, COIN.h - 2.5, 3);
  c.fill();
}

/** The sky behind the ship. `offset` is how far it has flown, in pixels, and `speed` goes from 0 to 1. */
export function drawStars(canvas: HTMLCanvasElement, offset = 0, speed = 0): void {
  const c = canvas.getContext('2d')!;
  const { width: w, height: h } = canvas;
  c.save();
  c.resetTransform();
  c.fillStyle = '#131035';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {
    const near = 1 + i % 3;
    const x = (((i * 0.6180339 % 1) * w - offset * near * 0.6 * devicePixelRatio) % w + w) % w;
    const y = (i * 0.7548777 % 1) * h;
    const r = near * 1.1 * devicePixelRatio;
    c.fillStyle = ['#6d63ab', '#b9aee0', '#fff3da'][near - 1]!;
    c.fillRect(x, y, r * (1 + speed * near * 2), r);
  }
  c.restore();
}
