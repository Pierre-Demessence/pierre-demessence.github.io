import type { Draw } from '../engine/solids';

/** Fills one square per `#`, in a unit square. */
function pixels(...rows: string[]): Draw {
  const across = Math.max(...rows.map(row => row.length));
  const size = 1 / Math.max(across, rows.length);
  const left = (1 - across * size) / 2;
  const top = (1 - rows.length * size) / 2;
  return (context) => {
    rows.forEach((row, y) => {
      [...row].forEach((mark, x) => {
        if (mark === '#') context.fillRect(left + x * size, top + y * size, size * 1.002, size * 1.002);
      });
    });
  };
}

/** Separate blocks, like entities in a table. */
const table: Draw = (context) => {
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) context.fillRect(0.03 + x * 0.25, 0.03 + y * 0.25, 0.19, 0.19);
  }
};

const invader = pixels(
  '..#.....#..',
  '...#...#...',
  '..#######..',
  '.##.###.##.',
  '###########',
  '#.#######.#',
  '#.#.....#.#',
  '...##.##...',
);

const heart = pixels(
  '.##...##.',
  '####.####',
  '#########',
  '#########',
  '.#######.',
  '..#####..',
  '...###...',
  '....#....',
);

/** The bars cover about as much area as the liquid does. With less, it would fill the gaps between them. */
function bars(...heights: number[]): Draw {
  return (context) => {
    const step = 1 / heights.length;
    heights.forEach((height, i) => context.fillRect(i * step + step * 0.19, 1 - height, step * 0.62, height));
  };
}

export const shapes: Record<string, Draw[]> = {
  lattice: [table, invader, heart],
  bars: [
    bars(0.46, 0.66, 0.58, 0.88, 0.78, 1),
    bars(1, 0.72, 0.92, 0.56, 0.74, 0.6),
    bars(0.56, 0.84, 1, 0.92, 0.68, 0.46),
  ],
};
