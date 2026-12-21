#version 300 es
precision highp float;

const int MAX_STOPS = 8;

uniform sampler2D u_values;
uniform vec2 u_size;    // grid width and height
uniform vec2 u_first;   // longitude and latitude of the first value
uniform vec2 u_step;    // degrees between values
uniform float u_centre; // added back to the values from the texture
uniform int u_stopCount;
uniform float u_stopValues[MAX_STOPS];   // the colour scale: a value...
uniform vec3 u_stopColours[MAX_STOPS];   // ...and the colour it has
in vec2 v_mercator;
out vec4 color;

const float PI = 3.141592653589793;

// Blends between the two colour stops either side of the value
vec3 colourFor(float value) {
  if (value <= u_stopValues[0]) return u_stopColours[0];

  for (int i = 1; i < MAX_STOPS; i++) {
    if (i >= u_stopCount) break;
    if (value <= u_stopValues[i]) {
      float fraction = (value - u_stopValues[i - 1]) / (u_stopValues[i] - u_stopValues[i - 1]);
      return mix(u_stopColours[i - 1], u_stopColours[i], fraction);
    }
  }
  return u_stopColours[u_stopCount - 1];
}

void main() {
  // Undo the map projection to get longitude and latitude
  float longitude = v_mercator.x * 360.0 - 180.0;
  float latitude = degrees(atan(sinh(PI * (1.0 - 2.0 * v_mercator.y))));

  // Position in the grid, as a fraction of its size (+0.5 aims at cell centres)
  vec2 position = (vec2(longitude, latitude) - u_first) / u_step;
  float value = texture(u_values, (position + 0.5) / u_size).r + u_centre;

  float opacity = 0.75;
  color = vec4(colourFor(value) * opacity, opacity);
}
