/* school.js: 이 저장소의 학교 설정. 엔진 파일은 지거국, 국립대 *-rpg 저장소가 같고 학교마다 다른 것은 이 파일, content/*.json, tools/site.json, campus.json 뿐이다.
   campus.json 은 국립한국교통대학교 충주캠퍼스 OSM 지도(tools/site.json). start 는 정문 안쪽 대학로, 북쪽(캠퍼스 안)을 본다. */
window.SCHOOL = {
 "id": "ut",
 "short": [
  "교통대",
  "KNUT"
 ],
 "full": [
  "국립한국교통대학교",
  "Korea National University of Transportation"
 ],
 "campus": [
  "충주캠퍼스",
  "Chungju campus"
 ],
 "start": [
  -31,
  405
 ],
 "yaw": 3.1416,
 "titles": [
  [
   1,
   "새내기",
   "Freshman"
  ],
  [
   3,
   "캠퍼스 산책러",
   "Campus Stroller"
  ],
  [
   5,
   "지도 장인",
   "Campus Cartographer"
  ],
  [
   8,
   "요도천 산책러",
   "Yodocheon Walker"
  ],
  [
   12,
   "도서관 단골",
   "Library Regular"
  ],
  [
   16,
   "연구실 야행성",
   "Lab Night Owl"
  ],
  [
   20,
   "졸업 프로젝트 생존자",
   "Capstone Survivor"
  ],
  [
   25,
   "캠퍼스 안내자",
   "Campus Guide"
  ],
  [
   30,
   "교통대 전설",
   "KNUT Legend"
  ]
 ],
 "quests": [
  {
   "id": "lib",
   "t": [
    "도서관 찾아가기",
    "Visit the library"
   ],
   "kind": "library",
   "goal": 1,
   "xp": 50
  },
  {
   "id": "lab",
   "t": [
    "연구동 세 곳 둘러보기",
    "Visit three research buildings"
   ],
   "kind": "lab",
   "goal": 3,
   "xp": 100
  },
  {
   "id": "food",
   "t": [
    "복지관 식당 찾기",
    "Find the welfare center cafeteria"
   ],
   "kind": "food",
   "goal": 1,
   "xp": 60
  },
  {
   "id": "club",
   "t": [
    "학생회관이나 체육관 들르기",
    "Drop by the student center or gym"
   ],
   "kind": "club",
   "goal": 1,
   "xp": 50
  },
  {
   "id": "dorm",
   "t": [
    "생활관 세 곳 둘러보기",
    "Tour three dorms"
   ],
   "kind": "dorm",
   "goal": 3,
   "xp": 80
  },
  {
   "id": "air",
   "t": [
    "항공 건물 두 곳 둘러보기",
    "Visit two aviation buildings"
   ],
   "rx": "항공",
   "goal": 2,
   "xp": 70
  },
  {
   "id": "ict",
   "t": [
    "IT관, 스마트ICT관, 중앙정보관 둘러보기",
    "Tour the IT, Smart ICT and Central Information halls"
   ],
   "rx": "IT관|ICT관|정보관",
   "goal": 3,
   "xp": 90
  },
  {
   "id": "theater",
   "t": [
    "국원노천극장 계단에 앉아 쉬기",
    "Rest on the steps of the Gukwon open-air theater"
   ],
   "rx": "국원노천극장",
   "goal": 1,
   "xp": 40
  },
  {
   "id": "startup",
   "t": [
    "창업 건물 두 곳 둘러보기",
    "Tour the two startup buildings"
   ],
   "rx": "창업",
   "goal": 2,
   "xp": 60
  }
 ],
 "testBuilding": "대학본부"
};
document.documentElement.style.setProperty("--c1", "#003d7c");
document.documentElement.style.setProperty("--c2", "#ef7d00");
/* school-mascot: 학교 색과 상징물(mascot.js, loading.js가 읽는다). 출처는 mascot.source */
Object.assign(window.SCHOOL, {
 "colors": {
  "main": "#0b3d91",
  "accent": "#9fb3c8"
 },
 "mascot": {
  "kind": "blob",
  "hat": "sprout",
  "body": "#2e8b57",
  "accent": "#9fb3c8",
  "name": [
   "청솔이 (게임 창작)",
   "Cheongsol (fan-made)"
  ],
  "about": [
   "교통대는 공식 캐릭터를 확인하지 못해 게임에서 만든 친구예요. 학교를 상징하는 것은 늘 푸른 소나무 청솔이에요.",
   "No official character could be confirmed for KNUT, so this buddy is made up for the game. The school's symbol is Cheongsol, the evergreen pine."
  ],
  "source": "https://ko.wikipedia.org/wiki/국립한국교통대학교",
  "emoji": "🌲"
 }
});

/* school-landmarks: 대표 랜드마크(campus-landmarks.js가 읽는다). 자리는 OSM 노드와 길, 모양은 공개 자료 설명을 보고 단순화한 것 */
window.SCHOOL.landmarks = [
 {"id": "gate", "kind": "gate", "style": "parts", "at": [10.5, 440.3], "name": ["한국교통대학교 정문", "KNUT Main Gate"], "plate": ["국립한국교통대학교", "KOREA NATIONAL UNIVERSITY OF TRANSPORTATION"], "about": ["분리대에 높고 가는 돌기둥이 서 있고 꼭대기 가까이에 교표가 있어요. 양쪽 보도 위로는 돌기둥 셋이 금빛 학교 이름을 새긴 들보를 받치고, 바깥 끝은 돌 날개가 비스듬히 솟아 있어요.", "A tall, slim stone pillar with the emblem near its top stands in the median. Over each sidewalk three stone posts carry a beam with the school name in gold, and the outer end rises in a slanted stone wing."], "snap": 40, "w": 18, "parts": [{"t": "box", "s": [1.7, 13, 1.3], "p": [0, 6.5, 0], "c": "#cdc8bc"}, {"t": "box", "s": [0.45, 12.6, 1.36], "p": [0.65, 6.3, 0], "c": "#4a4c50"}, {"t": "box", "s": [1.74, 0.06, 1.34], "p": [0, 1.6, 0], "c": "#a39f95", "rep": [7, 0, 1.6, 0]}, {"t": "cyl", "s": [0.42, 0.42, 0.08, 20], "p": [-0.15, 11.6, 0.68], "c": "#7a1f35", "r": [90, 0, 0]}, {"t": "box", "s": [1.4, 5.6, 1.4], "p": [10, 2.8, 0], "c": "#cdc8bc", "m": 1, "rep": [3, 4.5, 0, 0]}, {"t": "box", "s": [10.8, 1.1, 1.7], "p": [14.5, 6.15, 0], "c": "#cdc8bc", "m": 1}, {"t": "box", "s": [11, 0.12, 1.8], "p": [14.5, 5.62, 0], "c": "#a39f95", "m": 1}, {"t": "plate", "s": [8, 0.55], "p": [14.5, 6.15, 0.87], "text": ["국립한국교통대학교", "KOREA NATIONAL UNIVERSITY OF TRANSPORTATION"], "bg": "#cdc8bc", "fg": "#b58a2e", "m": 1}, {"t": "shape", "pts": [[13, 6.3], [21.8, 10.4], [21.8, 0], [18.4, 0], [18.4, 6.3]], "d": 1.3, "p": [0, 0, 0], "c": "#cdc8bc"}, {"t": "shape", "pts": [[-18.4, 6.3], [-18.4, 0], [-21.8, 0], [-21.8, 10.4], [-13, 6.3]], "d": 1.3, "p": [0, 0, 0], "c": "#cdc8bc"}, {"t": "box", "s": [1.44, 0.06, 1.44], "p": [10, 1.4, 0], "c": "#a39f95", "m": 1, "rep": [3, 4.5, 0, 0]}, {"t": "box", "s": [1.44, 0.06, 1.44], "p": [10, 2.8, 0], "c": "#a39f95", "m": 1, "rep": [3, 4.5, 0, 0]}, {"t": "box", "s": [1.44, 0.06, 1.44], "p": [10, 4.2, 0], "c": "#a39f95", "m": 1, "rep": [3, 4.5, 0, 0]}]},
 {"id": "mascot", "kind": "animal", "at": [30, 140]}
];

/* 교내 셔틀(공용 school-routes.js): loop는 campus-traffic.js 의 고리 이름, stops는 [id, 한국어, English, 건물 이름, 건물이 없을 때 [x, z], 길에서 물러설 거리] */
window.SCHOOL.shuttle = Object.assign({ name: ["교내 순환 셔틀", "Campus loop shuttle"], loop: "shuttle", stops: [
    ["gate", "정문", "Main Gate", null, [-31, 425], 3.5],
    ["hall", "종합강의관", "General Lecture Hall", "종합강의관", null, 3.5],
    ["civil", "건설환경관", "Civil and Environmental Engineering Hall", "건설환경관", null, 3.5],
    ["loop", "회차지", "Bus Turnaround", null, [-110, -231], 3.5],
    ["dorm", "중원생활관", "Jungwon Dormitory", "중원생활관", null, 3.5],
    ["gukwon", "국원생활관", "Gukwon Dormitory", "국원생활관", null, 3.5]
  ] }, window.SCHOOL.shuttle || {});
// 지역 메뉴(학식 버프 메뉴에 더해짐): [한국어, English, 아이콘, 속도 배수, 초]
window.SCHOOL.menu = [["사과 디저트", "Chungju apple dessert", "🍎", 1.2, 80], ["올갱이국", "River snail soup", "🍲", 1.13, 180]];
// school-facades: 건물 외벽 종류(campus-facades.js가 읽는다). 근거: YTN 2019 건축관 리모델링 기사에서 "기존 건물과 어울리도록 적벽돌" 외장을 썼다고 해 붉은 벽돌을 바탕으로 두고, 본부와 도서관은 화강석, 새 ICT와 융합 건물은 유리로 둠
window.SCHOOL.facades = { mix: { brick: .55, ribbon: .3, glass: .1, stone: .05 }, names: [["대학본부","stone"], ["중앙도서관","stone"], ["건축관","brick"], ["스마트ICT관|IT관|국제청년협력센터","glass"], ["휴스퀘어|소담스퀘어|기프트샵","glass"], ["항공기계실습실|역학시험동|창업생산동","ribbon"], ["체육관|동아리관|복지관","ribbon"]] };
