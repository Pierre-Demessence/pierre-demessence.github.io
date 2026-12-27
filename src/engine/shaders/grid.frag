// Grid update: momentum to velocity, the forces of the current scene, then the solid page.
uniform highp sampler2D u_mass;
uniform highp sampler2D u_force;
uniform sampler2D u_solids;
uniform sampler2D u_shape;
uniform vec4 u_tank;         // canvas width, canvas height, floor, cell size (CSS px)
uniform float u_dt;
uniform float u_time;
uniform float u_ceiling;     // cells
uniform vec2 u_gravity;
uniform vec2 u_shake;        // velocity the window gained since the last step
uniform vec2 u_solidVelocity;
uniform float u_grain;       // 0 liquid, 1 sand
uniform vec4 u_center;       // xy, pull, spin
uniform float u_ring;
uniform vec4 u_wind;         // velocity xy, rate, walls open
uniform vec4 u_shapeRect;    // x, y, w, h (CSS px)
uniform float u_shapePull;
uniform vec4 u_pointer;      // xy, velocity
uniform vec3 u_pointerForce; // radius, stir, hold
out vec4 o_velocity;

float solidAt(vec2 css) { return texture(u_solids, css / u_tank.xy).r; }

void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec4 g = texelFetch(u_mass, cell, 0);
  if (g.z < 1e-5) { o_velocity = vec4(0.0); return; }
  float mass = g.z;
  vec2 v = (g.xy + texelFetch(u_force, cell, 0).xy) / mass;
  vec2 p = gl_FragCoord.xy;
  vec2 css = (p - GRID_PAD) * u_tank.w;

  v += u_dt * u_gravity - u_shake;

  if (u_center.z > 0.0) {
    vec2 r = p - u_center.xy;
    float len = max(length(r), 0.5);
    vec2 n = r / len;
    if (u_center.w != 0.0) {
      // Keplerian disc: fast near the hole, slow at the rim.
      float orbit = u_center.w * sqrt(u_ring / max(len, u_ring * 0.3));
      vec2 want = vec2(-n.y, n.x) * orbit;
      v += (want - v) * min(1.0, u_dt * 0.06);
      v -= n * u_dt * u_center.z * smoothstep(u_ring * 0.75, u_ring * 1.5, len);
      v += n * u_dt * u_center.z * 3.0 * smoothstep(u_ring * 0.5, u_ring * 0.3, len);
      // Two arms that turn with the disc gather the liquid and leave gaps between them.
      float arm = 2.0 * atan(n.y, n.x) + 5.0 * log(len / u_ring) - u_time * 1.1;
      v += vec2(-n.y, n.x) * u_dt * u_center.z * 0.5 * sin(arm);
    } else {
      v -= n * u_dt * u_center.z * smoothstep(0.0, 6.0, len);
    }
  }

  if (u_wind.z > 0.0) {
    // Three rivers that bend across the page.
    float lane = (css.y / u_tank.y) * 3.0 + 0.22 * sin(css.x / u_tank.x * 6.283 + u_time * 0.6);
    float across = sin(lane * 6.283);
    v.x += (u_wind.x * (1.0 + 0.3 * sin(p.y * 0.21)) - v.x) * min(1.0, u_dt * u_wind.z);
    v.y += (across * 1.1 - v.y) * min(1.0, u_dt * u_wind.z * 1.4);
  }

  if (u_shapePull > 0.0) {
    vec2 q = (css - u_shapeRect.xy) / u_shapeRect.zw;
    vec2 inside = clamp(q, 0.004, 0.996);
    vec2 e = 3.0 / u_shapeRect.zw;
    vec2 away = (q - inside) * u_shapeRect.zw;
    float d = texture(u_shape, inside).r + length(away);
    vec2 n = length(away) > 1.0 ? away : vec2(
      texture(u_shape, inside + vec2(e.x, 0.0)).r - texture(u_shape, inside - vec2(e.x, 0.0)).r,
      texture(u_shape, inside + vec2(0.0, e.y)).r - texture(u_shape, inside - vec2(0.0, e.y)).r);
    n /= max(length(n), 1e-4);
    float cells = d / u_tank.w;
    v -= n * u_dt * u_shapePull * smoothstep(-1.0, 4.0, cells);
    v *= 1.0 - u_dt * mix(0.10, 0.05, smoothstep(0.0, 8.0, cells));
  }

  if (u_grain > 0.0) {
    // Dry friction: slow, packed cells lock, so the pile keeps a slope.
    float slide = length(v);
    float packed = smoothstep(3.7, 5.2, mass);
    float lock = u_grain * packed * 0.12 * u_dt;
    v *= max(0.0, slide - lock) / max(slide, 1e-5);
  }

  vec2 toPointer = u_pointer.xy - p;
  float reach = length(toPointer);
  float radius = u_pointerForce.x;
  v += (u_pointer.zw - v) * min(1.0, exp(-reach * reach / (radius * radius)) * u_pointerForce.y);
  if (u_pointerForce.z > 0.0) {
    float hold = u_pointerForce.z * smoothstep(radius * 9.0, radius, reach);
    vec2 n = toPointer / max(reach, 0.5);
    v += n * u_dt * hold * smoothstep(0.0, 5.0, reach);
    v += vec2(-n.y, n.x) * u_dt * hold * 0.22;
    v *= 1.0 - u_dt * 0.10 * u_pointerForce.z * smoothstep(radius * 3.5, radius, reach);
  }

  v *= min(1.0, 4.2 / max(length(v), 1e-4));

  float d = solidAt(css) / u_tank.w;
  if (d < 0.6) {
    float e = u_tank.w;
    vec2 n = vec2(solidAt(css + vec2(e, 0.0)) - solidAt(css - vec2(e, 0.0)),
                  solidAt(css + vec2(0.0, e)) - solidAt(css - vec2(0.0, e)));
    n /= max(length(n), 1e-4);
    vec2 rel = v - u_solidVelocity;
    rel -= min(dot(rel, n), 0.0) * n;
    rel *= 1.0 - (0.02 + 0.35 * u_grain) * smoothstep(0.6, -0.4, d);
    if (d < -1.5) rel = n * 1.2;
    v = rel + u_solidVelocity;
  }

  float floorCell = u_tank.z / u_tank.w + GRID_PAD;
  float right = u_tank.x / u_tank.w + GRID_PAD;
  if (p.y > floorCell - 0.5) { v.y = min(v.y, 0.0); v.x *= 1.0 - 0.3 * u_grain; }
  if (p.y < u_ceiling + 0.5) v.y = max(v.y, 0.0);
  if (u_wind.w < 0.5) {
    if (p.x < GRID_PAD + 0.5) v.x = max(v.x, 0.0);
    if (p.x > right - 0.5) v.x = min(v.x, 0.0);
  }
  o_velocity = vec4(v, mass, g.w / mass);
}
