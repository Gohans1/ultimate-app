// Slice Player in the page: hands the program the mouse, the finger and the keyboard, and shows what it draws. The sound is not part of
// it: `sound.js` goes on when this is closed.
import { EV, BUTTON_SHIFT } from './ui/abi.js'
import { openWindow } from './ui/window.js'
import { semantics } from './ui/host.js'
import { Painter } from './paint.js'
import { Bridge } from './bridge.js'
import { Finger } from './finger.js'

const CURSORS = ['default', 'text', 'grab', 'grabbing', 'not-allowed', 'pointer', 'ew-resize']
// `HOST_KEY_*` of `ui.engine`
const KEYS = {
  Tab: 9, Enter: 13, Escape: 27, Backspace: 127, ArrowUp: 63232, ArrowDown: 63233, ArrowLeft: 63234, ArrowRight: 63235,
  Delete: 63272, Home: 63273, End: 63275, PageUp: 63276, PageDown: 63277,
}
const FIRST_FUNCTION_KEY = 63236
const WHEEL_EASE_MS = 45
const FONTS = ['400', '500', '600', '700'].map(weight => `${weight} 13px Text`).concat('400 13px Code')
// `CAPSULE_ROOM` of `music.screen`
const CAPSULE_H = 80
const TEXT_FIELD = 8

const isArea = node => node instanceof HTMLTextAreaElement
const isTyping = node => node instanceof HTMLInputElement || isArea(node)
const modsOf = e => (e.metaKey ? 1 : 0) | (e.shiftKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.ctrlKey ? 8 : 0)

function codeOf(key) {
  if (KEYS[key]) return KEYS[key]
  if (/^F\d+$/.test(key)) return FIRST_FUNCTION_KEY + Number(key.slice(1)) - 1
  return [...key].length === 1 ? key.toLowerCase().codePointAt(0) : 0
}

function made(name, parent, tag = 'div') {
  const node = document.createElement(tag)
  node.className = name
  parent.append(node)
  return node
}

class Shell {
  constructor(root, ui, signal, { name, visit }) {
    Object.assign(this, { root, ui, signal })
    this.stage = made('player-stage', root)
    this.stage.tabIndex = -1
    const canvas = made('picture', this.stage, 'canvas')
    canvas.setAttribute('aria-hidden', 'true')
    // Over a page of another mini app only what is drawn takes the pointer
    this.hands = made('hands', this.stage)
    const access = made('access', this.stage), overlay = made('access', this.stage)
    access.translate = overlay.translate = false
    this.painter = new Painter(canvas)
    this.painter.onPicture = () => this.show()
    this.bridge = new Bridge(ui.wasm, { name, visit, signal, stepAfter: () => this.step() })
    this.finger = new Finger(this)
    this.frame = null
    this.width = this.height = 0
    this.box = { left: 0, top: 0 }
    this.isPointerLast = false
    this.wheel = 0
    this.asked = 0
    this.timer = 0
    this.isStale = false
    this.sync = semantics(access, overlay, (kind, mods, a, b) => this.step(kind, mods, a, b), (...edit) => {
      const isTaken = this.ui.edit(performance.now(), ...edit)
      this.step()
      return isTaken
    }, () => this.isPointerLast)
    this.listen()
  }

  get isCapsule() { return this.root.dataset.player === 'capsule' }

  // Hands an event to the program, or nothing but the time, and shows the frame that comes of it.
  step(kind = 0, mods = 0, a = 0, b = 0) {
    if (this.ui.dead || this.signal.aborted) return
    const frame = this.ui.step(performance.now(), kind, mods, a, b)
    frame.pointerFocus = this.isPointerLast
    this.frame = frame
    this.sync(frame, kind === EV.down)
    // The focus shows only to who moves it with the keyboard
    this.stage.classList.toggle('is-keyed', !this.isPointerLast)
    this.bridge.carryOutOrders()
    if (this.frame !== frame) return
    this.isStale = true
    this.showPointer()
    this.layHands()
    clearTimeout(this.timer)
    if (frame.wakeup.kind === 'at') this.timer = setTimeout(() => this.step(), Math.min(Math.max(frame.wakeup.deadline - performance.now(), 0), 2 ** 31 - 1))
    this.show()
  }

  show() {
    this.isStale = true
    this.askForFrame()
  }

  askForFrame() { if (!this.asked) this.asked = requestAnimationFrame(now => this.draw(now)) }

  draw(now) {
    this.asked = 0
    if (this.ui.dead || this.signal.aborted) return
    if (this.wheel) this.turnWheel(now)
    if (this.finger.isGliding) this.finger.glide(now)
    if (this.frame.wakeup.kind === 'now') this.step()
    const { painter } = this
    if (this.isStale) {
      // Reading orders can move the program's memory, and the frame with it
      if (this.frame.quads.buffer.byteLength === 0) this.step()
      this.isStale = false
      painter.paint(this.frame, now)
    } else {
      painter.paintMoving(now)
    }
    if (this.wheel || this.finger.isGliding || this.frame.wakeup.kind === 'now' || painter.moving.length) this.askForFrame()
  }

  // A notch of the wheel is a glide, not a jump.
  turnWheel(now) {
    const part = 1 - Math.exp(-Math.min(now - this.wheelAt, 50) / WHEEL_EASE_MS)
    this.wheelAt = now
    const dy = Math.abs(this.wheel) < 1 ? this.wheel : this.wheel * part
    this.wheel = Math.abs(this.wheel) < 1 ? 0 : this.wheel - dy
    this.step(EV.scroll, 0, 0, Math.round(-dy * 16))
  }

  showPointer() {
    const { exports, handle } = this.ui.wasm
    const cursor = CURSORS[exports.pointer_cursor(handle)] ?? 'default'
    if (this.stage.style.cursor !== cursor) this.stage.style.cursor = cursor
  }

  layHands() {
    const { exports, handle } = this.ui.wasm
    const isAll = !this.isCapsule || !!exports.is_open(handle)
    this.stage.classList.toggle('is-all', isAll)
    const rects = isAll ? [] : [[0, this.height - CAPSULE_H, this.width, CAPSULE_H], ...this.frame.controls.map(({ rect }) => rect).filter(([, y, w, h]) => w > 0 && h > 0 && y < this.height - CAPSULE_H)]
    while (this.hands.children.length > rects.length) this.hands.lastChild.remove()
    rects.forEach(([x, y, w, h], i) => {
      const hand = this.hands.children[i] ?? made('', this.hands)
      hand.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`
    })
  }

  // The name of a control without one to read on it.
  showTip([x, y]) {
    let tip = ''
    for (const { rect, value, role } of this.frame.controls) {
      if (role !== TEXT_FIELD && x >= rect[0] && y >= rect[1] && x < rect[0] + rect[2] && y < rect[1] + rect[3]) tip = value
    }
    if (this.ui.wasm.exports.does_show_tip(this.ui.wasm.handle)) tip = ''
    if (this.stage.title !== tip) this.stage.title = tip
  }

  // The capsule's menus reach over the whole height of the page.
  fit() {
    const room = this.root.getBoundingClientRect()
    const width = room.width, height = this.isCapsule ? room.bottom : room.height
    if (!width || !height) return
    this.stage.style.height = `${height}px`
    this.box = this.stage.getBoundingClientRect()
    const scale = Math.min(devicePixelRatio || 1, 3)
    if (width === this.width && height === this.height && scale === this.scale) return
    Object.assign(this, { width, height, scale })
    this.painter.resize(width, height, scale)
    this.step(EV.resize, 0, Math.round(width * 16), Math.round(height * 16))
  }

  placeOf(e) { return [e.clientX - this.box.left, e.clientY - this.box.top] }

  pointAt(kind, [x, y], mods = 0) { this.step(kind, mods, Math.round(x * 16), Math.round(y * 16)) }

  point(kind, e, mods = 0) { this.pointAt(kind, this.placeOf(e), mods | modsOf(e)) }

  // What is typed next goes to the program, unless a field has it.
  takeFocus() {
    const active = document.activeElement
    if (!this.stage.contains(active) || (isTyping(active) && !this.frame.focus)) this.stage.focus({ preventScroll: true })
  }

  listen() {
    const { stage, signal, finger } = this
    const on = (target, name, does, options) => target.addEventListener(name, does, { signal, ...options })
    on(stage, 'pointerdown', e => {
      this.isPointerLast = true
      if (isTyping(e.target)) {
        this.point(EV.down, e)
        this.step(EV.blur)
        return
      }
      e.preventDefault()
      if (this.pointer !== undefined) return
      this.pointer = e.pointerId
      stage.setPointerCapture(e.pointerId)
      if (e.pointerType === 'touch') return finger.down(this.placeOf(e))
      finger.stop()
      this.button = e.button === 2 ? 1 : e.button === 1 ? 2 : 0
      this.point(EV.down, e, this.button << BUTTON_SHIFT)
      this.takeFocus()
    })
    on(stage, 'pointermove', e => {
      if (this.pointer !== undefined && this.pointer !== e.pointerId) return
      if (e.pointerType === 'touch') return finger.move(this.placeOf(e))
      this.point(EV.move, e)
      this.showTip(this.placeOf(e))
    })
    on(stage, 'pointerup', e => {
      if (this.pointer !== e.pointerId) return
      this.pointer = undefined
      if (e.pointerType === 'touch') return finger.up(this.placeOf(e))
      this.point(EV.up, e, this.button << BUTTON_SHIFT)
    })
    const letGo = () => {
      finger.cancel()
      if (this.pointer === undefined) return
      this.pointer = undefined
      this.step(EV.blur)
    }
    on(stage, 'pointercancel', letGo)
    on(stage, 'pointerleave', () => { if (this.pointer === undefined) this.step(EV.move, 0, -16, -16) })
    on(window, 'blur', letGo)
    on(stage, 'contextmenu', e => { if (!isTyping(e.target)) e.preventDefault() })
    on(stage, 'wheel', e => {
      if (isArea(e.target)) return
      const { exports, handle } = this.ui.wasm
      if (e.ctrlKey && !exports.does_wheel_zoom(handle)) return
      e.preventDefault()
      finger.stop()
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        this.step(EV.scroll, modsOf(e), Math.round(-e.deltaX * 16), Math.round(-e.deltaY * 16))
        return
      }
      if (!this.wheel) this.wheelAt = performance.now()
      this.wheel += e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1)
      this.askForFrame()
    }, { passive: false })
    on(window, 'keydown', e => this.pressKey(e))
    // On its own page the player has this chord, which elsewhere opens the search of the whole program
    on(window, 'keydown', e => {
      if (this.isCapsule || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'k' || e.target.closest?.('dialog')) return
      e.preventDefault()
      e.stopPropagation()
      this.pressCode(e, codeOf('k'))
    }, { capture: true })
    const sizes = new ResizeObserver(() => this.fit())
    sizes.observe(this.root)
    on(window, 'resize', () => this.fit())
    const changes = new MutationObserver(all => {
      if (all.some(({ attributeName }) => attributeName === 'lang')) this.bridge.tell({ type: 'language', code: document.documentElement.lang })
      if (all.some(({ attributeName }) => attributeName === 'data-player')) this.change()
    })
    changes.observe(this.root, { attributeFilter: ['data-player'] })
    changes.observe(document.documentElement, { attributeFilter: ['lang'] })
    signal.addEventListener('abort', () => { sizes.disconnect(); changes.disconnect() })
    this.bridge.listenForFiles(() => !this.isCapsule)
  }

  // From the page to the capsule, or back.
  change() {
    this.bridge.tell({ type: 'shown', is_capsule: this.isCapsule })
    this.width = 0
    this.fit()
    if (!this.isCapsule) this.takeFocus()
  }

  pressKey(e) {
    if (e.defaultPrevented || e.isComposing) return
    // A key belongs to what has the focus: beside the player's page stand Ultimate's own buttons
    if (!this.stage.contains(e.target) && (this.isCapsule || e.target !== document.body)) return
    // What is typed belongs to the field; the keys that do something there are Enter and the function keys
    if (isTyping(e.target) && !/^(Enter|F\d+)$/.test(e.key)) return
    if (e.key === 'Enter' && isArea(e.target) && (e.shiftKey || this.ui.wasm.exports.does_enter_break_lines(this.ui.wasm.handle))) return
    // Chords are the browser's and Ultimate's
    if (e.ctrlKey || e.metaKey) return
    const code = codeOf(e.key)
    if (!code || (code >= FIRST_FUNCTION_KEY && !['F2', 'F6'].includes(e.key))) return
    if (e.key === 'Tab') {
      this.isPointerLast = false
      return
    }
    e.preventDefault()
    if (e.repeat && !e.key.startsWith('Arrow') && !e.key.startsWith('Page')) return
    this.pressCode(e, code)
  }

  pressCode(e, code) {
    this.isPointerLast = false
    // `ui.web` moves the focus only within the stage
    if (!this.stage.contains(document.activeElement)) this.stage.focus({ preventScroll: true })
    this.step(EV.key, modsOf(e), code)
  }
}

let program
// The program is fetched once, and started anew each time.
const fetched = () => program ??= fetch(new URL('./player.wasm', import.meta.url)).then(answer => {
  if (!answer.ok) throw Error(`player.wasm: ${answer.status}`)
  return answer.arrayBuffer()
}).catch(error => { program = null; throw error })

function styled() {
  const href = new URL('./player.css', import.meta.url).href
  if (document.querySelector(`link[href="${href}"]`)) return
  return new Promise((done, failed) => {
    const link = document.createElement('link')
    Object.assign(link, { rel: 'stylesheet', href, onload: done, onerror: () => failed(Error('player.css')) })
    document.head.append(link)
  })
}

// Shows the player in `root`, whose `data-player` says `page` or `capsule`. Returns what closes it.
export function mount(root, options) {
  const closing = new AbortController()
  open(root, options, closing.signal).catch(error => {
    console.error(error)
    if (!closing.signal.aborted) made('waits-for', root, 'p').textContent = root.dataset.missing
  })
  return () => closing.abort()
}

async function open(root, options, signal) {
  // The program measures text by the fonts' own numbers, so nothing is drawn before they are here
  const [bytes] = await Promise.all([fetched(), styled(), ...FONTS.map(font => document.fonts.load(font, 'aă…'))])
  if (signal.aborted) return
  const ui = await openWindow(bytes, root.clientWidth || 1, root.clientHeight || 1, matchMedia('(prefers-reduced-motion: reduce)').matches)
  signal.addEventListener('abort', () => ui.close())
  if (signal.aborted) return ui.close()
  const shell = new Shell(root, ui, signal, options)
  shell.bridge.start(shell.isCapsule)
  shell.fit()
  if (!shell.isCapsule) shell.takeFocus()
}
