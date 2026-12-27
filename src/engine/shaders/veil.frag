// Marks where body text sits, so the light behind it can be held down.
// Fully on behind the text, then a wide uneven fade: a regular one shows as a box over bright liquid.
const float FADE = 160.0;
uniform vec4 u_rect;
in vec2 v_css;
out vec4 o_veil;
void main() {
  vec2 middle = u_rect.zw * 0.5;
  vec2 q = abs(v_css - u_rect.xy - middle) - middle + FADE;
  float d = length(max(q, 0.0)) - 6.0;
  vec2 w = v_css - u_rect.xy;
  float wave = sin(w.x * 0.017 + 1.7 * sin(w.y * 0.013)) * sin(w.y * 0.021 + 1.3 * sin(w.x * 0.011));
  float t = clamp(d * (1.25 + 0.25 * wave) / (FADE - 6.0), 0.0, 1.0);
  o_veil = vec4((1.0 - t) * (1.0 - t) * (1.0 + 2.0 * t));
}
