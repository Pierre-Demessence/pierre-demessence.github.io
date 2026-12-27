# Decisions

Next ID: D4

## D1 The simulation runs on WebGL2, not WebGPU

WebGPU compute shaders would make the particle passes simpler. WebGL2 runs in nearly every browser in use, and a visitor who sees no simulation misses the point of the page. Particles are scattered to the grid by blending 3 x 3 pixel points, which is as fast as a compute pass at this size.

## D2 The canvas is placed in the page, not fixed to the window

Browsers scroll on another thread, so a fixed canvas is always one frame late and its headings would slide against the HTML text. The canvas is moved to the scroll position each frame and is taller than the window, so that between two frames it scrolls with the text and its margins hide the gap.

## D3 The site is dark only

Light coming from the liquid is the design. A light theme would need another one. The résumé page is light because it is made to be read and printed.
