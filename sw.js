/* sw.js: 서비스 워커(campus-mobile.js가 등록). 홈 화면 앱, 다시 올 때 빠른 로딩, 인터넷이 끊겨도 혼자 놀기.
   - 배포 때 pages.yml이 붙이는 ?v=<커밋> 주소(스크립트, css, campus.json)는 바뀌지 않으니 캐시에서 바로 준다.
     새 v가 들어오면 같은 캐시의 옛 v 항목은 지운다.
   - 그 밖(index.html, content/*.json, 모델)은 늘 네트워크 먼저, 실패할 때만 캐시.
   - 다른 출처(멀티플레이 서버, 날씨 API)와 GET이 아닌 요청은 건드리지 않는다.
   - 같은 github.io 아래 여러 학교가 있으므로 캐시 이름에 자기 범위(scope)를 넣는다. */
const CACHE = "campus-rpg:" + self.registration.scope;
let pruned = "";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const v = url.searchParams.get("v");
  e.respondWith(v ? cacheFirst(req, v) : networkFirst(req));
});

async function cacheFirst(req, v) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === "basic") { cache.put(req, res.clone()); if (pruned !== v) { pruned = v; prune(cache, v); } }
  return res;
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === "basic") cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req) || (req.mode === "navigate" && (await cache.match(req, { ignoreSearch: true }) || await cache.match(self.registration.scope) || await cache.match(self.registration.scope + "index.html", { ignoreSearch: true })));
    if (hit) return hit;
    throw err;
  }
}

async function prune(cache, v) {
  for (const key of await cache.keys()) {
    const k = new URL(key.url).searchParams.get("v");
    if (k && k !== v) await cache.delete(key);
  }
}
