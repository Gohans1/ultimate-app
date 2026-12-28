// The open note: a page that can be typed into, kept as `ui/paper` says. No key changes the text here. Each goes to Blood, which
// answers with the lines that are different now. Only while an input method puts a word together does the browser type
// itself, and the line is made anew when the word is done. For the orders see `paper.Paper.take_orders`.

let say
// `main` is what is written in. Beside it `half` shows how a split note reads. `lines` is what each is to show. Until `led` a
// scroll is not the person's.
const main = { host: null, scroller: null, lines: [], led: 0 }, half = { ...main }
let known = '', caret = null, composing = false, seeing = 0, waiting = 0, glow = null, wasWriting = false, slash = 0, dragging = false, isTouch = false, isFollowed = false, isSplit = false

const plain = { what: '', a: 0, b: 0, c: 0, d: 0, words: '', half: false }
const deed = (what, more) => say(JSON.stringify({ ...plain, what, ...more }))

// `tell` hands a deed over and does what the answer says.
export function start(tell) { say = tell }

export function follow(orders, beside) {
  const isMet = meet(main, '[data-note]', orders), isMetToo = meet(half, '[data-half]', beside)
  if (!isMet) deed('again')
  if (!isMetToo || (!isMet && half.host)) deed('again', { half: true })
  if (!isMet || !isMetToo) return
  if (half.host && beside) {
    take(half, beside)
    lay(half)
    lead(half, beside)
  }
  if (!orders || !main.host) return
  slash = orders.slash
  isSplit = orders.split
  showTab()
  caret = orders.caret ?? caret
  take(main, orders)
  if (!composing) {
    const isNew = lay(main)
    if (orders.glow) glow = orders.glow
    if (isNew || orders.glow) shine()
    if (orders.caret && document.activeElement === main.host && !isLocked()) put(orders.caret)
    lead(main, orders)
  }
  float()
  clearInterval(seeing)
  if (orders.see) seeing = setInterval(see, 200)
  clearTimeout(waiting)
  if (orders.wait >= 0) waiting = setTimeout(() => say(null), orders.wait)
}

const isLocked = () => main.host.contentEditable !== 'true'

// False when the page is another one than Blood takes it for, and it is asked for all of it.
function meet(one, name, orders) {
  const now = document.querySelector(name)
  if (now === one.host) return true
  Object.assign(one, { host: now, scroller: now?.closest('.text-of-note'), lines: [], led: 0 })
  if (one === main) open()
  if (now) listen(one)
  return !now || orders?.lines[0]?.slice(0, 2).join() === '0,0'
}

function take(one, orders) { for (const [from, gone, added] of orders.lines) one.lines.splice(from, gone, ...added) }

function lead(one, orders) {
  if (orders.read) read(one, ...orders.read)
  if (orders.show) show(one, orders.show)
}

// What both halves do.
function listen(one) {
  const { host, scroller } = one, is = { half: one === half }
  const place = made => ({ ...is, a: [...host.children].indexOf(made.closest('.l')) })
  let reading = false
  const scrolled = () => {
    reading = false
    if (!host.children.length || !scroller.isConnected) return
    const [first, , top] = onScreen(one), box = host.children[first].getBoundingClientRect()
    deed('read', { ...is, a: first, b: Math.round(Math.min(1, Math.max(0, (top - box.top) / Math.max(1, box.height))) * 1000), c: scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1 ? 1 : 0 })
  }
  scroller.addEventListener('scroll', () => {
    if (one === main) float()
    if (performance.now() < one.led || reading) return
    reading = true
    // The other half follows at once.
    if (isSplit) requestAnimationFrame(scrolled); else setTimeout(scrolled, 150)
  }, { passive: true })
  host.addEventListener('error', e => {
    e.target.closest?.('.shown')?.classList.add('broken')
    if (!e.target.closest?.('.diagram')) return
    tellWhy(e.target)
    for (let line = lineOf(e.target); line?.classList.contains('drawn'); line = line.previousElementSibling) line.classList.remove('drawn')
  }, true)
  host.addEventListener('load', e => {
    const old = e.target.closest?.('.renewed')
    if (old && e.target === old.children[1]) { old.firstChild.remove(); old.classList.remove('renewed') }
  }, true)
  host.addEventListener('click', e => {
    const box = e.target.closest('.box')
    if (box) return deed('tick', place(box))
    const away = e.target.closest('.away')
    if (away) return deed('fetch', { ...place(away), b: away.from })
    if (e.target.matches('.shown img, .diagram img')) return zoom(e.target)
    if (e.target.closest('.folds')) return deed('fold')
    const name = e.target.closest('.lang')
    if (name) return deed('language', place(name))
    const code = e.target.closest('.take')
    if (code) {
      deed('take', place(code))
      code.classList.add('done')
      return setTimeout(() => code.classList.remove('done'), 1500)
    }
    if (isFollowed || !e.target.closest('.link')) return
    // While somebody writes on a phone, a tap on a link only puts the caret there.
    const isRead = one === half || isLocked(), isTap = e.pointerType === 'touch' && !wasWriting
    if (!(e.ctrlKey || e.metaKey || isTap || (isRead && getSelection().isCollapsed))) return
    const at = document.caretPositionFromPoint(e.clientX, e.clientY)
    const where = at && host.contains(at.offsetNode) && placeOf(at.offsetNode, at.offset)
    if (isTap) host.blur()
    if (where) deed('follow', { ...is, a: where[0], b: where[1] })
  })
}

function open() {
  const { host } = main
  known = ''
  caret = null
  composing = false
  glow = null
  clearInterval(seeing)
  clearTimeout(waiting)
  if (!host) return
  host.addEventListener('beforeinput', before)
  host.addEventListener('compositionstart', () => { composing = true })
  host.addEventListener('compositionend', e => {
    deed('compose', { words: e.data })
    composing = false
    // What the browser typed is not ours: the line is made anew.
    for (const one of lineOf(getSelection().focusNode) ? [lineOf(getSelection().focusNode)] : host.children) one.spec = null
    deed('composed')
  })
  host.addEventListener('pointerdown', e => { wasWriting = document.activeElement === host; isTouch = e.pointerType === 'touch'; dragging = e.pointerType === 'mouse'; isFollowed = false })
  host.addEventListener('mousedown', e => { if (e.target.closest('.shown img, .away, .diagram, .folds')) e.preventDefault(); else come(e) })
  host.addEventListener('keydown', key)
  host.addEventListener('copy', e => { if (isLocked()) return; e.preventDefault(); clip(e, 'copy') })
  host.addEventListener('cut', e => { e.preventDefault(); clip(e, 'cut') })
  host.addEventListener('focus', () => { deed('focus', { a: 1 }) })
  host.addEventListener('blur', () => { if (host?.isConnected) deed('focus') })
}

// Building

// Makes the page show the lines. What did not change stays as it is.
function lay({ host, lines }) {
  const shown = host.children
  let first = 0, end = shown.length, last = lines.length
  while (first < end && first < last && shown[first].spec === lines[first]) first++
  while (end > first && last > first && shown[end - 1].spec === lines[last - 1]) { end--; last-- }
  if (first === end && first === last) return false
  // A picture that is there is not loaded again.
  spare = new Map()
  const drawn = []
  for (let i = first; i < end; i++) {
    for (const one of shown[i].querySelectorAll('.shown, .diagram')) if (one.firstChild.naturalWidth) spare.set(one.firstChild.src, one.firstChild)
    const old = shown[i].querySelector('.diagram > img')
    if (old?.naturalWidth) drawn.push(old)
  }
  const next = document.createDocumentFragment()
  for (let i = first; i < last; i++) {
    const made = grow(lines[i])
    made.spec = lines[i]
    next.append(made)
  }
  // While its source is typed a diagram stays as it was until the next one is there.
  if (drawn.length === 1) for (const one of next.querySelectorAll('.diagram')) if (one.firstChild !== drawn[0] && !one.firstChild.naturalWidth) {
    one.prepend(drawn[0])
    one.classList.add('renewed')
  }
  const behind = shown[end] ?? null
  for (let i = end - 1; i >= first; i--) shown[i].remove()
  host.insertBefore(next, behind)
  spare = null
  return true
}

async function tellWhy(picture) {
  const words = picture.closest('.diagram').querySelector('figcaption')
  const answer = await fetch(picture.src).catch(() => null)
  if (answer && !answer.ok) words.textContent = `${words.dataset.failed} ${await answer.text()}`
}

// Larger than in the text, until the next press.
function zoom(picture) {
  const shown = document.createElement('dialog'), large = document.createElement('img')
  shown.className = 'zoom'
  large.src = picture.src
  large.alt = picture.alt
  shown.append(large)
  shown.addEventListener('click', () => shown.close())
  shown.addEventListener('close', () => shown.remove())
  document.body.append(shown)
  shown.showModal()
}

let spare = null
function grow([tag, attributes, inside, from, to, isWhole]) {
  const old = spare && tag === 'img' && spare.get(new URL(attributes.src, location).href)
  if (old) {
    spare.delete(old.src)
    return old
  }
  const made = document.createElement(tag)
  for (const name in attributes) made.setAttribute(name, attributes[name])
  if (typeof inside === 'string') { if (inside) made.textContent = inside } else made.append(...inside.map(grow))
  if (from !== undefined) Object.assign(made, { from, to, isWhole })
  return made
}

// Places. In Blood a place is a line and how many units behind its start; here it is a node and an offset.

const lineOf = node => (node?.closest ? node : node?.parentNode)?.closest('.l') ?? null

function placeOf(node, offset) {
  if (node.matches?.('.paper')) {
    const host = node, line = host.children[Math.min(offset, host.children.length - 1)]
    const fields = line.querySelectorAll('.field')
    return [[...host.children].indexOf(line), offset < host.children.length ? fields[0].from : [...fields].at(-1).to]
  }
  const line = lineOf(node)
  if (!line) return null
  const at = [...line.parentNode.children].indexOf(line)
  // Inside something that is one place, all is its start or its end.
  let whole = node
  while (whole !== line && !whole.isWhole) whole = whole.parentNode
  if (whole !== line) return [at, offset > 0 ? whole.to : whole.from]
  if (node.nodeType === 3) {
    const leaf = node.parentNode
    if (leaf.from === undefined) return [at, line.querySelector('.field').from]
    return [at, node.length === leaf.to - leaf.from ? leaf.from + offset : offset > 0 ? leaf.to : leaf.from]
  }
  for (let i = offset; i < node.childNodes.length; i++) { const next = node.childNodes[i]; if (next.from !== undefined) return [at, next.from] }
  for (let i = Math.min(offset, node.childNodes.length) - 1; i >= 0; i--) { const one = node.childNodes[i]; if (one.from !== undefined) return [at, one.to] }
  return [at, node.from ?? line.querySelector('.field').from]
}

function spot([line, at], host = main.host) {
  const all = host.children[line]?.querySelectorAll('.field')
  if (!all) return null
  const field = [...all].find(one => at <= one.to) ?? [...all].at(-1)
  let best = null
  for (const leaf of field.children) {
    if (leaf.from === undefined || at < leaf.from || at > leaf.to) continue
    if (leaf.localName === 'span' && !leaf.isWhole && leaf.firstChild) return [leaf.firstChild, leaf.firstChild.length === leaf.to - leaf.from ? at - leaf.from : at > leaf.from ? leaf.firstChild.length : 0]
    if (leaf.from === leaf.to && leaf.localName === 'del') continue
    best ??= [field, [...field.childNodes].indexOf(leaf) + (at > leaf.from ? 1 : 0)]
  }
  return best ?? [field, field.childNodes.length]
}

// The caret

function put([anchor, caret]) {
  const { host } = main
  const a = spot(anchor), b = spot(caret)
  if (!a || !b) return
  point(host.children[caret[0]])
  known = JSON.stringify([anchor, caret])
  const now = getSelection()
  if (now.anchorNode === a[0] && now.anchorOffset === a[1] && now.focusNode === b[0] && now.focusOffset === b[1]) return
  now.setBaseAndExtent(...a, ...b)
}

// Shown changes go away when somebody comes to write, and the text moves under the pointer: the caret goes to what was
// pressed, not to what is there then.
function come(e) {
  const { host, scroller } = main
  if (e.button || isLocked() || document.activeElement === host || !host.querySelector('del')) return
  if (e.target.closest('.box, .take, .folds')) return e.preventDefault()
  const at = document.caretPositionFromPoint(e.clientX, e.clientY)
  const place = at && host.contains(at.offsetNode) && placeOf(at.offsetNode, at.offset)
  if (!place) return
  e.preventDefault()
  const [a, b] = place
  if (e.target.closest('.link') && (e.ctrlKey || e.metaKey || isTouch)) {
    isFollowed = true
    return deed('follow', { a, b })
  }
  const top = () => { const range = new Range(); range.setStart(...spot(place)); return (range.getClientRects()[0] ?? host.children[place[0]].getBoundingClientRect()).top }
  const before = top()
  host.focus({ preventScroll: true })
  deed('select', { a, b, c: a, d: b })
  put([place, place])
  scroller.scrollTop += top() - before
}

let current = null
function point(line) {
  if (current === line) return
  current?.classList.remove('now')
  current = line
  current?.classList.add('now')
}

function moved() {
  const { host } = main
  const now = getSelection()
  if (composing || !host || isLocked() || document.activeElement !== host || !host.contains(now.anchorNode) || !host.contains(now.focusNode)) return
  const places = [placeOf(now.anchorNode, now.anchorOffset), placeOf(now.focusNode, now.focusOffset)]
  if (!places[0] || !places[1] || JSON.stringify(places) === known) return
  known = JSON.stringify(places)
  const [[a, b], [c, d]] = places
  point(host.children[c])
  deed('select', { a, b, c, d })
}
document.addEventListener('selectionchange', moved)
for (const what of ['pointerup', 'pointercancel']) addEventListener(what, () => { if (dragging) { dragging = false; float() } })

// A phone corrects words that are not selected.
function aim(e) {
  const range = e.getTargetRanges()[0]
  if (!range) return
  const places = [placeOf(range.startContainer, range.startOffset), placeOf(range.endContainer, range.endOffset)]
  const now = known && JSON.parse(known)
  if (!places[0] || !places[1] || JSON.stringify(places) === known || (now && JSON.stringify([now[1], now[0]]) === JSON.stringify(places))) return
  const [[a, b], [c, d]] = places
  known = ''
  deed('select', { a, b, c, d })
}

// Typing

let word = null

function before(e) {
  if (e.inputType === 'insertCompositionText') {
    if (word === null) { composing = false; moved(); aim(e); composing = true }
    word = e.data ?? ''
    return deed('compose', { words: word })
  }
  if (!e.cancelable) return
  e.preventDefault()
  moved()
  switch (e.inputType) {
    case 'insertText': case 'insertReplacementText': case 'insertFromPaste': case 'insertFromDrop': case 'insertFromYank': {
      const words = e.data ?? e.dataTransfer?.getData('text/plain') ?? ''
      if (e.inputType !== 'insertFromPaste') aim(e)
      return deed(e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop' ? 'paste' : 'type', { words })
    }
    case 'insertParagraph': return slash ? deed('word', { words: 'slash take' }) : deed('break')
    case 'insertLineBreak': return deed('break', { a: 1 })
    case 'deleteContentBackward': return deed('back')
    case 'deleteWordBackward': return deed('back', { a: 1 })
    case 'deleteContentForward': return deed('delete')
    case 'deleteWordForward': return deed('delete', { a: 1 })
    case 'deleteSoftLineBackward': case 'deleteHardLineBackward': case 'deleteSoftLineForward': case 'deleteHardLineForward': case 'deleteContent': case 'deleteByDrag':
      aim(e)
      return deed('back')
    case 'formatBold': case 'formatItalic': case 'formatStrikeThrough': return deed('word', { words: `format ${{ B: 'bold', I: 'italic', S: 'strike' }[e.inputType[6]]}` })
    case 'historyUndo': return deed('word', { words: 'undo' })
    case 'historyRedo': return deed('word', { words: 'redo' })
  }
}
addEventListener('compositionend', () => { word = null }, true)

const shapes = { b: 'format bold', i: 'format italic', e: 'format code', k: 'link', X: 'format strike', H: 'format highlight' }

function key(e) {
  if (e.isComposing || e.altKey) return
  if (isLocked()) {
    if (e.key === 'Escape') deed('word', { words: 'done' })
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); getSelection().selectAllChildren(main.host) }
    return
  }
  const step = slash && { ArrowUp: 'up', ArrowDown: 'down', Enter: 'take', Tab: 'take', Escape: 'shut' }[e.key]
  const side = slash === 2 && { ArrowLeft: 'left', ArrowRight: 'right' }[e.key]
  if (step || side) { e.preventDefault(); return deed('word', { words: `slash ${step || side}` }) }
  if (e.key === 'Escape') return deed('word', { words: 'done' })
  const has = e.ctrlKey || e.metaKey, letter = e.key.toLowerCase()
  if (e.key === 'Tab' && !has) { e.preventDefault(); return deed('tab', { a: e.shiftKey ? 1 : 0 }) }
  if (!has) return
  const words = letter === 'z' ? (e.shiftKey ? 'redo' : 'undo') : letter === 'y' ? 'redo' : letter === 'm' ? 'mark' : shapes[e.shiftKey ? letter.toUpperCase() : letter] ?? ''
  // Without words for a link the key searches the whole app.
  if (words && (words !== 'link' || !getSelection().isCollapsed)) { e.preventDefault(); e.stopPropagation(); return deed('word', { words }) }
  if (letter === 'a') { e.preventDefault(); return deed('all') }
}
// What undo did stays lit until the next tap, wheel or key.
for (const what of ['pointerdown', 'wheel', 'keydown']) addEventListener(what, () => { if (main.host && glow?.step) deed('unlight') }, { capture: true, passive: true })

// These work wherever the keys are on the page of a note.
addEventListener('keydown', e => {
  if (!main.host || !(e.ctrlKey || e.metaKey) || e.altKey) return
  const words = { f: 'find', h: 'swap', 1: 'view visual', 2: 'view source', 3: 'view split', 4: 'view read', Backslash: !e.shiftKey && 'files' }[e.code === 'Backslash' ? e.code : e.key.toLowerCase()]
  if (words) { e.preventDefault(); deed('word', { words }) }
})

export let clipboard = null
function clip(e, what) {
  moved()
  clipboard = e.clipboardData
  deed(what)
  clipboard = null
}

addEventListener('pointerover', e => {
  const size = e.pointerType !== 'touch' && e.target.closest?.('[data-size]')?.dataset.size
  if (size) deed('word', { words: `slash size ${size}` })
})

// The bar stands above what is selected, and the menu below the caret: where there is no room, on the other side.
function float() {
  const { scroller } = main, box = scroller?.closest('.middle')
  const all = box?.querySelectorAll('[data-float]')
  if (!all?.length || !(known || caret)) return
  const [a, b] = (known ? JSON.parse(known) : caret).map(place => spot(place))
  if (!a || !b) return
  const range = new Range(), edge = scroller.getBoundingClientRect(), from = box.getBoundingClientRect()
  range.setStart(...a)
  range.setEnd(...b)
  // Set from its end it was empty: the caret stood before the other end.
  if (range.collapsed) range.setStart(...b), range.setEnd(...a)
  const rects = [...range.getClientRects()].filter(one => one.height)
  const first = rects[0] ?? lineOf(a[0])?.getBoundingClientRect() ?? edge, last = rects.at(-1) ?? first
  for (const one of all) {
    // Its list opens downwards, so that the bar stays under the pointer.
    const isAbove = one.dataset.float === 'above', high = one.offsetHeight, bar = one.querySelector('.row-of-marks')?.parentNode === one ? high - (one.querySelector('.choices')?.offsetHeight ?? 0) : high
    const above = first.top - bar - 8, below = last.bottom + 8
    const top = isAbove ? Math.min(above >= edge.top ? above : below, edge.bottom - high - 8) : (below + high <= edge.bottom ? below : Math.max(above, edge.top + 8))
    one.style.top = `${Math.round(top - from.top)}px`
    // The menu stays where it opened, below the `/`, which begins its line.
    if (!isAbove && a[0].nodeType === 3) range.setStart(a[0], 0)
    const start = isAbove ? first : range.getClientRects()[0] ?? first
    one.style.left = `${Math.round(Math.max(8, Math.min(start.left - from.left - (isAbove ? 8 : 12), from.width - one.offsetWidth - 8)))}px`
    one.classList.toggle('away', (isAbove && dragging) || last.bottom < edge.top || first.top > edge.bottom)
  }
}

// The lines between the parts of the page

// How far a point of the way moves a line, and whether the way is up and down.
function wayOf(line) {
  if (line.dataset.part === 'files') return [1, false]
  const box = line.parentNode, way = getComputedStyle(box).flexDirection, isDown = way.startsWith('column')
  return [(way.endsWith('reverse') ? -100 : 100) / (isDown ? box.clientHeight : box.clientWidth), isDown]
}
const within = (line, size) => Math.round(Math.min(line.ariaValueMax, Math.max(line.ariaValueMin, size)))
const share = (line, size) => deed('word', { words: `${line.dataset.part} ${size}` })

// Until the hand lets go only the page knows the size.
addEventListener('pointerdown', e => {
  const line = e.target.closest?.('.edge')
  if (!line || e.button) return
  e.preventDefault()
  line.setPointerCapture(e.pointerId)
  const [per, isDown] = wayOf(line), from = isDown ? e.clientY : e.clientX, was = +line.ariaValueNow, isFiles = line.dataset.part === 'files'
  let now = was
  line.onpointermove = e => {
    now = within(line, was + ((isDown ? e.clientY : e.clientX) - from) * per)
    line.parentNode.style.setProperty(isFiles ? '--files' : '--source', isFiles ? `${now}px` : now)
  }
  line.onpointerup = line.onpointercancel = () => {
    line.onpointermove = line.onpointerup = line.onpointercancel = null
    if (now !== was) share(line, now)
  }
})
addEventListener('dblclick', e => { const line = e.target.closest?.('.edge'); if (line) share(line, line.dataset.usual) })
addEventListener('keydown', e => {
  const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], line = e.target.closest?.('.edge')
  if (!line || !by) return
  e.preventDefault()
  share(line, within(line, +line.ariaValueNow + by * Math.sign(wayOf(line)[0]) * line.dataset.step))
})

// The open notes

const tabOf = e => e.target.closest?.('.open-tab')
addEventListener('pointerdown', e => {
  const tab = tabOf(e)
  if (!tab || e.button || e.pointerType !== 'mouse' || e.target.closest('.bare')) return
  // The press goes to the tab instead of the button in it, so no click comes at the end.
  tab.setPointerCapture(e.pointerId)
  let at = +tab.dataset.tab
  deed('word', { words: `tabs go ${at}` })
  tab.onpointermove = e => {
    const all = [...tab.parentNode.children]
    let to = all.findIndex(one => e.clientX < one.getBoundingClientRect().right)
    if (to < 0) to = all.length - 1
    if (to === at) return
    deed('word', { words: `tabs move ${at} ${to}` })
    at = to
  }
  tab.onpointerup = tab.onpointercancel = () => { tab.onpointermove = tab.onpointerup = tab.onpointercancel = null }
})
// The middle button closes one, and does not start to scroll.
addEventListener('mousedown', e => { if (e.button === 1 && tabOf(e)) e.preventDefault() })
addEventListener('auxclick', e => { const tab = tabOf(e); if (tab && e.button === 1) deed('word', { words: `tabs close ${tab.dataset.tab}` }) })

let tabSeen = ''
function showTab() {
  const tab = document.querySelector('.open-tab.on'), now = tab ? tab.dataset.tab + tab.textContent : ''
  if (now !== tabSeen) tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  tabSeen = now
}

// What is on the screen

function onScreen({ host, scroller }) {
  const edge = scroller.getBoundingClientRect()
  const all = host.children
  // The first line that ends below `y`.
  const at = y => {
    let low = 0, high = all.length - 1
    while (low < high) { const middle = (low + high) >> 1; if (all[middle].getBoundingClientRect().bottom > y) high = middle; else low = middle + 1 }
    return low
  }
  return [at(edge.top + 1), at(edge.bottom - 1), edge.top]
}

function see() {
  const { host } = main
  if (!host?.children.length || document.hidden) return
  const [a, b] = onScreen(main)
  deed('see', { a, b, c: document.hasFocus() ? 1 : 0 })
}

function read(one, line, part) {
  one.led = performance.now() + 150
  one.place = [line, part]
  go(one, line, part)
  // Lines that were never on the screen have no true height yet: once they have it, the place is another one.
  const { place } = one
  requestAnimationFrame(() => { if (one.place === place) { go(one, line, part); requestAnimationFrame(() => { if (one.place === place) go(one, line, part) }) } })
}

function go({ host, scroller }, line, part) {
  if (line < 0) { scroller.scrollTop = scroller.scrollHeight; return }
  const box = host.children[line]
  if (!box) return
  scroller.scrollTop = line === 0 && part === 0 ? 0 : scroller.scrollTop + box.getBoundingClientRect().top - scroller.getBoundingClientRect().top + box.offsetHeight * part / 1000
}

// Only when it is out of sight. What is just beyond the edge, as while typing, comes in by as much as it needs; anything else
// stands a third from the top.
function show({ host, scroller }, place) {
  const [node, offset] = spot(place, host) ?? []
  if (!node) return
  const line = lineOf(node)
  const edge = scroller.getBoundingClientRect(), far = line.getBoundingClientRect()
  if (far.top > edge.bottom + 200 || far.bottom < edge.top - 200) {
    // A line that was never on the screen has no true height yet.
    const aside = scroller.scrollLeft
    line.scrollIntoView({ block: 'nearest' })
    scroller.scrollLeft = aside
  }
  const range = document.createRange()
  range.setStart(node, offset)
  // An empty line has no letters to measure, and the last one has free room below it.
  const whole = line.getBoundingClientRect(), own = range.getClientRects()[0] ?? { left: whole.left, right: whole.left, top: whole.top, bottom: whole.top + 28 }
  const above = edge.top + 12 - own.top, below = own.bottom - edge.bottom + 28
  if (above > 0 || below > 0) scroller.scrollTop += Math.max(above, below) > 200 ? own.top - edge.top - edge.height / 3 : below > 0 ? below : -above
  if (own.left < edge.left + 12) scroller.scrollLeft += own.left - edge.left - 60
  else if (own.right > edge.right - 12) scroller.scrollLeft += own.right - edge.right + 60
}

// Grounds behind letters, without a change of the page.
function shine() {
  if (!CSS.highlights) return
  for (const name of ['added', 'seen', 'found', 'now']) {
    const ranges = []
    for (const [from, to] of glow?.[name] ?? []) {
      const a = spot(from), b = spot(to)
      if (!a || !b) continue
      const range = new Range()
      range.setStart(...a)
      range.setEnd(...b)
      ranges.push(range)
    }
    if (ranges.length) CSS.highlights.set(name, new Highlight(...ranges))
    else CSS.highlights.delete(name)
  }
}

// The page may be gone a moment later.
export function leave() { if (main.host) deed('leave') }
export function focus() { main.host?.focus({ preventScroll: true }); if (main.host && caret && !isLocked()) put(caret) }
