/* campus-facades.js: 건물 외벽 종류. world.js 가 건물 벽을 세울 때 이 꾸러미(KRPG.facadeKit)로 건물마다 외벽 종류를 고르고 무늬를 입힌다.
   외벽은 무늬 한 장(4x4칸 아틀라스)에 종류마다 두 칸(위층, 1층)이 있고, 셰이더가 정점의 종류 번호로 칸을 고른다. 그리기 호출은 그대로 2번(벽, 지붕).
   종류: ribbon(노출 콘크리트 띠창) brick(붉은 벽돌) glass(유리 커튼월) dorm(기숙사 발코니) villa(다세대 빌라, 1층 필로티) shop(근생 상가, 층마다 간판) apt(아파트) stone(화강석 판 사무동)
   학교마다 school.js 에 SCHOOL.facades 를 둘 수 있다:
     { mix: {brick:.6, ribbon:.3, glass:.1},   캠퍼스 안 건물 기본 섞기(건물 kind 별 기본값을 덮는다)
       kind: {dorm:"dorm", library:"glass"},   kind(lecture lab dorm food library club admin other)별 종류 또는 섞기
       names: [["본관|대학본부","stone"], ["도서관","glass","#f0c060"]],  건물 이름 정규식 -> 종류(앞에서부터 처음 맞는 것), 셋째 칸은 그 건물만의 색(곱함, 없으면 ""), 넷째 칸은 모양 {eave: 처마 깊이 m}. 종류를 ""로 두면 종류는 다음 규칙이 고르고 색, 모양만 준다
       tint: {brick:"#b06048"},                종류별 기본 색(정점 색, 무늬에 곱함)
       brick: "#c9a45c",                       캠퍼스 벽돌 자체 색(노란 벽돌, 밤색 벽돌처럼 곱하기로 안 되는 색). 아틀라스를 그릴 때 쓴다
       roof: "green" }                         캠퍼스 밖 평지붕 색 기본(green 초록 방수 페인트, gray)
   OSM 건물 하나만 고치려면 tools/site.json overrides 에 "fs":"glass" 를 둔다(campus.json 건물의 fs).
   캠퍼스 밖 건물은 크기와 높이, 큰길과의 거리로 집(경사 지붕), 빌라, 상가, 아파트, 사무동을 고른다.
   API: KRPG.facadeKit {NAMES, atlas(tier), choose(b, ctx), tint(style, r, b), floorH(style), bay(style), patch(material, uniforms)} . 결과는 KRPG.buildingStyles {count, names}. */
(function () {
  "use strict";
  const K = window.KRPG = window.KRPG || {};
  const NAMES = ["ribbon", "brick", "glass", "dorm", "villa", "shop", "apt", "stone"];
  const IDX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
  const FH = { ribbon: 3.8, brick: 3.8, glass: 4.0, dorm: 3.2, villa: 2.9, shop: 3.6, apt: 2.9, stone: 3.9 };
  const BAY = { ribbon: 3.0, brick: 3.2, glass: 3.2, dorm: 3.4, villa: 3.0, shop: 4.2, apt: 3.8, stone: 2.6 };
  // 종류별 정점 색 후보(무늬 색에 곱한다). 무늬가 이미 재료 색을 가진 것(brick, glass)은 흰색 가까이
  const TINT = {
    ribbon: ["#ffffff", "#f3efe6", "#e9eaec", "#f6f0e2", "#e4e1da"],
    brick: ["#ffffff", "#f4e6dc", "#e8d6cc", "#fff2e6"],
    glass: ["#ffffff", "#e6f2f2", "#eef0ff", "#f2f6ee"],
    dorm: ["#fff8ec", "#f6ece0", "#eef1f4", "#fbf3e8"],
    villa: ["#ffffff", "#f2dcc6", "#e6d2bf", "#fff0dc", "#d9c6b6", "#efe6da"],
    shop: ["#ffffff", "#f0ece6", "#e4e6ea", "#f6efe4"],
    apt: ["#ffffff", "#f6f2ea", "#eef0f2", "#f8efe2"],
    stone: ["#ffffff", "#f0ebe4", "#e6e2dc", "#f4efe6"]
  };
  // 캠퍼스 안 kind 별 기본 섞기(한국 대학 캠퍼스: 70~90년대 콘크리트와 붉은 벽돌이 많고, 새 건물은 유리와 화강석)
  const KIND = {
    lecture: { ribbon: .42, brick: .36, stone: .14, glass: .08 }, lab: { ribbon: .4, stone: .25, glass: .2, brick: .15 },
    dorm: { dorm: .8, brick: .2 }, food: { ribbon: .5, brick: .3, glass: .2 }, library: { stone: .45, glass: .3, brick: .25 },
    club: { ribbon: .6, brick: .4 }, admin: { stone: .55, brick: .45 }, other: { ribbon: .5, brick: .35, stone: .15 }
  };
  const pick = (mix, r) => { if (typeof mix === "string") return mix; let s = 0; for (const k in mix) s += mix[k]; let t = r * s; for (const k in mix) { if ((t -= mix[k]) <= 0) return k; } return Object.keys(mix)[0]; };

  /* 무늬 그리기: 칸 256px = 한 칸 너비(BAY) x 한 층(FH). 칸 위쪽이 층 위, 아래 끝에 층 띠(슬래브).
     유리는 파란 기(b > r)로 그려야 밤 창 불빛과 노을 반사가 그 자리에 생긴다. 간판 자리는 순 자홍(#ff00ff)으로 그리면 셰이더가 칸마다 다른 간판 색으로 바꾼다. */
  function atlas(tier) {
    const N = tier === "low" ? 512 : 1024, c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d"), S = N / 1024;
    let sd = 17; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    const grain = (n, a) => { for (let i = 0; i < n; i++) { const v = rn() < .5 ? "0,0,0" : "255,255,255"; x.fillStyle = `rgba(${v},${a * (.4 + rn())})`; x.fillRect(rn() * 256, rn() * 256, 1 + rn() * 3, 1 + rn() * 2); } };
    const glass = (a, b, w, h, dark) => { // 유리 한 장: 하늘 비친 그라데이션 + 사선 반사
      const g = x.createLinearGradient(0, b, 0, b + h);
      if (dark) { g.addColorStop(0, "#6f93b3"); g.addColorStop(.5, "#45678a"); g.addColorStop(1, "#33506e"); }
      else { g.addColorStop(0, "#a9c4dd"); g.addColorStop(.55, "#7f9fc0"); g.addColorStop(1, "#6a8bad"); }
      x.fillStyle = g; x.fillRect(a, b, w, h);
      x.fillStyle = "rgba(255,255,255,.13)"; x.beginPath(); x.moveTo(a + w * .18, b); x.lineTo(a + w * .5, b); x.lineTo(a + w * .12, b + h); x.lineTo(a, b + h); x.lineTo(a, b + h * .7); x.closePath(); x.fill();
    };
    const frameWin = (a, b, w, h, opt = {}) => { // 창틀 + 유리 두 장 + 가로 살
      R(a - 3, b - 3, w + 6, h + 6, opt.frame || "#c8ccd0");
      const half = opt.single ? w : (w - 6) / 2;
      glass(a, b, half, h, opt.dark); if (!opt.single) { glass(a + half + 6, b, half, h, opt.dark); R(a + half, b, 6, h, opt.frame || "#b4b9be"); }
      if (opt.transom) R(a, b + h * .3, w, 4, opt.frame || "#c8ccd0");
    };
    const slab = (col, y = 236) => { R(0, y, 256, 256 - y, col); R(0, y, 256, 3, "rgba(255,255,255,.35)"); R(0, 252, 256, 4, "rgba(0,0,0,.14)"); };
    const sill = (a, b, w) => { R(a, b, w, 7, "#ece9e2"); R(a + 2, b + 7, w - 4, 5, "rgba(0,0,0,.16)"); };
    const sign = (a, b, w, h) => { // 간판 바탕(자홍 자리) + 한글처럼 보이는 흰 글자 덩어리
      R(a, b, w, h, "#ff00ff"); R(a, b + h, w, 3, "rgba(0,0,0,.25)");
      const gh = h * .56, gy = b + (h - gh) / 2; let gx = a + 8 + rn() * w * .2; const end = a + w * (.55 + rn() * .35);
      x.fillStyle = "#ffffff";
      while (gx + gh * .8 < end) { const k = Math.floor(rn() * 3), s = gh / 3;
        if (k === 0) { x.fillRect(gx, gy, s * .7, gh); x.fillRect(gx + s, gy, s * 1.3, s * .7); x.fillRect(gx + s, gy + s * 2.2, s * 1.3, s * .7); }
        else if (k === 1) { x.fillRect(gx, gy, gh * .8, s * .7); x.fillRect(gx + gh * .3, gy, s * .7, gh); x.fillRect(gx, gy + gh - s * .7, gh * .8, s * .7); }
        else { x.fillRect(gx, gy, s * .7, gh * .6); x.fillRect(gx, gy + gh * .45, gh * .8, s * .6); x.fillRect(gx + gh * .55, gy, s * .7, gh); }
        gx += gh * 1.05; } };
    const bricks = (y0, y1, base) => { // 벽돌 쌓기(줄눈 밝게), 한 줄 6px
      R(0, y0, 256, y1 - y0, "#cfc4b8");
      for (let y = y0, row = 0; y < y1; y += 6, row++) for (let bx = (row % 2) * -14; bx < 256; bx += 28) {
        const v = rn(); x.fillStyle = v < .2 ? shade(base, -18) : v < .4 ? shade(base, 12) : v < .5 ? shade(base, -30) : base; x.fillRect(bx + 1, y + 1, 26, 4.6);
      }
    };
    function shade(hex, d) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + d)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
    // ti 칸에 그린다(텍스처 flipY: 아틀라스 행 row 는 아래에서부터)
    const tile = (ti, fn) => { const col = ti % 4, row = Math.floor(ti / 4); x.save(); x.scale(S, S); x.translate(col * 256, (3 - row) * 256); x.beginPath(); x.rect(0, 0, 256, 256); x.clip(); fn(); x.restore(); };

    // 0 ribbon: 노출 콘크리트, 가로로 이어진 띠창
    tile(0, () => { R(0, 0, 256, 256, "#d9d6cf"); grain(700, .035); R(0, 66, 256, 112, "#5c6873"); for (let i = 0; i < 4; i++) { glass(i * 64 + 4, 70, 58, 104); R(i * 64, 70, 4, 104, "#b9bdc1"); } R(0, 70, 256, 4, "#b9bdc1"); R(0, 104, 256, 4, "#b9bdc1"); sill(0, 178, 256); slab("#cdc9c1", 226); for (let i = 0; i < 256; i += 64) R(i, 190, 2, 36, "rgba(0,0,0,.08)"); });
    tile(1, () => { R(0, 0, 256, 256, "#cfccc4"); grain(600, .04); R(0, 40, 256, 200, "#4e5a64"); for (let i = 0; i < 4; i++) { glass(i * 64 + 5, 46, 54, 194, true); R(i * 64, 40, 5, 200, "#a9afb5"); } R(0, 40, 256, 5, "#a9afb5"); R(0, 120, 256, 4, "#a9afb5"); R(0, 0, 256, 34, "#c4c0b8"); R(0, 30, 256, 6, "rgba(0,0,0,.2)"); R(0, 244, 256, 12, "#8d8b86"); });
    // 1 brick: 붉은 벽돌, 콘크리트 인방과 창턱 있는 펀치 창
    const BRK = ((window.SCHOOL && window.SCHOOL.facades) || {}).brick;
    const dim = (h, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(h.substr(i, 2), 16) * k).toString(16).padStart(2, "0")).join("");
    tile(2, () => { bricks(0, 256, BRK || "#a5533d"); R(52, 46, 152, 12, "#d8d4cb"); frameWin(60, 62, 136, 112, { transom: true, frame: "#e2e0da" }); sill(54, 178, 148); R(0, 230, 256, 8, "#cfc8bc"); R(0, 238, 256, 3, "rgba(0,0,0,.18)"); });
    tile(3, () => { bricks(0, 256, BRK ? dim(BRK, .94) : "#9d4c37"); R(40, 30, 176, 12, "#d8d4cb"); frameWin(48, 46, 160, 160, { transom: true, frame: "#e2e0da" }); R(0, 214, 256, 42, "#a19c94"); for (let i = 0; i < 256; i += 64) R(i, 214, 2, 42, "rgba(0,0,0,.18)"); R(0, 214, 256, 3, "rgba(255,255,255,.3)"); });
    // 2 glass: 유리 커튼월, 세로 멀리언과 층 사이 불투명 패널
    tile(4, () => { glass(0, 0, 256, 256, true); R(0, 0, 256, 8, "#3a4652"); R(0, 206, 256, 50, "#3c4a56"); R(0, 206, 256, 3, "#8e979f"); for (const m of [0, 128]) R(m, 0, 6, 256, "#8e979f"); R(0, 70, 256, 3, "#7f8890"); });
    tile(5, () => { glass(0, 0, 256, 256); R(0, 0, 256, 14, "#56626c"); for (const m of [0, 64, 128, 192]) R(m, 0, 5, 256, "#9aa3aa"); R(0, 60, 256, 4, "#9aa3aa"); x.fillStyle = "rgba(255,226,170,.18)"; x.fillRect(0, 64, 256, 192); R(96, 120, 64, 136, "#7f9fc0"); R(96, 120, 64, 4, "#cfd5da"); R(126, 120, 4, 136, "#cfd5da"); R(0, 248, 256, 8, "#7a7f84"); });
    // 3 dorm: 밝은 벽, 큰 창, 작은 발코니 난간
    tile(6, () => { R(0, 0, 256, 256, "#ece4d6"); grain(500, .03); frameWin(44, 52, 168, 120, { frame: "#e6e6e6" }); R(32, 150, 192, 6, "#7b858c"); for (let i = 34; i < 224; i += 9) R(i, 150, 3, 40, "#7b858c"); R(32, 186, 192, 4, "#7b858c"); R(26, 190, 204, 10, "#d6d0c6"); R(26, 200, 204, 6, "rgba(0,0,0,.18)"); slab("#dcd4c6", 232); });
    tile(7, () => { R(0, 0, 256, 256, "#e2dacb"); grain(500, .03); frameWin(30, 60, 196, 160, { frame: "#d9dcdf", transom: true }); R(20, 40, 216, 14, "#bfb6a8"); R(0, 236, 256, 20, "#a59f95"); });
    // 4 villa: 연한 벽돌(색은 정점 색), 작은 창과 방범창, 1층 필로티 주차장
    tile(8, () => { bricks(0, 256, "#c7a07a"); frameWin(62, 70, 132, 92, { frame: "#efefef" }); for (let i = 64; i < 194; i += 11) R(i, 66, 2, 100, "#5b6166"); R(60, 66, 136, 3, "#5b6166"); R(60, 164, 136, 3, "#5b6166"); sill(56, 168, 144); R(0, 234, 256, 8, "#e0d8cc"); });
    tile(9, () => { R(0, 0, 256, 256, "#2f3236"); x.fillStyle = "#454a50"; x.fillRect(0, 0, 256, 26); R(0, 0, 256, 22, "#d8d0c4"); R(0, 22, 256, 4, "rgba(0,0,0,.3)"); R(0, 26, 26, 230, "#d2cabd"); R(26, 26, 6, 230, "rgba(0,0,0,.25)"); R(40, 200, 200, 56, "#3a3d41"); R(90, 236, 80, 4, "#e8e2a0"); x.fillStyle = "rgba(255,240,200,.12)"; x.fillRect(120, 30, 30, 6); });
    // 5 shop: 근생 상가. 층마다 창 위 간판(자홍 자리), 1층 가게 유리와 큰 간판
    tile(10, () => { R(0, 0, 256, 256, "#d6d2ca"); for (let i = 0; i < 256; i += 64) for (let j = 0; j < 256; j += 32) { R(i, j, 63, 31, rn() < .5 ? "#d2cec5" : "#dad6ce"); } sign(14, 18, 228, 34); frameWin(20, 72, 216, 124, { frame: "#cdd1d4", transom: true }); sill(14, 200, 228); slab("#c9c4bb", 232); });
    tile(11, () => { R(0, 0, 256, 256, "#bdb8b0"); sign(0, 14, 256, 54); R(0, 68, 256, 10, "#6b6f73"); R(0, 78, 256, 178, "#3e4a55"); glass(8, 84, 116, 168); glass(132, 84, 116, 168); R(124, 78, 8, 178, "#8d9398"); x.fillStyle = "rgba(255,230,180,.22)"; x.fillRect(8, 140, 240, 112); R(0, 248, 256, 8, "#8a8780"); });
    // 6 apt: 흰 아파트, 넓은 발코니 확장 창, 층 띠
    tile(12, () => { R(0, 0, 256, 256, "#eeebe4"); grain(400, .025); R(14, 40, 228, 150, "#d0d2d4"); glass(20, 46, 70, 138); glass(93, 46, 70, 138); glass(166, 46, 70, 138); R(14, 104, 228, 4, "#d0d2d4"); R(14, 190, 228, 10, "#e2dfd8"); R(0, 214, 256, 22, "#dfdbd2"); R(0, 236, 256, 20, "#eeebe4"); R(0, 214, 256, 3, "rgba(0,0,0,.08)"); });
    tile(13, () => { R(0, 0, 256, 256, "#e6e2da"); R(0, 0, 256, 20, "#d6d1c8"); R(0, 20, 256, 236, "#353a40"); for (const m of [0, 128]) R(m, 20, 22, 236, "#e6e2da"); R(22, 20, 4, 236, "rgba(0,0,0,.3)"); R(150, 20, 4, 236, "rgba(0,0,0,.3)"); R(60, 120, 50, 136, "#7f9fc0"); });
    // 7 stone: 화강석 판, 세로로 긴 창
    tile(14, () => { R(0, 0, 256, 256, "#bdb8af"); grain(900, .045); for (let i = 0; i < 256; i += 64) R(i, 0, 2, 256, "rgba(0,0,0,.12)"); for (let j = 0; j < 256; j += 64) R(0, j, 256, 2, "rgba(0,0,0,.12)"); for (const a of [34, 150]) { R(a - 4, 26, 80, 198, "#5a636b"); frameWin(a, 30, 72, 190, { single: true, dark: true, frame: "#8c9399" }); R(a, 120, 72, 4, "#8c9399"); } });
    tile(15, () => { R(0, 0, 256, 256, "#b3aea5"); grain(900, .045); for (let i = 0; i < 256; i += 64) R(i, 0, 2, 256, "rgba(0,0,0,.12)"); R(20, 30, 216, 226, "#4a545c"); glass(26, 36, 100, 220, true); glass(130, 36, 100, 220, true); R(126, 36, 4, 220, "#8c9399"); R(20, 28, 216, 6, "#8c9399"); R(0, 240, 256, 16, "#8f8a82"); });

    const T = K.T || window.THREE, t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = tier === "low" ? 2 : 8; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.generateMipmaps = true;
    return t;
  }

  /* 고르기. ctx: {r(0~1 해시), area(바닥 면적), h(높이), roadD(큰길까지 거리), long(긴 변/짧은 변)} */
  function choose(b, ctx) {
    const F = (window.SCHOOL && window.SCHOOL.facades) || {};
    if (b.fs && IDX[b.fs] != null) return b.fs;
    // OSM building:material 이 있으면 그대로
    const MAT = { brick: "brick", glass: "glass", concrete: "ribbon", stone: "stone", granite: "stone", metal: "glass", plaster: "ribbon", cement_block: "ribbon" };
    if (b.mat && MAT[b.mat]) return MAT[b.mat];
    const bt = b.bt || "";
    if (bt === "dormitory") return "dorm";
    if (bt === "greenhouse") return "glass";
    if (b.in) {
      for (const [re, st] of F.names || []) { if (!st) continue; try { if (b.n && new RegExp(re).test(b.n)) return typeof st === "string" ? st : pick(st, ctx.r); } catch (e) {} }
      const k = b.k || "other";
      if (F.kind && F.kind[k]) return pick(F.kind[k], ctx.r);
      if (k === "dorm") return pick(KIND.dorm, ctx.r);
      if (F.mix && k !== "dorm") return pick(F.mix, ctx.r);
      // 이름으로 보이는 것: 기숙사, 생활관, 도서관, 본관
      if (/생활관|기숙사|학사|관생/.test(b.n || "")) return "dorm";
      if (/도서관/.test(b.n || "")) return pick(KIND.library, ctx.r);
      if (/본부|본관|행정/.test(b.n || "")) return pick(KIND.admin, ctx.r);
      if (ctx.h > 28) return pick({ glass: .45, stone: .35, ribbon: .2 }, ctx.r);
      return pick(KIND[k] || KIND.other, ctx.r);
    }
    // 캠퍼스 밖 동네: OSM building 값이 있으면 먼저(한국 OSM 은 낮은 다세대도 apartments 로 붙이는 일이 많아 높이로 가른다)
    if (/^(apartments|residential)$/.test(bt)) return ctx.h >= 18 ? "apt" : ctx.roadD < 22 && ctx.r < .4 ? "shop" : "villa";
    if (/^(house|detached|semidetached_house|terrace|bungalow|farm|hut|cabin)$/.test(bt)) return "villa";
    if (/^(commercial|retail|office|supermarket|kiosk)$/.test(bt)) return ctx.h >= 22 ? (ctx.r < .5 ? "glass" : "stone") : ctx.area > 2500 ? "ribbon" : "shop";
    if (/^(school|university|college|kindergarten|industrial|warehouse|factory|manufacture|garage|garages|parking|sports_hall|train_station|transportation)$/.test(bt)) return ctx.r < .25 ? "brick" : "ribbon";
    if (/^(church|chapel)$/.test(bt)) return ctx.r < .6 ? "brick" : "stone";
    if (/^(hospital|government|public|civic|hotel|bank|courthouse|townhall|fire_station|police)$/.test(bt)) return ctx.h >= 25 && ctx.r < .4 ? "glass" : "stone";
    if (ctx.h >= 30) return ctx.long > 2.2 || ctx.r < .6 ? "apt" : "stone"; // 15층 넘는 판상형은 아파트
    if (ctx.h >= 20) return ctx.roadD < 30 ? (ctx.r < .6 ? "stone" : "shop") : ctx.long > 2.4 ? "apt" : (ctx.r < .5 ? "villa" : "shop");
    if (ctx.roadD < 22 && ctx.area > 70) return ctx.r < .8 ? "shop" : "villa"; // 큰길가는 1층 가게
    if (ctx.area > 1500) return ctx.r < .5 ? "ribbon" : "stone"; // 큰 바닥 낮은 건물(공장, 학교, 마트)
    return ctx.r < .82 ? "villa" : "shop";
  }
  const tint = (st, r, b) => { const F = (window.SCHOOL && window.SCHOOL.facades) || {};
    if (b && b.n) for (const e of F.names || []) { if (e[2]) try { if (new RegExp(e[0]).test(b.n)) return e[2]; } catch (er) {} } // [정규식, 종류, 색]: 그 건물만 색
    if (F.tint && F.tint[st]) return F.tint[st]; const a = TINT[st] || TINT.ribbon; return a[Math.floor(r * 7919) % a.length]; };

  /* 셰이더: 정점 속성 fsd(종류, 건물 씨앗). 1층(v < 1)은 아래 칸, 위층은 위 칸. 칸 경계 밉맵 이음새는 textureGrad 로 없앤다.
     밤 창: 유리(b > r) 자리만, 칸(창 한 칸 x 한 층)마다 해시로 켜짐과 꺼질 순위. 자홍 간판 자리는 칸마다 다른 간판 색, 밤엔 은은히 빛난다. */
  function patch(mat, U) {
    mat.userData = mat.userData || {};
    mat.userData.gfxSpecAA = 1;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = "attribute vec2 fsd;\nvarying vec2 vFsd;\nvarying vec2 vRu;\n" + sh.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\n vFsd = fsd; vRu = uv;");
      sh.fragmentShader = "uniform float uLateCut; uniform float uGlint; uniform vec3 uGlintDir; uniform float uAtlasN; uniform float uAtlasMaxLod;\nvarying vec2 vFsd;\nvarying vec2 vRu;\n" +
        "float fHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }\n" +
        sh.fragmentShader
          .replace("#include <map_fragment>",
            "vec4 fcTex = vec4(0.9, 0.9, 0.9, 1.0); float fSign = 0.0; vec2 fCell = floor(vRu + 0.0005) + vec2(floor(vFsd.y * 997.0 + 0.5) * 1.37, floor(vFsd.y * 997.0 + 0.5) * 0.71);\n" +
            "if (vFsd.x > -0.5) { float ti = floor(vFsd.x + 0.5) * 2.0 + (vRu.y < 1.0 ? 1.0 : 0.0); float row = floor(ti * 0.25 + 0.01); vec2 cell = vec2(ti - row * 4.0, row); // 정점 보간 떨림으로 칸이 옆 칸으로 튀지 않게 정수로\n" +
            "  vec2 au = (cell + 0.02 + fract(vRu) * 0.96) * 0.25;\n" +
            "#if __VERSION__ >= 300\n  vec2 gx = dFdx(vRu) * 0.24, gy = dFdy(vRu) * 0.24; float m = exp2(uAtlasMaxLod) / uAtlasN; gx *= min(1.0, m / max(length(gx), 1e-6)); gy *= min(1.0, m / max(length(gy), 1e-6));\n  fcTex = textureGrad(map, au, gx, gy);\n#else\n  fcTex = texture2D(map, au);\n#endif\n" +
            "  fSign = smoothstep(0.55, 0.8, min(fcTex.r, fcTex.b) - fcTex.g); }\n" +
            "if (fSign > 0.01 && vRu.y >= 1.0 && fHash(fCell + 9.7) > 0.45) { fcTex.rgb = mix(fcTex.rgb, vec3(0.86, 0.84, 0.8), fSign); fSign = 0.0; }\n" +
            "if (fSign > 0.01) { float hs = fHash(fCell + 3.1); vec3 sc = hs < 0.2 ? vec3(0.62, 0.05, 0.05) : hs < 0.4 ? vec3(0.02, 0.18, 0.55) : hs < 0.55 ? vec3(0.95, 0.65, 0.05) : hs < 0.7 ? vec3(0.03, 0.4, 0.15) : hs < 0.85 ? vec3(0.9, 0.9, 0.88) : vec3(0.35, 0.05, 0.4);\n" +
            "  diffuseColor.rgb *= mix(fcTex.rgb, sc, fSign); } else { diffuseColor *= fcTex; }\n" +
            "float fWin = smoothstep(0.02, 0.1, fcTex.b - fcTex.r) * (1.0 - fSign);\n" +
            "if (vFsd.x > -0.5) { diffuseColor.rgb *= mix(0.68, 1.0, smoothstep(-0.05, 0.72, vRu.y)); }")
          .replace("#include <roughnessmap_fragment>",
            "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.14, fWin);")
          .replace("#include <metalnessmap_fragment>",
            "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.35, fWin);")
          .replace("#include <normal_fragment_maps>",
            "#include <normal_fragment_maps>\n{ vec3 fNw = fwidth(normal); float fNvar = clamp(dot(fNw, fNw), 0.0, 0.25); roughnessFactor = clamp(sqrt(roughnessFactor * roughnessFactor + fNvar * 0.35), 0.04, 1.0); }")
          .replace("#include <emissivemap_fragment>",
            "{ float h = fHash(fCell); float st = floor(vFsd.x + 0.5);\n" +
            "  vec3 wc = h < 0.08 ? vec3(1.0, 0.85, 0.63) : h < 0.16 ? vec3(1.0, 0.94, 0.82) : h < 0.22 ? vec3(0.81, 0.89, 1.0) : vec3(1.0, 0.89, 0.69);\n" +
            "  if (st == 3.0 || st == 4.0 || st == 6.0) wc = mix(wc, vec3(1.0, 0.78, 0.48), 0.42);\n" +
            "  else if (st == 0.0 || st == 2.0 || st == 7.0) wc = mix(wc, vec3(0.82, 0.91, 1.0), 0.35);\n" +
            "  else if (st == 5.0) wc = mix(wc, vec3(1.0, 0.95, 0.86), 0.30);\n" +
            "  vec2 wf = fract(vRu); float bh = fHash(fCell + 19.3);\n" +
            "  float blind = bh < 0.45 ? mix(1.0, 0.56, smoothstep(0.60, 0.72, wf.y)) : 1.0;\n" +
            "  float roomGrad = (0.78 + 0.28 * smoothstep(0.15, 0.85, wf.y)) * (0.88 + 0.12 * sin(wf.x * 3.14159)) * blind;\n" +
            "  float lit = step(h, 0.3) * step(uLateCut, fract(h * 37.13) * 0.75 + 0.25) * (0.82 + 0.32 * fHash(fCell + 7.3));\n" +
            "  totalEmissiveRadiance *= wc * fWin * lit * roomGrad + fSign * diffuseColor.rgb * 0.95;\n" +
            "  if (uGlint > 0.0) { vec3 rv = reflect(-normalize(vViewPosition), normal); totalEmissiveRadiance += vec3(1.0, 0.55, 0.22) * fWin * pow(max(dot(rv, uGlintDir), 0.0), 8.0) * uGlint; } }");
    };
    mat.customProgramCacheKey = () => "facade-atlas-v4";
  }

  // 건물 모양 옵션: names 넷째 칸 {eave: 처마 깊이 m}. 그 건물만
  const shape = b => { const F = (window.SCHOOL && window.SCHOOL.facades) || {}; if (!b || !b.n) return null;
    for (const e of F.names || []) { if (e[3]) try { if (new RegExp(e[0]).test(b.n)) return e[3]; } catch (er) {} } return null; };
  K.facadeKit = { NAMES, IDX, atlas, choose, tint, shape, patch, floorH: st => FH[st] || 3.8, bay: st => BAY[st] || 3 };
})();
