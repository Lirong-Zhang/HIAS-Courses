const CACHE_NAME = 'my-schedule-v17';
const files = ['./','./index.html','./style.css','./courses.js','./planner.js','./changes.js',
  './channel.js','./merge.js','./sync-ui.js','./quick.js',
  './weather.css','./weather.js','./syllabus.js','./lake.svg','./app.js','./manifest.webmanifest',
  './icons/icon-192.png','./icons/icon-512.png','./icons/icon-maskable-512.png'];
const paths = new Set(files.map(s=>new URL(s,self.registration.scope).pathname));
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(files.map(f=>new Request(f,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(/^my-schedule-v\d+$/.test(key)&&key!==CACHE_NAME)await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||!paths.has(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    const cached=await cache.match(req,{ignoreSearch:true});
    if(url.pathname.endsWith('manifest.webmanifest'))return fetch(req).catch(()=>cached);
    return cached||fetch(req);
  })());
});
