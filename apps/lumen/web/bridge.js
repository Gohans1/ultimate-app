// Between the browser and Lumen's WebAssembly: hands WebGL's functions on, downloads files and lets it read them.
// Kinds of arguments: n a number, o an object that Blood knows by its number, s text, b bytes, f floats, w whole numbers.
const kinds = {
  activeTexture: 'n', attachShader: 'oo', bindAttribLocation: 'ons', bindBuffer: 'no', bindFramebuffer: 'no',
  bindRenderbuffer: 'no', bindTexture: 'no', bindVertexArray: 'o', blendFuncSeparate: 'nnnn', blitFramebuffer: 'nnnnnnnnnn', bufferData: 'nnn',
  bufferSubData_floats: 'nnf', bufferSubData_words: 'nnw', checkFramebufferStatus: 'n', clear: 'n', clearColor: 'nnnn', colorMask: 'nnnn', compileShader: 'o', createBuffer: '',
  createFramebuffer: '', createProgram: '', createRenderbuffer: '', createShader: 'n', createTexture: '',
  createVertexArray: '', cullFace: 'n', deleteBuffer: 'o', deleteFramebuffer: 'o', deleteProgram: 'o', deleteRenderbuffer: 'o', deleteShader: 'o',
  deleteTexture: 'o', deleteVertexArray: 'o', depthFunc: 'n', depthMask: 'n', disable: 'n', drawElements: 'nnnn', enable: 'n', enableVertexAttribArray: 'n',
  framebufferRenderbuffer: 'nnno', framebufferTexture2D: 'nnnon', generateMipmap: 'n', getError: '', getExtension: 's', getParameter: 'n', getProgramParameter: 'on',
  getUniformLocation: 'os', linkProgram: 'o', pixelStorei: 'nn', renderbufferStorageMultisample: 'nnnnn',
  scissor: 'nnnn', shaderSource: 'os', texParameteri: 'nnn', texStorage2D: 'nnnnn', texStorage3D: 'nnnnnn',
  texSubImage2D: 'nnnnnnnnb', texSubImage2D_floats: 'nnnnnnnnf', texSubImage2D_words: 'nnnnnnnnw', texSubImage3D: 'nnnnnnnnnnb', uniform1f: 'on',
  uniform1i: 'on', uniform2f: 'onn', uniform3f: 'onnn', uniform4f: 'onnnn', uniformMatrix3fv: 'onf', uniformMatrix4fv: 'onf',
  useProgram: 'o', vertexAttribPointer: 'nnnnnn', viewport: 'nnnn',
}
const views = { b: Uint8Array, f: Float32Array, w: Uint32Array }
const text = new TextDecoder()

let program
// The program with a canvas of its own, and the files that `urls` has by their numbers.
export async function start(canvas, urls) {
  program ??= WebAssembly.compileStreaming(fetch(new URL('./lumen.wasm', import.meta.url)))
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  if (!gl) throw 'refused'
  const files = [], objects = [null], free = []
  let wasm
  const write = (log, to, length) => new TextEncoder().encodeInto(log ?? '', new Uint8Array(wasm.memory.buffer, to >>> 0, length)).written
  const env = {
    fileSize: file => files[file].length,
    fileRead: (file, at, to, length) => { new Uint8Array(wasm.memory.buffer).set(files[file].subarray(at, at + length), to >>> 0) },
    getInternalformatParameter: (...what) => gl.getInternalformatParameter(...what)?.[0] ?? 0,
    getProgramInfoLog: (program, to, length) => write(gl.getProgramInfoLog(objects[program]), to, length),
    getShaderInfoLog: (shader, to, length) => write(gl.getShaderInfoLog(objects[shader]), to, length),
  }
  for (const [name, args] of Object.entries(kinds)) env[name] = (...raw) => {
    const [first] = raw
    const result = gl[name.split('_')[0]](...[...args].map(kind => {
      const x = raw.shift()
      if (kind === 'o') return objects[x]
      if (kind === 'n') return x
      const data = new (views[kind] ?? Uint8Array)(wasm.memory.buffer, x >>> 0, raw.shift())
      return kind === 's' ? text.decode(data) : data
    }))
    if (name.startsWith('delete')) { objects[first] = null; free.push(first) }
    if (typeof result !== 'object') return result
    if (!result) return 0
    const place = free.pop() ?? objects.length
    objects[place] = result
    return place
  }
  const [instance] = await Promise.all([
    program.then(it => WebAssembly.instantiate(it, { env })),
    ...Object.entries(urls).map(async ([i, url]) => {
      const answer = await fetch(new URL(url, import.meta.url))
      if (!answer.ok) throw url
      files[i] = new Uint8Array(await answer.arrayBuffer())
    }),
  ])
  wasm = instance.exports
  return { wasm, files, gl }
}
