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
