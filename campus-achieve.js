/* campus-achieve.js: 업적(스팀식)과 연속 출석.
   다른 모듈이 내는 이벤트(visit, pet, meal, photo, talk, errand, coin, race, wanted, landmark, levelup, mind, encounter 등)를 세어
   조건을 채우면 오른쪽 아래에 업적 알림을 띄우고 XP를 준다. 🏆 단추로 전체 목록과 진행도를 본다.
   연속 출석은 실제 날짜(기기 시계) 기준: 어제도 왔으면 하루 늘고, 날마다 처음 들어올 때 보상(7일까지 커진다).
   저장 "<학교id>.achieve" {n:{세기}, got:{id:시각}, streak, best, last}
   API: K.achieve {state, list, count(ev, n), open()} . 이벤트 K.emit("achieve", {id}). */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), SID = window.SCHOOL.id, KEY = SID + ".achieve";
  let st = { n: {}, got: {}, streak: 0, best: 0, last: "" }; try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const n = k => st.n[k] || 0;
  const seen = () => Math.max(n("newvisit"), K.rpg?.state ? Object.keys(K.rpg.state.seen || {}).length : 0); // 업적 전에 들른 건물도 센다
  const lv = () => K.rpg?.level ? K.rpg.level() : 1;
  // {id, icon, t:[이름], d:[설명], xp, goal, val(), hidden}
  const A = [
    { id: "visit10", icon: "🚪", t: ["문지방 수집가", "Doorstep collector"], d: ["건물 10곳 들르기", "Visit 10 buildings"], xp: 60, goal: 10, val: seen },
    { id: "visit50", icon: "🗺️", t: ["걸어 다니는 지도", "Walking map"], d: ["건물 50곳 들르기", "Visit 50 buildings"], xp: 250, goal: 50, val: seen },
    { id: "walk5k", icon: "👟", t: ["만 보 채우기", "Ten thousand steps"], d: ["걸어서 5km", "Walk 5 km"], xp: 120, goal: 5000, val: () => Math.floor(n("walk")), unit: "m" },
    { id: "walk20k", icon: "🥾", t: ["캠퍼스 마라토너", "Campus marathoner"], d: ["걸어서 20km", "Walk 20 km"], xp: 400, goal: 20000, val: () => Math.floor(n("walk")), unit: "m" },
    { id: "drive3k", icon: "🚗", t: ["교내 드라이버", "Campus driver"], d: ["차로 3km", "Drive 3 km"], xp: 100, goal: 3000, val: () => Math.floor(n("drive")), unit: "m" },
    { id: "cat1", icon: "🐈", t: ["고양이의 간택", "Chosen by a cat"], d: ["고양이 쓰다듬기", "Pet a cat"], xp: 30, goal: 1, val: () => n("pet") },
    { id: "cat20", icon: "😻", t: ["캠퍼스 집사", "Campus cat butler"], d: ["고양이 20번 쓰다듬기", "Pet cats 20 times"], xp: 150, goal: 20, val: () => n("pet") },
    { id: "meal5", icon: "🍱", t: ["학식 단골", "Cafeteria regular"], d: ["학식 다섯 끼", "Eat 5 cafeteria meals"], xp: 80, goal: 5, val: () => n("meal") },
    { id: "photo10", icon: "📸", t: ["캠퍼스 사진가", "Campus photographer"], d: ["사진 10장 찍기", "Take 10 photos"], xp: 80, goal: 10, val: () => n("photo") },
    { id: "talk10", icon: "💬", t: ["말 거는 사람", "Conversation starter"], d: ["지나가는 사람 10명과 이야기", "Chat with 10 passersby"], xp: 70, goal: 10, val: () => n("talk") },
    { id: "friend", icon: "🤝", t: ["단짝 생김", "Made a close friend"], d: ["걷는 사람과 가장 가까운 사이 되기", "Reach the closest friendship with someone"], xp: 150, goal: 3, val: () => n("mindstage") },
    { id: "errand5", icon: "📦", t: ["믿음직한 심부름꾼", "Reliable runner"], d: ["부탁 다섯 번 들어주기", "Finish 5 favors"], xp: 120, goal: 5, val: () => n("errand") },
    { id: "coin50", icon: "🪙", t: ["동전 줍는 손", "Coin magnet"], d: ["코인 50개", "Collect 50 coins"], xp: 100, goal: 50, val: () => K.coins ? K.coins.state.total : 0 },
    { id: "combo5", icon: "⚡", t: ["콤보 장인", "Combo master"], d: ["코인 콤보 x5", "Hit a x5 coin combo"], xp: 80, goal: 5, val: () => K.coins ? K.coins.state.best : 0 },
    { id: "gold1", icon: "🏅", t: ["반짝이는 걸 봤다", "Saw something shiny"], d: ["황금 배지 하나 찾기", "Find a golden badge"], xp: 50, goal: 1, val: () => K.coins ? K.coins.gold() : 0 },
    { id: "gold5", icon: "👑", t: ["보물 사냥꾼", "Treasure hunter"], d: ["황금 배지 다섯 개 모두", "Find all 5 golden badges"], xp: 300, goal: 5, val: () => K.coins ? K.coins.gold() : 0 },
    { id: "race1", icon: "🏁", t: ["첫 완주", "First finish"], d: ["캠퍼스 달리기 완주", "Finish a campus race"], xp: 50, goal: 1, val: () => K.race ? K.race.state.runs : 0 },
    { id: "racegold", icon: "🥇", t: ["교내 기록 보유자", "Campus record holder"], d: ["달리기 금메달", "Win a race gold medal"], xp: 150, goal: 1, val: () => K.race ? K.race.state.medals.gold : 0 },
    { id: "hide1", icon: "🐾", t: ["숨바꼭질 시작", "Hide and seek"], d: ["숨은 고양이 찾기", "Find a hidden cat"], xp: 40, goal: 1, val: () => K.hideseek ? K.hideseek.state.n : 0 },
    { id: "hide6", icon: "🐈‍⬛", t: ["고양이 탐정", "Cat detective"], d: ["숨은 고양이 여섯 종류 찾기", "Find 6 different hidden cats"], xp: 200, goal: 6, val: () => K.hideseek ? Object.keys(K.hideseek.state.found).length : 0 },
    { id: "rush5", icon: "🛵", t: ["야식 배달 에이스", "Late-night delivery ace"], d: ["배달 러시 한 판에 다섯 건", "Make 5 deliveries in one rush"], xp: 120, goal: 5, val: () => K.rush ? K.rush.state.best : 0 },
    { id: "chest5", icon: "🎁", t: ["상자 수집가", "Chest opener"], d: ["보상 상자 다섯 개 열기", "Open 5 reward chests"], xp: 100, goal: 5, val: () => n("chest") },
    { id: "photohunt3", icon: "🔍", t: ["사진 속 그 자리", "The spot in the photo"], d: ["사진 찾기 세 번 성공", "Solve 3 photo hunts"], xp: 120, goal: 3, val: () => K.photohunt ? K.photohunt.state.n : 0 },
    { id: "fish5", icon: "🎣", t: ["물가의 낚시꾼", "Angler by the water"], d: ["물고기 다섯 마리 잡고 놓아주기", "Catch and release 5 fish"], xp: 120, goal: 5, val: () => K.fishing ? Object.entries(K.fishing.state.got).reduce((a, [id, g]) => a + ((K.fishing.FISH.find(f => f[0] === id) || [])[2] < 9 ? g[0] : 0), 0) : 0 },
    { id: "gacha10", icon: "🎰", t: ["굿즈 수집가", "Merch collector"], d: ["굿즈 열 가지 모으기", "Collect 10 different merch items"], xp: 150, goal: 10, val: () => K.gacha ? Object.keys(K.gacha.state.got).length : 0 },
    { id: "quiz1", icon: "⭕", t: ["캠퍼스 박사", "Campus scholar"], d: ["OX 퀴즈 하루 만점", "A perfect day on the campus quiz"], xp: 120, goal: 1, val: () => K.quiz ? K.quiz.state.perfect : 0 },
    { id: "bingo1", icon: "🎲", t: ["빙고!", "Bingo!"], d: ["이번 주 빙고 한 줄", "Complete a bingo line"], xp: 80, goal: 1, val: () => K.bingo ? K.bingo.state.total : 0 },
    { id: "bandS", icon: "🎸", t: ["동아리방 에이스", "Club room ace"], d: ["합주 S등급", "Get an S grade in a jam"], xp: 150, goal: 1, val: () => K.band ? K.band.state.s : 0 },
    { id: "snowman1", icon: "⛄", t: ["눈사람 장인", "Snowman maker"], d: ["눈 오는 날 눈사람 만들기", "Build a snowman on a snowy day"], xp: 100, goal: 1, val: () => K.snowroll ? K.snowroll.state.total : 0, hidden: 1 },
    { id: "goal5", icon: "⚽", t: ["운동장의 골잡이", "Campus striker"], d: ["운동장에서 다섯 골", "Score 5 goals on the field"], xp: 120, goal: 5, val: () => K.soccer ? K.soccer.state.total : 0 },
    { id: "kite50", icon: "🪁", t: ["하늘 높이 방패연", "Kite in the clouds"], d: ["연을 50m 위로", "Fly a kite above 50 m"], xp: 120, goal: 50, val: () => K.kite ? Math.floor(K.kite.state.best) : 0 },
    { id: "riddle1", icon: "🗺️", t: ["수수께끼 탐험가", "Riddle explorer"], d: ["보물 지도 끝까지 풀기", "Solve a whole treasure map"], xp: 150, goal: 1, val: () => K.riddle ? K.riddle.state.total : 0 },
    { id: "vend6", icon: "🥤", t: ["자판기 소믈리에", "Vending sommelier"], d: ["자판기 음료 여섯 가지 다 마셔 보기", "Try all six vending machine drinks"], xp: 120, goal: 6, val: () => K.vending ? Object.keys(K.vending.state.tried).length : 0 },
    { id: "plane100", icon: "✈️", t: ["바람을 탄 종이", "Paper on the wind"], d: ["종이비행기 100m 날리기", "Fly a paper plane 100 m"], xp: 120, goal: 100, val: () => K.paperplane ? Math.floor(K.paperplane.state.best) : 0 },
    { id: "catheart", icon: "🐟", t: ["고양이 집사", "Cat butler"], d: ["같이 다니는 고양이 마음 10 채우기", "Fill a walking cat's heart to 10"], xp: 150, goal: 10, val: () => K.cattreat ? Math.max(0, ...Object.values(K.cattreat.state.hearts)) : 0 },
    { id: "arcade20", icon: "🚌", t: ["만원 셔틀", "Packed shuttle"], d: ["셔틀 꼬리잡기 한 판에 20명", "Pick up 20 students in one shuttle snake game"], xp: 120, goal: 20, val: () => K.arcade ? K.arcade.state.best : 0 },
    { id: "plog50", icon: "♻️", t: ["캠퍼스 지킴이", "Campus keeper"], d: ["쓰레기 50개 맞게 분리수거", "Sort 50 pieces of litter correctly"], xp: 150, goal: 50, val: () => K.plogging ? K.plogging.state.ok : 0 },
    { id: "sugangall", icon: "📝", t: ["올클", "Clean sweep"], d: ["수강신청 다섯 과목 모두 잡기", "Secure all five courses in registration"], xp: 150, goal: 1, val: () => K.sugang ? K.sugang.state.all : 0 },
    { id: "memory10", icon: "🍱", t: ["눈썰미 학식왕", "Sharp-eyed foodie"], d: ["학식 짝맞추기를 뒤집기 10번 안에", "Clear the cafeteria match in 10 turns or fewer"], xp: 120, goal: 1, val: () => K.memory && K.memory.state.best && K.memory.state.best <= 10 ? 1 : 0 },
    { id: "aplus", icon: "📚", t: ["A+ 받았다", "Straight A+"], d: ["학점 쌓기에서 A+ 칸 만들기", "Make an A+ tile in Grade stack"], xp: 150, goal: 1, val: () => K.g2048 && K.g2048.state.top >= 512 ? 1 : 0 },
    { id: "capsule1", icon: "⏳", t: ["일주일 전의 나", "Past me says hi"], d: ["타임캡슐 하나 열기", "Dig up a time capsule"], xp: 100, goal: 1, val: () => K.capsule ? K.capsule.state.opened : 0 },
    { id: "cook10", icon: "🍛", t: ["배식의 달인", "Lunch line pro"], d: ["학식 배식 한 판에 10그릇", "Serve 10 trays in one shift"], xp: 120, goal: 1, val: () => st.n.cook10ev || 0 },
    { id: "relic8", icon: "🧲", t: ["캠퍼스 고고학자", "Campus archaeologist"], d: ["땅속 물건 여덟 가지 파내기", "Dig up 8 kinds of buried finds"], xp: 150, goal: 8, val: () => K.detector ? Object.keys(K.detector.state.got).length : 0 },
    { id: "rope30", icon: "🪢", t: ["줄넘기 서른 번", "Thirty skips"], d: ["줄넘기 한 판에 30번", "Skip 30 times in one go"], xp: 120, goal: 30, val: () => K.jumprope ? K.jumprope.state.best : 0 },
    { id: "clubs6", icon: "🎪", t: ["동아리 순례자", "Club hopper"], d: ["동아리 박람회 도장 여섯 개 한 주에", "Get all six club fair stamps in a week"], xp: 100, goal: 1, val: () => K.clubfair && K.clubfair.state.done ? 1 : 0 },
    { id: "marble16", icon: "🎴", t: ["보드판 완주", "Full lap of the board"], d: ["캠퍼스 마블 하루 판에서 열여섯 칸 다 밟기", "Land on all 16 squares in one day of the board game"], xp: 100, goal: 16, val: () => K.marble ? K.marble.state.seen.length : 0 },
    { id: "eagleeye", icon: "🔎", t: ["매의 눈", "Eagle eye"], d: ["다른 그림 찾기를 한 번도 안 틀리고", "Clear spot the difference without a miss"], xp: 100, goal: 1, val: () => st.n.spotperfect || 0 },
    { id: "typist", icon: "⌨️", t: ["손이 빠른 학생", "Fast fingers"], d: ["과제 마감 타자 분당 150타", "Hit 150 chars a minute in deadline typing"], xp: 100, goal: 150, val: () => K.typing ? K.typing.state.best : 0 },
    { id: "bubble30", icon: "🫧", t: ["방울 사냥꾼", "Bubble hunter"], d: ["비눗방울 한 판에 30점", "Score 30 in one round of bubbles"], xp: 100, goal: 30, val: () => K.bubbles ? K.bubbles.state.best : 0 },
    { id: "gift7", icon: "🗓️", t: ["선물판 완주", "Gift board complete"], d: ["출석 선물판 일곱 칸 채우기", "Fill all seven squares of the daily gift board"], xp: 150, goal: 1, val: () => K.loginbonus ? K.loginbonus.state.laps : 0 },
    { id: "cheer8", icon: "📣", t: ["응원단 에이스", "Cheer ace"], d: ["응원 따라하기 8단계까지", "Reach level 8 in Cheer along"], xp: 120, goal: 8, val: () => K.cheer ? K.cheer.state.best : 0 },
    { id: "whack50", icon: "🔕", t: ["알림 정리의 달인", "Notification ninja"], d: ["알림 두더지 50점", "Score 50 in Alert whack"], xp: 120, goal: 50, val: () => K.whack ? K.whack.state.best : 0 },
    { id: "stack25", icon: "📚", t: ["책탑 건축가", "Book tower builder"], d: ["전공책 25권 쌓기", "Stack 25 books"], xp: 120, goal: 25, val: () => K.stack ? K.stack.state.best : 0 },
    { id: "picks7", icon: "⭐", t: ["추천 놀이 단골", "Picks regular"], d: ["오늘의 추천 놀이 셋을 일곱 날 끝내기", "Finish today's picks on 7 days"], xp: 150, goal: 7, val: () => K.picks ? K.picks.state.n : 0 },
    { id: "guess4k", icon: "🗺️", t: ["걸어 다니는 지도", "Walking map"], d: ["어디서 찍었게? 4000점", "Score 4000 in Where was this?"], xp: 150, goal: 4000, val: () => K.guess ? K.guess.state.best : 0 },
    { id: "omok5", icon: "⚫", t: ["오목 고수", "Omok master"], d: ["동아리방 오목 다섯 번 이기기", "Win 5 games of omok"], xp: 150, goal: 5, val: () => K.omok ? K.omok.state.w : 0 },
    { id: "dodge30", icon: "🏐", t: ["피구왕", "Dodgeball ace"], d: ["운동장 피구 30점", "Score 30 in Field dodgeball"], xp: 120, goal: 30, val: () => K.dodge ? K.dodge.state.best : 0 },
    { id: "flap20", icon: "🐦", t: ["캠퍼스 하늘길", "Campus skyway"], d: ["비둘기 날갯짓 20점", "Score 20 in Pigeon flap"], xp: 120, goal: 20, val: () => K.flap ? K.flap.state.best : 0 },
    { id: "sweeper5", icon: "🌱", t: ["뽀송한 신발", "Dry shoes"], d: ["비 온 뒤 잔디밭 다섯 번 성공", "Clear Puddle sweeper 5 times"], xp: 120, goal: 5, val: () => K.sweeper ? K.sweeper.state.w : 0 },
    { id: "reflex250", icon: "🔔", t: ["번개 손", "Lightning hands"], d: ["종소리 반응 평균 250ms 안", "Average under 250 ms in Bell reflex"], xp: 120, goal: 1, val: () => K.reflex && K.reflex.state.best && K.reflex.state.best <= 250 ? 1 : 0 },
    { id: "bricks500", icon: "📄", t: ["할 일 다 끝냈다", "Inbox zero"], d: ["과제 벽돌깨기 500점", "Score 500 in To-do breakout"], xp: 120, goal: 500, val: () => K.bricks ? K.bricks.state.best : 0 },
    { id: "tetris4", icon: "🗓️", t: ["공강 확보", "Free day secured"], d: ["시간표 블록 누적 100줄", "Clear 100 rows in Timetable blocks"], xp: 150, goal: 100, val: () => K.timetable ? K.timetable.state.lines : 0 },
    { id: "golfpar", icon: "⛳", t: ["잔디 위 프로", "Lawn pro"], d: ["잔디 퍼팅 세 홀을 기준타(9타) 안에", "Finish Lawn putting at par (9) or better"], xp: 120, goal: 1, val: () => K.golf && K.golf.state.best && K.golf.state.best <= 9 ? 1 : 0 },
    { id: "pingpong5", icon: "🏓", t: ["탁구 동아리 에이스", "Ping-pong ace"], d: ["탁구 동아리 다섯 번 이기기", "Win 5 ping-pong games"], xp: 120, goal: 5, val: () => K.pingpong ? K.pingpong.state.w : 0 },
    { id: "sokoban6", icon: "📦", t: ["강의실 정리 반장", "Classroom tidier"], d: ["책상 밀기 여섯 판 모두", "Clear all 6 desk push levels"], xp: 150, goal: 6, val: () => K.sokoban ? K.sokoban.state.cleared.length : 0 },
    { id: "lights10", icon: "🌙", t: ["마지막 퇴근자", "Last one out"], d: ["강의실 불 끄기 열 번", "Clear Lights out 10 times"], xp: 120, goal: 10, val: () => K.lightsout ? K.lightsout.state.w : 0 },
    { id: "sudoku10", icon: "🎒", t: ["정리의 달인", "Packing master"], d: ["가방 정리 스도쿠 열 판", "Solve 10 bag sudokus"], xp: 120, goal: 10, val: () => K.sudoku ? K.sudoku.state.w : 0 },
    { id: "trophy1", icon: "🏆", t: ["명문 동아리", "Famous club"], d: ["동아리방에 대회 트로피 들이기", "Put a contest trophy in your club room"], xp: 150, goal: 1, val: () => K.clubroom ? K.clubroom.state.own[5] : 0 },
    { id: "frisbee12", icon: "🥏", t: ["원반 명사수", "Frisbee sharpshooter"], d: ["원반 던지기 12점", "Score 12 in Lawn frisbee"], xp: 120, goal: 12, val: () => K.frisbee ? K.frisbee.state.best : 0 },
    { id: "numball10", icon: "⚾", t: ["강의실 탐정", "Room detective"], d: ["강의실 번호 열 번 맞히기", "Guess 10 room numbers"], xp: 120, goal: 10, val: () => K.numball ? K.numball.state.w : 0 },
    { id: "wires10", icon: "💡", t: ["실험실 전기 반장", "Lab electrician"], d: ["전선 잇기 열 판", "Finish 10 lab wiring boards"], xp: 120, goal: 10, val: () => K.wires ? K.wires.state.w : 0 },
    { id: "crossing50", icon: "🚸", t: ["무사 등교", "Safe commute"], d: ["등굣길 건너기 50점", "Score 50 in School crossing"], xp: 150, goal: 50, val: () => K.crossing ? K.crossing.state.best : 0 },
    { id: "climb50", icon: "🪜", t: ["옥상까지", "Up to the roof"], d: ["공학관 계단 50층", "Reach floor 50 in Stair climb"], xp: 150, goal: 50, val: () => K.climb ? K.climb.state.best : 0 },
    { id: "deadline1k", icon: "✏️", t: ["마감 수호자", "Deadline guardian"], d: ["마감 막기 1000점", "Score 1000 in Deadline defense"], xp: 150, goal: 1000, val: () => K.deadline ? K.deadline.state.best : 0 },
    { id: "maze10", icon: "🔦", t: ["정전 따위", "Power cut? No problem"], d: ["지하 강의동 열 번 탈출", "Escape the basement 10 times"], xp: 120, goal: 10, val: () => K.maze ? K.maze.state.w : 0 },
    { id: "chosung5", icon: "🔡", t: ["초성 달인", "Initials ace"], d: ["초성 퀴즈 다섯 문제 모두 맞히기", "Get all 5 right in the Initials quiz"], xp: 120, goal: 1, val: () => K.chosung && K.chosung.state.coin ? 1 : 0 },
    { id: "tiles10", icon: "🗄️", t: ["정리 정돈", "Neat and tidy"], d: ["사물함 정리 열 번", "Sort the locker 10 times"], xp: 120, goal: 10, val: () => K.tiles ? K.tiles.state.w : 0 },
    { id: "hanoi5", icon: "🗼", t: ["사서의 손놀림", "Librarian hands"], d: ["5권 책탑을 최소 31번에 옮기기", "Move the 5-book tower in the minimum 31 moves"], xp: 150, goal: 1, val: () => K.hanoi && K.hanoi.state.best5 === 31 ? 1 : 0 },
    { id: "reversi10", icon: "🔄", t: ["뒤집기 명수", "Master flipper"], d: ["리버시 열 판 이기기", "Win 10 reversi games"], xp: 150, goal: 10, val: () => K.reversi ? K.reversi.state.w : 0 },
    { id: "todaypuz3", icon: "🧠", t: ["퍼즐 세 날", "Three puzzle days"], d: ["오늘의 퍼즐 다섯 개를 다 푼 날 셋", "Solve all five daily puzzles on 3 days"], xp: 200, goal: 3, val: () => K.todaypuzzle ? K.todaypuzzle.state.allN || 0 : 0 },
    { id: "robovac7", icon: "🤖", t: ["청소기 포획반", "Vacuum wrangler"], d: ["60초에 로봇청소기 일곱 대 잡기", "Catch 7 robot vacuums in one run"], xp: 150, goal: 7, val: () => K.robovac ? K.robovac.state.best : 0 },
    { id: "peg1", icon: "⚪", t: ["외로운 한 알", "The last stone"], d: ["바둑알 뛰어넘기에서 한 알만 남기기", "Leave a single stone in Stone jump"], xp: 120, goal: 1, val: () => K.peg ? K.peg.state.one : 0 },
    { id: "dots10", icon: "🟦", t: ["화이트보드 지배자", "Whiteboard ruler"], d: ["점 잇기 땅따먹기 열 판 이기기", "Win 10 Dots and boxes games"], xp: 150, goal: 10, val: () => K.dots ? K.dots.state.w : 0 },
    { id: "runner800", icon: "🏃", t: ["9시 정각 착석", "Seated at 9 sharp"], d: ["등교 달리기 800m", "Run 800m in the Late-for-class dash"], xp: 150, goal: 800, val: () => K.runner ? K.runner.state.best : 0 },
    { id: "watersort5", icon: "🧋", t: ["음료 장인", "Drink master"], d: ["음료 나누기 어려움 다섯 번", "Clear Cafe drink sort on hard 5 times"], xp: 150, goal: 5, val: () => K.watersort ? K.watersort.state.hard : 0 },
    { id: "bowling10", icon: "🎳", t: ["복도의 스트라이커", "Hallway striker"], d: ["페트병 볼링 스트라이크 열 번", "Bowl 10 strikes in bottle bowling"], xp: 150, goal: 10, val: () => K.bowling ? K.bowling.state.strikes : 0 },
    { id: "wordle3", icon: "🔠", t: ["낱말 사흘 연속", "Three words in a row"], d: ["오늘의 낱말을 사흘 내리 맞히기", "Solve the word of the day 3 days running"], xp: 150, goal: 3, val: () => K.wordle ? K.wordle.state.streak : 0 },
    { id: "cardgolf0", icon: "🃏", t: ["판 위가 텅", "Clean table"], d: ["카드 골프에서 카드를 다 치우기", "Clear every card in Card golf"], xp: 150, goal: 1, val: () => K.cardgolf ? K.cardgolf.state.clear : 0 },
    { id: "connect4h", icon: "🧳", t: ["선배를 넘은 사목", "Beat the senior at four"], d: ["사물함 사목 어려움에서 이기기", "Win Locker four on hard"], xp: 150, goal: 1, val: () => K.connect4 ? K.connect4.state.hard : 0 },
    { id: "oddcolor30", icon: "🪑", t: ["색감 장인", "Eye for colour"], d: ["다른 색 의자 30개 찾기(한 판)", "Find 30 odd chairs in one run"], xp: 150, goal: 30, val: () => K.oddcolor ? K.oddcolor.state.best : 0 },
    { id: "balloonwarh", icon: "🎈", t: ["축제 물풍선 명사수", "Balloon ace"], d: ["물풍선 대전 어려움에서 3번 이기기", "Win the balloon battle on Hard 3 times"], xp: 150, goal: 3, val: () => K.balloonwar ? K.balloonwar.state.hard : 0 },
    { id: "linkup7", icon: "🎌", t: ["깃발 길 장인", "Path weaver"], d: ["깃발 길 잇기 7x7 다섯 판", "Clear 5 Flag paths boards at 7x7"], xp: 150, goal: 5, val: () => K.linkup ? K.linkup.state.hard : 0 },
    { id: "simon15", icon: "🎼", t: ["절대 음감", "Perfect pitch"], d: ["종탑 멜로디 15음 따라 하기", "Follow 15 notes in Bell tower melody"], xp: 150, goal: 15, val: () => K.simon ? K.simon.state.best : 0 },
    { id: "mancalah", icon: "🫘", t: ["곳간 부자", "Full granary"], d: ["콩알 만칼라 어려움에서 이기기", "Beat the senior at Bean mancala on Hard"], xp: 150, goal: 1, val: () => K.mancala ? K.mancala.state.hard : 0 },
    { id: "darts250", icon: "🎯", t: ["부스 명사수", "Booth sharpshooter"], d: ["축제 다트 9발 250점", "Score 250 with 9 festival darts"], xp: 150, goal: 250, val: () => K.darts ? K.darts.state.best : 0 },
    { id: "skyline5", icon: "🏙️", t: ["스카이라인 설계사", "Skyline planner"], d: ["캠퍼스 스카이라인 5x5 다섯 판", "Solve 5 Campus skyline puzzles at 5x5"], xp: 150, goal: 5, val: () => K.skyline ? K.skyline.state.w5 : 0 },
    { id: "snack80", icon: "🍢", t: ["축제 먹방", "Festival feast"], d: ["축제 간식 받기 한 판 80점", "Score 80 in Festival snack catch"], xp: 150, goal: 80, val: () => K.snackcatch ? K.snackcatch.state.best : 0 },
    { id: "icepar10", icon: "⛸️", t: ["빙판 위 지름길", "Ice pathfinder"], d: ["언 연못 미끄럼을 최소 수로 10판", "Solve 10 frozen ponds in the fewest moves"], xp: 150, goal: 10, val: () => K.icepath ? K.icepath.state.par : 0 },
    { id: "yacht1", icon: "⛵", t: ["요트 출항", "Set sail"], d: ["요트 주사위에서 요트(다섯 개 같은 눈) 한 번", "Roll a Yacht (five of a kind) in Yacht dice"], xp: 120, goal: 1, val: () => K.yacht ? K.yacht.state.yachts : 0 },
    { id: "gold5", icon: "🥇", t: ["금메달 다섯 개", "Five golds"], d: ["내 기록장에서 금메달 다섯 개", "Earn 5 gold medals in My records"], xp: 200, goal: 5, val: () => K.records && K.records.golds ? K.records.golds() : 0 },
    { id: "postcard5", icon: "✉️", t: ["엽서 수집가", "Postcard collector"], d: ["서로 다른 건물 다섯 곳 앞에서 엽서 만들기", "Make postcards in front of 5 different buildings"], xp: 120, goal: 5, val: () => K.postcard ? K.postcard.state.places.length : 0 },
    { id: "hoops5", icon: "🏀", t: ["연속 다섯 골", "Five in a row"], d: ["농구 골대에 연속 다섯 골", "Sink five baskets in a row"], xp: 120, goal: 5, val: () => K.hoops ? K.hoops.state.best : 0 },
    { id: "farmer10", icon: "🌱", t: ["캠퍼스 농부", "Campus farmer"], d: ["텃밭에서 열 번 거두기", "Harvest the garden 10 times"], xp: 150, goal: 10, val: () => K.garden ? K.garden.state.harvest : 0 },
    { id: "advent5", icon: "🎄", t: ["메리 캠퍼스", "Merry campus"], d: ["어드벤트 달력 다섯 칸 열기", "Open 5 advent calendar doors"], xp: 100, goal: 5, val: () => K.advent ? K.advent.state.open.length : 0, hidden: 1 },
    { id: "treasure3", icon: "💰", t: ["보물 사냥 단골", "Treasure regular"], d: ["깜짝 보물 상자 세 번 찾기", "Find 3 surprise treasure chests"], xp: 150, goal: 3, val: () => K.treasure ? K.treasure.state.found : 0 },
    { id: "night", icon: "🌙", t: ["밤 산책자", "Night owl"], d: ["밤 캠퍼스를 1km 걷기", "Walk 1 km on campus at night"], xp: 80, goal: 1000, val: () => Math.floor(n("nightwalk")), unit: "m" },
    { id: "rain", icon: "☔", t: ["비 오는 날의 산책", "Walking in the rain"], d: ["비나 눈 올 때 300m 걷기", "Walk 300 m in rain or snow"], xp: 80, goal: 300, val: () => Math.floor(n("rainwalk")), unit: "m" },
    { id: "landmark3", icon: "🗿", t: ["명소 순례", "Landmark pilgrim"], d: ["랜드마크 세 곳", "Visit 3 landmarks"], xp: 90, goal: 3, val: () => n("landmark") },
    { id: "mascot", icon: "🧸", t: ["마스코트 친구", "Mascot pal"], d: ["학교 상징 친구 모두 만나기", "Meet every mascot"], xp: 120, goal: 1, val: () => K.mascots && K.mascots.total && K.mascots.met() >= K.mascots.total ? 1 : 0 },
    { id: "lv5", icon: "⭐", t: ["새내기 탈출", "No longer a freshman"], d: ["레벨 5", "Reach level 5"], xp: 50, goal: 5, val: lv },
    { id: "lv15", icon: "🌟", t: ["캠퍼스 고인물", "Campus veteran"], d: ["레벨 15", "Reach level 15"], xp: 300, goal: 15, val: lv },
    { id: "streak3", icon: "🔥", t: ["사흘 연속 출석", "Three days in a row"], d: ["사흘 연속 접속", "Play 3 days in a row"], xp: 90, goal: 3, val: () => st.best },
    { id: "streak7", icon: "📅", t: ["개근상", "Perfect attendance"], d: ["7일 연속 접속", "Play 7 days in a row"], xp: 250, goal: 7, val: () => st.best },
    { id: "wanted3", icon: "🚨", t: ["오늘 좀 시끄러웠다", "A bit too lively today"], d: ["수배 별 셋", "Reach 3 wanted stars"], xp: 40, goal: 3, val: () => n("wanted"), hidden: true },
    { id: "escape", icon: "🫥", t: ["조용히 사라지기", "Quietly slipped away"], d: ["수배를 따돌리기", "Shake off a wanted level"], xp: 60, goal: 1, val: () => n("escape"), hidden: true },
    { id: "tale1", icon: "📜", t: ["이야기꾼", "Storyteller"], d: ["우리 학교 이야기 길 하나 다 걷기", "Walk one whole campus story trail"], xp: 50, goal: 1, val: () => n("tale") },
    { id: "tale3", icon: "📚", t: ["학교 전설 박사", "Campus lore expert"], d: ["이야기 길 세 개 다 걷기", "Walk three story trails"], xp: 120, goal: 3, val: () => n("tale"), hidden: true },
    { id: "talefolk", icon: "🗣️", t: ["이야기 들으러 왔어요", "Here for the stories"], d: ["학교 이야기 사람 세 명 만나기", "Meet 3 campus story folks"], xp: 50, goal: 3, val: () => n("talefolk") },
    { id: "talefind", icon: "💎", t: ["명물 수집가", "Finds collector"], d: ["학교 명물 다섯 개 찾기", "Collect 5 campus finds"], xp: 60, goal: 5, val: () => n("talefind") },
    { id: "encounter", icon: "🎲", t: ["오늘 무슨 일이", "What a day"], d: ["돌발 사건 세 번 겪기", "Run into 3 surprise events"], xp: 60, goal: 3, val: () => n("encounter"), hidden: true },
    { id: "sunrise", icon: "🌅", t: ["밤샘의 끝", "End of an all-nighter"], d: ["새벽 5시에서 6시 사이 캠퍼스에 있기", "Be on campus between 5 and 6 a.m."], xp: 50, goal: 1, val: () => n("sunrise"), hidden: true },
    { id: "traveler", icon: "🧭", t: ["다른 캠퍼스에서 왔어요", "Visitor from afar"], d: ["여권으로 다른 학교에서 오기", "Arrive from another campus by passport"], xp: 60, goal: 1, val: () => n("travel"), hidden: true }
  ];
  const done = a => !!st.got[a.id];
  function check() {
    let changed = false;
    for (const a of A) {
      if (done(a) || a.val() < a.goal) continue;
      st.got[a.id] = Date.now(); changed = true; popup(a);
      K.rpg?.addXP(a.xp, L("업적", "Achievement"));
      K.emit("achieve", { id: a.id });
    }
    if (changed) save();
  }
  let pending = 0;
  const count = (ev, k) => { st.n[ev] = (st.n[ev] || 0) + (k == null ? 1 : k); if (!pending) { pending = 1; setTimeout(() => { pending = 0; save(); check(); }, 250); } };
  const setMax = (ev, v) => { if (v > n(ev)) count(ev, v - n(ev)); };

  // 알림: 화면 오른쪽 아래에서 미끄러져 올라오는 상자
  let tray = null;
  function popup(a) {
    if (!tray) return;
    const d = document.createElement("div"); d.className = "ach-pop";
    const i = document.createElement("span"); i.className = "ach-i"; i.textContent = a.icon;
    const t = document.createElement("div"); const s = document.createElement("small"); s.textContent = L("업적 달성", "Achievement unlocked") + `  +${a.xp} XP`;
    const b = document.createElement("b"); b.textContent = L(...a.t); t.append(s, b); d.append(i, t); tray.append(d);
    setTimeout(() => d.classList.add("out"), 4200); setTimeout(() => d.remove(), 4800);
    K.audio?.tune([[587, 0, .1], [880, 90, .1], [1175, 180, .35]]);
  }
  // 모은 것 한 줄: 황금 배지, 숨은 고양이, 메달, 배달 최고 기록
  function collections() {
    const parts = [];
    if (K.coins) parts.push(`🏅 ${K.coins.gold()}/${K.coins.NG}`);
    if (K.hideseek) parts.push(`🐾 ${Object.keys(K.hideseek.state.found).length}/${K.hideseek.CATS.length}`);
    if (K.race) { const m = K.race.state.medals; parts.push(`🥇${m.gold} 🥈${m.silver} 🥉${m.bronze}`); }
    if (K.rush) parts.push(L(`🛵 최고 ${K.rush.state.best}건`, `🛵 best ${K.rush.state.best}`));
    return L("모은 것", "Collection") + "  " + parts.join("   ");
  }
  function open() {
    const card = document.getElementById("card"); if (!card) return;
    const got = A.filter(done).length, pts = A.filter(done).reduce((s, a) => s + a.xp, 0);
    card.innerHTML = `<h2>🏆 ${L("업적", "Achievements")} ${got}/${A.length}</h2><div class="fact"><small>${L(`업적 점수 ${pts}  🔥 연속 출석 ${st.streak}일 (최고 ${st.best}일)`, `Score ${pts}  🔥 Streak ${st.streak} day(s) (best ${st.best})`)}</small></div><div class="fact"><small>${collections()}</small></div><div class="ach-list"></div><div class="row"></div>`;
    const list = card.querySelector(".ach-list");
    for (const a of A) {
      const ok = done(a), secret = a.hidden && !ok, r = document.createElement("div"); r.className = "ach-row" + (ok ? " ok" : "");
      const i = document.createElement("span"); i.className = "ach-i"; i.textContent = secret ? "❔" : a.icon;
      const t = document.createElement("div"), b = document.createElement("b"), s = document.createElement("small");
      b.textContent = secret ? L("숨은 업적", "Hidden achievement") : L(...a.t);
      const v = Math.min(a.val(), a.goal), prog = a.goal > 1 && !ok ? `  ${a.unit === "m" ? (v >= 1000 ? (v / 1000).toFixed(1) + "/" + a.goal / 1000 + "km" : v + "/" + a.goal + "m") : v + "/" + a.goal}` : "";
      s.textContent = secret ? L("조건은 비밀. 캠퍼스를 이것저것 해 보자.", "Secret condition. Try all sorts of things on campus.") : L(...a.d) + prog + (ok ? "  ✓" : "");
      t.append(b, s); r.append(i, t); list.append(r);
    }
    const row = card.querySelector(".row"), c = document.createElement("button"); c.type = "button"; c.id = "c-close"; c.className = "ghost"; c.textContent = L("닫기", "Close"); c.onclick = () => K.closeCard(); row.append(c);
    card.hidden = false;
  }

  // 연속 출석(실제 날짜)
  const ymd = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  function attend() {
    const now = new Date(), today = ymd(now), y = new Date(now); y.setDate(y.getDate() - 1);
    if (st.last === today) return;
    st.streak = st.last === ymd(y) ? st.streak + 1 : 1; st.best = Math.max(st.best, st.streak); st.last = today; save();
    const xp = 15 * Math.min(st.streak, 7);
    setTimeout(() => {
      K.rpg?.addXP(xp, L("출석", "Daily login"));
      K.toast(st.streak > 1 ? L(`🔥 ${st.streak}일 연속 출석! +${xp} XP`, `🔥 ${st.streak}-day streak! +${xp} XP`) : L(`📅 오늘도 왔다! 출석 +${xp} XP (내일 또 오면 더 커진다)`, `📅 Welcome back! Login +${xp} XP (come back tomorrow for more)`), true);
      check();
    }, 3500);
  }

  K.on("visit", e => { if (e && e.first) count("newvisit"); });
  K.on("pet", () => count("pet")); K.on("meal", () => count("meal")); K.on("photo", () => count("photo"));
  K.on("talk", () => count("talk")); K.on("errand", e => { if (e && e.ok) count("errand"); });
  K.on("coin", () => count("coinev")); K.on("hideseek", () => count("hideev")); K.on("rush", () => count("rushev")); K.on("chest", () => count("chest")); K.on("race", () => count("raceev")); K.on("fish", () => count("fishev")); K.on("gacha", () => count("gachaev")); K.on("quiz", () => count("quizev")); K.on("band", () => count("bandev")); K.on("snowman", () => count("snowmanev")); K.on("goal", () => count("goalev")); K.on("riddle", () => count("riddleev")); K.on("advent", () => count("adventev")); K.on("vend", () => count("vendev")); K.on("plane", () => count("planeev")); K.on("arcade", () => count("arcadeev")); K.on("plog", () => count("plogev")); K.on("sugang", () => count("sugangev")); K.on("harvest", () => count("harvestev")); K.on("hoop", () => count("hoopev")); K.on("memory", () => count("memoryev")); K.on("g2048", () => count("g2048ev")); K.on("dig", () => count("digev")); K.on("rope", () => count("ropeev")); K.on("marble", () => count("marbleev")); K.on("typing", () => count("typingev")); K.on("bubbles", () => count("bubblesev")); K.on("spotdiff", e => { count("spotdiffev"); if (e && !e.miss) count("spotperfect"); }); K.on("club", () => count("clubev")); K.on("cook", e => { count("cookev"); if (e && e.served >= 10) count("cook10ev"); });
  K.on("levelup", () => count("lvl")); K.on("encounter", () => count("encounter"));
  K.on("landmark", e => { if (e && e.first) count("landmark"); });
  K.on("mind", e => { if (e && e.stage) setMax("mindstage", e.stage); });
  let wantedLv = 0;
  K.on("wanted", e => { const l = (e && e.level) || 0; setMax("wanted", l); if (wantedLv > 0 && l === 0) count("escape"); wantedLv = l; });
  K.on("mascot", () => count("mascotev"));
  if (/[?&]from=/.test(location.search)) setTimeout(() => count("travel"), 4000);

  K.onBuilt(() => {
    tray = document.createElement("div"); tray.id = "ach-tray"; document.body.append(tray);
    const css = document.createElement("style");
    css.textContent = "#ach-tray{position:fixed;right:14px;bottom:96px;z-index:40;display:flex;flex-direction:column;gap:8px;pointer-events:none}"
      + ".ach-pop{display:flex;gap:10px;align-items:center;min-width:220px;max-width:300px;padding:9px 13px;border-radius:10px;background:linear-gradient(135deg,#1d2a3c,#24364d);color:#eef2f7;border:1px solid rgba(255,214,102,.5);box-shadow:0 6px 20px rgba(0,0,0,.35);animation:achIn .35s ease-out;transition:opacity .5s,transform .5s}"
      + ".ach-pop.out{opacity:0;transform:translateX(30px)}.ach-pop small{display:block;color:#ffd666;font-size:11px}.ach-pop b{font-size:14px}"
      + ".ach-i{font-size:26px;line-height:1;width:32px;text-align:center}@keyframes achIn{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}"
      + ".ach-list{max-height:52vh;overflow:auto;display:flex;flex-direction:column;gap:6px;margin:6px 0}.ach-row{display:flex;gap:10px;align-items:center;padding:6px 8px;border-radius:8px;background:rgba(127,127,127,.12);opacity:.62}.ach-row.ok{opacity:1;background:rgba(255,214,102,.16)}.ach-row b{display:block;font-size:13px}.ach-row small{font-size:12px;opacity:.85}"
      + "@media (max-width:700px){#ach-tray{bottom:200px;right:8px}.ach-pop{min-width:0;max-width:72vw}}";
    document.head.append(css);
    if (K.addButton) K.addButton("achieve", "🏆", L("업적", "Achievements"), open);
    attend(); setTimeout(check, 2000);
  });
  // 걸은 거리, 운전 거리, 밤과 비 산책, 새벽
  let lx = null, lz = null, t = 0;
  K.onFrame((dt, end) => {
    if (!end || (t += dt) < .5) return; t = 0;
    const P = K.player; if (!P) return;
    const driving = !!K.vehicles?.active;
    if (lx !== null) {
      const d = Math.hypot(P.pos.x - lx, P.pos.z - lz);
      if (d > .05 && d < (driving ? 40 : 15)) {
        if (driving) count("drive", d);
        else {
          count("walk", d);
          if (K.clock?.night) count("nightwalk", d);
          const w = K.weather?.state || K.weather; if (w && (w.kind === "rain" || w.kind === "snow")) count("rainwalk", d);
        }
      }
    }
    lx = P.pos.x; lz = P.pos.z;
    const h = K.clock?.hour; if (h >= 5 && h < 6 && !n("sunrise")) count("sunrise");
  });
  K.achieve = { get state() { return st; }, list: A, count, check, open };
})();
