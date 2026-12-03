/* school.js: 이 저장소의 학교 설정. 엔진 파일은 지거국, 국립대 *-rpg 저장소가 같고 학교마다 다른 것은 이 파일, content/*.json, tools/site.json, campus.json 뿐이다.
   지금 campus.json 과 start 는 공용 뼈대(경북대 지도)를 임시로 쓴다. 실제 캠퍼스 지도를 맞출 때 start, yaw, quests 를 함께 바꾼다. */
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
  320,
  581
 ],
 "yaw": -2.567,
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
   "연못 벤치 단골",
   "Pond Bench Regular"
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
    "식당과 카페 두 곳 찾기",
    "Find two places to eat"
   ],
   "kind": "food",
   "goal": 2,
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
  }
 ],
 "testBuilding": "본관"
};
document.documentElement.style.setProperty("--c1", "#003d7c");
document.documentElement.style.setProperty("--c2", "#ef7d00");
