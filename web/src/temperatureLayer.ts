import type { CustomLayerInterface, Map } from 'maplibre-gl'
import fragmentShader from './shaders/temperature.frag.glsl?raw'
import vertexShader from './shaders/temperature.vert.glsl?raw'
import { createPoints, createProgram } from './webgl.ts'
import type { Field, Grid } from './weatherData.ts'

// The map's coordinates run from 0 to 1 across the world (Web Mercator).
// The rectangle is wider than one world so it also covers the repeated copies.
const CORNERS = new Float32Array([-3, 0, 4, 0, -3, 1, 4, 1])

/** An empty one-channel image on the graphics card, to hold temperatures */
function createTemperatureTexture(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  // Blend smoothly between grid points, and wrap around east to west
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return texture
}

/** Copies one step's temperatures, in Celsius, into the bound texture */
function uploadTemperatures(gl: WebGL2RenderingContext, { grid, variable, values }: Field) {
  // The data is in kelvin, so subtract 273.15 for Celsius
  const celsius = Float32Array.from(values, (v) => v * variable.scale + variable.offset - 273.15)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, grid.width, grid.height, 0, gl.RED, gl.FLOAT, celsius)
}

/** Passes the shaders the values that are the same for every pixel */
function setUniforms(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  matrix: Float32Array,
  grid: Grid,
) {
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  gl.uniformMatrix4fv(uniform('u_matrix'), false, matrix)
  gl.uniform1i(uniform('u_temperature'), 0)
  gl.uniform2f(uniform('u_size'), grid.width, grid.height)
  gl.uniform2f(uniform('u_first'), grid.west, grid.north)
  gl.uniform2f(uniform('u_step'), grid.lonStep, grid.latStep)
}

export interface TemperatureLayer extends CustomLayerInterface {
  /** Shows different data, such as another forecast step */
  setField: (field: Field) => void
}

/** A MapLibre layer that colours the map by temperature */
export function temperatureLayer(initialField: Field): TemperatureLayer {
  let field = initialField
  // True when the texture doesn't yet hold the current field
  let needsUpload = true
  let map: Map | null = null
  let program: WebGLProgram
  let rectangle: ReturnType<typeof createPoints>
  let texture: WebGLTexture | null = null

  return {
    id: 'temperature',
    type: 'custom',

    setField(newField) {
      if (newField === field) return
      field = newField
      needsUpload = true
      map?.triggerRepaint()
    },

    // Called once, when the layer is added to the map
    onAdd(addedTo, context) {
      map = addedTo
      const gl = context as WebGL2RenderingContext
      program = createProgram(gl, vertexShader, fragmentShader)
      rectangle = createPoints(gl, program, 'a_position', CORNERS)
    },

    // Called every time the map redraws
    render(gl, { defaultProjectionData }) {
      gl.useProgram(program)
      gl.activeTexture(gl.TEXTURE0)
      // Created on the first draw, then reused
      texture ??= createTemperatureTexture(gl)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      if (needsUpload) {
        uploadTemperatures(gl, field)
        needsUpload = false
      }
      setUniforms(gl, program, Float32Array.from(defaultProjectionData.mainMatrix), field.grid)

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
      needsUpload = true
      map = null
    },
  }
}
