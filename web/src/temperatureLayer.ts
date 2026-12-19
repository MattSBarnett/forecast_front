import type { CustomLayerInterface } from 'maplibre-gl'
import fragmentShader from './shaders/temperature.frag.glsl?raw'
import vertexShader from './shaders/temperature.vert.glsl?raw'
import { createPoints, createProgram } from './webgl.ts'
import type { Field, FieldInfo } from './weatherData.ts'

// The map's coordinates run from 0 to 1 across the world (Web Mercator).
// The rectangle is wider than one world so it also covers the repeated copies.
const CORNERS = new Float32Array([-3, 0, 4, 0, -3, 1, 4, 1])

/** Sends the temperatures to the graphics card as a one-channel image, in Celsius */
function createTemperatureTexture(gl: WebGL2RenderingContext, { info, values }: Field) {
  const celsius = Float32Array.from(values, (v) => v * info.scale + info.offset - 273.15)

  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, info.width, info.height, 0, gl.RED, gl.FLOAT, celsius)

  // Blend smoothly between grid points, and wrap around east to west
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return texture
}

/** Passes the shaders the values that are the same for every pixel */
function setUniforms(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  matrix: Float32Array,
  info: FieldInfo,
) {
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  gl.uniformMatrix4fv(uniform('u_matrix'), false, matrix)
  gl.uniform1i(uniform('u_temperature'), 0)
  gl.uniform2f(uniform('u_size'), info.width, info.height)
  gl.uniform2f(uniform('u_first'), info.firstLongitude, info.firstLatitude)
  gl.uniform2f(uniform('u_step'), info.longitudeStep, info.latitudeStep)
}

/** A MapLibre layer that colours the map by temperature */
export function temperatureLayer(field: Field): CustomLayerInterface {
  let program: WebGLProgram
  let rectangle: ReturnType<typeof createPoints>
  let texture: WebGLTexture | null = null

  return {
    id: 'temperature',
    type: 'custom',

    // Called once, when the layer is added to the map
    onAdd(_map, context) {
      const gl = context as WebGL2RenderingContext
      program = createProgram(gl, vertexShader, fragmentShader)
      rectangle = createPoints(gl, program, 'a_position', CORNERS)
    },

    // Called every time the map redraws
    render(gl, { defaultProjectionData }) {
      gl.useProgram(program)
      gl.activeTexture(gl.TEXTURE0)
      // Created on the first draw, then reused
      texture ??= createTemperatureTexture(gl, field)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      setUniforms(gl, program, Float32Array.from(defaultProjectionData.mainMatrix), field.info)

      gl.bindVertexArray(rectangle.vertexArray)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.bindVertexArray(null)
    },

    // Called when the layer is removed, to free graphics memory
    onRemove(_map, gl) {
      gl.deleteTexture(texture)
      gl.deleteBuffer(rectangle.buffer)
      gl.deleteVertexArray(rectangle.vertexArray)
      gl.deleteProgram(program)
      texture = null
    },
  }
}
