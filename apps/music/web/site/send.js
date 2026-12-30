// A file of this device on its way to the computer, in pieces, over a connection of its own, so that nothing else waits behind it.

const PIECE = 1024 * 1024

// Resolves with the name by which the computer knows it; throws an `action.Error`.
export async function send(file, signal) {
  const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
  const line = await open(signal)
  try {
    let at = 0
    do {
      const data = await base64(file.slice(at, at + PIECE))
      await line.call({ file: id, name: file.name, size: file.size, at, data })
      at += PIECE
    } while (at < file.size)
    return id
  } finally {
    line.close()
  }
}

const lost = () => ({ reason: 'unavailable', message: 'the connection to the computer broke off', code: 'wire.lost' })

function base64(piece) {
  return new Promise((done, failed) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result.slice(reader.result.indexOf(',') + 1))
    reader.onerror = () => failed({ reason: 'invalid', message: 'This file cannot be read.', code: 'music.unreadable' })
    reader.readAsDataURL(piece)
  })
}

function open(signal) {
  return new Promise((opened, failed) => {
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/socket`)
    let number = 0, answer = null
    signal.addEventListener('abort', () => socket.close())
    socket.onopen = () => opened({
      close: () => socket.close(),
      call: input => new Promise((done, refused) => {
        if (socket.readyState !== WebSocket.OPEN) return refused(lost())
        answer = { done, refused }
        socket.send(JSON.stringify({ type: 'call', id: ++number, action: 'music.send_piece', input }))
      }),
    })
    socket.onmessage = ({ data }) => {
      const tell = JSON.parse(data)
      if (tell.type === 'done') answer?.done()
      if (tell.type === 'failed' || tell.type === 'refused') answer?.refused(tell.error)
    }
    socket.onclose = () => { failed(lost()); answer?.refused(lost()) }
  })
}
