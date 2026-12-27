// Grid to particle: every texel is one particle. Reads its velocity back and moves it.
uniform highp sampler2D u_state;
uniform highp sampler2D u_tint;
uniform highp sampler2D u_velocity;
uniform sampler2D u_solids;
uniform vec4 u_tank;
uniform float u_dt;
uniform float u_time;
uniform float u_seed;
uniform int u_count;
uniform ivec2 u_emit;        // first particle, how many
uniform vec4 u_nozzle;       // xy, width, height (cells)
uniform vec2 u_nozzleVelocity;
uniform vec3 u_sceneTint;
uniform float u_tintRate;
uniform float u_cooling;
uniform float u_glow;         // light it gives off at rest
uniform float u_wrap;
uniform float u_ceiling;
layout(location = 0) out vec4 o_state;
layout(location = 1) out vec4 o_affine;
layout(location = 2) out vec4 o_tint;

float solidAt(vec2 css) { return texture(u_solids, css / u_tank.xy).r; }

void main() {
  ivec2 t = ivec2(gl_FragCoord.xy);
  int id = t.y * textureSize(u_state, 0).x + t.x;
  vec4 state = texelFetch(u_state, t, 0);
  vec4 tint = texelFetch(u_tint, t, 0);
  o_affine = vec4(0.0);

  if (id < u_count && (id - u_emit.x + u_count) % u_count < u_emit.y) {
    vec2 r = vec2(hash(vec2(float(id), u_seed)), hash(vec2(u_seed, float(id) + 7.0)));
    o_state = vec4(u_nozzle.xy + (r - 0.5) * u_nozzle.zw, u_nozzleVelocity);
    o_tint = vec4(u_sceneTint, 1.0);
    return;
  }
  if (state.x < 0.0 || id >= u_count) { o_state = vec4(-1.0); o_tint = tint; return; }

  ivec2 base = ivec2(floor(state.xy));
  vec2 v = vec2(0.0);
  mat2 moment = mat2(0.0);
  float heat = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      ivec2 cell = base + ivec2(x, y);
      vec2 d = vec2(cell) + 0.5 - state.xy;
      vec2 s = spline(d);
      vec4 g = texelFetch(u_velocity, cell, 0);
      vec2 wv = s.x * s.y * g.xy;
      v += wv;
      heat += s.x * s.y * g.w;
      moment += outerProduct(wv, d);
    }
  }
  mat2 affine = moment * 4.0;
  vec2 p = state.xy + v * u_dt;

  vec2 css = (p - GRID_PAD) * u_tank.w;
  float d = solidAt(css) / u_tank.w;
  if (d < 0.35) {
    float e = u_tank.w * 0.75;
    vec2 n = vec2(solidAt(css + vec2(e, 0.0)) - solidAt(css - vec2(e, 0.0)),
                  solidAt(css + vec2(0.0, e)) - solidAt(css - vec2(0.0, e)));
    n /= max(length(n), 1e-4);
    p += n * min(0.35 - d, 0.9);
  }

  vec2 lo = vec2(GRID_PAD + 0.1, u_ceiling);
  vec2 hi = vec2(u_tank.x, u_tank.z) / u_tank.w + GRID_PAD - 0.1;
  if (u_wrap > 0.5) {
    if (p.x > hi.x) p.x = lo.x + 0.1;
    if (p.x < lo.x) p.x = hi.x - 0.1;
  }
  p = clamp(p, lo, hi);

  // Heat follows how hard the liquid is being worked, and spreads to its neighbours.
  float shear = length(vec2(affine[0][0] - affine[1][1], affine[0][1] + affine[1][0]));
  float work = clamp(length(v) * 0.36 + shear * 0.55 - 0.10, 0.0, 1.0);
  vec2 q = p * 0.075;
  float drift = sin(q.x + 1.7 * sin(q.y * 0.7 + u_time * 0.9)) * sin(q.y - 1.3 * sin(q.x * 0.6 - u_time * 0.7));
  work = max(work, u_glow * (0.55 + 0.45 * drift));
  float h = mix(tint.a, heat, 0.06);
  h += (work - h) * u_dt * (h > work ? u_cooling : 0.10);

  bool sane = !(isnan(p.x) || isnan(p.y) || isnan(v.x) || isnan(v.y));
  o_state = sane ? vec4(p, v) : vec4(-1.0);
  o_affine = sane ? vec4(affine[0], affine[1]) : vec4(0.0);
  o_tint = vec4(mix(tint.rgb, u_sceneTint, u_tintRate * (0.35 + h)), clamp(h, 0.0, 1.2));
}
