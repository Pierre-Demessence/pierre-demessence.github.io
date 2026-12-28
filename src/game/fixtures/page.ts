import type { Ground, Kind, State } from '../state';

import { createGround, createState } from '../state';
import wide from './1280x720.json';
import large from './1440x810.json';
import full from './2528x1247.json';
import phone from './390x844.json';

// The home page as the browser lays it out in four windows. docs/technical/game.md says how to read it again.
export const PAGES = { '2528x1247': full, '1440x810': large, '1280x720': wide, '390x844': phone };

export function readFixture(name: keyof typeof PAGES): State {
  const page = PAGES[name];
  const s = createState();
  s.edge = page.edge;
  s.pageEnd = page.pageEnd;
  s.view = { top: 0, ...page.view };
  Object.assign(s.me, page.me);
  s.grounds = page.grounds.map((row): Ground => {
    const [kind, x, y, w, h, size, baseline] = row as [Kind, number, number, number, number, number, number];
    return createGround(kind, x, y, w, h, { size, baseline });
  });
  s.letters = s.grounds.filter(({ kind }) => kind === 'letter');
  s.perches = page.perches.map(([g, f]) => ({ g: s.grounds[g], f, done: false, trick: null }));
  return s;
}
