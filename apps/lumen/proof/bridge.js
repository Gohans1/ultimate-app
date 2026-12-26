// Between the browser and Lumen's WebAssembly: hands WebGL's functions on, downloads files and lets it read them.
// Kinds of arguments: n a number, o an object that Blood knows by its number, s text, b bytes, f floats, w whole numbers.
const kinds = {
  activeTexture: 'n', attachShader: 'oo', bindAttribLocation: 'ons', bindBuffer: 'no', bindFramebuffer: 'no',
  bindRenderbuffer: 'no', bindTexture: 'no', bindVertexArray: 'o', blendFuncSeparate: 'nnnn', blitFramebuffer: 'nnnnnnnnnn', bufferData: 'nnn',
  bufferSubData_floats: 'nnf', bufferSubData_words: 'nnw', clear: 'n', clearColor: 'nnnn', colorMask: 'nnnn', compileShader: 'o', createBuffer: '',
  createFramebuffer: '', createProgram: '', createRenderbuffer: '', createShader: 'n', createTexture: '',
  createVertexArray: '', cullFace: 'n', deleteFramebuffer: 'o', deleteRenderbuffer: 'o', deleteShader: 'o',
  deleteTexture: 'o', depthFunc: 'n', depthMask: 'n', disable: 'n', drawElements: 'nnnn', enable: 'n', enableVertexAttribArray: 'n',
  framebufferRenderbuffer: 'nnno', framebufferTexture2D: 'nnnon', generateMipmap: 'n', getExtension: 's', getProgramParameter: 'on',
  getUniformLocation: 'os', linkProgram: 'o', pixelStorei: 'nn', renderbufferStorageMultisample: 'nnnnn',
  scissor: 'nnnn', shaderSource: 'os', texParameteri: 'nnn', texStorage2D: 'nnnnn', texStorage3D: 'nnnnnn',
  texSubImage2D: 'nnnnnnnnb', texSubImage2D_floats: 'nnnnnnnnf', texSubImage2D_words: 'nnnnnnnnw', texSubImage3D: 'nnnnnnnnnnb', uniform1f: 'on',
  uniform1i: 'on', uniform2f: 'onn', uniform3f: 'onnn', uniform4f: 'onnnn', uniformMatrix3fv: 'onf', uniformMatrix4fv: 'onf',
  useProgram: 'o', vertexAttribPointer: 'nnnnnn', viewport: 'nnnn',
}
const views = { b: Uint8Array, f: Float32Array, w: Uint32Array }
const text = new TextDecoder()

// The program with a canvas of its own. `files` can be changed later: its numbers are those that Blood knows.
export async function start(canvas, urls) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  const files = [], objects = [null]
  let wasm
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
  const [{ instance }] = await Promise.all([
    WebAssembly.instantiateStreaming(fetch('lumen.wasm'), { env }),
    ...urls.map(async (url, i) => { files[i] = new Uint8Array(await (await fetch(url)).arrayBuffer()) }),
  ])
  wasm = instance.exports
  return { wasm, files, gl }
}
