import type { CustomLayerInterface, Map } from 'maplibre-gl'
import type { ColourScale } from './display.ts'
import fragmentShader from './shaders/field.frag.glsl?raw'
import vertexShader from './shaders/field.vert.glsl?raw'
import { createPoints, createProgram } from './webgl.ts'
import type { Field, Grid } from './weatherData.ts'

// The map's coordinates run from 0 to 1 across the world (Web Mercator).
// The rectangle is wider than one world so it also covers the repeated copies.
const CORNERS = new Float32Array([-3, 0, 4, 0, -3, 1, 4, 1])

/** An empty one-channel image on the graphics card, to hold the values */
function createValueTexture(gl: WebGL2RenderingContext) {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  // Blend smoothly between grid points, and wrap around east to west
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return texture
}

/** Copies a field into the bound texture, in the units shown and minus the scale's centre */
function uploadValues(gl: WebGL2RenderingContext, { grid, variable, values }: Field, scale: ColourScale) {
  const shown = Float32Array.from(
    values,
    (v) => scale.convert(v * variable.scale + variable.offset) - scale.centre,
  )
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, grid.width, grid.height, 0, gl.RED, gl.FLOAT, shown)
}

/** Passes the shaders the values that are the same for every pixel */
function setUniforms(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  matrix: Float32Array,
  grid: Grid,
  scale: ColourScale,
) {
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  gl.uniformMatrix4fv(uniform('u_matrix'), false, matrix)
  gl.uniform1i(uniform('u_values'), 0)
  gl.uniform2f(uniform('u_size'), grid.width, grid.height)
  gl.uniform2f(uniform('u_first'), grid.west, grid.north)
  gl.uniform2f(uniform('u_step'), grid.lonStep, grid.latStep)

  gl.uniform1f(uniform('u_centre'), scale.centre)
  gl.uniform1i(uniform('u_stopCount'), scale.stops.length)
  gl.uniform1fv(uniform('u_stopValues'), pad(scale.stops.map((s) => s.value), MAX_STOPS))
  gl.uniform3fv(uniform('u_stopColours'), pad(scale.stops.flatMap((s) => s.colour), MAX_STOPS * 3))
}

// The shader has room for this many colour stops
const MAX_STOPS = 8

/** Fills a list with zeros up to a length, as the shader's lists have a fixed size */
function pad(numbers: number[], length: number) {
  return Float32Array.from({ length }, (_, i) => numbers[i] ?? 0)
}

export interface FieldLayer extends CustomLayerInterface {
  /** Shows different data, such as another time or variable */
  setField: (field: Field, scale: ColourScale) => void
}

/** A MapLibre layer that colours the map using a field's values */
export function fieldLayer(initialField: Field, initialScale: ColourScale): FieldLayer {
  let field = initialField
  let scale = initialScale
  // True when the texture doesn't yet hold the current field
  let needsUpload = true
  let map: Map | null = null
  let program: WebGLProgram
  let rectangle: ReturnType<typeof createPoints>
  let texture: WebGLTexture | null = null

  return {
    id: 'field',
    type: 'custom',

    setField(newField, newScale) {
      if (newField === field && newScale === scale) return
      field = newField
      scale = newScale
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
      texture ??= createValueTexture(gl)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      if (needsUpload) {
        uploadValues(gl, field, scale)
        needsUpload = false
      }
      setUniforms(gl, program, Float32Array.from(defaultProjectionData.mainMatrix), field.grid, scale)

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
