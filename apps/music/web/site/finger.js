// A finger on the canvas, which the browser itself neither scrolls nor holds: along a list it scrolls and glides on, across it moves a
// slider, held it opens the menu of a row, and held and then moved it drags the row.
import { EV, BUTTON_SHIFT } from './ui/abi.js'

const SLOP = 8
const HOLD_MS = 250
const MENU_MS = 500
// How long a glide takes to lose most of its speed, as on a phone
const GLIDE_MS = 325
const SLOWEST = 0.02
const RIGHT = 1 << BUTTON_SHIFT

export class Finger {
  // Phases: none, resting, scrolling, holding (the program has the finger), done.
  constructor(shell) {
    this.shell = shell
    this.phase = 'none'
    this.speed = 0
    this.isGliding = false
  }

  down(at) {
    // A touch that stops a glide presses nothing
    const wasGliding = this.isGliding
    this.stop()
    this.from = this.last = at
    this.lastAt = this.downAt = performance.now()
    this.phase = wasGliding ? 'scrolling' : 'resting'
    if (wasGliding) return
    this.shell.pointAt(EV.move, at)
    this.menu = setTimeout(() => {
      this.phase = 'done'
      this.shell.pointAt(EV.down, at, RIGHT)
      this.shell.pointAt(EV.up, at, RIGHT)
    }, MENU_MS)
  }

  move(at) {
    if (this.phase === 'resting') {
      const dx = Math.abs(at[0] - this.from[0]), dy = Math.abs(at[1] - this.from[1])
      if (Math.max(dx, dy) < SLOP) return
      clearTimeout(this.menu)
      if (dx > dy || performance.now() - this.downAt >= HOLD_MS) {
        this.phase = 'holding'
        this.shell.pointAt(EV.down, this.from)
      } else {
        this.phase = 'scrolling'
      }
    }
    if (this.phase === 'holding') this.shell.pointAt(EV.move, at)
    if (this.phase === 'scrolling') this.scroll(at)
  }

  scroll(at) {
    const now = performance.now(), dy = at[1] - this.last[1]
    this.speed = 0.8 * dy / Math.max(now - this.lastAt, 1) + 0.2 * this.speed
    this.last = at
    this.lastAt = now
    if (dy) this.shell.step(EV.scroll, 0, 0, Math.round(dy * 16))
  }

  up(at) {
    const { phase, shell } = this
    clearTimeout(this.menu)
    this.phase = 'none'
    if (phase === 'resting') {
      shell.pointAt(EV.down, this.from)
      shell.pointAt(EV.up, this.from)
      shell.takeFocus()
    }
    if (phase === 'holding') shell.pointAt(EV.up, at)
    if (phase === 'scrolling' && performance.now() - this.lastAt < 60 && Math.abs(this.speed) > SLOWEST) {
      this.isGliding = true
      this.glideAt = performance.now()
      shell.askForFrame()
      return
    }
    // Nothing stays lit where no finger is
    if (phase !== 'done') shell.step(EV.move, 0, -16, -16)
  }

  glide(now) {
    const ms = Math.min(Math.max(now - this.glideAt, 0), 50)
    this.glideAt = now
    const dy = this.speed * ms
    this.speed *= Math.exp(-ms / GLIDE_MS)
    if (Math.abs(this.speed) < SLOWEST) this.stop()
    this.shell.step(EV.scroll, 0, 0, Math.round(dy * 16))
    if (!this.isGliding) this.shell.step(EV.move, 0, -16, -16)
  }

  stop() {
    this.isGliding = false
    this.speed = 0
  }

  cancel() {
    clearTimeout(this.menu)
    this.phase = 'none'
    this.stop()
  }
}
