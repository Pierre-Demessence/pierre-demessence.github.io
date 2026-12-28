import type { ImageMetadata } from 'astro';

import idlelol from '../assets/idlelol.png';
import steam from '../assets/steam.jpg';

export interface Project {
  article?: string;
  date: string;
  description: string;
  live?: string;
  /** A project with neither a picture nor a trick shows as text alone. */
  picture?: { alt: string; src: ImageMetadata };
  repo?: string;
  tags: string[];
  title: string;
  /** What he does beside this project. `phone` and `ship` also draw what stands in place of the picture. */
  trick?: 'ai' | 'idle' | 'phone' | 'ship';
}

export const projects: Project[] = [
  {
    title: 'Idle LoL',
    date: '2026',
    description: 'A browser-based idle game inspired by League of Legends, centered on team building, wave combat, and long-term progression.',
    tags: ['TypeScript', 'Web Game', 'Game Dev'],
    live: 'https://idlelol.ovh/',
    picture: { src: idlelol, alt: 'Idle LoL: your team on the left, the enemy wave on the right' },
    trick: 'idle',
  },
  {
    title: 'Steam AI Games Indicator',
    date: '2025',
    description: 'A collection of userscripts that makes Steam AI-content disclosures more visible with store-wide badges and page-level banners.',
    tags: ['JavaScript', 'Userscript', 'Browser Tools'],
    repo: 'https://github.com/Pierre-Demessence/SteamAIGamesIndicator',
    picture: { src: steam, alt: 'The Steam store with a red Uses AI badge on two games' },
    trick: 'ai',
  },
  {
    title: 'CareGame',
    date: '2017-2025',
    description: 'A professional cloud gaming web app for playing Android games streamed from a computer. I built the initial streaming prototype, then developed the web stack including the backend, CMS, and customer-facing web app.',
    tags: ['Cloud Gaming', 'Web App', 'CMS', 'Backend'],
    article: 'https://www.hardwarezone.com.sg/mobile/telco/tech-news-starhub-mobile-gaming-caregame-onmobile-price',
    trick: 'phone',
  },
  {
    title: 'Epitech R-Type',
    date: '2014',
    description: 'A multiplayer R-Type-inspired shooter built in C and C++, with networking, custom engine systems, and game architecture work.',
    tags: ['C', 'C++', 'Multiplayer', 'Game Dev'],
    repo: 'https://github.com/Pierre-Demessence/Epitech-R-Type',
    trick: 'ship',
  },
];
