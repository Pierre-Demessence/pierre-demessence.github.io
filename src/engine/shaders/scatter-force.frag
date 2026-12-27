flat in vec2 v_position;
flat in vec4 v_force;
out vec4 o_cell;

void main() {
  vec2 d = gl_FragCoord.xy - v_position;
  vec2 s = spline(d);
  o_cell = vec4(s.x * s.y * (mat2(v_force) * d), 0.0, 0.0);
}
