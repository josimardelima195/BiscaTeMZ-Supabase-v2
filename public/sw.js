// Never cache private pages, API responses, messages or account data.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()))
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()))
self.addEventListener("fetch",event=>{
 const req=event.request
 if(req.mode!=="navigate"||req.method!=="GET"||new URL(req.url).origin!==self.location.origin)return
 event.respondWith(fetch(req).catch(()=>new Response(
  '<!doctype html><html lang="pt-MZ"><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>DjobaJá</title><body style="margin:14vh auto;text-align:center;font:17px system-ui;color:#073d34;background:#eef9f3"><h1>DjobaJá</h1><p>Sem ligação à internet.</p><a href="" style="color:#066b50">Tentar novamente</a></body></html>',
  {status:503,headers:{"Content-Type":"text/html; charset=UTF-8","Cache-Control":"no-store"}}
 )))
})
