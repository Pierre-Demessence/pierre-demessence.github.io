uniform sampler2D u_distance;
in vec2 v_uv;
out vec4 o_distance;
void main() { o_distance = vec4(texture(u_distance, v_uv).r, 0.0, 0.0, 1.0); }
