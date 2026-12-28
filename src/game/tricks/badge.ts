import type { State } from '../state';
import type { Toy } from './toy';

import { layer, looks } from '../draw';
import { make } from '../page';
import { goTo, hopUp, wait } from '../pilot';
import { ease } from '../state';
import { wordsOf } from './toy';

/** Steam AI Games Indicator: a badge pops out of the title and lands on his head. */
export function createBadge(s: State): Toy {
  const { me } = s;
  const label = make('div', 'tag', '▲ Uses AI');
  layer.append(label);
  /** `w` is for his eyes, which follow it. */
  const tag = { state: 'off' as 'drop' | 'fly' | 'off' | 'on', x: 0, y: 0, x0: 0, y0: 0, vx: 0, vy: 0, w: 0, t: 0, angle: 0 };
  const head = (): number => me.y - me.h * (looks.pose.sit ? 0.82 : 0.98) + 3;

  return {
    reset() {
      tag.state = 'off';
      for (const g of s.grounds) g.badge = null;
    },
    leave({ trick }) {
      if (tag.state === 'on' && trick !== 'ai')
        Object.assign(tag, { state: 'drop', vx: -me.face * 90, vy: -320 });
    },
    landed(g, speed) {
      if (s.playing && speed && g.kind === 'word' && g.trick === 'ai')
        g.badge ??= s.time;
    },
    step(dt) {
      if (tag.state === 'fly') {
        tag.t = Math.min(1, tag.t + dt / 0.95);
        const k = tag.t;
        tag.x = tag.x0 + (me.x - tag.x0) * k;
        tag.y = tag.y0 + (head() - tag.y0) * k - Math.sin(k * Math.PI) * 190;
        tag.angle = (1 - k) * -9;
        if (k === 1)
          tag.state = 'on';
      }
      else if (tag.state === 'on') {
        tag.x = me.x;
        tag.y += (head() - tag.y) * ease(dt, 45);
        tag.angle = -0.1 + me.angle;
      }
      else if (tag.state === 'drop') {
        tag.vy += 1500 * dt;
        tag.x += tag.vx * dt;
        tag.y += tag.vy * dt;
        tag.angle += dt * 7;
        if (tag.vy > 1100)
          tag.state = 'off';
      }
    },
    place() {
      label.style.visibility = tag.state === 'off' ? '' : 'visible';
      if (tag.state !== 'off')
        label.style.transform = `translate(${tag.x - label.offsetWidth / 2}px, ${tag.y - label.offsetHeight}px) rotate(${tag.angle}rad)`;
    },
    /** In the game, each word he lands on gets its badge. */
    draw(c) {
      if (!s.playing)
        return;
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.font = '600 11.5px system-ui, sans-serif';
      for (const g of s.grounds) {
        if (g.badge === null || g.sand > 0)
          continue;
        const t = (s.time - g.badge) * 7;
        const k = t < 1 ? t * 1.25 : Math.max(1, 1.25 - (t - 1) * 0.25);
        c.save();
        c.translate(Math.min(g.x + g.w, s.edge.right - 28), g.y + g.push - 4);
        c.rotate(-0.08);
        c.scale(k, k);
        c.fillStyle = '#ff6b66';
        c.fillRect(-36, -10, 72, 20);
        c.fillStyle = '#1d1b18';
        c.fillText('▲ USES AI', 0, 0.5);
        c.restore();
      }
      c.textAlign = 'start';
      c.textBaseline = 'alphabetic';
    },
    /** The badge of the project comes out of the word "AI", and lands on him. */
    * script(perch) {
      const from = wordsOf(s, 'ai').find(({ text }) => text === 'AI') ?? perch.g;
      yield hopUp(s);
      from.speed -= 520;
      Object.assign(tag, { state: 'fly', t: 0, x0: from.x + from.w / 2, y0: from.y, x: from.x, y: from.y });
      me.gaze = tag;
      me.shock = 0.7;
      yield () => tag.state === 'on';
      me.squash = 0.5;
      me.shock = 1.3;
      yield wait(0.7);
      for (let i = 0; i < 3; i++) {
        me.face *= -1;
        yield wait(0.16);
      }
      yield hopUp(s);
      yield wait(0.5);
      me.gaze = null;
      me.shock = 0;
      yield goTo(s, perch.g, perch.f);
    },
  };
}
