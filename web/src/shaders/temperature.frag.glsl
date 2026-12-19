#version 300 es
precision highp float;

uniform sampler2D u_temperature;
uniform vec2 u_size;    // grid width and height
uniform vec2 u_first;   // longitude and latitude of the first value
uniform vec2 u_step;    // degrees between values
in vec2 v_mercator;
out vec4 color;

const float PI = 3.141592653589793;

vec3 colourFor(float celsius) {
  vec3 darkBlue = vec3(0.19, 0.07, 0.45);
  vec3 blue = vec3(0.13, 0.40, 0.80);
  vec3 white = vec3(0.97, 0.97, 0.97);
  vec3 orange = vec3(0.96, 0.55, 0.15);
  vec3 darkRed = vec3(0.50, 0.00, 0.10);

  if (celsius < -20.0) return mix(darkBlue, blue, clamp((celsius + 40.0) / 20.0, 0.0, 1.0));
  if (celsius < 0.0) return mix(blue, white, (celsius + 20.0) / 20.0);
  if (celsius < 20.0) return mix(white, orange, celsius / 20.0);
  return mix(orange, darkRed, clamp((celsius - 20.0) / 25.0, 0.0, 1.0));
}

void main() {
  // Undo the map projection to get longitude and latitude
  float longitude = v_mercator.x * 360.0 - 180.0;
  float latitude = degrees(atan(sinh(PI * (1.0 - 2.0 * v_mercator.y))));

  // Position in the grid, as a fraction of its size (+0.5 aims at cell centres)
  vec2 position = (vec2(longitude, latitude) - u_first) / u_step;
  float celsius = texture(u_temperature, (position + 0.5) / u_size).r;

  float opacity = 0.75;
  color = vec4(colourFor(celsius) * opacity, opacity);
}
