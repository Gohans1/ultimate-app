// The two pictures of Lumen on its page: paints what the page orders, puts the names of the lamps over the studio, and tells
// what hands and keys do there. What all of it means is decided in Blood, in `apps/lumen/room`.
import { start } from './bridge.js'

// By the numbers of `lumen.paint.FILES`.
const FILES = { portrait: { 0: './assets/models/david-hd.glb', 1: './assets/models/david.sdf' }, studio: { 2: './assets/studio/stand-in.glb', 3: './assets/studio/reflections.rgb9e5', 4: './assets/studio/split-sum.f32', 5: './assets/studio/prints.rgba' } }

const element = (tag, name, parent) => { const made = document.createElement(tag); made.className = name; parent?.append(made); return made }

class Stage {
  constructor(paint) {
    this.paint = paint
    this.is = paint.dataset.stage
    this.canvas = element('canvas', 'canvas', paint)
    this.drawn = ''
    this.ready = false
  }

  // Takes many steps, so that the page stays alive.
  async load() {
    this.engine = await start(this.canvas, FILES[this.is])
    if (this.closed) return this.close()
    const { wasm, files } = this.engine
    this.easel = wasm.painter_open(+(this.is === 'studio'))
    await new Promise(requestAnimationFrame)
    let state = 1
    while (state === 1) {
      const until = performance.now() + 12
      while (state === 1 && performance.now() < until) state = wasm.painter_step(this.easel)
      await new Promise(requestAnimationFrame)
      if (this.closed) return
    }
    files.length = 0
    if (!state) throw 'refused'
    this.ready = true
    this.size()
  }

  size() {
    const { clientWidth: width, clientHeight: height } = this.paint
    if (!this.ready || !width || !height) return
    const size = this.engine.wasm.painter_resize(this.easel, width, height, Math.min(devicePixelRatio, 2)) >>> 0
    if (!size) return
    this.canvas.width = size >>> 16
    this.canvas.height = size & 65535
    this.drawn = ''
  }

  draw(order, isBefore = false) {
    const { wasm } = this.engine, bytes = new TextEncoder().encode(order)
    const at = wasm.blood_alloc(bytes.length, 16) >>> 0
    new Uint8Array(wasm.memory.buffer, at, bytes.length).set(bytes)
    wasm.painter_draw(this.easel, at, bytes.length, +isBefore)
    wasm.blood_free(at, bytes.length)
  }

  // The same `key` is the same picture.
  show(order, key = order) {
    if (!this.ready || key === this.drawn || !this.paint.clientWidth) return
    this.drawn = key
    this.draw(order)
  }

  close() {
    this.closed = true
    this.engine?.gl.getExtension('WEBGL_lose_context')?.loseContext()
    this.paint.replaceChildren()
  }
}

// `tell` takes a deed of a hand, a word, or '' when the next picture is due. `sent` takes a picture that was asked for.
export function mount(root, tell, sent) {
  const stages = Object.fromEntries([...root.querySelectorAll('[data-stage]')].map(paint => [paint.dataset.stage, new Stage(paint)]))
  const { portrait, studio } = stages
  const stop = new AbortController(), listen = (node, name, what, options) => node.addEventListener(name, what, { signal: stop.signal, ...options })
  const deed = one => tell(JSON.stringify(one))
  let picture = null, asked = 0

  // The names

  const pins = element('div', 'pins', studio.paint), hint = element('p', 'hint', studio.paint), measure = element('div', 'measure', studio.paint)
  const icon = sign => `<i class="sign" aria-hidden="true">${sign}</i>`
  const named = new Map()

  function place() {
    const kept = new Set()
    for (const pin of picture.pins) {
      kept.add(pin.id)
      let node = named.get(pin.id)
      if (!node) {
        node = element('div', 'pin', pins)
        node.innerHTML = `<i class="leader"></i><button type="button" class="tag"><b></b><span></span></button><div class="pin-tools">${['height', 'alone', 'on'].map(what => `<button type="button" data-what="${what}">${icon(root.dataset[`sign${what}`])}</button>`).join('')}</div>`
        named.set(pin.id, node)
        node.dataset.pin = pin.id
      }
      const [leader, name, tools] = node.children
      node.className = `pin${pin.is_open ? ' open' : ''}${pin.is_on ? '' : ' off'}${pin.opens_left ? ' left' : ''}`
      node.style.transform = `translate(${pin.x}px, ${pin.y}px)`
      node.style.setProperty('--tint', pin.tint)
      leader.style.cssText = `width:${pin.leader}px;transform:rotate(${pin.angle}rad)`
      name.style.width = `${pin.width}px`
      node.style.setProperty('--half', pin.width / 2)
      name.children[0].textContent = pin.step || ''
      name.children[1].textContent = pin.name
      name.setAttribute('aria-pressed', pin.is_open)
      tools.hidden = !pin.tools
      const [height, alone, on] = tools.children
      height.title = height.ariaLabel = `${root.dataset.height} ${pin.name}`
      alone.title = alone.ariaLabel = `${root.dataset.alone} ${pin.name}`
      on.title = on.ariaLabel = `${root.dataset.on} ${pin.name}`
      alone.setAttribute('aria-pressed', pin.is_alone)
      on.setAttribute('aria-pressed', pin.is_on)
      alone.hidden = pin.is_board || !!pin.step
      on.hidden = !!pin.step
      if (pin.measure) { measure.textContent = pin.measure; measure.style.transform = `translate(${pin.measure_x}px, ${pin.measure_y}px) translate(-50%, -50%)` }
    }
    measure.hidden = !picture.pins.some(pin => pin.measure)
    for (const [id, node] of named) if (!kept.has(id)) { node.remove(); named.delete(id) }
  }

  // Before and after

  const past = element('canvas', 'canvas past', portrait.paint), divider = element('div', 'divider', portrait.paint)
  const sides = [element('small', 'side-name before', portrait.paint), element('small', 'side-name after', portrait.paint)]
  divider.tabIndex = 0
  divider.setAttribute('role', 'slider')
  let held = 0

  function compare(order) {
    const isOn = picture.split !== null
    portrait.paint.classList.toggle('compares', isOn)
    if (!isOn) { held = 0; return }
    const { before } = JSON.parse(order)
    if (before && before.number !== held && portrait.ready) {
      held = before.number
      if (before.setup) portrait.draw(order, true)
      past.width = portrait.canvas.width
      past.height = portrait.canvas.height
      past.getContext('2d').drawImage(portrait.canvas, 0, 0)
      portrait.drawn = ''
    }
    portrait.paint.style.setProperty('--split', `${picture.split}%`)
    divider.ariaValueNow = Math.round(picture.split)
    divider.ariaLabel = root.dataset.divider
    sides.forEach((node, i) => { node.textContent = picture.sides[i] })
  }

  let turning = 0
  listen(divider, 'pointerdown', e => { e.preventDefault(); e.stopPropagation(); divider.focus(); divider.setPointerCapture(turning = e.pointerId) })
  listen(divider, 'pointermove', e => {
    if (e.pointerId !== turning || !divider.hasPointerCapture(turning)) return
    const { left, width } = portrait.paint.getBoundingClientRect()
    later('split', () => tell(`split ${((e.clientX - left) / width * 100).toFixed(1)}`))
  })
  listen(divider, 'keydown', e => {
    const step = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2 }[e.key]
    if (step) { e.preventDefault(); e.stopPropagation(); tell(`split ${picture.split + step}`) }
  })

  // One picture for each frame of the screen: of what comes faster only the last counts.
  const waiting = new Map()
  let due = 0
  function flush() {
    cancelAnimationFrame(due)
    due = 0
    const all = [...waiting.values()]
    waiting.clear()
    for (const one of all) one()
  }
  function later(key, what) { waiting.set(key, what); due ||= requestAnimationFrame(flush) }
  function at_once(what) { flush(); what() }

  // Hands

  const down = new Map()
  for (const { paint, is } of [portrait, studio]) {
    const spot = e => { const { left, top } = paint.getBoundingClientRect(); return { x: e.clientX - left, y: e.clientY - top } }
    listen(paint, 'pointerdown', e => {
      if (e.button > 0 || e.target.closest('.divider')) return
      const what = e.target.closest('[data-what]')?.dataset.what
      if (what === 'alone' || what === 'on') return
      e.preventDefault()
      document.activeElement?.closest('input,[contenteditable]')?.blur()
      paint.setPointerCapture(e.pointerId)
      down.set(e.pointerId, is)
      const pin = e.target.closest('.pin')
      if (pin && !what) pin.children[1].focus({ preventScroll: true })
      at_once(() => deed({ do: 'down', on: is, id: e.pointerId, is_touch: e.pointerType === 'touch', ...spot(e), shift: e.shiftKey, pin: +(pin?.dataset.pin ?? 0), lifts: what === 'height' }))
    })
    listen(paint, 'pointermove', e => {
      if (!down.has(e.pointerId) && (is === 'portrait' || e.pointerType === 'touch' || e.target.closest('.pin'))) return
      const last = e.getCoalescedEvents?.().at(-1) ?? e
      later(`move ${e.pointerId}`, () => deed({ do: 'move', on: is, id: e.pointerId, ...spot(last), shift: e.shiftKey }))
    })
    listen(paint, 'pointerup', e => { if (down.delete(e.pointerId)) at_once(() => deed({ do: 'up', id: e.pointerId })) })
    listen(paint, 'pointercancel', e => { if (down.delete(e.pointerId)) at_once(() => deed({ do: 'cancel' })) })
    if (is === 'studio') listen(paint, 'pointerleave', e => { if (!down.has(e.pointerId)) later('move', () => deed({ do: 'out' })) })
    let x = 0, y = 0
    listen(paint, 'wheel', e => {
      e.preventDefault()
      const unit = [1, 16, paint.clientHeight][e.deltaMode]
      x += (e.shiftKey ? e.deltaX || e.deltaY : e.deltaX) * unit
      y += (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * unit
      later(`wheel ${is}`, () => { deed({ do: 'wheel', on: is, x, y }); x = y = 0 })
    }, { passive: false })
  }
  listen(portrait.paint, 'dblclick', () => deed({ do: 'twice' }))
  listen(pins, 'click', e => {
    const pin = e.target.closest('.pin')?.dataset.pin, what = e.target.closest('[data-what]')?.dataset.what
    if (what === 'alone' || what === 'on') tell(`${what} ${pin}`)
    // From the keyboard; a hand has told already.
    else if (e.detail === 0) tell(named.get(+pin).classList.contains('open') ? 'shut' : `choose ${pin}`)
  })
  listen(window, 'blur', () => { if (down.size) { down.clear(); deed({ do: 'cancel' }) } })

  // A mouse has only one wheel, and the chosen look stays in sight.
  const rail = root.querySelector('.rail')
  listen(rail, 'wheel', e => { if (!e.deltaX) { e.preventDefault(); rail.scrollLeft += e.deltaY * [1, 16, 100][e.deltaMode] } }, { passive: false })
  let chosen
  function reveal() {
    const next = rail.querySelector('[aria-pressed=true]')
    if (next && next !== chosen) rail.scrollTo({ left: next.parentNode.offsetLeft - (rail.clientWidth - next.clientWidth) / 2, behavior: chosen ? 'smooth' : 'instant' })
    chosen = next
  }

  // Keys

  listen(window, 'keydown', e => {
    if (e.isComposing || e.defaultPrevented || document.querySelector('dialog[open],:popover-open')) return
    const inField = e.target.closest?.('input:not([type=range]),textarea'), pin = e.target.closest?.('.pin')
    const word = e.key.toLowerCase(), arrow = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key]
    if (e.key === 'Escape') { if (!inField) tell('escape'); return }
    if (inField) return
    if (e.ctrlKey || e.metaKey) {
      const does = word === 'z' ? (e.shiftKey ? 'redo' : 'undo') : word === 'y' ? 'redo' : ''
      if (does) { e.preventDefault(); tell(does) }
    } else if (pin && arrow) {
      e.preventDefault()
      deed({ do: 'arrow', pin: +pin.dataset.pin, key: arrow, lifts: e.shiftKey || !!e.target.closest('[data-what=height]') })
    } else if (word === 'r') tell('reset')
    else if ((arrow === 'up' || arrow === 'down') && !e.target.closest?.('input,[role=radiogroup],[role=menu]')) { e.preventDefault(); tell(arrow === 'down' ? 'next' : 'previous') }
  })

  // The sizes

  let usual = 0
  const sizes = new ResizeObserver(() => {
    for (const one of [portrait, studio]) one.size()
    const { clientWidth: width, clientHeight: height } = studio.paint
    if (!root.classList.contains('only-studio')) usual = width || usual
    if (width) deed({ do: 'sized', on: 'studio', width, height, ratio: usual ? width / usual : 1 })
    else tell('')
  })
  sizes.observe(portrait.paint)
  sizes.observe(studio.paint)

  // The files and shaders of one picture need not wait for the other.
  const waits = element('p', 'waits-for', portrait.paint)
  waits.textContent = root.dataset.waits
  waits.setAttribute('role', 'status')
  Promise.all([portrait, studio].map(stage => stage.load().then(() => { if (stage === portrait) waits.remove(); if (picture) show(picture) }))).catch(reason => {
    if (stop.signal.aborted) return
    waits.textContent = reason === 'refused' ? root.dataset.refused : root.dataset.missing
    portrait.paint.append(waits)
    console.error(reason)
  })

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) tell('still')

  function show(next) {
    if (stop.signal.aborted) return
    picture = next
    place()
    hint.textContent = picture.hint
    studio.paint.style.cursor = picture.cursor
    reveal()
    compare(picture.order)
    portrait.show(picture.order, picture.portrait)
    studio.show(picture.order)
    cancelAnimationFrame(asked)
    if (picture.is_moving) asked = requestAnimationFrame(() => tell(''))
  }

  return {
    show,
    // The middle of the portrait, as JPEG.
    async capture({ purpose, width, height }) {
      if (!portrait.ready) return
      portrait.drawn = ''
      portrait.show(picture.order, picture.portrait)
      const { canvas } = portrait, out = element('canvas', '')
      out.width = width
      out.height = height
      const across = Math.min(canvas.width, canvas.height * width / height), high = across * height / width
      out.getContext('2d').drawImage(canvas, (canvas.width - across) / 2, (canvas.height - high) * .33, across, high, 0, 0, width, height)
      sent(purpose, out.toDataURL('image/jpeg', .86).split(',')[1])
    },
    export(name) {
      if (!portrait.ready) return
      portrait.canvas.toBlob(blob => {
        const link = element('a', '')
        link.href = URL.createObjectURL(blob)
        link.download = name
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
      })
    },
    close() {
      stop.abort()
      sizes.disconnect()
      cancelAnimationFrame(asked)
      cancelAnimationFrame(due)
      portrait.close()
      studio.close()
    },
  }
}
