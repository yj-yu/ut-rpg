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
