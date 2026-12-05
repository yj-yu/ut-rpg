// 가운뎃점(U+00B7) 검사. 브라우저 없이 돈다: node tests/middottest.js [학교 폴더 ...]
// 화면 문구(content/*.json, school.js, 엔진 .js 문자열, index.html)에서 가운뎃점을 찾는다.
// 예외(CLAUDE.md): 역사 사건 표기(5·18, 3·1, 10·16처럼 숫자·숫자), campus.json 같은 실제 자료의 고유 이름, 주석, 가운뎃점을 찾는 코드 자체.
// 학교 폴더를 주지 않으면 이 저장소만 본다. 위반이 있으면 줄을 찍고 종료 코드 1.
const fs = require("fs"), path = require("path");
const DOT = "·";
const SKIP_FILES = new Set(["three.min.js", "gltf-loader.js", "campus.json", "campus-traffic.js"]);
const EVENT = /\d+·\d+/g;              // 5·18, 3·1, 10·16 같은 역사 사건 표기
const CODE = /includes\(\s*"·"|"·"\s*\+|\+\s*"·"/; // 가운뎃점을 찾는 검사 코드

function lines(file) {
  let out = [], inBlock = false;
  fs.readFileSync(file, "utf8").split("\n").forEach((raw, i) => {
    let s = raw;
    if (inBlock) { const e = s.indexOf("*/"); if (e < 0) return; s = s.slice(e + 2); inBlock = false; }
    s = s.replace(/\/\*.*?\*\//g, "");
    const b = s.indexOf("/*"); if (b >= 0) { s = s.slice(0, b); inBlock = true; }
    if (/^\s*\/\//.test(s)) return;
    s = s.replace(/<!--.*?-->/g, "");
    if (!s.includes(DOT) || CODE.test(s)) return;
    if (!s.replace(EVENT, "").includes(DOT)) return;
    out.push([i + 1, raw.trim().slice(0, 140)]);
  });
  return out;
}

function scan(root) {
  const files = [];
  for (const f of fs.readdirSync(root)) if (/\.(js|html|css)$/.test(f) && !SKIP_FILES.has(f)) files.push(path.join(root, f));
  const c = path.join(root, "content");
  if (fs.existsSync(c)) for (const f of fs.readdirSync(c)) if (f.endsWith(".json")) files.push(path.join(c, f));
  const bad = [];
  for (const f of files) for (const [n, t] of lines(f)) bad.push(`${path.relative(process.cwd(), f)}:${n}: ${t}`);
  return bad;
}

const roots = process.argv.slice(2).length ? process.argv.slice(2) : [path.resolve(__dirname, "..")];
let all = [];
for (const r of roots) all = all.concat(scan(path.resolve(r)));
if (all.length) { console.log(all.join("\n")); console.log(`FAIL middot: ${all.length}곳`); process.exit(1); }
console.log(`PASS middot (${roots.length}곳)`);
