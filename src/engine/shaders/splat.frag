flat in vec4 v_color;
flat in vec3 v_stretch;
out vec4 o_color;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  // Fast drops are drawn as streaks of the same area.
  vec2 along = v_stretch.xy;
  p = vec2(dot(p, along), dot(p, vec2(-along.y, along.x)) * v_stretch.z * v_stretch.z);
  float k = max(0.0, 1.0 - dot(p, p));
  o_color = v_color * (k * k * 0.10);
}
