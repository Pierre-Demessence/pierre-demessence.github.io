# pierre.demessence.fr

The personal site of Pierre Demessence, where the page is a physics simulation. Glowing liquid pours over the headings, lights them, and changes behaviour with each project.

[![The name Pierre Demessence in carved letters, lit by glowing liquid pouring over them](public/og.jpg)](https://pierre.demessence.fr)

**[Open the site](https://pierre.demessence.fr)**, then press and hold to lift the liquid, or choose "Look inside" to see the simulation's buffers.

The fluid and the lighting are written from scratch in TypeScript and WebGL2: [how the simulation works](docs/technical/simulation.md).

## Run it

Requires Node 22.23.4 or later.

```sh
npm install
npm run dev
```

## Browser support

The simulation needs WebGL2 and a graphics card. Without them, the page shows the same content as plain text on a dark background. With reduced motion turned on in the system settings, the liquid stays still.
