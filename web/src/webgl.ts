/** General WebGL setup, not specific to weather data */

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`Shader error: ${gl.getShaderInfoLog(shader)}`)
  }
  return shader
}

/** Compiles the two shaders and joins them into a program the graphics card can run */
export function createProgram(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string) {
  const program = gl.createProgram()
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertexSource))
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource))
  gl.linkProgram(program)
  return program
}

/** Stores a list of (x, y) points and connects it to one of the program's inputs */
export function createPoints(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  inputName: string,
  points: Float32Array,
) {
  const vertexArray = gl.createVertexArray()
  gl.bindVertexArray(vertexArray)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)

  const location = gl.getAttribLocation(program, inputName)
  gl.enableVertexAttribArray(location)
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0)

  gl.bindVertexArray(null)
  return { vertexArray, buffer }
}
