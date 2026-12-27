// Each release populates its own cache before replacing the previous one.
const files=["survey.js","nature-geo.js","nature-model.js","nature.js","return.js","wells.js","nature.css","return.css","wells.css","gazelle.css","gazelle-model.js","gazelle-log.js","gazelle.js","survey26.js","cover26.js", "aerial.js", "Heebo-OFL.txt", "catalog.js", "credits.js", "en.woff2", "he.woff2", "hike.js", "icon180.png", "icon192.png", "icon512.png", "icons.js", "images/ch36.jpg", "images/ch44.jpg", "images/ch80.jpg", "images/cis.jpg", "images/cis2.jpg", "images/field.jpg", "images/house.jpg", "images/mandate.jpg", "images/niches.jpg", "images/north.jpg", "images/pef.jpg", "images/press.jpg", "images/steps.jpg", "images/tomb.jpg", "images/view.jpg", "images/walls.jpg", "index.html", "journal.js", "land.js", "logo.svg", "manifest.webmanifest", "map.js", "start.js", "style.css", "terra.js", "terrain.png", "tiles/9783-6668.jpg", "tiles/9783-6669.jpg", "tiles/9783-6670.jpg", "tiles/9784-6668.jpg", "tiles/9784-6669.jpg", "tiles/9784-6670.jpg", "tiles/9785-6668.jpg", "tiles/9785-6669.jpg", "tiles/9785-6670.jpg", "ui.js"], root=self.registration.scope, prefix='nattif:'+new URL(root).pathname+':',key=prefix+'trail-nature-261227-1'
const abs=f=>new URL(f,root).href
async function check(repair){
 const cache=await caches.open(key)
 let hits=await cache.keys(),ready=new Set(hits.map(h=>h.url)),missing=files.filter(f=>!ready.has(abs(f)))
 if(missing.length&&!repair)return false
 for(let j=0;j<missing.length;j+=4)await Promise.all(missing.slice(j,j+4).map(async f=>{
  const res=await fetch(abs(f),{cache:'reload',credentials:'same-origin'})
  if(!res.ok||res.redirected||f!=='index.html'&&res.headers.get('content-type')?.includes('text/html'))throw Error('Unexpected asset: '+f)
  await cache.put(abs(f),res)
 }))
 return files.every(f=>ready.has(abs(f)))||check(false)
}
self.addEventListener('install',event=>event.waitUntil(check(true).then(ok=>{if(!ok)throw Error('Cache incomplete');return self.skipWaiting()})))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==key)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('message',event=>{
 if(!event.ports[0])return
 event.waitUntil(check(event.data?.cmd==='repair').then(ok=>event.ports[0].postMessage(ok),()=>event.ports[0].postMessage(false)))
})
self.addEventListener('fetch',event=>{
 let u=new URL(event.request.url);if(event.request.method!=='GET'||!u.href.startsWith(root))return
 let name=u.pathname.slice(new URL(root).pathname.length)||'index.html'
 if(!files.includes(name))return
 event.respondWith((async()=>{let cache=await caches.open(key);let hit=await cache.match(abs(name));if(hit)return hit;let fresh=await fetch(abs(name));if(fresh.ok&&!fresh.redirected)await cache.put(abs(name),fresh.clone());return fresh})())
})
