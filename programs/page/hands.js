// Hands on long lists and on a sound that is cut: see `ui/web/list.blood` and `ui/web/wave.blood`. `event` tells Blood.
const TILE = 148, UNDER_TILE = 45, EDGE = 48, END_LEAST = 0.01
let event, held, isWaiting = false

const scroller = () => document.getElementById('scroll')
const hold = (value, least, most) => Math.min(most, Math.max(least, value))

// What a list needs to know of the room it has, and which part of it is in sight. After every change of the page.
export function look() {
  const wave = document.querySelector('[data-wave]')
  if (wave && !wave.turns) { wave.turns = true; wave.addEventListener('wheel', zoom, { passive: false }) }
  const scroll = scroller(), long = scroll?.querySelector('[data-near]')
  if (!long) return
  const { across, pitch } = lay(long)
  const above = Math.max(0, scroll.getBoundingClientRect().top - long.getBoundingClientRect().top)
  const step = +long.dataset.step, near = Math.floor(Math.floor(above / pitch) * across / step) * step
  if (near === long.near) return
  long.near = near
  event(long, 'near', `${near}`)
}

function lay(long) {
  if (!long.classList.contains('grid')) {
    // The same element may have been tiles before.
    for (const name of ['--across', '--pitch']) long.style.removeProperty(name)
    return { across: 1, pitch: long.querySelector('.row')?.offsetHeight || 48 }
  }
  const across = Math.max(2, Math.floor(long.clientWidth / TILE)), pitch = Math.round(long.clientWidth / across) + UNDER_TILE
  if (long.style.getPropertyValue('--across') !== `${across}`) long.style.setProperty('--across', across)
  if (long.style.getPropertyValue('--pitch') !== `${pitch}px`) long.style.setProperty('--pitch', `${pitch}px`)
  return { across, pitch }
}

function later() {
  if (isWaiting) return
  isWaiting = true
  requestAnimationFrame(() => { isWaiting = false; look() })
}

// A row in the hand.

function carry(e) {
  const { long, count, pitch } = held, scroll = scroller(), room = scroll.getBoundingClientRect()
  if (e.clientY < room.top + EDGE) scroll.scrollTop -= 12
  else if (e.clientY > room.bottom - EDGE) scroll.scrollTop += 12
  held.to = hold(Math.round((e.clientY - long.getBoundingClientRect().top) / pitch), 0, count)
  long.style.setProperty('--landing', `${held.to * pitch}px`)
  long.toggleAttribute('data-lands', held.to !== held.at && held.to !== held.at + 1)
}

function layDown(isDone) {
  const { long, at, to } = held
  long.removeAttribute('data-lands')
  if (isDone && to !== undefined) event(long, 'moves', `${at} ${to}`)
}

// A part of a sound in the hand.

const told = sound => ({ from: +sound.dataset.from, to: +sound.dataset.to, seconds: +sound.dataset.seconds, least: +sound.dataset.least })

function moment(sound, x) {
  const { from, to, seconds } = told(sound), box = sound.getBoundingClientRect()
  return hold(from + (x - box.left) / box.width * (to - from), 0, seconds)
}

function pull(e) {
  const { sound, part, end, grabbed } = held, { from, to, seconds, least } = told(sound), at = moment(sound, e.clientX)
  let start = +part.dataset.start, stop = +part.dataset.stop
  if (end === 'start') start = hold(at, 0, stop - least)
  else if (end === 'stop') stop = hold(at, start + least, seconds)
  else { const by = hold(at - grabbed, -start, seconds - stop); start += by; stop += by }
  Object.assign(held, { start, stop, isMoved: held.isMoved || Math.abs(start - part.dataset.start) + Math.abs(stop - part.dataset.stop) > END_LEAST })
  part.style.left = `${(start - from) / (to - from) * 100}%`
  part.style.width = `${(stop - start) / (to - from) * 100}%`
}

function letGo(isDone) {
  const { part, start, stop, isMoved } = held
  if (isDone && isMoved) event(part, 'cut', `${start.toFixed(2)} ${stop.toFixed(2)}`)
}

function zoom(e) {
  if (!e.ctrlKey) return
  e.preventDefault()
  event(e.currentTarget, 'zoom', `${moment(e.currentTarget, e.clientX)} ${Math.exp(e.deltaY * 0.004)}`)
}

function down(e) {
  if (e.button) return
  const grip = e.target.closest?.('[data-grip]'), part = e.target.closest?.('[data-cut]')
  if (grip) {
    const long = grip.closest('[data-moves]')
    held = { long, at: +grip.dataset.grip, count: +long.firstElementChild.style.getPropertyValue('--count'), pitch: lay(long).pitch, move: carry, done: layDown }
  } else if (part) {
    const sound = part.closest('[data-wave]')
    held = { sound, part, end: e.target.dataset.end, grabbed: moment(sound, e.clientX), move: pull, done: letGo }
  } else return
  e.preventDefault()
  held.pointer = e.pointerId
}

function up(e, isDone) {
  if (held?.pointer !== e.pointerId) return
  held.done(isDone)
  held = null
}

// A key of the page presses its hidden button, unless somebody types or a layer lies over the page.
export function shortcut(e) {
  if (e.altKey || e.metaKey || e.target.closest?.('input:not([type=range]), textarea, [contenteditable], dialog, [popover]') || document.querySelector('dialog[open], :popover-open')) return false
  if (e.target.matches?.('input') && e.key.startsWith('Arrow')) return false
  const name = `${e.ctrlKey ? 'Ctrl ' : ''}${e.shiftKey ? 'Shift ' : ''}${e.key.length === 1 ? e.key.toLowerCase() : e.key}`
  const button = [...document.querySelectorAll('[data-shortcut]')].find(one => one.dataset.shortcut === name)
  if (!button) return false
  e.preventDefault()
  button.click()
  return true
}

export function start(tell) {
  event = tell
  addEventListener('scroll', e => { if (e.target.id === 'scroll') later() }, true)
  addEventListener('resize', later)
  addEventListener('pointerdown', down)
  addEventListener('pointermove', e => { if (held?.pointer === e.pointerId) held.move(e) })
  addEventListener('pointerup', e => up(e, true))
  addEventListener('pointercancel', e => up(e, false))
  addEventListener('click', e => {
    const sound = e.target.closest?.('[data-wave]')
    if (sound && !e.target.closest('[data-press], [data-end]')) event(sound, 'wave', moment(sound, e.clientX).toFixed(2))
  })
}
