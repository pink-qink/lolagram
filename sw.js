// Держит копию Лолаграма на устройстве: открывается сразу, даже если сайт недоступен. Свежая версия качается следом.
const BOX = 'lolagram-page', PAGE = new URL('./', self.registration.scope).href
const FILES = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-mask.png', 'icon-apple.png'].map(f => new URL(f, PAGE).href)

async function refresh() {
  const r = await fetch(PAGE, { cache: 'no-cache' }); if (!r.ok) throw Error('HTTP ' + r.status)
  const html = await r.clone().text(); if (!html.trimEnd().endsWith('</html>')) throw Error('страница пришла не целиком') // обрезанную не храним
  const box = await caches.open(BOX), old = await box.match(PAGE), was = old && await old.text()
  if (was === html) return r
  await box.put(PAGE, r.clone())
  if (was) for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage('fresh')
  return r
}
self.addEventListener('install', e => e.waitUntil((async () => { await refresh(); await (await caches.open(BOX)).addAll(FILES); await self.skipWaiting() })()))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  const u = e.request.url.split(/[?#]/)[0]
  if (e.request.method !== 'GET' || !u.startsWith(PAGE)) return
  if (u === PAGE || u === PAGE + 'index.html') {
    const net = refresh(); e.waitUntil(net.catch(() => {}))
    e.respondWith(caches.match(PAGE).then(c => c || net))
  } else if (FILES.includes(u)) e.respondWith(caches.match(u).then(c => c || fetch(e.request)))
})
// Нажали на уведомление: показываем Лолаграм и открываем нужный чат
self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window' }), c = all.find(c => c.focused) || all[0]
    if (!c) return self.clients.openWindow(PAGE)
    await c.focus().catch(() => {}); c.postMessage({ open: e.notification.data?.fid })
  })())
})
