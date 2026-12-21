#version 300 es
uniform mat4 u_matrix;
in vec2 a_position;
out vec2 v_mercator;

void main() {
  v_mercator = a_position;
  gl_Position = u_matrix * vec4(a_position, 0.0, 1.0);
}
