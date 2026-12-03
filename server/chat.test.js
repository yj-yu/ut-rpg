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
