// Carries out what the program asks for: its connection, timers, the clipboard and files. What comes of it goes back to the program
// as a message.
import { send } from './send.js'
import * as sound from './sound.js'

const SONGS = '.flac,audio/flac,.mp3,.m4a,.wav,.ogg,.opus,.webm,.aac,.mp4,video/mp4'
const UNSEEN_MS = 60_000

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const nanoseconds = () => BigInt(Math.round(performance.now() * 1e6))

export class Bridge {
  // `stepAfter` draws what a message changed. `name` is what the computer calls this browser, and `visit` opens the player's page.
  constructor(wasm, { name, visit, stepAfter, signal }) {
    Object.assign(this, { wasm, name, visit, stepAfter, signal })
    this.buffer = { at: 0, size: 0 }
    this.isCarryingOut = false
    // The files the program knows by a number, and those on their way
    this.files = new Map()
    this.sendings = new Map()
    signal.addEventListener('abort', () => this.close())
  }

  start(isCapsule) {
    this.tell({
      type: 'start', language: document.documentElement.lang || 'en', seed: Math.floor(Math.random() * 2 ** 48),
      utc_offset_minutes: -new Date().getTimezoneOffset(), unix_ms: Date.now(), is_here: location.hostname === 'localhost',
    })
    this.tell({ type: 'shown', is_capsule: isCapsule })
    sound.tell(is_on => this.tell({ type: 'speaks', is_on }))
    this.connect()
    const { signal } = this
    addEventListener('beforeunload', e => { if (this.wasm.exports.is_busy(this.wasm.handle)) e.preventDefault() }, { signal })
    addEventListener('pagehide', () => { this.tell({ type: 'leaving' }); this.socket?.close() }, { signal })
    addEventListener('pageshow', e => { if (e.persisted) this.connect() }, { signal })
    document.addEventListener('visibilitychange', () => {
      clearTimeout(this.unseen)
      if (document.hidden) this.unseen = setTimeout(() => this.socket?.close(), UNSEEN_MS)
      else this.connect()
    }, { signal })
  }

  close() {
    clearTimeout(this.unseen)
    clearTimeout(this.again)
    sound.tell(() => {})
    for (const sending of this.sendings.values()) sending.abort()
    this.socket?.close()
  }

  // The connection

  connect() {
    if (document.hidden || this.signal.aborted || this.socket?.readyState <= WebSocket.OPEN) return
    clearTimeout(this.again)
    const { exports, handle, guard } = this.wasm
    const socket = this.socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/socket`)
    const isMine = () => socket === this.socket && !this.signal.aborted
    socket.binaryType = 'arraybuffer'
    socket.onopen = () => { if (isMine()) guard(() => exports.link_connected(handle)) }
    socket.onmessage = ({ data }) => {
      if (!isMine()) return
      const isText = typeof data === 'string'
      const isWhole = this.lend(isText ? encoder.encode(data) : new Uint8Array(data), (at, size) => exports.link_hear(handle, nanoseconds(), isText ? 0 : 1, at, size))
      if (isWhole) this.stepAfter()
      else this.flush()
    }
    socket.onclose = () => {
      if (!isMine()) return
      const wait = guard(() => exports.link_closed(handle, nanoseconds())) >>> 0
      this.again = setTimeout(() => this.connect(), wait)
      this.stepAfter()
    }
  }

  // Sends what the program has for the computer.
  flush() {
    const { exports, handle, guard } = this.wasm
    while (this.socket?.readyState === WebSocket.OPEN) {
      const frame = guard(() => exports.link_frame(handle, nanoseconds())) >>> 0
      const size = frame & 0x7fffffff
      if (!size) return
      const at = this.room(size)
      guard(() => exports.link_read(handle, at, size))
      const bytes = new Uint8Array(exports.memory.buffer, at, size).slice()
      this.socket.send(frame >>> 31 ? bytes : decoder.decode(bytes))
    }
  }

  // Messages and orders

  room(size) {
    const { exports } = this.wasm
    if (this.buffer.size < size) {
      if (this.buffer.at) exports.blood_free(this.buffer.at, this.buffer.size)
      this.buffer = { at: exports.blood_alloc(size * 2, 16) >>> 0, size: size * 2 }
    }
    return this.buffer.at
  }

  lend(bytes, call) {
    const at = this.room(bytes.length)
    new Uint8Array(this.wasm.exports.memory.buffer, at, bytes.length).set(bytes)
    return this.wasm.guard(() => call(at, bytes.length))
  }

  tell(message) {
    if (this.signal.aborted) return
    const { exports, handle } = this.wasm
    const isRead = this.lend(encoder.encode(JSON.stringify(message)), (at, size) => exports.tell(handle, nanoseconds(), at, size))
    if (!isRead) console.error('The program could not read a message', message.type)
    this.stepAfter()
  }

  carryOutOrders() {
    this.flush()
    // An order can be answered at once, and its answer bring more orders: these wait for their turn
    if (this.isCarryingOut) return
    this.isCarryingOut = true
    try {
      for (let orders = this.takeOrders(); orders.length; orders = this.takeOrders()) {
        for (const order of orders) this.carryOut(order)
      }
    } finally {
      this.isCarryingOut = false
    }
  }

  takeOrders() {
    const { exports, handle, guard } = this.wasm
    const size = guard(() => exports.orders_len(handle)) >>> 0
    if (!size) return []
    const at = this.room(size)
    guard(() => exports.read_orders(handle, at, size))
    return decoder.decode(new Uint8Array(exports.memory.buffer, at, size)).trimEnd().split('\n').map(line => JSON.parse(line))
  }

  carryOut(order) {
    switch (order.type) {
      case 'start_timer': return void setTimeout(() => this.tell({ type: 'elapsed', id: order.id }), order.after_ms)
      case 'copy_text': return void navigator.clipboard?.writeText(order.text).then(() => this.tell({ type: 'copied', id: order.id }), console.warn)
      case 'pick_files': return this.pickFiles()
      case 'send': return void this.send(order)
      case 'stop_sending': return this.sendings.get(order.id)?.abort()
      case 'speak': return sound.start(this.name)
      case 'visit': return this.visit()
      case 'step': return this.stepAfter()
    }
  }

  // Files

  async send({ id, source }) {
    const sending = new AbortController()
    this.sendings.set(id, sending)
    let news
    try {
      news = { type: 'sent', id, file: await send(this.files.get(source), sending.signal) }
    } catch (error) {
      news = { type: 'unsent', id, error }
    }
    this.sendings.delete(id)
    if (!sending.signal.aborted) this.tell(news)
  }

  numbered(files) {
    return [...files].map(file => {
      const source = String(this.files.size)
      this.files.set(source, file)
      return { name: file.name, size: file.size, source }
    })
  }

  pickFiles() {
    const input = document.createElement('input')
    Object.assign(input, { type: 'file', multiple: true, accept: SONGS })
    input.onchange = () => { if (input.files.length) this.tell({ type: 'picked', files: this.numbered(input.files) }) }
    input.click()
  }

  // Files can be dropped on the page while `isPage` says that it is shown.
  listenForFiles(isPage) {
    const { signal } = this
    let areOver = false
    const tellOver = now => {
      if (now === areOver) return
      areOver = now
      this.tell({ type: 'files_over', are_over: now })
    }
    const isMine = e => isPage() && e.dataTransfer?.types.includes('Files')
    addEventListener('dragover', e => {
      if (!isMine(e)) return
      e.preventDefault()
      tellOver(true)
    }, { signal })
    addEventListener('dragleave', e => { if (!e.relatedTarget) tellOver(false) }, { signal })
    addEventListener('drop', e => {
      if (!isMine(e)) return
      e.preventDefault()
      areOver = false
      this.tell({ type: 'dropped', files: this.numbered(e.dataTransfer.files) })
    }, { signal })
  }
}
