// Times the canvas program's own work for a frame, without a browser. node steps.mjs <folder with surface.wasm>
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const dir = resolve(process.argv[2])
const { openWindow } = await import(pathToFileURL(join(dir, 'window.js')))
const at = performance.now()
const w = await openWindow(readFileSync(join(dir, 'surface.wasm')), 412, 800, false)
console.log(`opened in ${(performance.now() - at).toFixed(1)} ms; it has ${Object.keys(w).join(' ')}`)
const RESIZE = 2, DOWN = 4, UP = 5, SCROLL = 6, TEXT = 8
let now = 1000
const step = (kind, a = 0, b = 0) => w.step(now += 16, kind, 0, a, b)
step(RESIZE, 412 * 16, 800 * 16)
const run = (name, act) => {
  const all = []
  for (let i = 0; i < 300; i++) { const t = performance.now(); act(i); all.push(performance.now() - t) }
  all.sort((a, b) => a - b)
  console.log(`${name}: middle ${all[150].toFixed(2)} ms, 99% ${all[297].toFixed(2)}, worst ${all[299].toFixed(2)}`)
}
step(3, 200 * 16, 400 * 16)
run('scroll the note', () => step(SCROLL, 0, -40 * 16))
step(DOWN, 200 * 16, 400 * 16); step(UP, 200 * 16, 400 * 16)
run('type a letter', () => step(TEXT, 0x1EC7))
