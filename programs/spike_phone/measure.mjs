// Drives the phone page and the canvas page in a headless Chrome made to look like a phone, and prints numbers.
// node measure.mjs <chrome> <folder with web/ (ui.web page)> <folder for pictures>
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const [chrome, webDir, shots] = process.argv.slice(2)
const here = dirname(fileURLToPath(import.meta.url))
const types = { html: 'text/html; charset=utf-8', js: 'text/javascript', wasm: 'application/wasm' }
const server = createServer((q, r) => {
  const path = normalize(decodeURI(new URL(q.url, 'http://x').pathname)).replaceAll('\\', '/')
  try {
    const file = path.startsWith('/web/') ? join(webDir, path.slice(5)) : join(here, path.slice(1))
    const body = readFileSync(file)
    r.writeHead(200, { 'content-type': types[file.split('.').pop()] ?? 'application/octet-stream' })
    r.end(body)
  } catch { r.writeHead(404); r.end() }
})
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
const base = `http://127.0.0.1:${server.address().port}`
const profile = mkdtempSync(join(tmpdir(), 'ui-spike-'))
const browser = spawn(chrome, ['--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
const stop = code => { browser.kill(); server.close(); setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }) } catch {} process.exit(code) }, 800) }
setTimeout(() => { console.log('gave up after 4 minutes'); stop(1) }, 240000).unref()
const address = await new Promise(ok => { let s = ''; browser.stderr.on('data', d => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) ok(m[0]) }) })

const socket = new WebSocket(address)
await new Promise(ok => { socket.onopen = ok })
let id = 0
const waiting = new Map(), seen = []
socket.onmessage = e => {
  const m = JSON.parse(e.data)
  if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.no(Error(`${w.method}: ${m.error.message}`)) : w.ok(m.result) } else {
    if (m.method === 'Runtime.exceptionThrown') console.log('page error:', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    seen.push(m)
  }
}
const call = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++id, { ok, no, method }); socket.send(JSON.stringify({ id, method, params, sessionId })) })
const sleep = ms => new Promise(ok => setTimeout(ok, ms))

async function open(url, throttle) {
  const { targetId } = await call('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true })
  const send = (m, p) => call(m, p, sessionId)
  await send('Page.enable'); await send('Runtime.enable'); await send('Performance.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true })
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await send('Emulation.setCPUThrottlingRate', { rate: throttle })
  const run = async (code, userGesture = false) => {
    const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture })
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? code)
    return r.result.value
  }
  await send('Page.navigate', { url })
  const paint = await run(`new Promise(ok => new PerformanceObserver(l => ok(l.getEntries()[0].startTime)).observe({ type: 'paint', buffered: true }))`)
  const picture = async name => writeFileSync(join(shots, name), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
  const frames = async work => {
    await run(`globalThis.gaps = []; globalThis.going = true; { let last = performance.now(); const f = t => { gaps.push(t - last); last = t; if (going) requestAnimationFrame(f) }; requestAnimationFrame(f) }; 0`)
    await work()
    const g = (await run(`going = false; gaps.slice(2)`)).sort((a, b) => a - b)
    return `${g.length} frames, middle ${g[g.length >> 1]?.toFixed(1)} ms, 99% ${g[Math.floor(g.length * .99)]?.toFixed(1)}, worst ${g.at(-1)?.toFixed(1)}, over 34 ms: ${g.filter(x => x > 34).length}`
  }
  const memory = async () => {
    await send('HeapProfiler.collectGarbage').catch(() => {})
    const m = Object.fromEntries((await send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]))
    return `heap ${(m.JSHeapUsedSize / 1e6).toFixed(1)} MB, ${m.Nodes} nodes`
  }
  const close = () => call('Target.closeTarget', { targetId })
  return { send, run, paint, picture, frames, memory, close }
}
const swipe = (p, y = -3000, speed = 3000) => p.send('Input.synthesizeScrollGesture', { x: 200, y: 600, yDistance: y, speed, gestureSourceType: 'touch', preventFling: false })
/** Types like Gboard: a composition that grows, then the finished word. Gives the times until the next frame. */
async function compose(p, word) {
  const steps = []
  for (let i = 1; i <= word.length; i++) {
    await p.run(`globalThis.at = 0; globalThis.next = new Promise(ok => document.addEventListener('input', () => { const t = performance.now(); requestAnimationFrame(() => setTimeout(() => ok(performance.now() - t))) }, { once: true, capture: true })); 0`)
    const text = word.slice(0, i)
    await p.send('Input.imeSetComposition', { text, selectionStart: i, selectionEnd: i })
    steps.push(await p.run('Promise.race([next, new Promise(ok => setTimeout(() => ok(-1), 3000))])'))
  }
  await p.send('Input.insertText', { text: word })
  return steps.map(s => s.toFixed(0)).join(' ')
}
const part = async (name, work) => { try { const r = await work(); if (r !== undefined) console.log(`${name}: ${typeof r === 'string' ? r : JSON.stringify(r)}`) } catch (e) { console.log(`${name}: FAILED ${e.message}`) } }

for (const throttle of [1, 4]) {
  console.log(`\n== DOM page, processor slowed ${throttle} times`)
  const p = await open(`${base}/index.html`, throttle)
  await part('first paint ms', async () => p.paint.toFixed(0))
  await part('source opened', () => p.run('spike.times'))
  await part('source scroll', () => p.frames(() => swipe(p)))
  await part('find', async () => { await p.run(`document.getElementById('find').click()`); return p.run('spike.times') })
  await p.picture(`phone-source-${throttle}.png`)
  const lineIs = start => `[...document.querySelectorAll('#source > div')].filter((e, i) => i > 900 && e.textContent.startsWith('${start}'))[0]`
  await part('source: composing "tiếng", ms to the next frame per step', async () => {
    await p.run(`{ const e = ${lineIs('Hôm nay')}; e.scrollIntoView({ block: 'center' }); document.getElementById('source').focus(); getSelection().collapse(e.firstChild, 0) }; 0`)
    await sleep(300)
    return compose(p, 'tiếng')
  })
  await part('source: text right', () => p.run(`spike.text.includes('\\ntiếngHôm nay')`))
  const undo = async () => { await p.run(`document.getElementById('undo').click()`); await sleep(60) }
  await part('source: undone', async () => { await undo(); return p.run(`!spike.text.includes('tiếngHôm nay')`) })
  await part('source: Return in a title, then a paste of two lines', async () => {
    const before = await p.run(`globalThis.old = spike.text; old.split('\\n').length`)
    await p.run(`{ const e = ${lineIs('# Chương')}; getSelection().collapse(e.firstChild, 9) }; 0`)
    await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
    await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    // The browser's own paste, from its clipboard
    await p.send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {})
    const paste = async text => {
      await p.run(`navigator.clipboard.writeText(${JSON.stringify(text)})`, true)
      await p.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: 2, commands: ['paste'] })
      await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'v', code: 'KeyV', windowsVirtualKeyCode: 86, modifiers: 2 })
    }
    await paste('# một\n- [ ] hai\n')
    await sleep(100)
    const small = await p.run(`{ const all = spike.text.split('\\n'); const at = all.indexOf('# một'); [all.length - ${before}, all.slice(at - 1, at + 3), [...document.getElementById('source').children].slice(at - 1, at + 3).map(e => e.className)] }`)
    const from = await p.run(`performance.now()`)
    await paste(Array.from({ length: 150 }, (_, i) => `- [ ] dòng ${i}`).join('\n') + '\n')
    const ms = await p.run(`new Promise(ok => requestAnimationFrame(() => setTimeout(() => ok(Math.round(performance.now() - ${from})))))`)
    const isWhole = await p.run(`spike.text.includes(Array.from({ length: 150 }, (_, i) => '- [ ] dòng ' + i).join('\\n') + '\\n62: ghi chép')`)
    for (let i = 0; i < 3; i++) await undo()
    return [...small, `150 lines more: ${isWhole ? 'right' : 'WRONG'}, ${ms} ms`, await p.run(`spike.text === old ? 'three undos bring all back' : 'UNDO IS WRONG'`)]
  })
  await part('source: 40 lines selected and deleted, then undone', () => p.run(`(async () => { const wait = () => new Promise(ok => setTimeout(ok, 50)); const s = document.getElementById('source'); const n = spike.text; getSelection().setBaseAndExtent(s.children[20], 0, s.children[60], 0); document.execCommand('delete'); await wait(); const short = spike.text; document.getElementById('undo').click(); await wait(); return [n.split('\\n').length - short.split('\\n').length, spike.text === n] })()`))
  await part('source memory', p.memory)
  await p.run(`spike.go('visual')`)
  await part('visual opened', () => p.run('spike.times'))
  await part('visual scroll', () => p.frames(() => swipe(p)))
  await part('visual: composing in a task', async () => {
    await p.run(`{ const v = document.getElementById('visual'); document.getElementById('scroller').scrollTop = 0; v.focus(); const s = v.querySelector('.task > span'); getSelection().collapse(s.firstChild, 4) }; 0`)
    return compose(p, 'tiếng')
  })
  await part('visual: composing in code', async () => {
    await p.run(`getSelection().collapse(document.querySelector('#visual pre').firstChild, 6); 0`)
    return compose(p, 'được')
  })
  await part('visual: Markdown after it', () => p.run(`spike.text.split('\\n').slice(4, 12)`))
  await part('visual: Return in a task', async () => {
    await p.run(`{ const s = document.querySelector('#visual .task > span'); getSelection().collapse(s.firstChild, 9) }; 0`)
    await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
    await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    await sleep(100)
    return p.run(`spike.text.split('\\n').slice(5, 10)`)
  })
  await part('visual: one selection over paragraph, task and code', async () => {
    await p.run(`{ const v = document.getElementById('visual'); const para = [...v.children].findLast((e, i) => i < 5 && e.nodeName === 'P' && e.textContent); const pre = v.querySelector('pre'); getSelection().setBaseAndExtent(para.firstChild, 10, pre.firstChild, 30); para.scrollIntoView() }; 0`)
    await p.picture(`phone-visual-selection-${throttle}.png`)
    return p.run(`getSelection().toString().slice(-160)`)
  })
  await part('visual: that selection deleted', async () => {
    await p.run(`document.execCommand('delete')`)
    await sleep(200)
    return p.run(`spike.text.split('\\n').slice(0, 12)`)
  })
  await part('visual: undone', async () => { await p.run(`document.execCommand('undo')`); await sleep(200); return p.run(`spike.text.split('\\n').slice(0, 12)`) })
  await part('visual memory', p.memory)
  await p.run(`spike.go('read')`)
  await part('read opened', () => p.run('spike.times'))
  await part('read scroll', () => p.frames(() => swipe(p)))
  await p.picture(`phone-read-${throttle}.png`)
  await part('read: accessibility', async () => {
    await p.send('Accessibility.enable')
    const { nodes } = await p.send('Accessibility.getFullAXTree')
    const roles = {}
    for (const n of nodes) if (!n.ignored) roles[n.role?.value] = (roles[n.role?.value] ?? 0) + 1
    await p.send('Accessibility.disable')
    return roles
  })
  await part('sheet and back', async () => {
    await p.run(`document.getElementById('open').click()`)
    await sleep(300)
    await p.picture(`phone-sheet-${throttle}.png`)
    await p.run(`history.back()`)
    await sleep(300)
    return p.run(`[document.getElementById('checks').open, location.href.endsWith('index.html')]`)
  })
  await p.close()
}

for (const throttle of [1, 4]) {
  console.log(`\n== Canvas page of ui.web, processor slowed ${throttle} times`)
  const p = await open(`${base}/web/index.html`, throttle)
  await part('first paint ms', async () => p.paint.toFixed(0))
  await part('started', () => p.run('started'))
  await sleep(500)
  await p.picture(`canvas-note-${throttle}.png`)
  await part('swipe on the note', async () => {
    const before = (await p.send('Page.captureScreenshot', { format: 'png' })).data
    const f = await p.frames(() => swipe(p, -1500))
    const after = (await p.send('Page.captureScreenshot', { format: 'png' })).data
    await p.picture(`canvas-swiped-${throttle}.png`)
    return `${before === after ? 'NOTHING CHANGED' : 'the picture changed'}; ${f}`
  })
  const wheel = n => async () => { for (let i = 0; i < n; i++) { p.run(`document.elementFromPoint(200, 500).dispatchEvent(new WheelEvent('wheel', { deltaY: 40, clientX: 200, clientY: 500, bubbles: true, cancelable: true })); 0`); await sleep(16) } }
  await part('note scrolled by a wheel', () => p.frames(wheel(90)))
  await part('tap on the note: what has the focus', async () => {
    await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 400 }] })
    await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await sleep(300)
    return p.run(`document.activeElement.nodeName + '#' + document.activeElement.id + ', editable: ' + !!document.activeElement.matches('input,textarea,[contenteditable=true]')`)
  })
  await part('accessibility', async () => {
    await p.send('Accessibility.enable')
    const { nodes } = await p.send('Accessibility.getFullAXTree')
    return nodes.filter(n => !n.ignored).map(n => `${n.role?.value}${n.name?.value ? ` "${n.name.value.slice(0, 30)}"` : ''}`).slice(0, 40).join(', ')
  })
  await part('memory', p.memory)
  await part('list', async () => {
    const at = await p.run(`{ const b = [...document.querySelectorAll('button')].find(b => /Việc/.test(b.ariaLabel ?? b.textContent) || /Việc/.test(b.getAttribute('aria-label') ?? '')); const r = b?.getBoundingClientRect(); r ? [r.x + r.width / 2, r.y + r.height / 2] : null }`)
    if (!at) return 'no button found'
    await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] })
    await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await sleep(400)
    await p.picture(`canvas-list-${throttle}.png`)
    return p.frames(wheel(90))
  })
  await p.close()
}
stop(0)
