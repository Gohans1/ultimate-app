// The hands of the page. What it shows and what a press means is decided in Blood, in `ui/web`; this does what the answer
// says, see `web.Site.answer` and `dom.Tree.change`, and tells what the person does.
const SVG = 'http://www.w3.org/2000/svg'
const nodes = new Map([[0, document.body]])
const encoder = new TextEncoder(), decoder = new TextDecoder()
const scrolled = new Map()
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
  if (orders.copy) navigator.clipboard.writeText(orders.copy)
  if (orders.pair) pair(orders.pair)
  wait = orders.wait
  // Once: a page that is still another version after that is what the computer has.
  if (orders.reload && sessionStorage.reloaded !== '1') { sessionStorage.reloaded = '1'; location.reload() }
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
  for (const one of node.querySelectorAll('*')) nodes.delete(one.blood)
  nodes.delete(id)
  node.remove()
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

addEventListener('keydown', e => {
  if (e.isComposing) return
  const node = numbered(e, 'key')
  if (node?.dataset.keys.split(' ').includes(e.key)) { e.preventDefault(); return event(node, 'key', e.key) }
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); return document.getElementById('find')?.click() }
  if (e.altKey && e.key >= '1' && e.key <= '9') {
    const place = document.querySelectorAll('.places .branch .place')[+e.key + 1]
    if (place) { e.preventDefault(); return place.click() }
  }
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
  const name = `${navigator.userAgentData?.platform || 'Browser'} · ${navigator.userAgentData?.brands?.at(-1)?.brand || 'web'}`
  const answer = await fetch('/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, name }) }).catch(() => null)
  const wrong = !answer ? 'The computer does not answer. Try again.' : answer.ok ? '' : (await answer.json().catch(() => ({}))).message || 'This code is not right.'
  tell('page_paired', wrong)
  if (!wrong) connect()
}

const program = await WebAssembly.instantiateStreaming(fetch(document.getElementById('program').href), {})
blood = program.instance.exports
blood.__wasm_call_ctors?.()
page = call('page_open', Date.now(), -new Date().getTimezoneOffset(), location.pathname)
tell('page_tick', Date.now())
connect()
setInterval(() => { if (!document.hidden) tell('page_tick', Date.now()) }, 1000)
// A page that nobody sees costs the computer nothing after a while. Alarms still come, as notifications.
addEventListener('visibilitychange', () => {
  clearTimeout(asleep)
  if (document.hidden) asleep = setTimeout(() => socket?.close(), 60_000)
  else { tell('page_tick', Date.now()); connect() }
})
