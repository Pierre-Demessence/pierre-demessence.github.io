import type { Target, TextureSpec, UniformValue } from './gl';
import type { Physics } from './scenes';
import type { Draw, Raster, Rect, Solid } from './solids';
import { bindTarget, createTarget, createTexture, deleteTarget, Program } from './gl';
import { scenes } from './scenes';
import cascadeFrag from './shaders/cascade.frag?raw';
import common from './shaders/common.glsl?raw';
import compositeFrag from './shaders/composite.frag?raw';
import gatherFrag from './shaders/gather.frag?raw';
import gridFrag from './shaders/grid.frag?raw';
import letterFrag from './shaders/letter.frag?raw';
import matterFrag from './shaders/matter.frag?raw';
import quadPageVert from './shaders/quad-page.vert?raw';
import quadVert from './shaders/quad.vert?raw';
import scatterForceFrag from './shaders/scatter-force.frag?raw';
import scatterForceVert from './shaders/scatter-force.vert?raw';
import scatterMassFrag from './shaders/scatter-mass.frag?raw';
import scatterMassVert from './shaders/scatter-mass.vert?raw';
import solidFrag from './shaders/solid.frag?raw';
import splatFrag from './shaders/splat.frag?raw';
import splatVert from './shaders/splat.vert?raw';
import tone from './shaders/tone.glsl?raw';
import veilFrag from './shaders/veil.frag?raw';
import { pageRect, SOLID_REACH, SolidBuilder } from './solids';

export type Color = readonly [number, number, number];

/** What the canvas shows: the finished picture, or one of the buffers behind it. */
export type View = 'final' | 'solids' | 'velocity' | 'matter' | 'cascades';
const VIEWS: View[] = ['final', 'solids', 'velocity', 'matter', 'cascades'];

export interface Chapter {
  physics: Physics;
  tint: Color;
  /** Empty box of the page that the scene's forces are centred on. */
  stage: HTMLElement | null;
  shapes: Draw[];
}

interface Tier {
  /** CSS px per light probe. */
  light: number;
  /** Most device pixels per CSS px. */
  pixels: number;
  /** Samples per ray, relative to the best tier. */
  detail: number;
}

const TIERS: Tier[] = [
  { light: 6, pixels: 0.75, detail: 0.6 },
  { light: 4.5, pixels: 1.5, detail: 0.7 },
  { light: 3.5, pixels: 1.5, detail: 0.85 },
  { light: 2.5, pixels: 2, detail: 1 },
];

const DT = 0.2;
const STEPS_PER_SECOND = 240;
const MAX_STEPS = 6;
const GRID_PAD = 3;
const CASCADES = 6;
const REST_DENSITY = 4;
/** Distance over which the light comes back around body text, CSS px. Matches `veil.frag`. */
const VEIL_FADE = 160;
/** Seconds each shape of a stage is held. */
const SHAPE_HOLD = 5;

/** Chrome names the graphics card only through an extension, which Firefox has deprecated. */
function rendererName(gl: WebGL2RenderingContext): string {
  const name = String(gl.getParameter(gl.RENDERER));
  const debug = name === 'WebKit WebGL' ? gl.getExtension('WEBGL_debug_renderer_info') : null;
  return debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : name;
}

export class Engine {
  paused = false;
  view: View = 'final';
  readonly stats = { particles: 0, fps: 0, cells: 0 };
  readonly pointer = { x: 0, y: 0, active: false, down: false };
  /** Downward pull in window axes, which a tilted phone changes. */
  tilt: readonly [number, number] = [0, 1];

  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly still: boolean;
  private readonly onFail: (error: unknown) => void;
  private running = false;
  private markShown: () => void = () => {};
  /** Settles once the first complete picture is drawn. */
  readonly shown = new Promise<void>((resolve) => { this.markShown = resolve; });
  private readonly programs: ReturnType<Engine['compile']>;
  private readonly builder: SolidBuilder;
  private readonly wall: WebGLTexture;
  private readonly noShape: WebGLTexture;
  private readonly floatBlend: boolean;

  private tier: number;
  private width = 0;
  private height = 0;
  /** Window height the textures were made for. */
  private tankHeight = 0;
  private canvasHeight = 0;
  private margin = 0;
  private cell = 5;
  private count = 0;

  private particles!: [Target, Target];
  private mass!: Target;
  private force!: Target;
  private velocity!: Target;
  private solidField!: Target;
  private veil!: Target;
  private liquid!: Target;
  private matter!: Target;
  private cascades!: [Target, Target];
  private light!: Target;

  private solids: Solid[] = [];
  private veils: Rect[] = [];
  private generation = 0;

  private chapter: Chapter = { physics: scenes.pour, tint: [1, 0.17, 0.015], stage: null, shapes: [] };
  private physics: Physics = { ...scenes.pour };
  private tint: [number, number, number] = [1, 0.17, 0.015];
  private stageRect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private readonly shapes = new Map<HTMLElement, Raster[]>();

  private emitted = 0;
  private emitHead = 0;
  private emitDebt = 0;
  private time = 0;
  private stepDebt = 0;
  private lastFrame = 0;
  private frameHandle = 0;
  private scroll = 0;
  private scrollDebt = 0;
  private windowAt: [number, number] = [0, 0];
  private windowSpeed: [number, number] = [0, 0];
  private pointerAt: [number, number] = [0, 0];
  private pointerSpeed: [number, number] = [0, 0];
  private hold = 0;
  private lamp = 0;
  /** Low while the tank fills with white-hot liquid, like an eye that adapts. */
  private exposure = 0.6;
  private settled = false;
  private slowFrames = 0;
  private frameMs = 16;
  /** Seconds a paused simulation still runs, to fill the window again after a resize. */
  private catchUp = 0;

  constructor(canvas: HTMLCanvasElement, options: { still: boolean; onFail: (error: unknown) => void }) {
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('No WebGL2');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('No float render targets');
    const renderer = rendererName(gl);
    if (/swiftshader|llvmpipe|basic render/i.test(renderer)) throw new Error('No GPU');

    this.canvas = canvas;
    this.gl = gl;
    this.still = options.still;
    this.onFail = options.onFail;
    this.floatBlend = gl.getExtension('EXT_float_blend') !== null;
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.tier = coarse ? 1 : /intel|uhd|iris/i.test(renderer) ? 1 : 3;
    this.programs = this.compile();
    this.builder = new SolidBuilder(gl);
    this.wall = this.createWall();
    this.noShape = createTexture(gl, 1, 1, this.half(gl.R16F, gl.RED), new Uint16Array(1));
    gl.bindVertexArray(gl.createVertexArray());
    this.resize();
  }

  /** Waits for the driver to compile every program, and throws if one failed. */
  async ready(): Promise<void> {
    const programs = Object.values(this.programs);
    while (!programs.every(program => program.compiled)) await new Promise(resolve => setTimeout(resolve, 10));
    programs.forEach(program => program.finish());
  }

  private compile() {
    const { gl } = this;
    const make = (vertex: string, fragment: string, extra = ''): Program =>
      new Program(gl, common + vertex, common + extra + fragment);
    return {
      scatterMass: make(scatterMassVert, scatterMassFrag),
      scatterForce: make(scatterForceVert, scatterForceFrag),
      grid: make(quadVert, gridFrag),
      gather: make(quadVert, gatherFrag),
      splat: make(splatVert, splatFrag),
      solid: make(quadPageVert, solidFrag),
      veil: make(quadPageVert, veilFrag),
      matter: make(quadVert, matterFrag),
      cascade: make(quadVert, cascadeFrag),
      cascadeLast: make(quadVert, cascadeFrag, '#define LAST\n'),
      composite: make(quadVert, compositeFrag, tone),
      letter: make(quadPageVert, letterFrag, tone),
    };
  }

  private half(internal: number, format: number, filter: number = this.gl.LINEAR): TextureSpec {
    return { internal, format, type: this.gl.HALF_FLOAT, filter };
  }

  /** Tiling slopes of a rough plaster wall. */
  private createWall(): WebGLTexture {
    const { gl } = this;
    const size = 512;
    const heights = new Float32Array(size * size);
    let seed = 7;
    const random = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    for (const [cells, weight] of [[8, 0.5], [32, 0.5], [128, 0.55], [256, 0.5]] as const) {
      const lattice = Float32Array.from({ length: cells * cells }, random);
      const step = size / cells;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const gx = x / step;
          const gy = y / step;
          const x0 = Math.floor(gx);
          const y0 = Math.floor(gy);
          const tx = (gx - x0) ** 2 * (3 - 2 * (gx - x0));
          const ty = (gy - y0) ** 2 * (3 - 2 * (gy - y0));
          const at = (ix: number, iy: number): number => lattice[(iy % cells) * cells + (ix % cells)]!;
          const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
          const bottom = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
          heights[y * size + x]! += (top * (1 - ty) + bottom * ty) * weight * Math.sqrt(step / 4);
        }
      }
    }
    const slopes = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const h = (ix: number, iy: number): number => heights[((iy + size) % size) * size + ((ix + size) % size)]!;
        const i = (y * size + x) * 4;
        slopes[i] = Math.max(0, Math.min(255, 128 + (h(x - 1, y) - h(x + 1, y)) * 190));
        slopes[i + 1] = Math.max(0, Math.min(255, 128 + (h(x, y - 1) - h(x, y + 1)) * 190));
        slopes[i + 3] = 255;
      }
    }
    return createTexture(gl, size, size, {
      internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR, wrap: gl.REPEAT, mips: true,
    }, slopes);
  }

  /** Sizes everything to the window. Particles restart only when the tank really changed. */
  resize(): void {
    const { gl } = this;
    const width = document.documentElement.clientWidth;
    const height = innerHeight;
    // A phone's address bar changes the height while scrolling: the floor moves, the tank stays.
    const coarse = matchMedia('(pointer: coarse)').matches;
    const barOnly = width === this.width && Math.abs(height - this.tankHeight) < (coarse ? 130 : this.margin);
    if (this.tankHeight > 0 && (!barOnly || height !== this.height)) this.catchUp = barOnly ? 1.5 : 6;
    this.height = height;
    if (barOnly) return;
    this.width = width;
    this.tankHeight = height;
    this.margin = Math.round(Math.min(110, height * 0.12));
    this.canvasHeight = height + this.margin * 2 + (coarse ? 100 : 0);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${this.canvasHeight}px`;

    const cells = coarse ? 24000 : 62000;
    this.cell = Math.max(3.4, Math.sqrt((width * height) / cells));
    const gw = Math.ceil(width / this.cell) + GRID_PAD * 2;
    const gh = Math.ceil(this.canvasHeight / this.cell) + GRID_PAD * 2;
    this.count = Math.round(((width * height) / this.cell ** 2) * REST_DENSITY * 0.15);

    for (const target of [this.mass, this.force, this.velocity, ...(this.particles ?? [])]) deleteTarget(gl, target);
    const full: TextureSpec = { internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: gl.NEAREST };
    const blended = this.floatBlend ? full : this.half(gl.RGBA16F, gl.RGBA, gl.NEAREST);
    this.mass = createTarget(gl, gw, gh, [blended]);
    this.force = createTarget(gl, gw, gh, [blended]);
    this.velocity = createTarget(gl, gw, gh, [full]);
    const side = Math.ceil(Math.sqrt(this.count));
    const particle = [full, full, this.half(gl.RGBA16F, gl.RGBA, gl.NEAREST)];
    this.particles = [createTarget(gl, side, side, particle), createTarget(gl, side, side, particle)];
    for (const target of this.particles) {
      bindTarget(gl, target);
      gl.clearBufferfv(gl.COLOR, 0, [-1, -1, -1, -1]);
    }
    this.emitted = 0;
    this.emitHead = 0;
    this.settled = false;
    this.stats.cells = gw * gh;
    this.allocate();
  }

  /** Textures whose size follows the quality tier. */
  private allocate(): void {
    const { gl } = this;
    const { light, pixels } = TIERS[this.tier]!;
    const ratio = Math.min(devicePixelRatio, pixels);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.canvasHeight * ratio);

    for (const target of [
      this.solidField, this.veil, this.liquid, this.matter, this.light, ...(this.cascades ?? []),
    ]) deleteTarget(gl, target);
    const color = this.half(gl.RGBA16F, gl.RGBA);
    const w2 = Math.ceil(this.width / 2);
    const h2 = Math.ceil(this.canvasHeight / 2);
    this.solidField = createTarget(gl, w2, h2, [this.half(gl.R16F, gl.RED)]);
    this.liquid = createTarget(gl, w2, h2, [color]);
    this.veil = createTarget(gl, Math.ceil(this.width / 4), Math.ceil(this.canvasHeight / 4), [
      { internal: gl.R8, format: gl.RED, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR },
    ]);
    const block = 2 ** (CASCADES - 1);
    const lw = Math.ceil(this.width / light / block) * block;
    const lh = Math.ceil(this.canvasHeight / light / block) * block;
    this.matter = createTarget(gl, lw, lh, [{ ...color, mips: true }]);
    this.cascades = [createTarget(gl, lw, lh, [color]), createTarget(gl, lw, lh, [color])];
    this.light = createTarget(gl, lw, lh, [color, color, color]);
  }

  /** Reads the page again: which elements are solid, and where body text needs a calm background. */
  async readPage(solidElements: HTMLElement[], textElements: HTMLElement[]): Promise<void> {
    const generation = ++this.generation;
    this.veils = textElements.map(pageRect).filter(({ w }) => w > 0)
      .map(({ x, y, w, h }) => ({ x: x - VEIL_FADE, y: y - VEIL_FADE, w: w + VEIL_FADE * 2, h: h + VEIL_FADE * 2 }));
    for (const rasters of this.shapes.values()) rasters.forEach(raster => this.builder.free(raster));
    this.shapes.clear();

    const middle = scrollY + innerHeight / 2;
    const away = (element: HTMLElement): number => Math.abs(pageRect(element).y - middle);
    const old = this.solids;
    const next: Solid[] = [];
    for (const element of [...solidElements].sort((a, b) => away(a) - away(b))) {
      // The first picture waits for the solids in the window, not for the whole page.
      if (!this.still && away(element) > innerHeight) this.start();
      const solid = await this.builder.build(element);
      if (generation !== this.generation) {
        this.builder.free(solid);
        next.forEach(done => this.builder.free(done));
        if (this.solids === next) this.solids = [];
        return;
      }
      next.push(solid);
      // On the first read each solid appears as soon as it is ready.
      if (old.length === 0) this.solids = next;
    }
    this.solids = next;
    if (old !== next) old.forEach(solid => this.builder.free(solid));
    this.start();
    if (this.still) this.settle();
  }

  setChapter(chapter: Chapter): void {
    this.chapter = chapter;
    if (chapter.stage) this.stageRect = pageRect(chapter.stage);
    if (this.still) this.renderSoon();
  }

  /** Shapes are rasterized the first time their stage is on screen. */
  private currentShape(): Raster | null {
    const { stage, shapes } = this.chapter;
    if (!stage || shapes.length === 0) return null;
    const ready = this.shapes.get(stage);
    if (ready) return ready.length ? ready[Math.floor(this.time / SHAPE_HOLD) % ready.length]! : null;
    const rasters: Raster[] = [];
    this.shapes.set(stage, rasters);
    const rect = pageRect(stage);
    void (async () => {
      for (const draw of shapes) {
        const raster = await this.builder.rasterize(rect, (context) => {
          context.translate(rect.x, rect.y);
          context.scale(rect.w, rect.h);
          draw(context);
        });
        if (this.shapes.get(stage) === rasters) rasters.push(raster);
        else this.builder.free(raster);
      }
    })().catch(this.onFail);
    return null;
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    if (this.still) {
      addEventListener('scroll', () => this.renderSoon(), { passive: true });
      return;
    }
    const loop = (now: number): void => {
      this.frameHandle = requestAnimationFrame(loop);
      this.attempt(() => this.frame(now));
    };
    this.lastFrame = performance.now();
    this.scroll = scrollY;
    this.windowAt = [screenX, screenY];
    this.frameHandle = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = true;
    this.generation++;
    cancelAnimationFrame(this.frameHandle);
  }

  private attempt(work: () => void): void {
    try {
      work();
    } catch (error) {
      this.onFail(error);
    }
  }

  /** Without motion, the liquid pours unseen and is shown once it lies still. */
  private settle(): void {
    if (this.settled) {
      this.renderSoon();
      return;
    }
    let steps = 0;
    const pour = (): void => {
      this.simulate(40);
      this.time += 40 / STEPS_PER_SECOND;
      steps += 40;
      this.settled = steps > 3200;
      if (this.settled) this.renderSoon();
      else this.frameHandle = requestAnimationFrame(() => this.attempt(pour));
    };
    this.scroll = scrollY;
    this.physics = { ...scenes.pour, pour: 0, glow: 0.8 };
    pour();
  }

  private renderSoon(): void {
    if (!this.settled) return;
    cancelAnimationFrame(this.frameHandle);
    this.frameHandle = requestAnimationFrame(() => {
      this.scroll = scrollY;
      this.tint = [...this.chapter.tint];
      this.exposure = 1;
      this.attempt(() => this.draw());
    });
  }

  private frame(now: number): void {
    const elapsed = Math.min(now - this.lastFrame, 100);
    this.lastFrame = now;
    this.watchSpeed(elapsed);
    const seconds = Math.min(elapsed, 40) / 1000;

    this.scrollDebt += scrollY - this.scroll;
    this.scroll = scrollY;
    this.follow(seconds);
    this.catchUp = Math.max(0, this.catchUp - seconds);
    if (!this.paused || this.catchUp > 0) {
      this.time += seconds;
      this.stepDebt += seconds * STEPS_PER_SECOND;
      const steps = Math.min(Math.floor(this.stepDebt), MAX_STEPS);
      this.stepDebt = Math.min(this.stepDebt - steps, 1);
      if (steps > 0) this.simulate(steps);
    }
    this.draw();
  }

  /** Lowers the quality when frames stay slow, so that weak GPUs keep a smooth page. */
  private watchSpeed(elapsed: number): void {
    this.frameMs += (elapsed - this.frameMs) * 0.05;
    this.stats.fps = Math.round(1000 / this.frameMs);
    this.slowFrames = elapsed > 21 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 40 && this.tier > 0) {
      this.tier--;
      this.slowFrames = 0;
      this.allocate();
    }
  }

  /** Eases the physics, the colour and the pointer towards their targets. */
  private follow(seconds: number): void {
    const ease = 1 - Math.exp(-seconds * 2.6);
    const { physics, tint } = this.chapter;
    for (const key of Object.keys(this.physics) as (keyof Physics)[])
      this.physics[key] += (physics[key] - this.physics[key]) * ease;
    for (let i = 0; i < 3; i++) this.tint[i]! += (tint[i]! - this.tint[i]!) * ease;

    const full = this.emitted >= this.count;
    this.exposure += ((full ? 1 : 0.6) - this.exposure) * (1 - Math.exp(-seconds * 0.9));

    const { pointer } = this;
    this.hold += ((pointer.down ? 1 : 0) - this.hold) * (1 - Math.exp(-seconds * 12));
    this.lamp += ((pointer.active ? 1 : 0) - this.lamp) * (1 - Math.exp(-seconds * 5));
  }

  private get tank(): [number, number, number, number] {
    return [this.width, this.canvasHeight, this.margin + this.height, this.cell];
  }

  private pass(program: Program, target: Target, values: Record<string, UniformValue>): void {
    bindTarget(this.gl, target);
    program.use(values);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private scatter(program: Program, target: Target, values: Record<string, UniformValue>): void {
    const { gl } = this;
    bindTarget(gl, target);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE);
    program.use(values);
    gl.drawArrays(gl.POINTS, 0, Math.min(this.count, this.emitted));
    gl.disable(gl.BLEND);
  }

  private simulate(steps: number): void {
    const { programs, physics, cell, tank } = this;
    this.drawSolidField();
    const span = steps * DT;
    const clamp = (value: number, limit: number): number => Math.max(-limit, Math.min(limit, value));

    const solidVelocity = [0, clamp(-this.scrollDebt / cell / span, 3.2)];
    this.scrollDebt = 0;

    // Moving the browser window shakes the tank.
    const speed = [(screenX - this.windowAt[0]) / cell / span, (screenY - this.windowAt[1]) / cell / span] as const;
    this.windowAt = [screenX, screenY];
    const shake = [
      clamp(speed[0] - this.windowSpeed[0], 6) * 0.5 / steps,
      clamp(speed[1] - this.windowSpeed[1], 6) * 0.5 / steps,
    ];
    this.windowSpeed = [speed[0], speed[1]];

    const { pointer } = this;
    const at: [number, number] = [pointer.x, pointer.y];
    if (this.lamp < 0.05) this.pointerAt = at;
    this.pointerSpeed = [0, 1].map((axis) => {
      const raw = clamp((at[axis]! - this.pointerAt[axis]!) / cell / span, 4);
      return this.pointerSpeed[axis]! * 0.5 + raw * 0.5;
    }) as [number, number];
    this.pointerAt = at;
    const stir = Math.min(0.4, Math.hypot(...this.pointerSpeed) * 0.35) * this.lamp;

    const stage = this.stageRect;
    const stageY = stage.y - this.scroll + this.margin;
    const center = [(stage.x + stage.w / 2) / cell + GRID_PAD, (stageY + stage.h / 2) / cell + GRID_PAD];
    const ring = Math.min(stage.w, stage.h) / 2 / cell;
    const shape = physics.shape > 0.01 ? this.currentShape() : null;

    const filling = this.emitted < this.count;
    const flow = filling ? 1 : physics.pour;
    const across = this.width / cell;
    const nozzle = filling
      ? { width: across * 0.26, x: across * (0.42 + 0.1 * Math.sin(this.time * 1.3)) }
      : { width: 4 + across * 0.012, x: this.pourAt(across) };
    const fall = filling ? 2.6 : 1.8;
    const perStep = nozzle.width * fall * DT * REST_DENSITY * (filling ? 0.8 : Math.min(1, flow * 4));

    // Rising liquid stops at the top of the window; falling liquid enters from above it.
    const ceiling = physics.gravity < -0.01 ? this.margin / cell + GRID_PAD : 2;

    for (let i = 0; i < steps; i++) {
      const [from, to] = this.particles;
      const [state, affine, tint] = from.tex as [WebGLTexture, WebGLTexture, WebGLTexture];
      const grid = [this.mass.w, this.mass.h];
      this.emitDebt += flow > 0.004 ? perStep : 0;
      const emit = Math.min(Math.floor(this.emitDebt), this.count);
      this.emitDebt -= emit;
      this.emitted += emit;

      this.scatter(programs.scatterMass, this.mass, { u_state: state, u_affine: affine, u_tint: tint, u_grid: grid });
      this.scatter(programs.scatterForce, this.force, {
        u_state: state,
        u_affine: affine,
        u_mass: this.mass.tex[0]!,
        u_grid: grid,
        u_dt: DT,
        u_restDensity: REST_DENSITY,
        u_stiffness: 7,
        u_viscosity: 0.06,
        u_cohesion: 0.06 * (1 - physics.grain),
      });
      this.pass(programs.grid, this.velocity, {
        u_mass: this.mass.tex[0]!,
        u_force: this.force.tex[0]!,
        u_solids: this.solidField.tex[0]!,
        u_shape: shape?.distance ?? this.noShape,
        u_tank: tank,
        u_dt: DT,
        u_time: this.time,
        u_ceiling: ceiling,
        u_gravity: [this.tilt[0] * physics.gravity, this.tilt[1] * physics.gravity],
        u_shake: shake,
        u_solidVelocity: solidVelocity,
        u_grain: physics.grain,
        u_center: [center[0]!, center[1]!, physics.pull, physics.spin],
        u_ring: ring,
        u_wind: [physics.wind, 0, physics.windRate, physics.windRate > 0.02 ? 1 : 0],
        u_shapeRect: [stage.x, stageY, stage.w, stage.h],
        u_shapePull: shape ? physics.shape : 0,
        u_pointer: [at[0] / cell + GRID_PAD, (at[1] + this.margin) / cell + GRID_PAD, ...this.pointerSpeed],
        u_pointerForce: [44 / cell, stir, this.hold * 0.55],
      });
      this.pass(programs.gather, to, {
        u_state: state,
        u_tint: tint,
        u_velocity: this.velocity.tex[0]!,
        u_solids: this.solidField.tex[0]!,
        u_tank: tank,
        u_dt: DT,
        u_time: this.time,
        u_seed: (this.time * 7.13 + i * 1.7) % 100,
        u_count: this.count,
        u_emit: [this.emitHead, emit],
        u_nozzle: [nozzle.x + GRID_PAD, (this.margin - 46) / cell + GRID_PAD, nozzle.width, fall * DT * 1.5],
        u_nozzleVelocity: [0, fall],
        u_sceneTint: this.tint,
        u_tintRate: 0.004,
        u_cooling: physics.cooling,
        u_glow: physics.glow,
        u_ceiling: ceiling,
        u_wrap: physics.windRate > 0.02 ? 1 : 0,
      });
      this.emitHead = (this.emitHead + emit) % this.count;
      this.particles = [to, from];
    }
    this.stats.particles = Math.min(this.emitted, this.count);
  }

  /** Where the stream falls: over the stage when the scene has one, else drifting across the page. */
  private pourAt(across: number): number {
    if (this.chapter.stage && this.physics.grain > 0.5)
      return (this.stageRect.x + this.stageRect.w * (0.5 + 0.2 * Math.sin(this.time * 0.5))) / this.cell;
    return across * (0.5 + 0.4 * Math.sin(this.time * 0.17 + 2.2));
  }

  private drawSolidField(): void {
    const { gl } = this;
    bindTarget(gl, this.solidField);
    gl.clearColor(SOLID_REACH, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MIN);
    // The still picture keeps one pool for every scroll position, so the letters must not shape it.
    const solids = this.still && !this.settled ? [] : this.visible(this.solids);
    for (const solid of solids) {
      this.programs.solid.use({
        u_distance: solid.distance,
        u_rect: this.onCanvas(solid.rect),
        u_size: [this.width, this.canvasHeight],
        u_flip: 1,
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
  }

  private onCanvas(rect: Rect): [number, number, number, number] {
    return [rect.x, rect.y - this.scroll + this.margin, rect.w, rect.h];
  }

  private visible<T extends { rect: Rect }>(items: T[]): T[] {
    const top = this.scroll - this.margin;
    return items.filter(({ rect }) => rect.y + rect.h > top && rect.y < top + this.canvasHeight);
  }

  private draw(): void {
    const { gl, programs, tank, margin } = this;
    // The canvas lives in the page, not on the screen: when the browser scrolls ahead of this
    // script, canvas and text move together, and the margins hide the gap.
    this.canvas.style.transform = `translate3d(0, ${this.scroll - margin}px, 0)`;
    const size = [this.width, this.canvasHeight];
    this.drawSolidField();

    this.scatter(programs.splat, this.liquid, {
      u_state: this.particles[0].tex[0]!,
      u_tint: this.particles[0].tex[2]!,
      u_tank: tank,
      u_scale: 0.5,
      u_radius: 1.75,
      u_ahead: this.paused ? 0 : this.stepDebt * DT,
      u_recolor: [...this.tint, this.still ? 1 : 0],
    });

    bindTarget(gl, this.veil);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    for (const { rect } of this.visible(this.veils.map(veil => ({ rect: veil })))) {
      programs.veil.use({ u_rect: this.onCanvas(rect), u_size: size, u_flip: 1 });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);

    const { light, detail } = TIERS[this.tier]!;
    this.pass(programs.matter, this.matter, {
      u_liquid: this.liquid.tex[0]!,
      u_solids: this.solidField.tex[0]!,
      u_canvas: size,
      u_px: light,
      u_lamp: [this.pointer.x, this.pointer.y + margin, 8, this.lamp],
      u_lampColor: [7, 7.3, 8],
    });
    gl.bindTexture(gl.TEXTURE_2D, this.matter.tex[0]!);
    gl.generateMipmap(gl.TEXTURE_2D);

    for (let level = CASCADES - 1; level >= 0; level--) {
      const last = level === 0;
      this.pass(last ? programs.cascadeLast : programs.cascade, last ? this.light : this.cascades[level % 2]!, {
        u_matter: this.matter.tex[0]!,
        u_upper: this.cascades[(level + 1) % 2]!.tex[0]!,
        u_size: [this.matter.w, this.matter.h],
        u_level: level,
        u_hasUpper: level < CASCADES - 1 ? 1 : 0,
        u_detail: detail,
      });
    }

    const lit = {
      u_light: this.light.tex[0]!,
      u_dirX: this.light.tex[1]!,
      u_dirY: this.light.tex[2]!,
      u_wall: this.wall,
      u_lightCss: [this.matter.w * light, this.matter.h * light],
      u_pageY: this.scroll - margin,
      u_exposure: this.exposure,
      u_veilLimit: 0.075,
      u_sceneTint: this.tint,
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    programs.composite.use({
      ...lit,
      u_liquid: this.liquid.tex[0]!,
      u_solids: this.solidField.tex[0]!,
      u_veil: this.veil.tex[0]!,
      u_matter: this.matter.tex[0]!,
      u_velocity: this.velocity.tex[0]!,
      u_upper: this.cascades[0].tex[0]!,
      u_canvas: size,
      u_tank: tank,
      u_wallColor: [0.013, 0.012, 0.014],
      u_view: VIEWS.indexOf(this.view),
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (this.view !== 'final') return;
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const solid of this.visible(this.solids)) {
      programs.letter.use({
        ...lit,
        u_distance: solid.distance,
        u_coverage: solid.coverage,
        u_rect: this.onCanvas(solid.rect),
        u_size: size,
        u_flip: -1,
        u_albedo: solid.albedo,
        u_depth: solid.depth,
        // A still pool lights less of the page than a pouring one.
        u_ambient: solid.ambient * (this.still ? 4 : 1),
        u_core: solid.core,
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
    this.markShown();
  }
}
