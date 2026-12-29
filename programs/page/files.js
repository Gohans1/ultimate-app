// Files of this device on their way to the computer, one after the other and in pieces, see `face.Files`.

const PIECE = 1024 * 1024
const waiting = []
let isSending = false

const pick = endings => new Promise(done => {
  const field = document.createElement('input')
  Object.assign(field, { type: 'file', multiple: true, accept: endings.join(','), onchange: () => done([...field.files]), oncancel: () => done([]) })
  field.click()
})

// Without `files` the person is asked for them. `tells` hears how many are left, and the action and the error when one was not taken.
export async function send({ action, endings }, files, tells) {
  for (const file of files ?? await pick(endings)) waiting.push({ action, file })
  if (isSending || !waiting.length) return
  isSending = true
  let line
  while (waiting.length) {
    tells(waiting.length, '', '')
    const { action, file } = waiting[0]
    try {
      line ??= await open()
      await sendOne(line, action, file)
      waiting.shift()
    } catch (error) {
      // Without the computer the rest has nowhere to go.
      if (line?.isClosed ?? true) waiting.length = 0
      else waiting.shift()
      tells(waiting.length, action, error)
    }
  }
  line?.close()
  isSending = false
  tells(0, '', '')
}

async function sendOne(line, action, file) {
  const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
  let at = 0
  do {
    const data = await base64(file.slice(at, at + PIECE))
    await line.call(action, { file: id, name: file.name, size: file.size, at, data })
    at += PIECE
  } while (at < file.size)
}

function base64(piece) {
  return new Promise((done, failed) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result.slice(reader.result.indexOf(',') + 1))
    reader.onerror = () => failed(JSON.stringify({ reason: 'invalid', message: 'This file cannot be read.', code: 'wire.no_file' }))
    reader.readAsDataURL(piece)
  })
}

// A connection of its own, so that the page does not wait behind a file.
function open() {
  return new Promise((opened, failed) => {
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/socket`)
    let number = 0, answer
    const line = {
      isClosed: false,
      close: () => socket.close(),
      call: (action, input) => new Promise((done, refused) => {
        answer = { done, refused }
        socket.send(JSON.stringify({ type: 'call', id: ++number, action, input }))
      }),
    }
    socket.onopen = () => opened(line)
    socket.onmessage = ({ data }) => {
      const tell = JSON.parse(data)
      if (tell.type === 'done') answer?.done()
      if (tell.type === 'failed' || tell.type === 'refused') answer?.refused(JSON.stringify(tell.error))
    }
    socket.onclose = () => { line.isClosed = true; failed('{}'); answer?.refused('{}') }
  })
}
