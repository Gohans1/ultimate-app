// The bust under one softbox, with sliders.
import { start } from './bridge.js'
const started = performance.now()
export const times = {}
const lap = name => { times[name] = performance.now() - started }
const canvas = document.querySelector('canvas')
const { wasm, files } = await start(canvas, ['assets/models/david-hd.glb', 'assets/models/david.sdf', 'assets/agx.bin'])
export { wasm }
lap('downloaded')
const portrait = wasm.open_portrait()
let more = 1
while (more === 1) {
  const until = performance.now() + 12
  while (more === 1 && performance.now() < until) more = wasm.load_portrait(portrait)
  await new Promise(requestAnimationFrame)
}
files.length = 0
lap('loaded')
if (!more) throw Error('Lumen cannot be shown here')

const sliders = [...document.querySelectorAll('input')]
export const draw = () => wasm.draw_portrait(portrait, ...sliders.map(s => s.valueAsNumber))
export const resize = () => {
  const size = wasm.resize_portrait(portrait, canvas.clientWidth, canvas.clientHeight, devicePixelRatio) >>> 0
  canvas.width = size >>> 16
  canvas.height = size & 65535
  draw()
}
let asked = false
addEventListener('input', () => { asked ||= !!requestAnimationFrame(() => { asked = false; draw() }) })
new ResizeObserver(resize).observe(canvas)
resize()
lap('shown')
