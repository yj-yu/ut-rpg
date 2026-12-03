import { test } from "node:test";
import assert from "node:assert/strict";
import { ChatHubCore } from "./chat.js";
test("전체 채팅: 기록, 방송, 속도 제한, 글 정리", () => {
  const hub = new ChatHubCore(), a = [], b = [];
  const p = o => new URLSearchParams(o);
  const ca = hub.join(m => a.push(m), p({ name: "가<b>나", school: "pnu", room: "test" }), 0);
  hub.join(m => b.push(m), p({ name: "다", school: "kaist" }), 0);
  hub.message(ca, { t: "say", text: " 안녕\u0000하세요 " }, 2000);
  hub.message(ca, { t: "say", text: "너무 빨라" }, 2500);
  const got = b.filter(m => m.t === "chat");
  assert.equal(got.length, 1); assert.equal(got[0].text, "안녕하세요"); assert.equal(got[0].name, "가b나"); assert.equal(got[0].school, "pnu"); assert.equal(got[0].room, "test");
  assert.ok(a.some(m => m.t === "slow"));
  const who = b.filter(m => m.t === "who").pop(); assert.equal(who.n, 2); assert.equal(who.schools.pnu, 1);
  const late = []; hub.join(m => late.push(m), p({ school: "uos" }), 3000);
  assert.equal(late[0].t, "history"); assert.equal(late[0].list.length, 1);
});
test("접속자 수와 이번 주 방문: 여권마다 한 번, 허브는 세지 않음, 주소마다 30번", async () => {
  const { weekKey } = await import("./chat.js");
  assert.equal(weekKey(Date.UTC(2026, 11, 3, 3)), "2026-11-30"); // 목요일 → 그 주 월요일
  assert.equal(weekKey(Date.UTC(2026, 10, 29, 16)), "2026-11-30"); // 일요일 16시 UTC = 월요일 01시 KST
  const hub = new ChatHubCore(), p = o => new URLSearchParams(o), now = Date.UTC(2026, 11, 3);
  const a = hub.join(() => {}, p({ school: "pnu", pid: "abc123" }), now, "1.1.1.1");
  hub.join(() => {}, p({ school: "pnu", pid: "abc123" }), now, "1.1.1.1");
  hub.join(() => {}, p({ school: "kaist", pid: "abc123" }), now, "1.1.1.1");
  hub.join(() => {}, p({ school: "hub", pid: "zzz999" }), now, "1.1.1.1");
  hub.join(() => {}, p({ school: "uos", pid: "bad id" }), now, "1.1.1.1");
  let r = hub.presence(now);
  assert.equal(r.n, 4); assert.equal(r.schools.pnu, 2); assert.equal(r.schools.hub, undefined);
  assert.deepEqual(r.week.visits, { pnu: 1, kaist: 1 }); assert.equal(r.week.total, 2);
  hub.leave(a); assert.equal(hub.presence(now + 1).schools.pnu, 1);
  const f = hub.join(() => {}, p({ school: "pnu", room: "plaza" }), now, "3.3.3.3"); hub.join(() => {}, p({ school: "pnu", room: "f-abcde" }), now, "3.3.3.4");
  assert.deepEqual(hub.presence(now + 1).plaza, { pnu: 1 }); hub.leave(f);
  for (let i = 0; i < 40; i++) hub.join(() => {}, p({ school: "gnu", pid: "spam" + String(i).padStart(3, "0") }), now, "2.2.2.2");
  assert.equal(hub.presence(now + 2).week.visits.gnu, 30);
});
test("친구: 코드를 아는 사람만 위치를 보고, 숨기기와 이동이 반영된다", () => {
  const hub = new ChatHubCore(), p = o => new URLSearchParams(o), got = [];
  const me = hub.join(m => got.push(m), p({ school: "pnu", pid: "me0001" }), 0);
  hub.message(me, { t: "friends", pids: ["fr0001", "fr0002", "bad id"] }, 3000);
  assert.deepEqual(got.findLast(m => m.t === "where").list, []);
  const f = hub.join(() => {}, p({ school: "kaist", pid: "fr0001", name: "친구", room: "plaza" }), 3100);
  assert.deepEqual(got.findLast(m => m.t === "where").list, [["fr0001", "친구", "kaist", "plaza"]]);
  hub.message(f, { t: "hello", room: "lab", hide: false }, 3200);
  assert.equal(got.findLast(m => m.t === "where").list[0][3], "lab");
  hub.message(f, { t: "hello", hide: true }, 3300);
  assert.deepEqual(got.findLast(m => m.t === "where").list, []);
  const stranger = []; const s = hub.join(m => stranger.push(m), p({ school: "uos", pid: "st0001" }), 3400);
  hub.message(s, { t: "friends", pids: ["me0001"] }, 6000); hub.message(s, { t: "friends", pids: ["me0001", "fr0002"] }, 6500);
  assert.equal(stranger.filter(m => m.t === "where").length, 1);
  hub.leave(f);
});
test("친구 쪽지: 받는 사람이 나를 친구로 둔 경우에만 간다", () => {
  const hub = new ChatHubCore(), p = o => new URLSearchParams(o), ga = [], gb = [];
  const a = hub.join(m => ga.push(m), p({ school: "pnu", pid: "aaaa01", name: "가" }), 0);
  const b = hub.join(m => gb.push(m), p({ school: "kaist", pid: "bbbb01", name: "나" }), 0);
  hub.message(a, { t: "dm", to: "bbbb01", text: "안녕" }, 2000);
  assert.equal(gb.filter(m => m.t === "dm").length, 0); assert.equal(ga.findLast(m => m.t === "dmSent").ok, false);
  hub.message(b, { t: "friends", pids: ["aaaa01"] }, 2000);
  hub.message(a, { t: "dm", to: "bbbb01", text: "안녕<b>" }, 4000);
  const got0 = gb.filter(m => m.t === "dm"); assert.equal(got0[0].inv, undefined);
  const got = gb.filter(m => m.t === "dm"); assert.equal(got.length, 1); assert.equal(got[0].text, "안녕b"); assert.equal(got[0].from, "aaaa01");
  assert.equal(ga.findLast(m => m.t === "dmSent").ok, true);
  assert.equal(gb.filter(m => m.t === "chat").length, 0); // 전체 채팅 기록에는 안 남는다
  hub.message(a, { t: "dm", to: "bbbb01", text: "와", inv: 1 }, 6000); // 방에 없으면 초대 표시 없음
  assert.equal(gb.findLast(m => m.t === "dm").inv, undefined);
  hub.message(a, { t: "hello", room: "lab" }, 7000); hub.message(a, { t: "dm", to: "bbbb01", text: "와", inv: "evil" }, 9000);
  assert.equal(gb.findLast(m => m.t === "dm").inv, "lab"); // 방 이름은 보낸 사람이 든 방(서버 값)
});
test("신고 셋이면 30분 말 막기, 기록에서 지우기, 주소를 바꿔도 여권으로 막힘", () => {
  const hub = new ChatHubCore(), p = o => new URLSearchParams(o), seen = [];
  const bad = hub.join(() => {}, p({ school: "pnu", pid: "bad001" }), 0, "9.9.9.9");
  const rs = [1, 2, 3, 4].map(i => hub.join(m => seen.push(m), p({ school: "uos", pid: "rep00" + i }), 0, "1.1.1." + i));
  hub.message(bad, { t: "say", text: "광고" }, 2000);
  const id = hub.history[0].id; assert.ok(hub.history[0].k);
  hub.message(rs[0], { t: "report", id }, 3000); hub.message(rs[0], { t: "report", id }, 9000); // 같은 사람 두 번은 하나
  hub.message(rs[1], { t: "report", id }, 3000);
  assert.equal(hub.history.length, 1);
  hub.message(rs[2], { t: "report", id }, 3000);
  assert.equal(hub.history.length, 0); assert.ok(seen.some(m => m.t === "hide"));
  const got = []; const again = hub.join(m => got.push(m), p({ school: "pnu", pid: "bad001" }), 4000, "8.8.8.8");
  hub.message(again, { t: "say", text: "또" }, 6000); assert.ok(got.some(m => m.t === "muted"));
  hub.message(again, { t: "say", text: "이제" }, 3000 + 1800001); assert.equal(hub.history.length, 1);
});
test("마음: 한 사람이 한 번, 자기 말은 안 되고, 말한 사람이 알림을 받는다", () => {
  const hub = new ChatHubCore(), p = o => new URLSearchParams(o), a = [], b = [], c = [];
  const ca = hub.join(m => a.push(m), p({ name: "가", school: "pnu", pid: "aaa111" }), 0, "1.1.1.1");
  const cb = hub.join(m => b.push(m), p({ name: "나", school: "pnu", pid: "bbb222" }), 0, "2.2.2.2");
  const cc = hub.join(m => c.push(m), p({ name: "다", school: "uos", pid: "ccc333" }), 0, "3.3.3.3");
  hub.message(ca, { t: "say", text: "오늘 학식 맛있다" }, 2000);
  const id = b.find(m => m.t === "chat").id;
  hub.message(ca, { t: "heart", id }, 3000); assert.equal(c.filter(m => m.t === "heart").length, 0); // 자기 말
  hub.message(cb, { t: "heart", id }, 3000); hub.message(cb, { t: "heart", id }, 4000); // 두 번째는 무시
  hub.message(cc, { t: "heart", id }, 4000);
  assert.deepEqual(c.filter(m => m.t === "heart").map(m => m.n), [1, 2]);
  assert.deepEqual(a.filter(m => m.t === "hearted").map(m => m.n), [1, 2]);
  const late = []; hub.join(m => late.push(m), p({ school: "kaist" }), 5000, "4.4.4.4");
  assert.equal(late[0].list[0].h, 2); assert.equal(JSON.stringify(late[0]).includes("hearts"), false);
});
test("캠퍼스 쪽지: 같은 캠퍼스에만, 하루 3장, 마음 한 번, 쓴 사람만 지우기, 신고 셋이면 지움, 24시간 뒤 사라짐", () => {
  const hub = new ChatHubCore(), p = o => new URLSearchParams(o), a = [], b = [], c = [];
  const ca = hub.join(m => a.push(m), p({ name: "가", school: "pnu", pid: "aaa111" }), 0, "1.1.1.1");
  const cb = hub.join(m => b.push(m), p({ name: "나", school: "pnu", pid: "bbb222" }), 0, "2.2.2.2");
  const cc = hub.join(m => c.push(m), p({ name: "다", school: "uos", pid: "ccc333" }), 0, "3.3.3.3");
  hub.message(ca, { t: "note", x: 10, z: -20, text: "  여기 벤치 <b>명당</b>  " }, 1000);
  const nb = b.find(m => m.t === "noteNew").note;
  assert.equal(nb.text, "여기 벤치 b명당/b"); assert.equal(nb.mine, false); assert.equal(a.find(m => m.t === "noteNew").note.mine, true);
  assert.equal(c.some(m => m.t === "noteNew"), false); // 다른 캠퍼스는 안 받는다
  assert.equal(JSON.stringify(nb).includes("ip"), false);
  hub.message(ca, { t: "note", x: 1, z: 1, text: "둘" }, 5000); assert.ok(a.some(m => m.t === "slow")); // 10초 간격
  hub.message(ca, { t: "note", x: 1, z: 1, text: "둘" }, 12000); hub.message(ca, { t: "note", x: 1, z: 1, text: "셋" }, 23000);
  hub.message(ca, { t: "note", x: 1, z: 1, text: "넷" }, 34000); assert.ok(a.some(m => m.t === "noteLimit"));
  const again = hub.join(() => {}, p({ school: "pnu", pid: "aaa999" }), 40000, "1.1.1.1"); // 여권을 바꿔도 주소로 막힘
  const got = []; again.send = m => got.push(m); hub.message(again, { t: "note", x: 1, z: 1, text: "다섯" }, 50000); assert.ok(got.some(m => m.t === "noteLimit"));
  hub.message(cb, { t: "noteLike", id: nb.id }, 60000); hub.message(cb, { t: "noteLike", id: nb.id }, 61000); hub.message(ca, { t: "noteLike", id: nb.id }, 62000);
  assert.deepEqual(a.filter(m => m.t === "noteLiked").map(m => m.likes), [1]); assert.ok(a.some(m => m.t === "noteLikedMine"));
  hub.message(cb, { t: "noteDel", id: nb.id }, 63000); assert.equal(b.some(m => m.t === "noteGone"), false); // 남의 것은 못 지움
  const late = []; hub.join(m => late.push(m), p({ school: "pnu" }), 70000, "4.4.4.4");
  assert.equal(late.find(m => m.t === "notes").list.length, 3);
  const ids = late.find(m => m.t === "notes").list.map(n => n.id);
  hub.message(ca, { t: "noteDel", id: ids[1] }, 71000); assert.ok(b.some(m => m.t === "noteGone" && m.id === ids[1]));
  const rs = [5, 6, 7].map(i => hub.join(() => {}, p({ school: "pnu", pid: "rep00" + i }), 0, "5.5.5." + i));
  rs.forEach(r => hub.message(r, { t: "noteReport", id: ids[2] }, 80000));
  assert.ok(b.some(m => m.t === "noteGone" && m.id === ids[2]));
  const later = []; hub.join(m => later.push(m), p({ school: "pnu" }), 1000 + 86400000, "4.4.4.5");
  assert.equal(later.find(m => m.t === "notes").list.length, 0);
  const hubber = []; hub.join(m => hubber.push(m), p({ school: "hub" }), 0, "6.6.6.6"); assert.equal(hubber.some(m => m.t === "notes"), false);
});
test("쪽지 답글: 40자, 쪽지마다 5개, 8초 간격, 쓴 사람에게 알림, 답글 신고 셋이면 지움", () => {
  const hub = new ChatHubCore(), p = o => new URLSearchParams(o), a = [], b = [];
  const ca = hub.join(m => a.push(m), p({ name: "가", school: "pnu", pid: "aaa111" }), 0, "1.1.1.1");
  const cb = hub.join(m => b.push(m), p({ name: "나", school: "pnu", pid: "bbb222" }), 0, "2.2.2.2");
  hub.message(ca, { t: "note", x: 1, z: 1, text: "벤치 명당" }, 1000);
  const id = a.find(m => m.t === "noteNew").note.id;
  hub.message(cb, { t: "noteReply", id, text: "인정 <3" + "ㅋ".repeat(60) }, 2000);
  const r1 = a.findLast(m => m.t === "noteReplied"); assert.equal(r1.re.length, 1); assert.equal(r1.re[0].text.length, 40); assert.equal(JSON.stringify(r1).includes("ip"), false);
  assert.ok(a.some(m => m.t === "noteRepliedMine" && m.name === "나"));
  hub.message(cb, { t: "noteReply", id, text: "또" }, 4000); assert.ok(b.some(m => m.t === "slow"));
  for (let i = 0; i < 6; i++) hub.message(i % 2 ? ca : cb, { t: "noteReply", id, text: "답" + i }, 20000 + i * 9000);
  assert.ok(b.some(m => m.t === "noteFull") || a.some(m => m.t === "noteFull"));
  assert.equal(a.findLast(m => m.t === "noteReplied").re.length, 5);
  const late = []; hub.join(m => late.push(m), p({ school: "pnu" }), 200000, "4.4.4.4"); assert.equal(late.find(m => m.t === "notes").list[0].re.length, 5);
  const rs = [5, 6, 7].map(i => hub.join(() => {}, p({ school: "pnu", pid: "rep00" + i }), 0, "5.5.5." + i));
  rs.forEach(r => hub.message(r, { t: "noteReport", id, re: 0 }, 300000));
  assert.equal(a.findLast(m => m.t === "noteReplied").re.length, 4);
  assert.equal(late.some(m => m.t === "noteGone"), false); // 쪽지는 그대로
});
