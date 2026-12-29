// The hands of the page. What it shows and what a press means is decided in Blood, in `ui/web`; this does what the answer
// says, see `web.Site.answer` and `dom.Tree.change`, and tells what the person does.
import * as note from './note.js'
import * as hands from './hands.js'

const SVG = 'http://www.w3.org/2000/svg'
const nodes = new Map([[0, document.body]])
const encoder = new TextEncoder(), decoder = new TextDecoder()
const scrolled = new Map(), games = new Map()
let studio
let blood, page, socket, wait = 0, visiting = false, asleep = 0

// Texts and bytes go as their place in Blood's memory and their length.
function call(name, ...args) {
  const held = []
  const plain = args.flatMap(arg => {
    const bytes = typeof arg === 'string' ? encoder.encode(arg) : arg
    if (!(bytes instanceof Uint8Array)) return [arg]
    const at = blood.blood_alloc(bytes.length, 16) >>> 0
    new Uint8Array(blood.memory.buffer, at, bytes.length).set(bytes)
    held.push([at, bytes.length])
    return [at, bytes.length]
  })
  const result = blood[name](...plain)
  for (const [at, length] of held) blood.blood_free(at, length)
  return result
}

function answer(length) {
  const at = blood.blood_alloc(length, 16) >>> 0
  blood.page_answer(page, at, length)
  const bytes = new Uint8Array(blood.memory.buffer, at, length).slice()
  blood.blood_free(at, length)
  return bytes
}

function tell(name, ...args) {
  const length = call(name, page, ...args) >>> 0
  if (length) obey(JSON.parse(decoder.decode(answer(length))))
  while (socket?.readyState === 1) {
    const frame = call('page_frame', page, performance.now()) >>> 0
    if (!frame) return
    const bytes = answer(frame & 0x7fffffff)
    socket.send(frame >>> 31 ? bytes : decoder.decode(bytes))
  }
}

function obey(orders) {
  const from = location.pathname
  if (orders.go && orders.go !== from) scrolled.set(from, document.getElementById('scroll')?.scrollTop ?? 0)
  const layers = []
  for (const [kind, id, a, b] of orders.steps) {
    const node = nodes.get(id)
    if (kind === 0) {
      const made = make(b, node)
      node.insertBefore(made, nodes.get(a || -1) ?? null)
      layers.push(made)
    } else if (kind === 1) remove(node, id)
    else if (kind === 2) set(node, a, b)
    else if (kind === 3) node.textContent = a
    else nodes.get(a).insertBefore(node, nodes.get(b || -1) ?? null)
  }
  for (const made of layers) {
    const root = made.querySelector?.('[data-game]')
    if (root) open(root)
    const lamps = made.querySelector?.('[data-studio]')
    if (lamps) light(lamps)
    if (made.localName === 'dialog') made.showModal()
    else if (made.popover) made.showPopover()
  }
  document.querySelector('[role=option][aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  if (orders.title !== document.title) document.title = orders.title
  if (orders.go && orders.go !== from) {
    if (!visiting) history.pushState(null, '', orders.go)
    document.getElementById('title')?.focus({ preventScroll: true })
    if (visiting) document.getElementById('scroll').scrollTop = scrolled.get(orders.go) ?? 0
  }
  hands.look()
  for (const [key, value] of orders.keep) keep(`note:${key}`, value)
  note.follow(orders.note, orders.half)
  if (orders.studio) studio?.follow(orders)
  if (orders.focus === 'note') note.focus()
  else if (orders.focus === 'none') document.activeElement?.blur()
  else if (orders.focus) { const field = document.getElementById(orders.focus); field?.focus(); field?.select?.() }
  if (orders.copy) copy(orders.copy)
  if (orders.open) window.open(orders.open, '_blank', 'noopener,noreferrer')
  if (orders.file) take(orders.file)
  if (orders.pair) pair(orders.pair)
  if (orders.notify !== null) notify(orders.notify)
  if (orders.sound) play()
  if (orders.choose) send(orders.choose)
  wait = orders.wait
  if (orders.dress) wear(orders.dress)
  if (orders.language !== document.documentElement.lang) document.documentElement.lang = localStorage.language = orders.language
  // A page that is still another version right after that is what the computer has.
  if (orders.reload && Date.now() - (sessionStorage.reloaded ?? 0) > 60_000) { sessionStorage.reloaded = Date.now(); location.reload() }
}

// While this browser plays the music, `sound.js` has a connection of its own.
async function play() { (await import('./sound.js')).start(browser(), is => tell('page_sounds', is)) }

// Sends the files that were dropped, or that the person is asked for.
async function send(sending, dropped) { (await import('./files.js')).send(sending, dropped, (left, action, trouble) => tell('page_sends', left, action, trouble)) }

const browser = () => `${navigator.userAgentData?.platform || 'Browser'} · ${navigator.userAgentData?.brands?.at(-1)?.brand || 'web'}`

// `dress.js` puts it on again before anything is drawn the next time.
function wear(dress) {
  document.documentElement.style.cssText = localStorage.dress = dress
  document.querySelector('[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--ground')
}

// Text that is not on the computer yet stays in this browser.
function keep(key, value) {
  try { if (value) localStorage[key] = value; else delete localStorage[key] } catch { /* No room: the note is still open. */ }
}

// Keeps a file of the computer in this browser's downloads, or prints it when it has no name.
async function take({ from, name }) {
  const answer = await fetch(from).catch(() => null)
  if (!answer?.ok) return tell('page_untaken', answer ? await answer.text() : '')
  if (name) {
    const made = document.createElement('a')
    made.href = URL.createObjectURL(await answer.blob())
    made.download = name
    made.click()
    return setTimeout(() => URL.revokeObjectURL(made.href), 60_000)
  }
  document.getElementById('printed')?.remove()
  const frame = document.createElement('iframe')
  frame.id = 'printed'
  frame.onload = () => frame.contentWindow.print()
  frame.src = from
  document.body.append(frame)
}

function copy(text) {
  if (note.clipboard) return note.clipboard.setData('text/plain', text)
  if (navigator.clipboard) return navigator.clipboard.writeText(text)
  // A page without a certificate has no other way.
  addEventListener('copy', e => { e.preventDefault(); e.stopPropagation(); e.clipboardData.setData('text/plain', text) }, { once: true, capture: true })
  document.execCommand('copy')
}

function make([id, tag, attributes, inside], parent) {
  const made = tag === 'svg' || parent.namespaceURI === SVG ? document.createElementNS(SVG, tag) : document.createElement(tag)
  nodes.set(id, made)
  made.blood = id
  for (const name in attributes) set(made, name, attributes[name])
  if (typeof inside === 'string') made.textContent = inside
  else for (const one of inside) made.append(make(one, made))
  return made
}

function set(node, name, value) {
  if (name === 'value') { if (node.value !== value) node.value = value ?? '' }
  else if (value === null) node.removeAttribute(name)
  else node.setAttribute(name, value)
}

function remove(node, id) {
  // Closed first, so that the focus goes back to where it was.
  if (node.localName === 'dialog') node.close()
  else if (node.popover) node.hidePopover()
  for (const one of node.querySelectorAll('*')) { nodes.delete(one.blood); shut(one); if ('studio' in one.dataset) { studio?.close(); studio = null } }
  nodes.delete(id)
  node.remove()
}

// A game is loaded when its page opens and gives everything back when it closes.

function open(root) { games.set(root, import(`/games/${root.dataset.game}/game.js`).then(game => game.mount(root))) }

async function shut(root) {
  const game = games.get(root)
  games.delete(root);
  (await game)?.close()
}

// So is Lumen, `apps/lumen/web`. `last`: what it has to show once it is there.
async function light(root) {
  const mine = studio = { last: null, follow(orders) { this.last = orders }, close() {} }
  const lumen = await import('/studio/lumen/lumen.js').catch(() => null)
  if (studio !== mine) return
  if (!lumen) {
    const says = document.createElement('p')
    says.className = 'waits-for'
    says.setAttribute('role', 'status')
    says.textContent = root.dataset.missing
    return root.querySelector('[data-stage]').append(says)
  }
  const room = lumen.mount(root, deed => tell('page_touch', deed, Date.now()), (purpose, jpeg) => tell('page_captured', purpose, jpeg))
  studio = {
    root, close: room.close,
    follow(orders) {
      room.show(orders.studio)
      for (const one of orders.capture) room.capture(one)
      if (orders.export) room.export(orders.export)
    },
  }
  if (mine.last) studio.follow(mine.last)
}

// What the person does. `data-…` holds the number that `tell` hands back.

const numbered = (event, name) => event.target.closest?.(`[data-${name}]`)
const event = (node, name, value = '') => tell('page_event', +node.dataset[name], value)

addEventListener('click', e => {
  const node = numbered(e, 'press')
  if (!node || (node.localName === 'a' && (e.ctrlKey || e.metaKey || e.shiftKey))) return
  e.preventDefault()
  event(node, 'press')
  if (node.dataset.hold) document.getElementById(node.dataset.hold)?.focus()
})
// A small picture that did not arrive is only its ground.
addEventListener('error', e => { if (e.target.matches?.('.thumb img, .cover img')) e.target.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=' }, true)
// A press in a list keeps the focus in the field it belongs to.
addEventListener('pointerdown', e => { if (numbered(e, 'hold')) e.preventDefault() })
addEventListener('mousedown', e => { if (numbered(e, 'hold')) e.preventDefault() })
addEventListener('input', e => { if (numbered(e, 'type')) event(e.target, 'type', e.target.value) })
addEventListener('change', e => { if (numbered(e, 'rest')) event(e.target, 'rest', e.target.value) })
addEventListener('focusout', e => { if (numbered(e, 'leave') && e.target.isConnected) event(e.target, 'leave') })
addEventListener('contextmenu', e => {
  const node = numbered(e, 'menu')
  if (node && !getSelection().toString()) { e.preventDefault(); event(node, 'menu') }
})
// These two do not bubble. A layer that Blood took away is gone from the page and says nothing.
addEventListener('close', e => { if (e.target.isConnected && e.target.dataset?.close) event(e.target, 'close') }, true)
addEventListener('toggle', e => { if (e.newState === 'closed' && e.target.isConnected && e.target.dataset?.close) event(e.target, 'close') }, true)

addEventListener('dragover', e => { if (!e.defaultPrevented && e.dataTransfer.types.includes('Files') && e.target.closest?.('[data-drops]')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } })
addEventListener('drop', e => {
  const page = !e.defaultPrevented && e.dataTransfer.files.length && e.target.closest?.('[data-drops]')
  if (page) { e.preventDefault(); send(JSON.parse(page.dataset.drops), [...e.dataTransfer.files]) }
})

addEventListener('keydown', e => {
  if (e.isComposing) return
  const node = numbered(e, 'key')
  if (node?.dataset.keys.split(' ').includes(e.key)) { e.preventDefault(); return event(node, 'key', e.shiftKey && e.key === 'Enter' ? 'Shift Enter' : e.key) }
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'Backslash') { e.preventDefault(); return document.getElementById('slim')?.click() }
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); return document.getElementById('find')?.click() }
  if (e.altKey && e.key >= '1' && e.key <= '9') {
    const place = document.querySelectorAll('.places .branch .place')[+e.key + 1]
    if (place) { e.preventDefault(); return place.click() }
  }
  if (hands.shortcut(e)) return
  // Menus and groups of choices are one stop for Tab, and arrows go round in them.
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
  const group = step && e.target.closest?.('[role=menu],[role=radiogroup]')
  if (!group) return
  e.preventDefault()
  const all = [...group.querySelectorAll('button')], next = all.at((all.indexOf(e.target) + step + all.length) % all.length)
  next.focus()
  if (group.getAttribute('role') === 'radiogroup') next.click()
})

addEventListener('popstate', () => {
  visiting = true
  tell('page_visit', location.pathname)
  visiting = false
})

// The program at the other end.

function connect() {
  if (document.hidden || socket?.readyState <= 1) return
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/socket`)
  socket.binaryType = 'arraybuffer'
  socket.onopen = () => call('page_connected', page)
  socket.onmessage = e => tell('page_hear', typeof e.data === 'string' ? e.data : new Uint8Array(e.data), typeof e.data !== 'string', performance.now())
  socket.onclose = () => {
    tell('page_closed')
    if (!document.hidden && wait >= 0) setTimeout(connect, wait)
  }
}

async function pair(code) {
  const answer = await fetch('/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, name: browser() }) }).catch(() => null)
  const wrong = !answer ? 'The computer does not answer. Try again.' : answer.ok ? '' : (await answer.json().catch(() => ({}))).message || 'This code is not right.'
  tell('page_paired', wrong)
  if (!wrong) connect()
}

// Notifications while no page is in sight. `tell` hears how it stands, see `page_push`.

async function push() {
  if (location.hostname === 'localhost') return tell('page_push', 'here', '')
  if (!isSecureContext) return tell('page_push', 'insecure', '')
  if (!('PushManager' in globalThis)) return tell('page_push', 'missing', '')
  if (Notification.permission === 'denied') return tell('page_push', 'blocked', '')
  const worker = await navigator.serviceWorker.register('/worker.js')
  tell('page_push', await worker.pushManager.getSubscription() ? 'on' : 'off', '')
}

// Begins to take what is sent with this key; "" ends it.
async function notify(key) {
  const worker = await navigator.serviceWorker.ready
  await (await worker.pushManager.getSubscription())?.unsubscribe()
  if (!key) return push()
  try {
    const { endpoint: address, keys: { p256dh, auth } } = (await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })).toJSON()
    tell('page_push', 'on', JSON.stringify({ address, key: p256dh, auth }))
  } catch { push() }
}

const program = await WebAssembly.instantiateStreaming(fetch(document.getElementById('program').href), {})
blood = program.instance.exports
blood.__wasm_call_ctors?.()
page = call('page_open', Date.now(), -new Date().getTimezoneOffset(), location.pathname, localStorage.language ?? 'en', navigator.language, JSON.stringify(Object.entries(localStorage).filter(([key]) => key.startsWith('note:')).map(([key, value]) => [key.slice(5), value])))
hands.start(event)
note.start(deed => deed ? tell('page_note', deed, Date.now()) : tell('page_tick', Date.now()))
const phone = matchMedia('(max-width: 640.9px)')
phone.onchange = () => tell('page_sized', phone.matches)
const dark = matchMedia('(prefers-color-scheme: dark)')
dark.onchange = () => tell('page_darkens', dark.matches)
tell('page_darkens', dark.matches)
tell('page_sized', phone.matches)
tell('page_tick', Date.now())
connect()
push()
navigator.serviceWorker?.addEventListener('message', e => { visiting = false; tell('page_visit', e.data) })
setInterval(() => { if (!document.hidden) tell('page_tick', Date.now()) }, 1000)
// A page that nobody sees costs the computer nothing after a while. Alarms still come, as notifications.
addEventListener('visibilitychange', () => {
  clearTimeout(asleep)
  if (document.hidden) note.leave()
  if (document.hidden) asleep = setTimeout(() => socket?.close(), 60_000)
  else connect()
})
// A page that the browser keeps for the way back, or freezes, would hold its connection open for nothing.
addEventListener('pagehide', () => { note.leave(); socket?.close(); for (const root of games.keys()) shut(root) })
document.addEventListener('freeze', () => socket?.close())
addEventListener('pageshow', e => { if (e.persisted) { connect(); document.querySelectorAll('[data-game]').forEach(open) } })
