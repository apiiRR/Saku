const nameCache='saku-v23'
self.oninstall=e=>e.waitUntil(caches.open(nameCache).then(c=>c.addAll(['./','index.html','app.js?v=23','intake.js?v=23','savings.js?v=23','accounts.js?v=23','overview.js?v=23','live.js?v=23','badges.js?v=23','logos/bankmandiri.png','logos/bri.png','logos/gopay.png','logos/jago.png','logos/shopeepay.png','icons.js','csv.js','cat.svg','192.png','512.png','n.woff2','b.woff2','app.webmanifest'].map(path=>new Request(path,{cache:'reload'})))))
self.onfetch=e=>{if(new URL(e.request.url).origin===location.origin)e.respondWith(caches.open(nameCache).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)))}
self.onactivate=e=>e.waitUntil(Promise.all(['saku-v1','saku-v2','saku-v3','saku-v4','saku-v5','saku-v6','saku-v7','saku-v8','saku-v9','saku-v10','saku-v11','saku-v12','saku-v13','saku-v14','saku-v15','saku-v16','saku-v17','saku-v18','saku-v19','saku-v20','saku-v21','saku-v22'].map(k=>caches.delete(k))).then(()=>self.clients.claim()))
self.skipWaiting()
