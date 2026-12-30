// The music of the computer, heard in this browser. The program there decides what plays, see `music.Order`, and hears how it
// goes, see `music.Report`. Every cut has a fade of a few milliseconds, or it would click.

const SILENT = 0.0001
const FADE_IN = 0.015
const CUT = 0.015
const PAUSE = 0.012
const SEEK = 0.01
const END = 0.06
const LOAD_TIMEOUT_MS = 15000
const SEEK_TIMEOUT_MS = 1500
const SAY_TIME_MS = 250

const streamOf = song => `/api/song?id=${encodeURIComponent(song)}`

const wait = ms => new Promise(done => setTimeout(done, ms))
const safeVolume = volume => Number.isFinite(volume) ? Math.min(Math.max(volume, 0), 1) : 0.5
const curved = volume => safeVolume(volume) ** 2

// Equal power: the summed loudness of two songs crossing stays even.
function curve(isIn, from) {
  return Float32Array.from({ length: 64 }, (_, i) => {
    const angle = i / 63 * Math.PI / 2
    return isIn ? Math.sin(angle) : from * Math.cos(angle)
  })
}

// Resolves with the first of `names` to happen on `target`, or null after `ms`.
function eventOf(target, names, ms) {
  return new Promise(done => {
    const finish = event => {
      clearTimeout(timer)
      for (const name of names) target.removeEventListener(name, finish)
      done(event?.type ?? null)
    }
    const timer = setTimeout(() => finish(null), ms)
    for (const name of names) target.addEventListener(name, finish)
  })
}

class Player {
  // Phases of a song: loading, playing, paused, seeking, ended.
  constructor(say) {
    this.say = say
    this.context = null
    this.decks = []
    this.song = null
    this.fading = null
    // The next song, until a deck is free to load it
    this.upcoming = null
    this.crossfade = 0
    this.master = 0.5
    this.ticker = new Worker(new URL('./ticker.js', import.meta.url))
    this.ticker.onmessage = () => this.tick()
    // Sound is allowed only after the page was clicked or a key was pressed
    const allow = () => this.context?.resume()
    addEventListener('pointerdown', allow)
    addEventListener('keydown', allow)
  }

  open() {
    if (this.context) return
    this.context = new AudioContext()
    this.masterGain = this.context.createGain()
    this.masterGain.gain.value = curved(this.master)
    this.masterGain.connect(this.context.destination)
    this.decks = [this.makeDeck(), this.makeDeck()]
  }

  makeDeck() {
    const audio = new Audio()
    audio.preload = 'auto'
    const fade = this.context.createGain(), level = this.context.createGain()
    fade.gain.value = SILENT
    this.context.createMediaElementSource(audio).connect(fade).connect(level).connect(this.masterGain)
    const deck = { audio, fade, level, url: '', from: 0, isRetried: false }
    const isCurrent = () => this.song?.deck === deck
    // A download that stands still is started over once: a hidden page can wait for it until it's looked at again
    audio.addEventListener('stalled', () => {
      if (!deck.url || deck.isRetried || audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) return
      if (isCurrent() && this.song.phase !== 'loading') return
      this.setSource(deck, deck.url, deck.from)
      deck.isRetried = true
    })
    audio.addEventListener('waiting', () => { if (isCurrent() && this.song.phase === 'playing') this.say('buffering') })
    audio.addEventListener('playing', () => { if (isCurrent()) this.say('going') })
    audio.addEventListener('ended', () => { if (isCurrent() && this.song.phase === 'playing') this.finish() })
    audio.addEventListener('error', () => {
      if (!isCurrent() || !deck.url || this.song.phase === 'loading') return
      this.fail()
    })
    return deck
  }

  carryOut(order) {
    switch (order.do) {
      case 'play': return void this.play(order)
      case 'prepare': {
        this.upcoming = { url: streamOf(order.song), from: order.from }
        return this.prepare()
      }
      case 'pause': return this.pause()
      case 'resume': return void this.resume()
      case 'seek': return void this.seek(order.seconds)
      case 'slice': {
        if (this.song) Object.assign(this.song, { start: order.start, end: order.end })
        return
      }
      case 'crossfade': {
        this.crossfade = order.seconds > 0 ? order.seconds : 0
        return
      }
      case 'song_volume': {
        if (!this.song) return
        this.song.volume = order.volume
        this.setLevel(this.song)
        return
      }
      case 'master_volume': {
        this.master = order.volume
        if (this.context) this.masterGain.gain.setTargetAtTime(curved(order.volume), this.context.currentTime, 0.01)
        return
      }
      case 'unload': return this.unload()
    }
  }

  // Smoothly, unless the deck is silent: a new song would begin at the level of the one before.
  setLevel(song, isAtOnce = false) {
    const gain = song.gain > 0 && Number.isFinite(song.gain) ? song.gain : 1
    const level = song.deck.level.gain, now = this.context.currentTime, value = curved(song.volume) * gain
    if (!isAtOnce) return void level.setTargetAtTime(value, now, 0.01)
    level.cancelScheduledValues(now)
    level.setValueAtTime(value, now)
  }

  fadeTo(deck, value, seconds) {
    const now = this.context.currentTime, gain = deck.fade.gain
    const from = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(from, now)
    gain.linearRampToValueAtTime(value, now + seconds)
  }

  fadeAlong(deck, isIn, seconds) {
    const now = this.context.currentTime, gain = deck.fade.gain
    const from = gain.value
    gain.cancelScheduledValues(now)
    gain.setValueCurveAtTime(curve(isIn, from), now, seconds)
  }

  crossfadeOf(song) { return Math.min(this.crossfade, (song.end - song.start) / 2) }

  // Loads the next song into the deck that is free, once the song crossing out has left it.
  prepare() {
    if (!this.upcoming || !this.song || this.fading) return
    const { url, from } = this.upcoming
    this.upcoming = null
    const deck = this.decks.find(other => other !== this.song.deck)
    deck.audio.pause()
    if (deck.url !== url || deck.audio.error) this.setSource(deck, url, from)
    else deck.audio.currentTime = from
  }

  setSource(deck, url, from) {
    Object.assign(deck, { url, from, isRetried: false })
    deck.audio.src = url
    deck.audio.currentTime = from
  }

  // Whether the deck can play.
  async load(deck, url, from) {
    const { audio } = deck
    if (deck.url !== url || audio.error) this.setSource(deck, url, from)
    if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) return true
    return await eventOf(audio, ['canplay', 'error'], LOAD_TIMEOUT_MS) === 'canplay'
  }

  async play({ request, song: id, from, start, end, volume, gain, cut }) {
    this.open()
    void this.context.resume()
    const before = this.song
    const crossing = !cut && before?.phase === 'playing' ? this.crossfadeOf(before) : 0
    const url = streamOf(id)
    this.upcoming = null
    this.endFading(CUT)
    let deck = before?.deck ?? this.decks[0]
    const other = this.decks.find(one => one !== deck)
    if (crossing > 0) {
      const left = Math.max(before.end - deck.audio.currentTime, 0.05)
      this.fadeAlong(deck, false, left)
      this.fading = { deck, timer: setTimeout(() => this.endFading(0), left * 1000 + 20) }
      deck = other
    } else if (other.url === url && !other.audio.error) {
      this.silence(deck, CUT)
      deck = other
    }
    const song = { request, deck, start, end, volume, gain, phase: 'loading', isPaused: false, isHeard: false, isCrossfadeAsked: false, isFadingOut: false, saidAt: 0 }
    this.song = song
    const { audio } = deck
    if (!crossing && !audio.paused) {
      this.fadeTo(deck, SILENT, CUT)
      await wait(CUT * 1000 + 1)
      if (this.song !== song) return
    }
    audio.pause()
    const isThere = await this.load(deck, url, from)
    if (this.song !== song) return
    if (!isThere) return this.fail()
    await this.moveTo(song, from)
    if (this.song !== song) return
    this.setLevel(song, true)
    song.crossing = crossing
    if (song.isPaused) song.phase = 'paused'
    else await this.start(song)
  }

  // Goes on from where the song is, with the fade that starts it.
  async start(song) {
    const { deck } = song
    try {
      await deck.audio.play()
    } catch {
      if (this.song === song) this.fail()
      return
    }
    if (this.song !== song) return
    if (song.isPaused) return void deck.audio.pause()
    song.phase = 'playing'
    song.isFadingOut = false
    if (song.crossing > 0) this.fadeAlong(deck, true, song.crossing)
    else this.fadeTo(deck, 1, FADE_IN)
    song.crossing = 0
    this.ticker.postMessage(true)
    if (!song.isHeard) {
      song.isHeard = true
      this.say('started', song.request)
    }
  }

  async moveTo(song, seconds) {
    const { audio } = song.deck
    const to = Math.min(Math.max(seconds, song.start), Math.max(song.end, song.start))
    if (Math.abs(audio.currentTime - to) <= 0.05) return
    const moved = eventOf(audio, ['seeked', 'error'], SEEK_TIMEOUT_MS)
    audio.currentTime = to
    await moved
  }

  pause() {
    const song = this.song
    if (!song || song.isPaused || song.phase === 'ended') return
    song.isPaused = true
    this.endFading(PAUSE)
    if (song.phase !== 'playing') return
    song.phase = 'paused'
    this.ticker.postMessage(false)
    this.say('time', song.request, song.deck.audio.currentTime)
    this.fadeTo(song.deck, SILENT, PAUSE)
    setTimeout(() => {
      if (song.isPaused && this.song === song) song.deck.audio.pause()
    }, 15)
  }

  async resume() {
    const song = this.song
    if (!song || song.phase === 'ended') return this.say('nothing_loaded')
    song.isPaused = false
    void this.context.resume()
    if (song.phase === 'paused') await this.start(song)
  }

  async seek(seconds) {
    const song = this.song
    if (!song || !Number.isFinite(seconds) || song.phase === 'ended' || song.phase === 'loading') return
    this.endFading(PAUSE)
    song.isCrossfadeAsked = false
    const turn = song.turn = (song.turn ?? 0) + 1
    if (song.phase === 'playing') {
      song.phase = 'seeking'
      this.fadeTo(song.deck, SILENT, SEEK)
      await wait(SEEK * 1000)
      if (this.song !== song || song.turn !== turn) return
    }
    await this.moveTo(song, seconds)
    if (this.song !== song || song.turn !== turn || song.phase !== 'seeking') return
    song.phase = 'paused'
    if (song.isPaused) song.deck.audio.pause()
    else await this.start(song)
  }

  tick() {
    const song = this.song
    if (song?.phase !== 'playing') return
    const { audio } = song.deck
    if (audio.seeking) return
    const at = audio.currentTime, now = performance.now()
    if (now - song.saidAt >= SAY_TIME_MS - 5) {
      song.saidAt = now
      this.say('time', song.request, at)
      if (this.song !== song || song.phase !== 'playing') return
    }
    const crossing = this.crossfadeOf(song)
    if (crossing > 0 && !song.isCrossfadeAsked && at >= song.end - crossing) {
      song.isCrossfadeAsked = true
      this.say('crossfade_due', song.request)
      if (this.song !== song) return
    }
    if (at >= song.end - END && !song.isFadingOut) {
      song.isFadingOut = true
      this.fadeTo(song.deck, SILENT, Math.max(song.end - at, FADE_IN))
    }
    if (at >= song.end) this.finish()
  }

  finish() {
    const song = this.song
    song.phase = 'ended'
    this.ticker.postMessage(false)
    song.deck.audio.pause()
    this.say('ended', song.request)
  }

  fail() {
    const song = this.song
    song.phase = 'ended'
    song.deck.url = ''
    this.ticker.postMessage(false)
    this.say(song.isHeard ? 'broken' : 'missing', song.request)
  }

  // Ends the song that crosses out, if there is one.
  endFading(seconds) {
    if (!this.fading) return
    const { deck, timer } = this.fading
    this.fading = null
    clearTimeout(timer)
    if (seconds) return this.silence(deck, seconds)
    deck.audio.pause()
    this.prepare()
  }

  // Cuts off a deck whose song is over or was replaced.
  silence(deck, seconds) {
    this.fadeTo(deck, SILENT, seconds)
    setTimeout(() => {
      if (this.song?.deck === deck || this.fading?.deck === deck) return
      deck.audio.pause()
      this.prepare()
    }, seconds * 1000 + 5)
  }

  unload() {
    this.endFading(0)
    this.ticker.postMessage(false)
    this.song = null
    this.upcoming = null
    for (const deck of this.decks) {
      deck.url = ''
      deck.audio.pause()
      deck.audio.removeAttribute('src')
      deck.audio.load()
    }
  }
}

// A connection of its own: that of the page ends a minute after nobody looks at it, and music goes on.

const SPEAKER = 1, NOW = 2
const GIVES_UP_MS = 30_000
const device = crypto.getRandomValues(new Uint32Array(4)).join('-')
let player, socket, number, called
let said = () => {}
let isOn = false, isSpeaker = false, lostAt = 0, wasPlaying = false, now = null, shown

// `hears` is told whether the sound comes out of this browser, now and whenever that changes.
export function tell(hears) {
  said = hears
  if (isSpeaker) said(true)
}

export function start(name) {
  called = name
  player ??= new Player((news, request = 0, seconds = 0) => ask('music.report', { device, request, news, seconds }))
  player.open()
  void player.context.resume()
  if (isOn) return
  isOn = true
  connect()
}

function stop() {
  if (!isOn) return
  isOn = isSpeaker = false
  now = null
  socket?.close()
  player.unload()
  showMedia()
  said(false)
}

function connect() {
  const mine = socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/socket`)
  number = NOW
  mine.onopen = () => mine.send(JSON.stringify({ type: 'call', id: SPEAKER, action: 'music.speaker', input: { device, name: called } }))
  mine.onmessage = ({ data }) => { if (mine === socket && isOn) hear(JSON.parse(data)) }
  mine.onclose = () => { if (mine === socket && isOn) lose() }
}

function hear(tell) {
  if (tell.type === 'refused' || (tell.id === SPEAKER && tell.type !== 'item')) return stop()
  if (tell.type !== 'item') return
  if (tell.id === NOW) return follow(tell.item)
  player.carryOut(tell.item)
  if (isSpeaker) return
  isSpeaker = true
  said(true)
  socket.send(JSON.stringify({ type: 'call', id: NOW, action: 'music.now' }))
  if (lostAt && wasPlaying) ask('music.resume')
  lostAt = 0
}

function follow(next) {
  if (next.speaker !== device) return stop()
  now = next
  showMedia()
}

// The computer pauses the music when it loses sight of this browser. After a short gap it goes on.
function lose() {
  if (isSpeaker) {
    isSpeaker = false
    lostAt = Date.now()
    wasPlaying = player.song?.phase === 'playing'
    player.pause()
  }
  if (!lostAt || Date.now() - lostAt > GIVES_UP_MS) return stop()
  setTimeout(() => { if (isOn) connect() }, 1000)
}

function ask(action, input = {}) {
  if (socket?.readyState === 1) socket.send(JSON.stringify({ type: 'call', id: ++number, action, input }))
}

// The keys of a keyboard or a headset, and the lock screen of a phone.
function showMedia() {
  const { mediaSession } = navigator
  if (!mediaSession) return
  const song = now?.song
  if (shown !== song?.song) {
    shown = song?.song
    mediaSession.metadata = song ? new MediaMetadata({ title: song.name || song.title, artist: song.artist, artwork: [{ src: `/api/picture?app=music&source=${encodeURIComponent(`large:${song.song}`)}` }] }) : null
  }
  mediaSession.playbackState = !song ? 'none' : now.phase !== 'paused' ? 'playing' : 'paused'
  const keys = { play: 'music.resume', pause: 'music.pause', nexttrack: 'music.next', previoustrack: 'music.previous' }
  for (const [key, action] of Object.entries(keys)) mediaSession.setActionHandler(key, song ? () => ask(action) : null)
}
