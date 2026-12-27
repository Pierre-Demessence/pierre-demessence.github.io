// Draws the particles as soft discs: their sum is the liquid's thickness, with the light it emits.
uniform highp sampler2D u_state;
uniform highp sampler2D u_tint;
uniform vec4 u_tank;
uniform float u_scale;       // texels per CSS px
uniform float u_radius;      // cells
uniform float u_ahead;       // time since the last step
uniform vec4 u_recolor;      // colour to show instead of the particle's own, and how much of it
flat out vec4 v_color;
flat out vec3 v_stretch;     // direction of travel, stretch

void main() {
  int width = textureSize(u_state, 0).x;
  ivec2 t = ivec2(gl_VertexID % width, gl_VertexID / width);
  vec4 state = texelFetch(u_state, t, 0);
  vec4 tint = texelFetch(u_tint, t, 0);
  tint.rgb = mix(tint.rgb, u_recolor.rgb, u_recolor.a);
  float h = tint.a;
  // Like metal: dark when it rests, its own colour when it moves, near white when it is worked hard.
  vec3 hot = mix(sqrt(tint.rgb), vec3(1.0, 0.95, 0.85), 0.09);
  vec3 emission = tint.rgb * sqrt(tint.rgb) * 0.05 + tint.rgb * 0.95 * h * sqrt(h) + hot * 2.8 * h * h * h * h;
  v_color = vec4(emission, 1.0);
  float speed = length(state.zw);
  float stretch = 1.0 + min(speed * 0.32, 1.1);
  v_stretch = vec3(speed > 0.01 ? state.zw / speed : vec2(1.0, 0.0), stretch);
  gl_PointSize = max(2.0, 2.0 * u_radius * u_tank.w * u_scale) * stretch;
  vec2 css = (state.xy + state.zw * u_ahead - GRID_PAD) * u_tank.w;
  gl_Position = state.x < 0.0 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(css / u_tank.xy * 2.0 - 1.0, 0.0, 1.0);
}
