// Particle to grid, first pass: each particle adds its momentum, mass and heat to 3 x 3 cells.
uniform highp sampler2D u_state;
uniform highp sampler2D u_affine;
uniform highp sampler2D u_tint;
uniform vec2 u_grid;
flat out vec4 v_state;
flat out vec4 v_affine;
flat out float v_heat;

void main() {
  int width = textureSize(u_state, 0).x;
  ivec2 t = ivec2(gl_VertexID % width, gl_VertexID / width);
  v_state = texelFetch(u_state, t, 0);
  v_affine = texelFetch(u_affine, t, 0);
  v_heat = texelFetch(u_tint, t, 0).a;
  gl_PointSize = 3.0;
  gl_Position = v_state.x < 0.0
    ? vec4(2.0, 2.0, 0.0, 1.0)
    : vec4((floor(v_state.xy) + 0.5) / u_grid * 2.0 - 1.0, 0.0, 1.0);
}
