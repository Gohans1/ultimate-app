// Between the browser and Lumen's WebAssembly: it hands WebGL's functions on, downloads files and passes numbers.
// Kinds of arguments: n a number, o an object that Blood knows by its number, s text, b bytes, f floats, w whole numbers.
const kinds = {
  activeTexture: 'n', attachShader: 'oo', bindAttribLocation: 'ons', bindBuffer: 'no', bindFramebuffer: 'no',
  bindRenderbuffer: 'no', bindTexture: 'no', bindVertexArray: 'o', blitFramebuffer: 'nnnnnnnnnn', bufferData: 'nnn',
  bufferSubData_floats: 'nnf', bufferSubData_words: 'nnw', clear: 'n', compileShader: 'o', createBuffer: '',
  createFramebuffer: '', createProgram: '', createRenderbuffer: '', createShader: 'n', createTexture: '',
  createVertexArray: '', cullFace: 'n', deleteFramebuffer: 'o', deleteRenderbuffer: 'o', deleteShader: 'o',
  deleteTexture: 'o', depthFunc: 'n', disable: 'n', drawElements: 'nnnn', enable: 'n', enableVertexAttribArray: 'n',
  framebufferRenderbuffer: 'nnno', framebufferTexture2D: 'nnnon', getExtension: 's', getProgramParameter: 'on',
  getUniformLocation: 'os', linkProgram: 'o', pixelStorei: 'nn', renderbufferStorageMultisample: 'nnnnn',
  scissor: 'nnnn', shaderSource: 'os', texParameteri: 'nnn', texStorage2D: 'nnnnn', texStorage3D: 'nnnnnn',
  texSubImage2D: 'nnnnnnnnb', texSubImage2D_floats: 'nnnnnnnnf', texSubImage3D: 'nnnnnnnnnnb', uniform1f: 'on',
  uniform1i: 'on', uniform2f: 'onn', uniform3f: 'onnn', uniformMatrix3fv: 'onf', uniformMatrix4fv: 'onf',
  useProgram: 'o', vertexAttribPointer: 'nnnnnn', viewport: 'nnnn',
}
const canvas = document.querySelector('canvas')
const gl = canvas.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
const files = [], objects = [null], text = new TextDecoder()
let wasm
const views = { b: Uint8Array, f: Float32Array, w: Uint32Array }
const env = {
  fileSize: file => files[file].length,
  fileRead: (file, at, to, length) => { new Uint8Array(wasm.memory.buffer).set(files[file].subarray(at, at + length), to >>> 0) },
}
for (const [name, args] of Object.entries(kinds)) env[name] = (...raw) => {
  const result = gl[name.split('_')[0]](...[...args].map(kind => {
    const x = raw.shift()
    if (kind === 'o') return objects[x]
    if (kind === 'n') return x
    const data = new (views[kind] ?? Uint8Array)(wasm.memory.buffer, x >>> 0, raw.shift())
    return kind === 's' ? text.decode(data) : data
  }))
  if (typeof result !== 'object') return result
  return result ? objects.push(result) - 1 : 0
}

const started = performance.now()
export const times = {}
const lap = name => { times[name] = performance.now() - started }
const load = async url => new Uint8Array(await (await fetch(url)).arrayBuffer())
const [{ instance }] = await Promise.all([
  WebAssembly.instantiateStreaming(fetch('lumen.wasm'), { env }),
  ...['assets/models/david-hd.glb', 'assets/models/david.sdf', 'assets/agx.bin'].map(async (url, i) => { files[i] = await load(url) }),
])
export { instance }
wasm = instance.exports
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
