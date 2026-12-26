// The studio in the poses of `studio.blood`. `pose(number, eye)`: the eye is where somebody stands, then the
// projection and the view, 35 numbers.
import { start } from './bridge.js'
const started = performance.now()
export const times = {}
const lap = name => { times[name] = performance.now() - started }
const canvas = document.querySelector('canvas')
canvas.width = innerWidth
canvas.height = innerHeight
export const { wasm, files, gl } = await start(canvas, ['stand-in.glb', 'reflections.rgb9e5', 'split-sum.f32', 'prints.rgba'].map(x => 'assets/studio/' + x).concat('assets/agx.bin'))
lap('downloaded')
const studio = wasm.open_studio()
await new Promise(requestAnimationFrame)
if (!wasm.finish_studio(studio, canvas.width, canvas.height)) throw Error('the studio cannot be shown here')
files.fill(null)
lap('loaded')
export const pose = (number, eye) => {
  files[5] = new Uint8Array(new Float32Array(eye).buffer)
  wasm.draw_studio(studio, number)
}
