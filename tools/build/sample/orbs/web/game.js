// The browser for `orbs`: the picture, the pointer, the clock and what is kept. See `docs/games.md`.
export async function mount(root) {
  const program = await WebAssembly.instantiateStreaming(fetch(new URL('game.wasm', import.meta.url)), {})
  const orbs = program.instance.exports
  orbs.__wasm_call_ctors?.()
  const orb = orbs.orbs_open(Number(localStorage['orbs.score'] ?? 0))
  const canvas = root.appendChild(document.createElement('canvas'))
  canvas.style.cssText = 'display:block;width:100%;height:100%'
  const paint = canvas.getContext('2d'), over = new AbortController()
  let to = 0.5, last = performance.now(), frame = 0
  canvas.addEventListener('pointermove', e => { to = e.offsetX / canvas.clientWidth }, { signal: over.signal })
  const draw = now => {
    orbs.orbs_step(orb, to, now - last)
    last = now
    canvas.width = canvas.clientWidth * devicePixelRatio
    canvas.height = canvas.clientHeight * devicePixelRatio
    paint.fillStyle = '#4385be'
    paint.beginPath()
    paint.arc(orbs.orbs_x(orb) * canvas.width, canvas.height / 2, canvas.height / 12, 0, 7)
    paint.fill()
    frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
  return { close() { cancelAnimationFrame(frame); over.abort(); localStorage['orbs.score'] = orbs.orbs_score(orb); canvas.remove() } }
}
