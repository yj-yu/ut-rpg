/* campus-funlazy.js: 창 안에서만 노는 미니게임(카드 놀이)을 첫 화면 뒤에 받는다. 부팅 때 받는 양을 줄이려고 index.html에서 빼고 여기 목록으로 옮겼다.
   세계가 다 세워지면(onBuilt) 쉬는 틈(requestIdleCallback, 늦어도 2초)에 순서대로 <script>를 붙인다. 그 뒤로는 K.onBuilt가 바로 실행되도록 바꿔서
   늦게 온 모듈도 놀거리 창에 자기 칸을 더할 수 있다. 업적, 빙고, 추천 놀이, 기록장은 K.* 를 쓸 때 읽으므로 그대로 동작한다.
   새 카드 놀이는 index.html 대신 LIST에 더한다(2026-12-05 기록장, 추천 놀이, 뽑기, 운세 같은 창 놀이 15개도 옮겼다)(12-05 #12: 숨은 고양이, 야식 배달, 깜짝 보물, 낚시, 눈사람, 공차기, 연날리기 약 58KB도 옮겼다. 시작 자리에 바로 보이는 농구 골대는 남긴다.)(3D 장면을 부팅 때 만드는 놀이는 넣지 않는다. 12-05 놀거리 창에서만 시작하는 3D 놀이 여섯(종이비행기, 고양이 간식, 줄넘기, 비눗방울, 피구, 퍼팅)은 다른 파일이 K.이름을 쓸 때만 읽어서 옮겼다. 단추 줄에 칸이 있거나 K.on을 쓰는 놀이는 남긴다). API: K.funlazy {list, done, ready(Promise)} . */
(function () {
  "use strict";
  const K = window.KRPG;
  const LIST = ["campus-hideseek.js", "campus-rush.js", "campus-treasure.js", "campus-fishing.js", "campus-snowroll.js", "campus-soccer.js", "campus-kite.js", "campus-funlevels.js", "campus-memory.js", "campus-2048.js", "campus-cook.js", "campus-spotdiff.js", "campus-typing.js", "campus-cheer.js", "campus-whack.js", "campus-stack.js", "campus-guess.js", "campus-omok.js", "campus-flap.js", "campus-sweeper.js", "campus-reflex.js", "campus-bricks.js", "campus-timetable.js", "campus-pingpong.js", "campus-wordsearch.js", "campus-match3.js", "campus-tales.js", "campus-nonogram.js", "campus-sokoban.js", "campus-lightsout.js", "campus-sudoku.js", "campus-clubroom.js", "campus-frisbee.js", "campus-numball.js", "campus-wires.js", "campus-crossing.js", "campus-climb.js", "campus-deadline.js", "campus-maze.js", "campus-chosung.js", "campus-tiles.js", "campus-hanoi.js", "campus-reversi.js", "campus-robovac.js", "campus-peg.js", "campus-dots.js", "campus-runner.js", "campus-watersort.js", "campus-bowling.js", "campus-wordle.js", "campus-cardgolf.js", "campus-connect4.js", "campus-oddcolor.js", "campus-balloonwar.js", "campus-linkup.js", "campus-mancala.js", "campus-darts.js", "campus-skyline.js", "campus-catch.js", "campus-icepath.js", "campus-yacht.js", "campus-todaypuzzle.js", "campus-records.js", "campus-sugang.js", "campus-band.js", "campus-arcade.js", "campus-picks.js", "campus-marble.js", "campus-slidepuzzle.js", "campus-quiz.js", "campus-idcard.js", "campus-gacha.js", "campus-fourcut.js", "campus-fortune.js", "campus-postcard.js", "campus-collection.js", "campus-loginbonus.js", "campus-paperplane.js", "campus-cattreat.js", "campus-jumprope.js", "campus-bubbles.js", "campus-dodge.js", "campus-golf.js"];
  let res; const ready = new Promise(r => res = r);
  const api = K.funlazy = { list: LIST, done: false, ready };
  function load() {
    const run = fn => { try { fn(K); } catch (e) { console.error(e); } };
    K.onBuilt = run; // 이미 세워진 뒤라 바로 실행
    let left = LIST.length;
    const fin = () => { if (--left <= 0 && !api.done) { api.done = true; res(); } };
    for (const f of LIST) { const s = document.createElement("script"); s.src = f; s.async = false; s.onload = fin; s.onerror = () => { console.warn("funlazy", f); fin(); }; document.head.append(s); }
  }
  K.onBuilt(() => { const go = () => setTimeout(load, 0); if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 800); });
})();
