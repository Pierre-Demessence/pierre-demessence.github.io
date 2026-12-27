uniform float u_exposure;
uniform float u_veilLimit;
uniform vec3 u_sceneTint;

// ACES fit, which lets very bright colours run to white instead of clipping.
vec3 toneMap(vec3 c) {
  c *= u_exposure;
  // Mapping the peak as well as each channel keeps the hue of bright saturated light.
  float peak = max(c.r, max(c.g, c.b));
  vec3 each = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  float top = (peak * (2.51 * peak + 0.03)) / (peak * (2.43 * peak + 0.59) + 0.14);
  return clamp(mix(c / max(peak, 1e-4) * top, each, 0.85), 0.0, 1.0);
}

float luminance(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 toSrgb(vec3 c) {
  return mix(12.92 * c, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// Holds the light behind text under a fixed luminance, which guarantees the text's contrast.
// Near-white light would turn grey when dimmed that far, so it takes the colour of the scene.
vec3 holdDown(vec3 c, float veil) {
  float level = max(luminance(c), 1e-4);
  // The curve never reaches the limit, so the liquid keeps its relief behind the text.
  float limit = pow(u_veilLimit, veil);
  float held = mix(level, limit * level / (level + limit), smoothstep(0.0, 0.5, veil));
  vec3 hue = mix(c / level, u_sceneTint / luminance(u_sceneTint), 0.75 * veil * veil * smoothstep(0.04, 0.35, level));
  return hue * held;
}

vec3 finish(vec3 c, float veil) {
  c = toSrgb(holdDown(toneMap(c), veil));
  return c + (hash(gl_FragCoord.xy) - 0.5) / 180.0;
}
