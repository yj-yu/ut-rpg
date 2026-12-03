# HANDOFF: 교통대 RPG

국립한국교통대학교(Korea National University of Transportation) 충주캠퍼스 3D 캠퍼스 RPG. 2026-12-03 전국 국립대, 과학기술원 확장(지역중심 국립대)으로 만들었다. 지거국 9곳(kyungpook-rpg 등)과 같은 공용 엔진을 그대로 복사했다.

## 지금 상태
- 공개 주소: https://yj-yu.github.io/ut-rpg/ (main push → `.github/workflows/pages.yml` 배포. Settings → Pages → Source가 GitHub Actions)
- **지도는 임시**: `campus.json`, `tools/site.json`, `school.js`의 start/yaw는 경북대 대구캠퍼스 것을 그대로 쓴다. 화면 건물 이름도 경북대 것이다.
- 학교마다 바꾼 것: `school.js`(이름, 색, 칭호, 종류별 퀘스트), `content/roles.json`(학교 이름 없는 공용 역할 4개, 명소 4곳), `content/facts.json`(위치와 특징 두 줄), `index.html` 제목, 문서.
- 게임 기능은 경북대 RPG와 같다: 걷기, 건물 카드(E), 경험치와 칭호, 퀘스트, 역할 이야기 길, 명소, GTA식 놀이(차, 행인, 수배 별), 영어판(`?lang=en`), 품질 단계(`?gfx=low|mid|high`).

## 다음 할 일: 실제 지도 맞추기
1. `tools/site.json`의 origin, bbox, campus_way(OSM 캠퍼스 경계)를 국립한국교통대학교 충주캠퍼스로 바꾸고 `_note` 지우기 → `python3 tools/fetch_osm.py && python3 tools/build_campus.py`
2. `school.js`의 start(정문 안쪽), yaw, 필요하면 이름 정규식 퀘스트(rx) 더하기
3. `content/roles.json` 명소(area, near, peak)와 역할 길을 실제 건물, 명소 이름으로. 학교 특색 놀이: 철도, 교통, 충주
4. `content/facts.json`에 공개 자료로 확인한 이야기를 더하고 `docs/CONTENT.md`에 출처
5. `docs/GRAPHICS.md`의 원점 좌표도 새 origin으로

엔진 파일(`world.js`, `player.js`, `rpg.js`, `ui.js`, `roles.js`, `main.js`, `i18n.js`, `ui.css`, `gta.js`, `fleet-*.js`, `tests/`)은 kyungpook-rpg와 같게 유지한다.
