# 캠퍼스 랜드마크 (campus-landmarks.js)

학교마다 대표 랜드마크 2~5개를 실제 자리에 세운다. 2026-12-03 추가.

- 자료: `school.js` 끝 `school-landmarks` 블록의 `window.SCHOOL.landmarks` (UOS는 `config.js`). 항목 `{ id, kind, at:[x,z], rot(도), name:[ko,en], about:[ko,en], plate:[ko,en], ... }`.
- 자리: OSM API(`api.openstreetmap.org/api/0.6/map`)에서 `barrier=gate`, `entrance`, `historic=*`, `tourism=artwork`, `man_made=tower`, `amenity=clock|fountain` 노드를 뽑아 좌표로 썼다. 정문 노드가 없으면 `SCHOOL.start`(정문에서 시작)를 쓴다.
- 정문(`kind:"gate"`)은 `rot`이 없으면 25m 안의 가장 가까운 차길에 직각으로 돌리고 길 한가운데로 옮긴다(`snap`으로 반경 조정). 다른 종류는 건물 안에 떨어지면 60m 안 빈자리로 옮긴다.
- 종류: gate(style arch, pylon, hanok, rainbow, frame), clocktower(sides, h, cap pyramid/spire/flat, faces:false), pagoda, stele, obelisk, statue, animal(mascot.js 모양을 키운 조각상, `name` 없으면 상징물 이름으로 "게임에서 세운 조각상"이라고 안내), sculpture(twist, ring, flame, wing), fountain, anchor, rock, cairn, hareubang, flags, lighthouse, ship.
- 그리기: 모든 도형을 정점 색 메시 1개 + 이름판 아틀라스 메시 1개로 합친다(그리기 호출 2번). 
- 실사 모델: 항목에 `model:"models/landmarks/x.json"`(텍스처 내장 glTF JSON)과 `mh`(높이 m) 또는 `ml`(길이 m), `mrot`을 주면 플레이어가 450m(저사양 260m) 안에 올 때 불러와 도형 모델을 숨기고 바꾼다. 같은 파일은 한 번만 받는다. 첫 화면 용량은 늘지 않는다.
- 다가가면 이름과 이야기 알림, 처음이면 15 XP, 모두 찾으면 50 XP. 저장 키 `landmark.found.<SCHOOL.id>`. 이벤트 `K.emit("landmark",{id,first})`, API `KRPG.campusLandmarks`.
- 확인: `node tests/run.js tests/landmarktest.js /tmp/out` (랜드마크마다 스크린샷).

## 실사 모델 출처(models/landmarks)
Higgsfield(유료 플랜)로 2026-12-03 만들었다. 실제 사진을 본뜨지 않고 글로 설명한 참고 그림(GPT Image 2.6)을 만든 뒤 Meshy 7 image-to-3D로 바꾸었다. gltf-transform으로 법선, 금속 텍스처를 빼고 기본색 텍스처를 JPEG(석탑, 하르방 512px, 배 1024px)로 줄여 glTF JSON에 넣었다.
- `pagoda.json` 5층 화강암 석탑(6천 삼각형, 342KB): 전남대 청풍사지 5층석탑, 충남대 충대석탑
- `hareubang.json` 돌하르방(5천 삼각형, 271KB): 제주대 정문 안쪽 한 쌍(게임 속 배치)
- `ship.json` 실습선(약 1만 삼각형, 976KB): 한국해양대, 목포해양대 부두
