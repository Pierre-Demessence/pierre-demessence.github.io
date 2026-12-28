import type { Ground, Perch, Script, State } from './state';

import { stand } from './physics';
import { begin, goTo, wait } from './pilot';
import { route } from './route';
import { clamp } from './state';

export type Tricks = Partial<Record<string, (perch: Perch) => Script>>;

export const seen = ({ me, view }: State, g: Ground): boolean => g.y - me.h > view.top + 4 && g.y < view.top + view.height - 24;

/** Goes to where the reader is. From far away he starts just outside the window, so that nobody waits for him. */
function* travel(s: State, perch: Perch, tricks: Tricks): Script {
  const { me, view, edge } = s;
  const { g, f, trick } = perch;
  const dropIn = (): void => {
    Object.assign(me, { on: null, vy: 0, x: clamp(g.x + g.w * f + view.width * 0.12, edge.left + me.w, edge.right - me.w), y: view.top - 4 });
  };
  if (me.y < view.top - view.height * 0.5) {
    dropIn();
  }
  else if (me.y - me.h > view.top + view.height * 1.4) {
    const under = s.grounds.filter(o => o.y > view.top + view.height + me.h && o.y < me.y && o.kind !== 'ship').sort((a, b) => a.y - b.y).at(0);
    if (under) {
      me.x = clamp(me.x, under.x, under.x + under.w);
      me.y = under.y;
      stand(s, under, 0);
    }
  }
  if (me.on && me.on !== g && !route(s, g))
    dropIn();
  s.hooks.leave(perch);
  yield goTo(s, g, f);
  const show = tricks[trick ?? ''];
  if (show && !perch.done) {
    yield wait(0.35);
    perch.done = true;
    yield* show(perch);
  }
}

/** Keeps him near what is being read. He moves only when the reader has moved on. */
export function follow(s: State, tricks: Tricks): void {
  const { me, view } = s;
  if (s.playing || s.held || s.act !== 'rest')
    return;
  if (s.lost) {
    if (!s.script && me.on && !me.free)
      begin(s, tricks.lost!(s.perches[0]));
    if (me.free && s.idle > 4)
      me.free = false;
    return;
  }
  if (Math.abs(s.scrollSpeed) > 1600)
    return;
  if (me.thrown && !me.on && me.y < view.top + view.height + 200)
    return;
  const near = me.y > view.top + 10 && me.y - me.h < view.top + view.height;
  if (me.free && near && Math.abs(view.top - me.freeAt) < view.height * 0.45)
    return;
  // The place being read slides down to the last lines as the page runs out.
  const reading = 0.42 + 0.45 * clamp(1 - (s.pageEnd - view.height - view.top) / (view.height * 0.15), 0, 1);
  const cost = ({ g }: Perch): number => Math.abs(g.y - view.top - view.height * reading);
  let best: null | Perch = null;
  for (const perch of s.perches) {
    if (seen(s, perch.g) && (!best || cost(perch) < cost(best)))
      best = perch;
  }
  if (!best || best === me.goal || (!s.script && !me.on && near))
    return;
  if (me.goal && seen(s, me.goal.g) && cost(me.goal) < cost(best) + view.height * 0.2)
    return;
  begin(s, travel(s, best, tricks));
  me.goal = best;
  me.free = false;
}
