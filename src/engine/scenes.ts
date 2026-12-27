/** The physics of a chapter. Units are grid cells and simulation time, see `STEPS_PER_SECOND`. */
export interface Physics {
  gravity: number;
  /** 0 is liquid, 1 is dry sand. */
  grain: number;
  /** Pull towards the middle of the stage. */
  pull: number;
  /** Speed of the disc around the middle of the stage. */
  spin: number;
  wind: number;
  windRate: number;
  /** Pull into the stage's current shape. */
  shape: number;
  /** Share of the full stream that keeps pouring once the tank is full. */
  pour: number;
  cooling: number;
  /** Light the liquid gives off without being moved, 0 to 1. */
  glow: number;
}

const base: Physics = {
  gravity: 0.13, grain: 0, pull: 0, spin: 0, wind: 0, windRate: 0, shape: 0, pour: 0.12, cooling: 0.022, glow: 0.12,
};

export const scenes = {
  pour: base,
  still: { ...base, pour: 0.05 },
  sand: { ...base, grain: 1, pour: 0.4, cooling: 0.012, glow: 0.25 },
  orbit: { ...base, gravity: 0, pull: 0.2, spin: 1.5, pour: 0, cooling: 0.03, glow: 0.2 },
  planet: { ...base, gravity: 0, pull: 0.13, pour: 0, cooling: 0.016, glow: 0.5 },
  lattice: { ...base, gravity: 0, shape: 0.34, pour: 0, cooling: 0.014, glow: 0.62 },
  bars: { ...base, gravity: 0, shape: 0.34, pour: 0, cooling: 0.014, glow: 0.62 },
  stream: { ...base, gravity: 0, wind: 2.2, windRate: 0.05, pour: 0, cooling: 0.03, glow: 0.2 },
  float: { ...base, gravity: -0.09, pour: 0, cooling: 0.02, glow: 0.4 },
} satisfies Record<string, Physics>;

export type SceneName = keyof typeof scenes;

export function isScene(name: string | undefined): name is SceneName {
  return name !== undefined && name in scenes;
}
