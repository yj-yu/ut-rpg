# HANDOFF: 교통대 RPG

국립한국교통대학교(Korea National University of Transportation) 충주캠퍼스 3D 캠퍼스 RPG. 2026-12-03 전국 국립대, 과학기술원 확장(지역중심 국립대)으로 만들었다. 지거국 9곳(kyungpook-rpg 등)과 같은 공용 엔진을 그대로 복사했다.

## 지금 상태
- 공개 주소: https://yj-yu.github.io/ut-rpg/ (main push → `.github/workflows/pages.yml` 배포. Settings → Pages → Source가 GitHub Actions)
- 2026-12-03 지도 맞춤: `tools/site.json` 원점 127.8720E 36.9707N, 범위 127.861~127.883, 36.9615~36.980, 캠퍼스 경계 OSM 관계 17851466. 건물 319채(캠퍼스 안 40, OSM 이름에 E/W 번호), 길 619, 면 99(대운동장 W19, 테니스장, 요도천). 어색한 영어 이름은 site.json `overrides`로 바로잡았다.
- 시작: 정문 안쪽 대학로(-31, 405), 북쪽을 본다(`school.js` start, yaw=π). 명소: 정문, 요도천 둑길, 대운동장, 국원노천극장. 퀘스트에 항공 건물, IT 건물 묶음 추가. 식당 종류는 복지관 하나뿐이라 food 퀘스트 목표는 1.
- 2026-12-03 KAIST 판 놀이 이식: 시립대 RPG(uos-rpg 59a6cd9, KAIST cdaf06f 기준)가 옮긴 파일을 그대로 가져왔다. 사람 캐릭터, 점프, 주먹(F/클릭), 차 타기와 차 뺏기(E), 운전, 경차 세단 SUV 셔틀과 로드스터, 경찰차와 수배 별, 보행자 싸움, 셔틀 운전 알바. 경북대 공용 엔진의 `gta.js`는 뺐다. **그래서 이 저장소의 `player.js`, `ui.js`, `ui.css`, `roles.js`(qcol 없앰)는 kyungpook-rpg 공용 엔진과 다르다.**

## 파일(이식으로 바뀐 것)
| 파일 | 내용 |
| --- | --- |
| `index.html` | 스크립트 순서: three, config, school, i18n, world, ut-gta, ut-traffic, player, combat, fleet-*, campus-olev-model, vehicles, wanted, shuttle-job, rpg, ui, roles, main |
| `ut-gta.js` | KAIST 모듈이 기대하는 고리를 이 지도로 채움: `K.walkHeightAt`, `K.roadAt`(20m 격자), 빈 물 값, 혼자 하기용 `K.net`, `K.createShuttleRoute`(정문, 종합강의관, 건설환경관, 회차지, 중원생활관, 국원생활관) |
| `ut-traffic.js` | `window.CampusTraffic`(east/west 동쪽 순환로, north 서쪽 외곽길, research, clinic, southwest 대운동장 둘레, forecourt, shuttle, 교차점, 택시, 세워 둔 차)와 `window.CampusPeople`. 고리는 `python3 tools/traffic_loops.py` 출력에서 골랐다(번호 22, 21, 16, 20, 23, 13, 셔틀 24). 교차점은 두 고리 이상이 함께 쓰는 꼭짓점 |
| `player.js`, `combat.js`, `vehicles.js`, `wanted.js`, `shuttle-job.js`, `fleet-*.js`, `campus-olev-model.js`, `ui.js`, `ui.css` | 시립대 판 복사. 학교 이름, 시작 위치, 저장 키는 `window.SCHOOL`에서 읽게 바꿨다(다른 학교에 그대로 옮길 수 있음). 카메라 시작 방향은 `yaw + π` |
| `tests/gta.js` | 차종 넷, 차 뺏기, 운전해서 움직이는지 |

## 남은 일
- 셔틀 노선 일부(동쪽)는 캠퍼스 밖 큰길을 지난다. 실제 교내 셔틀 노선 자료를 찾으면 바꾼다.
- 학교 특색 놀이: 철도, 교통(의왕캠퍼스 철도대학), 항공 실습.

## 생활 기능

| 파일 | 학교마다? | 내용 |
| --- | --- | --- |
| `campus-audio.js`, `campus-food.js`, `campus-critters.js`, `campus-daily.js`, `campus-photo.js`, `campus-lamps.js` | 같음 | 생활 기능. 파일 없는 Web Audio 소리(🔊), 식당 카드의 학식 버프(K.speedMul, 체력 회복, 하루 세 끼), 고양이와 비둘기(InstancedMesh, E로 쓰다듬기), 오늘의 도전 3개(🎯, K.clock.day마다), 사진(P, 사진첩 Shift+P, 📷), 큰길 가로등(InstancedMesh 2개, 밤에 발광). ui.js가 카드를 열 때 `K.emit("card", {B, res, row})`를 내서 카드에 단추를 단다. 저장 키는 `SCHOOL.id + ".food"` 처럼 학교별. 테스트 `tests/featurestest.js`, 다른 저장소에는 `gen/add_features.py` |
| `campus-talk.js`, `campus-encounters.js` | 같음 | 걷는 사람(K.combat.pedestrians)에게 E로 말 걸기, 가끔 심부름 부탁(K.errand: 목적지 빛기둥, 남은 거리와 시간). 돌발 사건(K.encounters.spawn: 잃어버린 지갑, 버스킹, 소나기)이 몇 분마다, 자동 테스트에서는 꺼짐. 걷는 사람이 붙을 건물은 school-routes.js가 `window.CampusPeople`로 정한다(학교 파일에 있으면 그것). 테스트 `tests/talktest.js` |
| `campus-travel.js` | 같음 | 캠퍼스 여권과 여행. 허브(yj-yu/univ-rpg)의 passport.js(localStorage `univ.passport.v1`, 같은 출처라 모든 게임이 공유)를 불러 쓰고, 못 불러오면 같은 형식의 대체판. 시작 때 stamp(SCHOOL.id), 학교 XP를 Passport.xp로. 🧭 창은 허브 games.json의 캠퍼스를 가나다 순으로 보여 주고 Passport.travel로 이동(멀티 방에 있으면 ?room=&autojoin=1). ?from=으로 오면 환영과 첫 방문 30 XP. 멀티 이름과 여권 이름을 서로 채운다. SCHOOL.id는 games.json id와 같아야 한다. 테스트 `tests/traveltest.js` |
| `campus-chat.js`, `server/chat.js` | 같음 | 쉬운 온라인과 전체 채팅. 시작 2.5초 뒤 이 학교 광장 방(plaza)에 여권 이름으로 자동 접속(localStorage `univ.online`=off면 안 함, 자동 테스트에서도 안 함). 같은 서버 `/ws?chat=1`(Cloudflare ChatHub DO 하나, 로컬은 index.js)로 모든 캠퍼스 한 채널, 최근 80개 기록, 200자, 1.5초에 한 번. 탭: 전체, 우리 학교, 우리 방. T 키, 💬. 테스트 `node tests/chattest.js`, `node --test server/chat.test.js` |

- `campus-clock.js`: 게임 시계(K.clock: hour, day, night, setTime)와 아침 저녁 하늘빛. 키 `SCHOOL.id + ".worldclock.v1"`. HUD에 시각과 빠르기 단추. 오늘의 도전, 가로등이 이 시계를 읽는다.
## 상징물과 로딩 화면
- `mascot.js`: `SCHOOL.mascot`(kind, name, about, 색, cast)을 읽어 상징물을 낮은 폴리곤 도형으로 만들어 캠퍼스에 풀어 놓는다(캐릭터마다 InstancedMesh 하나). 다가가면 인사하고 처음 만날 때 경험치, 모두 만나면 보너스.
- `loading.js`: 학교 색(`SCHOOL.colors`), 이름, 상징물 3D 미리 보기, `content/facts.json` 상식과 꿀팁. API `window.KaistLoading`.
- 학교별 값은 `school.js` 끝의 `school-mascot` 블록. kind 목록은 mascot.js 머리말. 공식 마스코트가 없는 학교는 이름에 "(게임 창작)"을 붙인다.

## 휴대폰 성능과 살아 있는 사람(2026-12-03)
- `campus-perf.js`: 휴대폰이나 `?gfx=low`면 도는 차를 220m 안에서만 그린다(`K.trafficRange`, vehicles.js `displayTraffic`가 읽음). 차와 사람 수는 줄이지 않는다. 멀티플레이(campus-session.js)가 번호로 맞추므로 모든 기기에서 같아야 한다. 걷는 사람은 InstancedMesh라 그리기 호출이 거의 늘지 않는다. 노는 동안 3초마다 rAF로 fps를 재서 목표(휴대폰 30, 그 밖 45)보다 낮으면 해상도, 그림자, 차 범위 순으로 한 단계씩 내리고 넉넉하면 되돌린다. `?perf=off` 끄기, `?perf=full` 휴대폰도 처음 범위 그대로, 자동 테스트에서는 런타임 조절을 쉰다(`?perf=auto`로 강제). `K.perf.calls()`로 그리기 호출 수.
- `campus-mind.js`: 관악 RPG `npc-mind.js`를 학교 공용으로 줄여 옮긴 것. 걷는 사람(번호와 SCHOOL.id로 이름, 말투, 취미, 고민 고정)이 호감 4단계, 기분, 기억, 대화 기록을 갖는다. 날마다 학교 건물 이름으로 소문 3개(+레벨 5 이상이면 플레이어 소문). 카드 단추: 요즘 어때요, 들은 소문, 직접 말하기, ⚙️ AI 대화 설정. campus-talk.js의 `K.emit("talk", {offer, person})`에 붙는다(부탁 카드는 그대로).
- Claude 대화는 선택: 플레이어가 자기 API 키를 넣는다(localStorage `campus.claudeKey`, 같은 github.io라 다른 학교 판과 공유, 관악판 `gwanak.claudeKey`도 읽음). SDK `vendor/anthropic-sdk.js`(관악판과 같은 번들)는 키가 있을 때 처음 말할 때만 받는다. 기본 모델 claude-opus-5-5, effort low, JSON 스키마 출력, Opus는 `fallbacks:"default"`. 키가 없거나 실패하면 미리 쓴 대답. 저장소 어디에도 키를 넣지 않는다.
- 테스트 `tests/mindtest.js`.

## 캠퍼스 랜드마크
- `campus-landmarks.js` + `SCHOOL.landmarks`: 정문, 시계탑, 석탑, 조형물 등 대표 랜드마크를 실제 OSM 자리에. 자세한 것은 `docs/LANDMARKS.md`.
