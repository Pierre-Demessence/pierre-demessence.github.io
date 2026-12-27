# The simulation

The window is a tank of glowing liquid. The headings are solid objects in it, and the only light on the page comes from the liquid and the pointer. Scrolling pulls the headings through the liquid.

Each frame goes through these steps:

```mermaid
flowchart LR
  text[Headings of the page] --> field[Distance field]
  field --> fluid[Fluid steps]
  fluid --> liquid[Liquid picture]
  liquid --> matter[What glows and what blocks]
  field --> matter
  matter --> light[Radiance cascades]
  light --> picture[Final picture]
  liquid --> picture
  field --> picture
```

"Look inside" on the site shows four of these buffers live.

## Solid text

A distance field stores, for every point, how far the nearest outline is, with negative values inside. From it the liquid knows which way to bounce, and the letters get their carved slopes.

`solids.ts` draws each `data-solid` element on a hidden 2D canvas, glyph by glyph, where the browser laid it out. A worker turns that drawing into a distance field once per layout. Each frame, the fields of the elements on screen are merged into one for the window.

## Liquid

The liquid is made of particles, but particles that push each other directly would be too many pairs to compute. Instead they share a grid: each particle hands its momentum to the nearby cells, the cells apply pressure, gravity and walls, and the particles read their new speed back. The method is called MLS-MPM.

One step is four passes: `scatter-mass`, `scatter-force`, `grid` and `gather`. There are 240 steps per second whatever the screen's refresh rate, with at most 6 in one frame: below 40 fps the liquid slows down instead of the page. Particle data lives in textures, one pixel per particle.

- **Scenes** (`scenes.ts`) are sets of force strengths, such as gravity, an orbit or a pull into a shape. Changing chapter eases from one set to the next.
- **Heat** is stored per particle. It rises where the liquid is worked hard and fades at rest. It decides how brightly the particle glows, from dark to nearly white.
- **Pouring** reuses the oldest particles, so their number stays constant once the tank is full.

## Light

Light near a source changes quickly from place to place, but only a few directions matter. Far away it is the opposite. Radiance cascades use this: the finest level has a probe every few pixels with 4 rays, and each level above has a quarter of the probes and 4 times the rays. All levels cost the same, and six of them cover the window.

`matter` prepares what the rays cross: what glows, and what blocks. `cascade` runs from the farthest level to the nearest, each adding what the level above saw. The last pass also keeps the main direction of the light, which lights the slopes of the wall and of the letters.

## Readable text

`data-calm` elements are drawn into a veil texture. Behind them, `tone.glsl` holds the luminance under `u_veilLimit`, whatever the liquid does, so light text always keeps its contrast.

## Speed

`TIERS` in `engine.ts` sets the light resolution, the pixel ratio and the samples per ray. The page starts on the best tier, or on the second lowest for phones and Intel graphics, and drops one when frames stay slow. It never climbs back during a visit. The number of particles depends on the window and the kind of device, not on the tier.
