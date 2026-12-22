// Online-only. No private content is retained in Cache Storage.
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
  if(event.request.mode!=='navigate')return
  event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Astral 離線</title><body style="background:#191921;color:#eee;padding:2em;font-family:sans-serif"><h1>主機未連線</h1><p>請確認電腦與 Tailscale 已上線，然後重新開啟 Astral。</p></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})))
})
