/* Public offline shell only. Authenticated responses, RSC and private files are never cached. */
const SHELL="school-admin-public-offline-v1";
const pages=["/en/offline","/ur/offline"];
const staticAsset=(url)=>url.origin===self.location.origin&&url.pathname.startsWith("/_next/static/")&&!url.search;
async function publicFetch(path){
  const response=await fetch(path,{credentials:"omit",cache:"reload"});
  if(!response.ok||/no-store|private/i.test(response.headers.get("cache-control")||""))throw new Error("Public shell unavailable");
  return response;
}
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(SHELL);
    for(const page of pages){
      const response=await publicFetch(page);
      const html=await response.clone().text();
      const assets=new Set([...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match=>new URL(match[1],self.location.origin)).filter(staticAsset).map(url=>url.pathname));
      await Promise.all([...assets].map(async path=>cache.put(path,await publicFetch(path))));
      await cache.put(page,response);
    }
  })());
});
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin)return;
  if(staticAsset(url)){
    event.respondWith((async()=>{
      const cache=await caches.open(SHELL),hit=await cache.match(url.pathname);
      if(hit)return hit;
      const response=await publicFetch(url.pathname);
      await cache.put(url.pathname,response.clone());return response;
    })());return;
  }
  if(request.mode!=="navigate"||url.pathname.startsWith("/api/"))return;
  event.respondWith((async()=>{
    try{return await fetch(request);}
    catch(error){
      const target=url.pathname.startsWith("/ur")?"/ur/offline":"/en/offline";
      const cache=await caches.open(SHELL),fallback=await cache.match(target);
      if(!fallback)throw error;
      return url.pathname===target?fallback:Response.redirect(new URL(target,self.location.origin).href,302);
    }
  })());
});
