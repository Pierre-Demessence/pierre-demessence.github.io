#version 300 es
precision highp float;
precision highp int;
#define GRID_PAD 3.0

vec2 spline(vec2 d) {
  vec2 a = abs(d);
  vec2 far = max(1.5 - a, 0.0);
  return mix(0.5 * far * far, 0.75 - a * a, lessThan(a, vec2(0.5)));
}

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
