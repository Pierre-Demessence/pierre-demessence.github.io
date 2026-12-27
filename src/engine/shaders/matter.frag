// What light travels through: rgb is what each texel emits, a is how much it blocks.
uniform sampler2D u_liquid;
uniform sampler2D u_solids;
uniform vec2 u_canvas;
uniform float u_px;
uniform vec4 u_lamp;         // xy, radius, on
uniform vec3 u_lampColor;
out vec4 o_matter;
void main() {
  vec2 css = gl_FragCoord.xy * u_px;
  vec2 uv = css / u_canvas;
  vec4 liquid = texture(u_liquid, uv);
  float cover = smoothstep(0.03, 0.55, liquid.a);
  vec3 emission = liquid.rgb / max(liquid.a, 1e-3);
  float solid = clamp(0.5 - texture(u_solids, uv).r / u_px, 0.0, 1.0);
  float block = cover * 0.22 * (1.0 - solid);
  vec3 emit = emission * block;
  float lamp = u_lamp.w * smoothstep(u_lamp.z, u_lamp.z * 0.3, distance(css, u_lamp.xy)) * (1.0 - solid);
  emit += u_lampColor * lamp * 0.3;
  o_matter = vec4(emit, block + solid * 0.55 + lamp * 0.02);
}
