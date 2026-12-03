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
  }
 ],
 "testBuilding": "대학본부"
};
document.documentElement.style.setProperty("--c1", "#003d7c");
document.documentElement.style.setProperty("--c2", "#ef7d00");
