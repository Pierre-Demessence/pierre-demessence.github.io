flat in vec4 v_state;
flat in vec4 v_affine;
flat in float v_heat;
out vec4 o_cell;

void main() {
  vec2 d = gl_FragCoord.xy - v_state.xy;
  vec2 s = spline(d);
  float w = s.x * s.y;
  o_cell = vec4(w * (v_state.zw + mat2(v_affine) * d), w, w * v_heat);
}
