// A solid of the page: chiselled from its distance field, lit by the light arriving at its edge.
uniform sampler2D u_distance;
uniform sampler2D u_coverage;
uniform sampler2D u_light;
uniform sampler2D u_dirX;
uniform sampler2D u_dirY;
uniform sampler2D u_wall;
uniform vec4 u_rect;
uniform vec2 u_lightCss;
uniform vec3 u_albedo;
uniform float u_depth;       // half the stroke width, CSS px
uniform float u_ambient;
uniform float u_pageY;
uniform float u_core;        // 1 for the planet, which is cut open
in vec2 v_uv;
in vec2 v_css;
out vec4 o_color;

void main() {
  float cover = texture(u_coverage, v_uv).r;
  if (cover < 0.004) discard;
  vec2 e = 1.5 / u_rect.zw;
  float d = min(texture(u_distance, v_uv).r, 0.0);
  vec2 slope = vec2(texture(u_distance, v_uv + vec2(e.x, 0.0)).r - texture(u_distance, v_uv - vec2(e.x, 0.0)).r,
                    texture(u_distance, v_uv + vec2(0.0, e.y)).r - texture(u_distance, v_uv - vec2(0.0, e.y)).r);
  vec2 side = slope / max(length(slope), 1e-3);
  vec2 n = side * clamp(length(slope) / 3.0, 0.0, 1.0);
  n *= mix(1.0, exp(d / 34.0), u_core);
  n += (texture(u_wall, (v_css + vec2(0.0, u_pageY)) / 300.0).rg * 2.0 - 1.0) * 0.16;

  vec2 outside = (v_css + side * (7.0 - max(d, mix(-1e4, -50.0, u_core)))) / u_lightCss;
  vec3 light = texture(u_light, outside).rgb;
  vec3 facing = max(texture(u_dirX, outside).rgb * n.x + texture(u_dirY, outside).rgb * n.y, 0.0);
  float depth = clamp(-d / u_depth, 0.0, 1.0);

  vec3 lit = light * mix(0.42, 0.10, depth) + facing * mix(2.5, 0.8, depth);
  lit += (light * 0.8 + facing * 2.0) * exp(d * 0.9) * 0.9;

  float key = 0.25 + 0.75 * pow(max(0.5 + 0.5 * dot(n, normalize(vec2(-0.45, -0.9))), 0.0), 2.0);
  key += 0.9 * exp(d * 1.1);
  vec3 color = u_albedo * (lit + u_ambient * key * vec3(0.94, 0.97, 1.05));
  if (u_core > 0.0) {
    // Crust, mantle and a molten core, by distance to the centre.
    float r = length(v_uv - 0.5) * 2.0;
    r += 0.05 * r * sin(atan(v_uv.y - 0.5, v_uv.x - 0.5) * 7.0) * smoothstep(0.2, 0.8, r);
    float layers = 0.75 + 0.25 * smoothstep(-0.2, 0.2, sin(r * 46.0));
    color *= layers;
    color += vec3(1.0, 0.16, 0.015) * (1.1 * exp(-r * r * 11.0) + 0.05 * layers) + vec3(1.0, 0.5, 0.14) * 2.2 * exp(-r * r * 60.0);
  }
  o_color = vec4(finish(color, 0.0) * cover, cover);
}
