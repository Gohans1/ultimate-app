// Shows what the program sends while no page of it is in sight, see `wire.Pushed`.
addEventListener('install', () => skipWaiting())

addEventListener('push', event => event.waitUntil((async () => {
  const pages = await clients.matchAll({ type: 'window' })
  const { tag, app, text: en, vi, is_alarm: isAlarm, until } = event.data.json()
  const text = vi && navigator.language.startsWith('vi') ? vi : en
  if (tag !== 'app.test' && pages.some(page => page.visibilityState === 'visible')) return
  if (until && until < Date.now()) return
  const end = text.indexOf('. '), title = end < 0 ? text : text.slice(0, end), body = end < 0 ? '' : text.slice(end + 2)
  await registration.showNotification(title, { tag, body, data: app, badge: '/badge.png', icon: '/192.png', requireInteraction: isAlarm, renotify: isAlarm, timestamp: until ?? Date.now() })
})()))

addEventListener('notificationclick', event => {
  event.notification.close()
  const place = `/${event.notification.data}`
  event.waitUntil((async () => {
    const [page] = await clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (!page) return clients.openWindow(place)
    await page.focus()
    page.postMessage(place)
  })())
})
