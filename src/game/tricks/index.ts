import type { Extras } from '../draw';
import type { Tricks } from '../follow';
import type { State } from '../state';

import { createBadge } from './badge';
import { createGold } from './gold';
import { createPhone } from './phone';
import { createShip } from './ship';

/** The tricks of the projects on this page. The markup says which: `data-trick` on their article. */
export function createToys(s: State): { extras: Extras; read: () => void; reset: () => void; tricks: Tricks } {
  const article = (trick: string): HTMLElement | null => document.querySelector(`article[data-trick="${trick}"]`);
  const [idle, ai, phoned, flown] = ['idle', 'ai', 'phone', 'ship'].map(article);
  const gold = idle && createGold(s, idle);
  const ship = flown && createShip(s, flown, gold);
  const phone = phoned && createPhone(s, phoned, gold, ship);
  // Last, so that it is over the others.
  const badge = ai && createBadge(s);
  const toys = [gold, ship, phone, badge].filter((toy): toy is Exclude<typeof toy, null> => !!toy);

  Object.assign(s.hooks, {
    cancel: () => toys.forEach(toy => toy.cancel?.()),
    fly: (dt, controls) => toys.some(toy => toy.fly?.(dt, controls)),
    leave: perch => toys.forEach(toy => toy.leave?.(perch)),
    step: dt => toys.forEach(toy => toy.step?.(dt)),
    landed(g, speed) {
      toys.forEach(toy => toy.landed?.(g, speed));
      if (g.kind !== 'button' || !speed)
        return;
      // The keys on the button go down.
      g.element!.classList.remove('hit');
      void g.element!.offsetWidth;
      g.element!.classList.add('hit');
    },
  } satisfies Partial<State['hooks']>);

  const tricks: Tricks = {};
  if (gold)
    tricks.idle = gold.script;
  if (badge)
    tricks.ai = badge.script;
  if (ship)
    tricks.ship = ship.script;
  if (phone)
    tricks.phone = phone.script;
  return {
    tricks,
    read: () => toys.forEach(toy => toy.read?.()),
    reset: () => toys.forEach(toy => toy.reset?.()),
    extras: {
      busy: () => toys.some(toy => toy.busy?.()),
      draw: c => toys.forEach(toy => toy.draw?.(c)),
      place: dt => toys.forEach(toy => toy.place?.(dt)),
    },
  };
}
