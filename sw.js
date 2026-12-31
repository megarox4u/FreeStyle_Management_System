/* FreeStyle offline cache. Raise V if you change the script links below. */
const V='freestyle-v1';
const LIBS=[
'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js',
'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
];
const PAGE='./index.html';

self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(V);
  await c.add(new Request(PAGE,{cache:'reload'}));
  await Promise.all(LIBS.map(u=>fetch(u,{mode:'no-cors',signal:AbortSignal.timeout(20000)}).then(r=>c.put(u,r)).catch(()=>{})));
  await self.skipWaiting();
})()));

self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith('freestyle-')&&k!==V) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);
  if(q.method!=='GET') return;
  const page=q.mode==='navigate'&&u.origin===location.origin;
  /* sign-in and database traffic is never touched: Firebase handles that itself */
  if(!page&&!LIBS.includes(q.url)) return;
  e.respondWith((async()=>{
    const c=await caches.open(V);
    if(page){
      /* newest page when online; saved copy if offline or the network takes over 4s */
      try{
        const r=await fetch(q,{signal:AbortSignal.timeout(4000)});
        if(r.ok&&(u.pathname.endsWith('/')||u.pathname.endsWith('/index.html'))) await c.put(PAGE,r.clone());
        return r;
      }catch(x){return (await c.match(PAGE))||Response.error()}
    }
    const hit=await c.match(q.url);
    if(hit) return hit;
    const r=await fetch(q);
    await c.put(q.url,r.clone());
    return r;
  })());
});
