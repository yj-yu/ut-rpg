// 정문 자리 검사(브라우저 없이): 땅에 닿는 정문 부품(기둥, 돌, 담)이 차도 위에 서 있는지, 길이 문 안으로 지나는지 본다.
// 쓰기: node tests/gatefit.js ../jbnu-rpg ../kumoh-rpg ...   (학교 폴더, 없으면 이 폴더)
// 자리 계산은 엔진과 같은 campus-gatefit.js(GateFit.place)를 쓴다. 손볼 곳이 있으면 종료 코드 1.
const fs = require("fs"), path = require("path"), vm = require("vm");
const GF = require(path.join(__dirname, "..", "campus-gatefit.js"));
const D2R = Math.PI / 180;

function loadSchool(dir) {
  const noop = () => {}, el = { style: { setProperty: noop } };
  const ctx = { window: {}, document: { addEventListener: noop, querySelector: () => null, documentElement: el }, location: { search: "" }, navigator: {}, console };
  ctx.window.window = ctx.window; ctx.self = ctx.window;
  vm.createContext(ctx);
  try { vm.runInContext(fs.readFileSync(path.join(dir, "school.js"), "utf8"), ctx); } catch (e) { return null; }
  return ctx.window.SCHOOL || null;
}
function check(dir) {
  const S = loadSchool(dir); if (!S) return { err: "school.js 못 읽음" };
  let D; try { D = JSON.parse(fs.readFileSync(path.join(dir, "campus.json"), "utf8")); } catch (e) { return { err: "campus.json 없음" }; }
  const roads = GF.roadsOf(D), res = [];
  for (const o of S.landmarks || []) {
    if (o.kind !== "gate" || !o.at || o.fit === false) continue;
    const P = GF.place(D, o), hits = [];
    GF.overlap(roads, GF.footprints(Object.assign({}, o, { w: P.w })), P.x, P.z, P.yaw, hits);
    // 길이 문 안쪽을 지나는지: 정문 가로축(지역 z=0) 위, 가장 안쪽 기둥 사이에서 차도 선분이 가로지르는지
    const fp = GF.footprints(Object.assign({}, o, { w: P.w })).filter(f => Math.abs(f[1]) < 4);
    const inner = Math.min(...fp.map(f => Math.abs(f[0]) - f[2]), (P.w || 16) / 2);
    const c = Math.cos(P.yaw), s = Math.sin(P.yaw), loc = q => { const dx = q[0] - P.x, dz = q[1] - P.z; return [dx * c - dz * s, dx * s + dz * c]; };
    let through = null;
    for (const rd of roads) { const L = rd.p.map(loc); for (let i = 1; i < L.length; i++) {
      const [ax, az] = L[i - 1], [bx, bz] = L[i]; if ((az > 0) === (bz > 0) || az === bz) continue;
      const t = az / (az - bz), xc = ax + (bx - ax) * t; if (Math.abs(xc) > inner) continue;
      const ang = Math.round(Math.atan2(Math.abs(bz - az), Math.abs(bx - ax)) / D2R);
      if (!through || Math.abs(xc) < Math.abs(through.x)) through = { t: rd.t, x: +xc.toFixed(1), ang };
    } }
    res.push({ id: o.id, style: o.style || "arch", rot: o.rot, moved: +P.moved.toFixed(1), through, inner: +inner.toFixed(1), hits });
  }
  return { res };
}
if (require.main === module) {
  const dirs = process.argv.slice(2); if (!dirs.length) dirs.push(".");
  let bad = 0;
  for (const d of dirs) {
    const r = check(d), n = path.basename(path.resolve(d));
    if (r.err) { console.log(n, "건너뜀:", r.err); continue; }
    for (const g of r.res) {
      const minor = g.hits.every(h => h.over < .5), ok = minor && (g.through ? g.through.ang > 50 : g.rot != null);
      if (!ok) bad++;
      console.log(`${ok ? "ok " : "BAD"} ${n} ${g.id} ${g.style} rot=${g.rot ?? "-"} 옮김 ${g.moved}m ${g.through ? `길=${g.through.t}(가운데서 ${g.through.x}m, ${g.through.ang}도, 안쪽 폭 ${g.inner * 2}m)` : g.rot != null ? "길 없는 문(방향 고정)" : "문 안으로 지나는 차도 없음"} 차도 위 부품 ${g.hits.length}${g.hits.length ? " " + JSON.stringify(g.hits.slice(0, 4)) : ""}`);
    }
  }
  console.log(bad ? `정문 ${bad}곳 손볼 것` : "정문 모두 길이 문 안으로 지나게 서 있음");
  process.exitCode = bad ? 1 : 0;
}
module.exports = { check };
