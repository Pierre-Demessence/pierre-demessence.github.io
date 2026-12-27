import type { SceneName } from '../engine/scenes';

export interface Link {
  label: string;
  url: string;
}

export interface Project {
  title: string;
  year: string;
  description: string;
  stack: string[];
  links: Link[];
}

export interface FeaturedProject extends Project {
  id: string;
  /** Physics of the liquid while this project is on screen. */
  scene: SceneName;
  /** Colour of the liquid, linear RGB. */
  tint: readonly [number, number, number];
}

const github = (repo: string): Link => ({ label: 'Code', url: `https://github.com/Pierre-Demessence/${repo}` });

export const featured: FeaturedProject[] = [
  {
    id: 'procuniverse',
    title: 'ProcUniverse',
    year: '2026',
    description: 'A universe to zoom through, from the cosmic web down to planets on Keplerian orbits. A single seed generates all of it.',
    stack: ['TypeScript', 'Three.js'],
    links: [{ label: 'Play on itch.io', url: 'https://corniflex.itch.io/procuniverse' }, github('ProcUniverse')],
    scene: 'orbit',
    tint: [0.13, 0.12, 1],
  },
  {
    id: 'cornisand',
    title: 'CorniSand',
    year: '2026',
    description: 'A falling-sand sandbox with more than 30 materials. Each has its own density, heat conduction and melting point, and the whole simulation runs in WebGPU compute shaders.',
    stack: ['TypeScript', 'WebGPU'],
    links: [{ label: 'Play', url: 'https://pierre.demessence.fr/CorniSand/' }, github('CorniSand')],
    scene: 'sand',
    tint: [1, 0.42, 0.06],
  },
  {
    id: 'procplanet',
    title: 'ProcPlanet',
    year: '2026',
    description: 'An Earth-like planet grown from a seed. Plates raise mountains, winds carry rain inland, rivers cut valleys, and the climate decides the biomes.',
    stack: ['TypeScript', 'Three.js'],
    links: [github('ProcPlanet')],
    scene: 'planet',
    tint: [0.01, 0.42, 0.6],
  },
  {
    id: 'ecs',
    title: 'ECS engine',
    year: '2026',
    description: 'The game engine under most of my browser games. It comes with more than 30 playable examples, from Snake to Doom and Minecraft look-alikes.',
    stack: ['TypeScript'],
    links: [
      { label: 'Play the examples', url: 'https://pierre.demessence.fr/Entity-Cornponent-System-Engine/' },
      github('Entity-Cornponent-System-Engine'),
    ],
    scene: 'lattice',
    tint: [0.05, 0.8, 0.16],
  },
  {
    id: 'idlelol',
    title: 'Idle LoL',
    year: '2026',
    description: 'An idle game inspired by League of Legends. Collect champions, equip a team and hold out against the waves.',
    stack: ['TypeScript', 'React'],
    links: [{ label: 'Play', url: 'https://idlelol.ovh/' }],
    scene: 'stream',
    tint: [1, 0.03, 0.24],
  },
  {
    id: 'claude-analytics',
    title: 'Claude Analytics',
    year: '2026',
    description: 'A local dashboard for Claude Code subscriptions. It forecasts the 5-hour and weekly limits and shows where the tokens go.',
    stack: ['TypeScript', 'React'],
    links: [github('ClaudeAnalyticsDashboard')],
    scene: 'bars',
    tint: [1, 0.13, 0.05],
  },
];

export const others: Project[] = [
  {
    title: 'Dungeon',
    year: '2026',
    description: 'PS1-style dungeon crawler for desktop, without a game engine',
    stack: ['Rust', 'wgpu'],
    links: [github('Dungeon')],
  },
  {
    title: 'Roguelike',
    year: '2026',
    description: 'Turn-based dungeon crawler with ASCII and tile graphics',
    stack: ['TypeScript', 'Preact'],
    links: [{ label: 'Play', url: 'https://pierre.demessence.fr/Roguelike/' }, github('Roguelike')],
  },
  {
    title: 'LifeSim',
    year: '2026',
    description: 'Watch humans and deer survive, breed and leave a family tree',
    stack: ['TypeScript'],
    links: [github('LifeSim')],
  },
  {
    title: 'PC Simulation',
    year: '2026',
    description: 'Assemble a PC and find its memory bottleneck',
    stack: ['TypeScript'],
    links: [github('PCSimulation')],
  },
  {
    title: 'Converter',
    year: '2026',
    description: 'Image, audio and video converter that never uploads a file',
    stack: ['TypeScript', 'FFmpeg.wasm'],
    links: [github('Converter')],
  },
  {
    title: 'Game Map Maker',
    year: '2026',
    description: 'Builds a full game map from screenshots of its rooms',
    stack: ['TypeScript'],
    links: [{ label: 'Open', url: 'https://pierre.demessence.fr/GameMapMaker/' }, github('GameMapMaker')],
  },
  {
    title: 'PalworldDB',
    year: '2026',
    description: 'Finds the best Palworld worker for each job',
    stack: ['TypeScript', 'React'],
    links: [{ label: 'Open', url: 'https://pierre.demessence.fr/PalworldDB/' }, github('PalworldDB')],
  },
  {
    title: 'Steam AI Games Indicator',
    year: '2025',
    description: 'Userscripts that make AI disclosures visible across the Steam store',
    stack: ['JavaScript'],
    links: [github('SteamAIGamesIndicator')],
  },
  {
    title: 'CorniflexEngine',
    year: '2014',
    description: 'Entity-component-system library written as a student',
    stack: ['C++'],
    links: [github('CorniflexEngine')],
  },
  {
    title: 'R-Type',
    year: '2014',
    description: 'Multiplayer shooter made at Epitech, with its own engine and netcode',
    stack: ['C', 'C++'],
    links: [github('Epitech-R-Type')],
  },
];
