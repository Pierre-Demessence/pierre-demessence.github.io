// The page behind the text: a rough wall and the liquid in front of it, lit by the cascades.
uniform sampler2D u_liquid;
uniform sampler2D u_solids;
uniform sampler2D u_veil;
uniform sampler2D u_light;
uniform sampler2D u_dirX;
uniform sampler2D u_dirY;
uniform sampler2D u_wall;
uniform sampler2D u_matter;
uniform highp sampler2D u_velocity;
uniform sampler2D u_upper;
uniform vec2 u_canvas;
uniform vec2 u_lightCss;     // CSS size the light texture spans
uniform vec4 u_tank;
uniform float u_pageY;
uniform vec3 u_wallColor;
uniform int u_view;
in vec2 v_uv;
out vec4 o_color;

vec3 diagnostic(vec2 css, vec2 uv) {
  if (u_view == 1) {
    float d = texture(u_solids, uv).r;
    float bands = 0.5 + 0.5 * cos(d * 0.42);
    return d < 0.0 ? vec3(0.93, 0.90, 0.84)
      : mix(vec3(0.03, 0.05, 0.08), vec3(0.16, 0.34, 0.46), bands * exp(-d * 0.03));
  }
  if (u_view == 2) {
    vec4 g = texelFetch(u_velocity, ivec2(css / u_tank.w + GRID_PAD), 0);
    vec3 c = 0.5 + 0.5 * cos(atan(g.y, g.x) + vec3(0.0, 2.1, 4.2));
    vec2 f = fract(css / u_tank.w);
    float line = step(0.12, f.x) * step(0.12, f.y);
    return g.z > 0.01 ? c * (0.18 + min(length(g.xy) * 0.5, 1.0)) * mix(0.55, 1.0, line) : vec3(0.02) * line;
  }
  if (u_view == 3) {
    vec4 m = textureLod(u_matter, css / u_lightCss, 0.0);
    return toSrgb(toneMap(m.rgb * 5.0)) + vec3(0.10, 0.13, 0.17) * smoothstep(0.3, 0.55, m.a);
  }
  return toSrgb(toneMap(texture(u_upper, css / u_lightCss).rgb * 1.6));
}

void main() {
  vec2 css = vec2(v_uv.x, 1.0 - v_uv.y) * u_canvas;
  css.y = min(css.y, u_tank.z);
  vec2 uv = css / u_canvas;
  if (u_view > 0) { o_color = vec4(diagnostic(css, uv), 1.0); return; }

  vec2 luv = css / u_lightCss;
  vec3 light = texture(u_light, luv).rgb;
  vec3 dx = texture(u_dirX, luv).rgb;
  vec3 dy = texture(u_dirY, luv).rgb;

  // The wall belongs to the page, so its grain scrolls with the text.
  vec2 bump = texture(u_wall, (css + vec2(0.0, u_pageY)) / 340.0).rg * 2.0 - 1.0;
  vec3 lit = max(light * 0.62 + (dx * bump.x + dy * bump.y) * 0.75, 0.0);
  vec3 color = u_wallColor * (0.35 + 0.1 * bump.x) + lit * 0.15;

  vec4 liquid = texture(u_liquid, uv);
  float thickness = liquid.a;
  float edge = max(fwidth(thickness), 0.02);
  float cover = smoothstep(0.2 - edge, 0.2 + edge, thickness);
  if (cover > 0.0) {
    vec2 e = 2.5 / u_canvas;
    vec2 slope = vec2(texture(u_liquid, uv + vec2(e.x, 0.0)).a - texture(u_liquid, uv - vec2(e.x, 0.0)).a,
                      texture(u_liquid, uv + vec2(0.0, e.y)).a - texture(u_liquid, uv - vec2(0.0, e.y)).a);
    slope *= smoothstep(1.1, 0.35, thickness);
    vec3 emission = liquid.rgb / max(thickness, 1e-3);
    vec3 n = normalize(vec3(-slope * 2.4, 0.55));
    float rim = 1.0 - n.z;
    float glint = pow(max(dot(n, normalize(vec3(-0.35, -0.75, 0.55))), 0.0), 26.0);
    vec3 body = emission * (0.7 + 0.6 * rim) + light * 0.10;
    body += (dx * n.x + dy * n.y) * 0.35 * rim;
    body += (0.05 + light * 0.5) * glint;
    color = mix(color, max(body, 0.0), cover);
  }
  o_color = vec4(finish(color, texture(u_veil, uv).r), 1.0);
}
