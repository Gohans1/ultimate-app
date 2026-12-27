// The open note: a page that can be typed into, kept as `ui/paper` says. No key changes the text here. Each goes to Blood, which
// answers with the lines that are different now. Only while an input method puts a word together does the browser type
// itself, and the line is made anew when the word is done. For the orders see `paper.Paper.take_orders`.

let host, scroller, say
let lines = [], known = '', caret = null, composing = false, seeing = 0, waiting = 0, reading = 0, glow = null, wasWriting = false, slash = false, dragging = false, isTouch = false, isFollowed = false

const plain = { what: '', a: 0, b: 0, c: 0, d: 0, words: '' }
const deed = (what, more) => say(JSON.stringify({ ...plain, what, ...more }))

// `tell` hands a deed over and does what the answer says.
export function start(tell) { say = tell }

export function follow(orders) {
  const now = document.querySelector('[data-note]')
  if (now !== host) {
    open(now)
    // Blood takes it for the page that was there before.
    if (host && orders?.lines[0]?.slice(0, 2).join() !== '0,0') return deed('again')
  }
  if (!orders || !host) return
  slash = orders.slash
  caret = orders.caret ?? caret
  for (const [from, gone, added] of orders.lines) lines.splice(from, gone, ...added)
  if (!composing) {
    const isNew = lay()
    if (orders.glow) glow = orders.glow
    if (isNew || orders.glow) shine()
    if (orders.caret && document.activeElement === host) put(orders.caret)
    if (orders.read) read(...orders.read)
    if (orders.show) show(orders.show)
  }
  float()
  clearInterval(seeing)
  if (orders.see) seeing = setInterval(see, 200)
  clearTimeout(waiting)
  if (orders.wait >= 0) waiting = setTimeout(() => say(null), orders.wait)
}

function open(next) {
  host = next
  lines = []
  known = ''
  caret = null
  composing = false
  glow = null
  clearInterval(seeing)
  clearTimeout(waiting)
  if (!host) return
  scroller = host.closest('.text-of-note')
  scroller.addEventListener('scroll', () => { float(); reading ||= setTimeout(scrolled, 150) }, { passive: true })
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
  host.addEventListener('mousedown', e => { if (e.target.closest('.shown img, .away, .diagram')) e.preventDefault(); else come(e) })
  host.addEventListener('error', e => {
    e.target.closest?.('.shown')?.classList.add('broken')
    if (e.target.closest?.('.diagram')) tellWhy(e.target)
  }, true)
  host.addEventListener('load', e => {
    const old = e.target.closest?.('.renewed')
    if (old && e.target === old.children[1]) { old.firstChild.remove(); old.classList.remove('renewed') }
  }, true)
  host.addEventListener('keydown', key)
  host.addEventListener('copy', e => { e.preventDefault(); clip(e, 'copy') })
  host.addEventListener('cut', e => { e.preventDefault(); clip(e, 'cut') })
  host.addEventListener('focus', () => { deed('focus', { a: 1 }) })
  host.addEventListener('blur', () => { if (host?.isConnected) deed('focus') })
  host.addEventListener('click', e => {
    const box = e.target.closest('.box')
    if (box) return deed('tick', { a: [...host.children].indexOf(box.closest('.l')) })
    const away = e.target.closest('.away')
    if (away) return deed('fetch', { a: [...host.children].indexOf(away.closest('.l')), b: away.from })
    if (e.target.matches('.shown img, .diagram img')) return zoom(e.target)
    const take = e.target.closest('.take')
    if (take) {
      deed('take', { a: [...host.children].indexOf(take.closest('.l')) })
      take.classList.add('done')
      return setTimeout(() => take.classList.remove('done'), 1500)
    }
    // While somebody writes on a phone, a tap on a link only puts the caret there.
    if (!isFollowed && e.target.closest('.link') && (e.ctrlKey || e.metaKey || (e.pointerType === 'touch' && !wasWriting))) {
      const now = getSelection(), place = now.focusNode && host.contains(now.focusNode) && placeOf(now.focusNode, now.focusOffset)
      if (e.pointerType === 'touch') host.blur()
      if (place) deed('follow', { a: place[0], b: place[1] })
    }
  })
}

// Building

// Makes the page show `lines`. What did not change stays as it is.
function lay() {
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

const lineOf = node => { while (node && node.parentNode !== host) node = node.parentNode; return node }

function placeOf(node, offset) {
  if (node === host) {
    const line = host.children[Math.min(offset, host.children.length - 1)]
    const fields = line.querySelectorAll('.field')
    return [[...host.children].indexOf(line), offset < host.children.length ? fields[0].from : [...fields].at(-1).to]
  }
  const line = lineOf(node)
  if (!line) return null
  const at = [...host.children].indexOf(line)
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

function spot([line, at]) {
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
  if (e.button || document.activeElement === host || !host.querySelector('del')) return
  if (e.target.closest('.box, .take')) return e.preventDefault()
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
  const now = getSelection()
  if (composing || !host || document.activeElement !== host || !host.contains(now.anchorNode) || !host.contains(now.focusNode)) return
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
  const step = slash && { ArrowUp: 'up', ArrowDown: 'down', Enter: 'take', Tab: 'take', Escape: 'shut' }[e.key]
  if (step) { e.preventDefault(); return deed('word', { words: `slash ${step}` }) }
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
for (const what of ['pointerdown', 'wheel', 'keydown']) addEventListener(what, () => { if (host && glow?.step) deed('unlight') }, { capture: true, passive: true })

// These work wherever the keys are on the page of a note.
addEventListener('keydown', e => {
  if (!host || !(e.ctrlKey || e.metaKey) || e.altKey) return
  const words = { f: 'find', h: 'swap', 1: 'view page', 2: 'view source' }[e.key.toLowerCase()]
  if (words) { e.preventDefault(); deed('word', { words }) }
})

export let clipboard = null
function clip(e, what) {
  moved()
  clipboard = e.clipboardData
  deed(what)
  clipboard = null
}

// The bar stands above what is selected, and the menu below the caret: where there is no room, on the other side.
function float() {
  const all = scroller?.parentNode.querySelectorAll('[data-float]')
  if (!all?.length || !(known || caret)) return
  const [a, b] = (known ? JSON.parse(known) : caret).map(spot)
  if (!a || !b) return
  const range = new Range(), edge = scroller.getBoundingClientRect(), from = scroller.parentNode.getBoundingClientRect()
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

// What is on the screen

function onScreen() {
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

function scrolled() {
  reading = 0
  if (!host?.children.length || !scroller.isConnected) return
  const [first, , top] = onScreen(), box = host.children[first].getBoundingClientRect()
  deed('read', { a: first, b: Math.round(Math.min(1, Math.max(0, (top - box.top) / Math.max(1, box.height))) * 1000) })
}

function see() {
  if (!host?.children.length || document.hidden) return
  const [a, b] = onScreen()
  deed('see', { a, b, c: document.hasFocus() ? 1 : 0 })
}

function read(line, part) {
  const box = host.children[line]
  if (!box) return
  scroller.scrollTop = line === 0 && part === 0 ? 0 : scroller.scrollTop + box.getBoundingClientRect().top - scroller.getBoundingClientRect().top + box.offsetHeight * part / 1000
}

// Only when it is out of sight, and then a third from the top.
function show(place) {
  const [node, offset] = spot(place) ?? []
  if (!node) return
  const line = lineOf(node)
  // A line that was never on the screen has no true height yet.
  line.scrollIntoView({ block: 'nearest' })
  const range = document.createRange()
  range.setStart(node, offset)
  const own = range.getClientRects()[0] ?? line.getBoundingClientRect(), edge = scroller.getBoundingClientRect()
  if (own.top < edge.top + 12 || own.bottom > edge.bottom - 12) scroller.scrollTop += own.top - edge.top - edge.height / 3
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
export function leave() { if (host) deed('leave') }
export function focus() { host?.focus({ preventScroll: true }); if (host && caret) put(caret) }
