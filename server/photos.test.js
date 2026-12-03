import test from "node:test";
import assert from "node:assert/strict";
import { MemoryStore, PhotoCore, handlePhotos, LIMITS } from "./photos.js";

const jpeg = n => "data:image/jpeg;base64," + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n)]).toString("base64");
const post = (path, body, origin = "https://yj-yu.github.io") => new Request("http://x" + path, { method: "POST", headers: { "Content-Type": "application/json", Origin: origin }, body: JSON.stringify(body) });

test("올리고 목록과 그림을 받는다", async () => {
  const core = new PhotoCore(new MemoryStore());
  const r = await handlePhotos(core, post("/photos", { img: jpeg(1000), school: "kyungpook", name: "새내기", caption: "일청담 <b>노을</b>", place: "일청담" }), "1.1.1.1", 1000);
  assert.equal(r.status, 200);
  const up = await r.json();
  assert.ok(up.del && up.id);
  const list = await (await handlePhotos(core, new Request("http://x/photos?school=kyungpook"), "2.2.2.2")).json();
  assert.equal(list.photos.length, 1);
  assert.equal(list.photos[0].caption, "일청담 b노을/b");
  assert.equal(list.photos[0].del, undefined);
  const img = await handlePhotos(core, new Request("http://x/photos/" + up.id + ".jpg"), "2.2.2.2");
  assert.equal(img.headers.get("Content-Type"), "image/jpeg");
});

test("크기, 형식, 속도, 다른 사이트를 막는다", async () => {
  const core = new PhotoCore(new MemoryStore());
  assert.equal((await handlePhotos(core, post("/photos", { img: "data:image/png;base64,AAAA", school: "pnu" }), "1", 0)).status, 413);
  assert.equal((await handlePhotos(core, post("/photos", { img: jpeg(LIMITS.bytes + 10), school: "pnu" }), "1", 0)).status, 413);
  assert.equal((await handlePhotos(core, post("/photos", { img: jpeg(500), school: "pnu" }, "https://evil.example"), "1", 0)).status, 403);
  assert.equal((await handlePhotos(core, post("/photos", { img: jpeg(500), school: "pnu" }), "1", 0)).status, 200);
  assert.equal((await handlePhotos(core, post("/photos", { img: jpeg(500), school: "pnu" }), "1", 5000)).status, 429);
  assert.equal((await handlePhotos(core, post("/photos", { img: jpeg(500), school: "pnu" }), "1", 40000)).status, 200);
});

test("올린 사람과 관리자만 지우고, 신고 셋이면 숨긴다", async () => {
  const core = new PhotoCore(new MemoryStore(), "admin-secret-123");
  const a = await (await handlePhotos(core, post("/photos", { img: jpeg(500), school: "jbnu" }), "1", 0)).json();
  const b = await (await handlePhotos(core, post("/photos", { img: jpeg(500), school: "jbnu" }), "2", 0)).json();
  assert.equal((await handlePhotos(core, post(`/photos/${a.id}/delete`, { del: "nope" }), "9", 1)).status, 403);
  assert.equal((await handlePhotos(core, post(`/photos/${a.id}/delete`, { del: a.del }), "9", 1)).status, 200);
  assert.equal((await handlePhotos(core, post(`/photos/${b.id}/delete`, { key: "admin-secret-123" }), "9", 1)).status, 200);
  const c = await (await handlePhotos(core, post("/photos", { img: jpeg(500), school: "jbnu" }), "3", 0)).json();
  for (const ip of ["4", "5", "5", "6"]) await handlePhotos(core, post(`/photos/${c.id}/report`, {}), ip, 2);
  const list = await (await handlePhotos(core, new Request("http://x/photos"), "7")).json();
  assert.equal(list.photos.length, 0);
});
