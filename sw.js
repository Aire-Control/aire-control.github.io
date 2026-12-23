const C='aa-v22',CORE=['./','index.html','maps.json','pt.json','manifest.json','icon-192.png','icon-512.png','sim.js','sim-kit.js','sim-lessons.js','les-comp.js','les-ciclo.js','les-elec.js','les-split.js','les-hel.js','lib/three.module.min.js','lib/OrbitControls.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const img=e.request.url.includes('/img/');
 e.respondWith(img
  ?caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{const cp=n.clone();caches.open(C).then(c=>c.put(e.request,cp));return n}))
  :fetch(e.request,{cache:'no-cache'}).then(n=>{const cp=n.clone();caches.open(C).then(c=>c.put(e.request,cp));return n}).catch(()=>caches.match(e.request)));
});
