// Particle to grid, second pass: pressure and viscosity, now that the density is known.
uniform highp sampler2D u_state;
uniform highp sampler2D u_affine;
uniform highp sampler2D u_mass;
uniform vec2 u_grid;
uniform float u_dt;
uniform float u_restDensity;
uniform float u_stiffness;
uniform float u_viscosity;
uniform float u_cohesion;
flat out vec2 v_position;
flat out vec4 v_force;

void main() {
  int width = textureSize(u_state, 0).x;
  ivec2 t = ivec2(gl_VertexID % width, gl_VertexID / width);
  vec4 state = texelFetch(u_state, t, 0);
  v_position = state.xy;
  gl_PointSize = 3.0;
  if (state.x < 0.0) {
    v_force = vec4(0.0);
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    return;
  }
  ivec2 base = ivec2(floor(state.xy));
  float density = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 cell = base + ivec2(x, y);
      vec2 s = spline(vec2(cell) + 0.5 - state.xy);
      density += s.x * s.y * texelFetch(u_mass, cell, 0).z;
    }
  }
  density = max(density, 0.25);
  float ratio = min(density / u_restDensity, 2.2);
  float pressure = max(u_stiffness * (pow(ratio, 5.0) - 1.0), -u_cohesion);
  vec4 c = texelFetch(u_affine, t, 0);
  mat2 affine = mat2(c.xy, c.zw);
  mat2 stress = mat2(-pressure) + u_viscosity * (affine + transpose(affine));
  mat2 force = (-4.0 * u_dt / density) * stress;
  v_force = vec4(force[0], force[1]);
  gl_Position = vec4((vec2(base) + 0.5) / u_grid * 2.0 - 1.0, 0.0, 1.0);
}
