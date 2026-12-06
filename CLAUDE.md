# 교통대 RPG 작업 규칙

관악 RPG(yj-yu/gwanak-rpg), KAIST RPG(yj-yu/kaist-rpg), 시립대 RPG(yj-yu/UOS-rpg)와 같은 방법으로 만드는 국립한국교통대학교 충주캠퍼스 3D RPG. 지방거점국립대 9곳(kyungpook-rpg, pnu-rpg, chonnam-rpg, jbnu-rpg, chungnam-rpg, kangwon-rpg, gnu-rpg, cbnu-rpg, jejunu-rpg)이 같은 엔진을 쓴다. 먼저 `HANDOFF.md`를 읽는다.

## 지금 상태
- 2026-12-03 공용 템플릿(경북대 RPG 엔진, 경북대 지도 임시)으로 시작했다. 실제 충주캠퍼스 지도 맞추기는 따로 한다(HANDOFF.md).

## 커밋, 배포
- 작업이 끝나면 문법 검사(아래)와 필요하면 `node tests/run.js tests/boot.js /tmp/out` 한 번만 하고 `main`에 바로 커밋, push한다. PR이나 확인 질문은 필요 없다.
- `main`에 push하면 GitHub Pages가 자동 배포된다(`.github/workflows/pages.yml`). push 뒤 워크플로 결과를 확인한다.
- 커밋 메시지는 한국어로, 무엇을 왜 바꿨는지 짧게. force push와 히스토리 다시 쓰기는 하지 않는다.
- 작업 브랜치와 PR은 끝나면 바로 정리한다. main에 들어간 브랜치는 원격에서 지우고, 반영했거나 그만둔 PR은 바로 닫는다(열린 PR 브랜치와 다른 세션이 쓰는 중인 브랜치는 그대로). 클라우드 세션은 프록시가 브랜치 삭제를 막으므로(HTTP 403) 지울 브랜치를 `/mnt/project-files/branch-cleanup/pending.tsv`(저장소, 브랜치, SHA)에 적고 사용자에게 알린다.
- 인수인계 문서는 다음 AI가 읽기 부담 없게 짧게 유지한다. 끝난 할 일과 지난 기록은 그때그때 지우거나 `docs/archive/`로 옮기고, HANDOFF.md와 ACTIVE-WORK.md에는 지금 상태, 지킬 규칙, 다음 할 일만 둔다.
- 여러 세션이 같이 push할 수 있다. push 전에 `git pull --rebase`.

## 구조
- 엔진(학교 데이터가 아닌 모든 .js, .css, `tests/`, `server/`)은 31개 학교 저장소가 똑같고 원본은 `yj-yu/univ-rpg-template`이다. 학교마다 다른 것은 `school.js`(셔틀 `SCHOOL.shuttle` 포함), `content/*.json`, `campus.json`, `campus-traffic.js`(선택), `tools/`, 문서, 학교 전용 모듈(예: 바다)뿐이다. 엔진은 템플릿에서 고치고 `python3 gen/sync.py <학교 폴더들>`로 모든 저장소에 옮긴다. 학교 이름은 넣지 말고 `window.SCHOOL`에서 읽는다.- 게임 고리는 `docs/GRAPHICS.md`의 KRPG API. 새 기능은 새 파일 + `KRPG.onBuilt` / `KRPG.onFrame` / `KRPG.on(이벤트)`로 붙인다. `index.html`은 통째로 덮어쓰지 말고 `<script>` 한 줄씩 더한다.

## 글쓰기
- 가운뎃점(·)을 쓰지 않는다(낱말 나열은 쉼표). 예외: 실제 자료의 고유 이름(campus.json 건물명 등), 역사 사건 표기.
- 과한 줄표, 기계적인 나열, 똑같은 문장틀 반복처럼 AI가 쓴 티 나는 글버릇을 피한다.
- 새 화면 문구는 같은 커밋에 영어까지: 코드 안은 `I18N.L("한국어","English")`, 데이터는 항목에 `en`을 둔다(`content/facts.json` 참고). 영어 화면은 `?lang=en`.
- 웃음은 상황, 제도, 자기 자신을 향한다. 직군, 학과, 지역, 성별, 외모, 나이, 외국인 말투를 깎아내리는 농담은 쓰지 않는다.

## 콘텐츠, 자료 규칙
- 공개 자료만. 로그인해야 보이는 게시판(에브리타임 등)은 긁지 않는다. 커뮤니티 글은 주제만 참고하고 문장은 새로 쓴다.
- 실존 인물 이름, 개인정보 금지. NPC에 교수 실명 금지.
- 구글, 네이버, 카카오 거리뷰나 3D 화면을 텍스처로 쓰거나 본떠 모델링하지 않는다. 텍스처 원본은 재사용 허가된 사진(위키미디어 등)만, 출처 기록.
- 지도 출처 표기 유지: © OpenStreetMap contributors (ODbL). README에 "비공식 팬 프로젝트" 표기.
- 비밀번호, 키, 토큰 값은 저장소 어디에도 쓰지 않는다(공개 저장소).

## 성능 예산
- 휴대폰(`?gfx=low`, 자동) 30fps 이상, 데스크톱 60fps. 첫 화면 내려받기 양을 늘리지 않는다(큰 모델, 텍스처는 가까이 갈 때 지연 로드).
- 그리기 호출을 늘리지 않는다: 재질 공유, 메시 병합, InstancedMesh, 거리별 LOD. 그림자와 후처리는 품질 단계별.
- 텍스처는 1024px 이하 JPEG(알파가 필요할 때만 PNG). GLB는 텍스처를 줄여서 넣는다.

## 검사
- 문법: `for f in *.js; do node -e "new Function(require('fs').readFileSync('$f','utf8'))" || echo $f; done` (three.min.js 제외해도 됨), JSON은 파싱.
- 부팅: `node tests/run.js tests/boot.js /tmp/out` (Playwright, 폴더를 직접 서빙, 데스크톱과 휴대폰 둘 다).
- 지도 다시 만들기: `python3 tools/fetch_osm.py && python3 tools/build_campus.py` (설정은 `tools/site.json`).

## 공개 문서와 개발 문서
- `README.md`는 플레이어가 읽는 공개 문서(플레이 안내만). 구조, 배포, 내부 API는 `HANDOFF.md`, `docs/`에.
- 한국어로 소통한다.
