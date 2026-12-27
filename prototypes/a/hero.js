/**
 * Draws the character, feet at the origin, `w` wide and `h` tall.
 * Every pose value is optional: `look` is where the eyes go (-1 to 1), `point` an angle for the arm.
 */
export function drawHero(c, w, h, pose = {}) {
  const { face = 1, look = [face * 0.8, 0], open = 1, wide = 0, squash = 0, angle = 0, walk = 0, moving = false, sit = false, air = false, kick = null, sleep = false, point = null, reach = 0, pivot = 0.8 } = pose;
  const legs = '#b63d18', leg = h * 0.2, b = h * 0.82;
  c.save();
  if (kick !== null) { c.translate(0, -h * pivot); c.rotate(angle); c.translate(0, h * pivot); } else c.rotate(angle);
  c.scale(1 + squash * 0.6, 1 - squash * 0.6);
  c.fillStyle = legs;
  if (sit) {
    for (const x of [-0.3, 0.08]) c.fillRect(w * (x + face * 0.12), -h * 0.1, w * 0.24, h * 0.32);
  } else if (kick !== null) {
    for (const [x, side] of [[-0.2, 1], [0.2, -1]]) { c.save(); c.translate(w * x, -leg); c.rotate(Math.sin(kick) * 0.75 * side); c.fillRect(-w * 0.12, 0, w * 0.24, leg * 1.15); c.restore(); }
  } else {
    const a = moving ? Math.sin(walk) * w * 0.24 : air ? w * 0.1 : 0;
    c.fillRect(-w * 0.32 + a, -leg - (a > 0 && moving ? 3 : 0), w * 0.24, leg);
    c.fillRect(w * 0.08 - a, -leg - (a < 0 && moving ? 3 : 0), w * 0.24, leg);
  }
  const lift = moving && !air ? Math.abs(Math.sin(walk)) * h * 0.07 : 0, y = sit ? 0 : -leg * 0.8 - lift;
  if (reach > 0.02 && point !== null) {
    c.save(); c.translate(Math.sign(Math.cos(point)) * w * 0.44, y - b * 0.36); c.rotate(point); c.fillStyle = legs;
    c.beginPath(); c.roundRect(0, -w * 0.08, w * (0.1 + 0.4 * reach), w * 0.16, w * 0.08); c.fill(); c.restore();
  }
  c.fillStyle = '#ff6a3d'; c.beginPath(); c.roundRect(-w / 2, y - b, w, b, w * 0.24); c.fill();
  const ex = look[0] * w * 0.13, ey = y - b * 0.6 + look[1] * h * 0.07 + (sleep ? h * 0.08 : 0);
  for (const side of [-1, 1]) {
    const x = ex + side * w * 0.17, size = 1 + wide * 0.3;
    if (sleep) { c.strokeStyle = '#7c2508'; c.lineWidth = w * 0.045; c.lineCap = 'round'; c.beginPath(); c.arc(x, ey - w * 0.05, w * 0.1, 0.5, Math.PI - 0.5); c.stroke(); continue; }
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, ey, w * 0.125 * size, w * 0.16 * open * size, 0, 0, 7); c.fill();
    c.fillStyle = '#1b1740'; c.beginPath(); c.ellipse(x + look[0] * w * 0.05, ey + look[1] * w * 0.06 * open, w * 0.065, w * 0.09 * open, 0, 0, 7); c.fill();
  }
  c.restore();
}

/** Direction from a point to the cursor, for the eyes. Far away counts as 1. */
export function lookAt(x, y, px, py) {
  const dx = px - x, dy = py - y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160);
  return [dx / d * k, dy / d * k];
}
