// Radiance cascades. Near light needs many probes and few directions, far light the opposite,
// so each cascade has a quarter of the probes and four times the rays of the one below.
uniform sampler2D u_matter;
uniform sampler2D u_upper;
uniform vec2 u_size;
uniform int u_level;
uniform bool u_hasUpper;
uniform float u_detail;
layout(location = 0) out vec4 o_radiance;
#ifdef LAST
layout(location = 1) out vec4 o_dirX;
layout(location = 2) out vec4 o_dirY;
#endif

void main() {
  int side = 1 << u_level;
  float spacing = float(side);
  vec2 tileSize = u_size / spacing;
  vec2 at = gl_FragCoord.xy;
  vec2 tile = floor(at / tileSize);
  vec2 probe = at - tile * tileSize;
  vec2 origin = probe * spacing;
  int group = int(tile.x) + int(tile.y) * side;
  int rays = 4 << (2 * u_level);

  float span = float(1 << (2 * u_level));
  float start = (span - 1.0) / 3.0;
  int steps = u_level == 0 ? 2 : int(ceil(min(span, (3.0 + 3.4 * float(u_level)) * u_detail)));
  float stride = span / float(steps);
  float lod = max(0.0, log2(stride) - 0.35);

  vec3 total = vec3(0.0);
  vec3 sumX = vec3(0.0);
  vec3 sumY = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    int ray = group * 4 + k;
    float angle = (float(ray) + 0.5) / float(rays) * 6.28318530718;
    vec2 dir = vec2(cos(angle), sin(angle));
    vec3 light = vec3(0.0);
    float open = 1.0;
    for (int i = 0; i < steps; i++) {
      vec2 uv = (origin + dir * (start + (float(i) + 0.5) * stride)) / u_size;
      if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { open = 0.0; break; }
      vec4 m = textureLod(u_matter, uv, lod);
      float pass = exp(-m.a * stride);
      light += open * m.rgb * (m.a > 1e-4 ? (1.0 - pass) / m.a : stride);
      open *= pass;
      if (open < 0.01) { open = 0.0; break; }
    }
    if (u_hasUpper && open > 0.0) {
      int upperSide = side * 2;
      vec2 upperTile = u_size / float(upperSide);
      vec2 slot = vec2(float(ray % upperSide), float(ray / upperSide));
      vec2 q = clamp(probe * 0.5, vec2(0.5), upperTile - 0.5);
      light += open * textureLod(u_upper, (slot * upperTile + q) / u_size, 0.0).rgb;
    }
    total += light;
    sumX += light * dir.x;
    sumY += light * dir.y;
  }
  o_radiance = vec4(total * 0.25, 1.0);
  #ifdef LAST
  o_dirX = vec4(sumX * 0.25, 1.0);
  o_dirY = vec4(sumY * 0.25, 1.0);
  #endif
}
