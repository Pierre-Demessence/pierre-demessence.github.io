// A rectangle of the page, in CSS px of the canvas.
uniform vec4 u_rect;
uniform vec2 u_size;
uniform float u_flip;
out vec2 v_uv;
out vec2 v_css;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  v_uv = q;
  v_css = u_rect.xy + q * u_rect.zw;
  vec2 ndc = v_css / u_size * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, ndc.y * u_flip, 0.0, 1.0);
}
