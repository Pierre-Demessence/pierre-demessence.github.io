import type { Look } from './hero';

/**
 * What he can stand on. A `word`, a `letter` and the `button` give way under his feet. A `rule`, a `figure`, the
 * `floor` at the end of the page, a line of selected text (`mark`), a `ledge` across a tall picture and the deck of
 * the `ship` do not.
 */
export type Kind = 'button' | 'figure' | 'floor' | 'ledge' | 'letter' | 'mark' | 'rule' | 'ship' | 'word';

export interface Ground {
  /** When a hidden word comes up in the opening. */
  at: number;
  /** When it got its "Uses AI" badge in the game. */
  badge: null | number;
  baseline: number;
  /** How far it was dragged from its place. */
  dx: number;
  dy: number;
  element: HTMLElement | null;
  h: number;
  hidden: boolean;
  kind: Kind;
  /** How far it is pushed down, and how fast it moves. */
  push: number;
  ripple: null | { at: number; speed: number };
  /** It comes up from behind its line, which cuts it off. */
  rising: boolean;
  /** Seconds it stays in pieces. */
  sand: number;
  size: number;
  speed: number;
  text: string;
  /** The trick of the part of the page it belongs to. */
  trick: null | string;
  w: number;
  x: number;
  x0: number;
  y: number;
  y0: number;
}

/** A full stop to collect. Its place is relative to its word. */
export interface Stop {
  at: Point;
  element: HTMLElement | null;
  from: Point;
  g: Ground;
  k: number;
  r: number;
  size: number;
  state: 'flock' | 'free' | 'got' | 'home' | 'landing';
  x: number;
  y: number;
}

export interface Point { x: number; y: number }

/** Where he sits in a part of the page: on `g`, at `f` of its width. */
export interface Perch {
  done: boolean;
  f: number;
  g: Ground;
  trick: null | string;
}

/** Called at each step until it returns true. */
export type Task = (dt: number) => boolean;
export type Script = Generator<Task, void, void>;

export interface Controls {
  down: boolean;
  /** The jump key is still down, so the jump keeps rising. */
  holding: boolean;
  left: boolean;
  right: boolean;
  shoot: boolean;
  up: boolean;
}

export interface Grain {
  from: null | Point;
  g: Ground;
  /** How far it is on its way back, from 0 to 1. */
  home: number;
  hx: number;
  hy: number;
  r: number;
  vx: number;
  vy: number;
  wait: number;
  x: number;
  y: number;
}

export interface Bit {
  color: string;
  gravity?: number;
  life: number;
  r: number;
  text?: string;
  vx: number;
  vy: number;
  x: number;
  y: number;
}

export interface Leap {
  brake: boolean;
  from: number;
  hop: boolean;
  rising: boolean;
  t: number;
}

export interface Me {
  angle: number;
  angleSpeed: number;
  /** A script moves him, and the physics do not. */
  auto: boolean;
  blink: number;
  /** Seconds left in which a jump that was asked for still counts. */
  buffer: number;
  camera: number;
  /** How hard he clings to the page while it scrolls fast. */
  cling: number;
  coyote: number;
  face: number;
  /** He was put somewhere by the visitor, and stays there until the page has scrolled away from `freeAt`. */
  free: boolean;
  freeAt: number;
  gaze: null | { w: number; x: number; y: number };
  goal: null | Perch;
  h: number;
  hurt: number;
  kick: number;
  leap: Leap | null;
  look: Look;
  nap: boolean;
  on: Ground | null;
  onX: number;
  point: null | number;
  reach: number;
  shock: number;
  /** What a script shows instead of what the physics say. */
  show: null | { air: boolean; moving: boolean };
  squash: number;
  thrown: boolean;
  tumble: boolean;
  vx: number;
  vy: number;
  w: number;
  walk: number;
  wave: null | number;
  x: number;
  y: number;
}

/** What the rest of the site does when something happens in the world. */
export interface Hooks {
  cancel: () => void;
  counted: () => void;
  /** Returns true when he flies, so that he does not also walk. */
  fly: (dt: number, controls: Controls) => boolean;
  landed: (g: Ground, speed: number) => void;
  leave: (perch: Perch) => void;
  /** Shows a word where it is now. */
  place: (g: Ground) => void;
  step: (dt: number) => void;
  won: () => void;
}

export interface State {
  act: 'enter' | 'rest';
  bits: Bit[];
  drag: null | { g: Ground; id: number; moved: boolean; sx: number; sy: number; x: number; y: number };
  edge: { left: number; right: number };
  /** The ending plays, and the player has no control. */
  finale: boolean;
  /** Where a finger holds the page while he flies, in the window. */
  finger: null | Point;
  grains: Grain[];
  grounds: Ground[];
  held: null | Point;
  hooks: Hooks;
  /** Seconds since the visitor last did something. */
  idle: number;
  /** Codes of the keys that are down. The touch controls press the same ones. */
  keys: Set<string>;
  letters: Ground[];
  link: Element | null;
  /** On the "page not found" page he wanders around instead of following the reader. */
  lost: boolean;
  me: Me;
  mouse: null | Point;
  pageEnd: number;
  perches: Perch[];
  /** The keys he presses when he moves by himself. He has the same legs as the player. */
  pilot: { down: boolean; left: boolean; right: boolean };
  playing: boolean;
  script: null | Script;
  scrollSpeed: number;
  /** Number of letters on the first line of the title. */
  split: number;
  stops: Stop[];
  task: null | Task;
  time: number;
  /** The part of the page in the window. */
  view: { height: number; top: number; width: number };
}

export function createGround(kind: Kind, x: number, y: number, w: number, h: number, more: Partial<Ground> = {}): Ground {
  return { at: 0, badge: null, baseline: y + h, dx: 0, dy: 0, element: null, h, hidden: false, kind, push: 0, ripple: null, rising: false, sand: 0, size: 0, speed: 0, text: '', trick: null, w, x, x0: x, y, y0: y, ...more };
}

export function createState(lost = false): State {
  return {
    act: 'rest',
    bits: [],
    drag: null,
    edge: { left: 0, right: 0 },
    finale: false,
    finger: null,
    grains: [],
    grounds: [],
    held: null,
    hooks: { cancel() {}, counted() {}, fly: () => false, landed() {}, leave() {}, place() {}, step() {}, won() {} },
    idle: 0,
    keys: new Set(),
    letters: [],
    link: null,
    lost,
    me: {
      angle: 0,
      angleSpeed: 0,
      auto: false,
      blink: 2,
      buffer: 0,
      camera: 0,
      cling: 0,
      coyote: 0,
      face: 1,
      free: false,
      freeAt: 0,
      gaze: null,
      goal: null,
      h: 53,
      hurt: 0,
      kick: 0,
      leap: null,
      look: [0, 0],
      nap: false,
      on: null,
      onX: 0,
      point: null,
      reach: 0,
      shock: 0,
      show: null,
      squash: 0,
      thrown: false,
      tumble: false,
      vx: 0,
      vy: 0,
      w: 42,
      walk: 0,
      wave: null,
      x: -200,
      y: -20,
    },
    mouse: null,
    pageEnd: 0,
    perches: [],
    pilot: { down: false, left: false, right: false },
    playing: false,
    script: null,
    scrollSpeed: 0,
    split: 0,
    stops: [],
    task: null,
    time: 0,
    view: { height: 0, top: 0, width: 0 },
  };
}

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** Share of the way to go in `dt` seconds, so that a movement looks the same at any frame rate. */
export const ease = (dt: number, k: number): number => 1 - Math.exp(-dt * k);
/** From 0 to 1, slow at both ends. */
export const smooth = (k: number): number => k * k * (3 - 2 * k);
export const isSoft = ({ kind }: Ground): boolean => kind === 'word' || kind === 'letter' || kind === 'button';
export const top = (g: Ground): number => g.y + (g.hidden ? 0 : g.push);
