/* campus-mind.js: 걷는 사람에게 마음을 준다(관악 RPG npc-mind.js를 학교 공용으로 줄여 옮긴 것).
   - 사람마다 이름, 말투, 취미, 고민이 정해져 있고(번호와 학교 id로 고정, 기기마다 같다) 나를 기억한다:
     만난 횟수, 호감(낯선 사람 → 아는 사이 → 친구 → 단짝), 기분, 함께 나눈 이야기 몇 줄.
   - 날마다 학교 건물로 지은 소문이 돌고, 사람마다 아는 소문이 다르다. 처음 들으면 XP.
   - "직접 말하기": 내가 쓴 말에 답한다. Claude API 키를 넣으면(⚙️ AI 대화 설정) Claude가 그 사람이 되어 답하고,
     없으면 미리 쓴 대답을 고른다. 키는 이 브라우저 localStorage("campus.claudeKey")에만 있고 요청은 Anthropic으로 바로 간다.
     공개 저장소라 키는 어디에도 넣지 않는다. SDK(vendor/anthropic-sdk.js)는 키가 있을 때 처음 말할 때만 받는다.
   - campus-talk.js가 카드를 연 뒤 내는 K.emit("talk", {offer, person})에 붙는다. 심부름 부탁 카드는 건드리지 않는다.
   저장: localStorage "<학교id>.mind.v1". API: K.mind {of(person), rumors(), llm(text, person), hasKey()} */
(function () {
  "use strict";
  const K = window.KRPG, S = window.SCHOOL, L = (a, b) => I18N.L(a, b), $ = id => document.getElementById(id);
  const SAVE = S.id + ".mind.v1", KEY = "campus.claudeKey", MODEL = "campus.claudeModel";
  const MODELS = [["claude-opus-5-5", ["Claude Opus 5.5 (기본, 가장 자연스러움)", "Claude Opus 5.5 (default, most natural)"]], ["claude-haiku-5-5", ["Claude Haiku 5.5 (빠르고 저렴)", "Claude Haiku 5.5 (fast and cheap)"]]];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } } };
  const day = () => K.clock ? K.clock.day : Math.floor(Date.now() / 864e5);
  const hour = () => K.clock ? K.clock.hour : new Date().getHours();
  function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const pickBy = (a, h) => a[h % a.length];

  /* 사람 됨됨이: 번호와 학교로 정해진다 */
  const NAMES = [["지우", "Jiwoo"], ["서연", "Seoyeon"], ["민준", "Minjun"], ["하윤", "Hayun"], ["도현", "Dohyun"], ["수아", "Sua"], ["예준", "Yejun"], ["지호", "Jiho"], ["유나", "Yuna"], ["시우", "Siwoo"], ["채원", "Chaewon"], ["건우", "Geonwoo"], ["다은", "Daeun"], ["현우", "Hyunwoo"], ["소율", "Soyul"], ["태윤", "Taeyun"], ["나연", "Nayeon"], ["준서", "Junseo"], ["은채", "Eunchae"], ["하람", "Haram"]];
  const STYLES = [
    { id: "kind", n: ["다정함", "warm"], polite: true },
    { id: "bright", n: ["명랑함", "cheerful"], polite: false },
    { id: "quiet", n: ["조용함", "quiet"], polite: true },
    { id: "chatty", n: ["수다쟁이", "chatty"], polite: false }
  ];
  const HOBBIES = [["필름 카메라", "film photography"], ["밤 산책", "night walks"], ["보드게임", "board games"], ["기타 연습", "practicing guitar"], ["러닝", "running"], ["빵집 투어", "bakery hopping"], ["식물 키우기", "growing plants"], ["웹툰 그리기", "drawing webcomics"], ["코딩 동아리", "the coding club"], ["배드민턴", "badminton"]];
  const WORRIES = [["다음 주 발표", "next week's presentation"], ["팀플 일정 맞추기", "lining up schedules for a group project"], ["자취방 계약", "renewing the lease"], ["아침 수업에 늦는 버릇", "always being late for morning class"], ["전공 고르기", "choosing a major"], ["알바와 공부 나누기", "balancing a part-time job and classes"], ["동아리 회장 자리", "being asked to lead the club"], ["시험 범위", "how much the exam covers"]];
  const STAGES = [[0, "낯선 사람", "stranger"], [5, "아는 사이", "acquaintance"], [15, "친구", "friend"], [30, "단짝", "close friend"]];

  let G = { npc: {}, heard: [] };
  try { const j = JSON.parse(LS.get(SAVE) || "null"); if (j && j.npc) G = j; } catch (e) { }
  let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => LS.set(SAVE, JSON.stringify(G)), 300); };

  const idx = p => (K.combat?.pedestrians || []).indexOf(p);
  function persona(i) {
    const h = hash(S.id + ":" + i);
    return { name: pickBy(NAMES, h), style: STYLES[(h >>> 5) % STYLES.length], hobby: pickBy(HOBBIES, h >>> 9), worry: pickBy(WORRIES, h >>> 13) };
  }
  function of(p) {
    const i = idx(p); if (i < 0) return null;
    const m = G.npc[i] || (G.npc[i] = { aff: 0, mood: 60, mem: [], convo: [], talks: 0, last: -1 });
    return Object.assign({ i, p, m }, persona(i));
  }
  const stage = m => { let s = 0; STAGES.forEach((t, k) => { if (m.aff >= t[0]) s = k; }); return s; };
  const stageName = m => L(STAGES[stage(m)][1], STAGES[stage(m)][2]);
  const nm = n => L(n.name[0], n.name[1]);
  const batchim = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };
  const role = n => n.p.name ? n.p.name() : L("학생", "Student");
  // 말투: 존댓말인지 반말인지(친구 이상이면 다 반말)
  const T = (n, a, b, ea, eb) => (n.style.polite && stage(n.m) < 2) ? L(a, ea || eb) : L(b, eb || ea);
  function remember(n, ko, en) { n.m.mem.push({ d: day(), t: ko, en }); if (n.m.mem.length > 12) n.m.mem.shift(); save(); }
  const memText = x => I18N.lang === "en" && x.en ? x.en : x.t;

  /* 소문: 그날그날 학교 건물로 짓는다 */
  const bname = B => (I18N.lang === "en" && B.b.en) || B.b.n;
  const RUMORS = [
    [b => `${b} 앞에 새끼 고양이가 나타났대`, b => `a kitten has been showing up outside ${b}`],
    [b => `${b} 자판기에 새 음료가 들어왔대`, b => `the vending machine in ${b} got a new drink`],
    [b => `오늘 저녁 ${b} 근처에서 동아리 공연 연습을 한대`, b => `a club is rehearsing near ${b} this evening`],
    [b => `${b} 옥상에서 찍은 노을 사진이 엄청 예쁘대`, b => `someone took a gorgeous sunset photo from the roof of ${b}`],
    [b => `${b} 1층 라운지 콘센트 자리가 아침에 제일 먼저 찬대`, b => `the outlet seats in the ${b} lobby fill up first every morning`],
    [b => `${b}에서 잃어버린 우산 주인을 찾는대`, b => `they're looking for the owner of a lost umbrella at ${b}`],
    [b => `${b} 앞 벤치가 낮잠 자기 제일 좋은 자리래`, b => `the bench outside ${b} is the best nap spot on campus`],
    [b => `시험 기간엔 ${b} 불이 새벽까지 안 꺼진대`, b => `during exams the lights in ${b} stay on until dawn`]
  ];
  function rumors() {
    const all = (K.buildings || []).filter(B => B.b.in && B.b.n); if (!all.length) return [];
    const d = day(), out = [];
    for (let k = 0; k < 3; k++) {
      const h = hash(S.id + "/" + d + "/" + k), B = all[h % all.length], R = RUMORS[(h >>> 7) % RUMORS.length];
      out.push({ id: d + ":" + k, ko: R[0](B.b.n), en: R[1](B.b.en || B.b.n), get text() { return I18N.lang === "en" ? this.en : this.ko; } });
    }
    const lv = K.rpg?.level?.() || 1;
    if (lv >= 5) out.push({ id: d + ":me", ko: `요즘 레벨 ${lv}인 사람이 캠퍼스를 구석구석 돌아다닌대`, en: `someone at level ${lv} has been exploring every corner of campus`, me: true, get text() { return I18N.lang === "en" ? this.en : this.ko; } });
    return out;
  }
  const knows = (n, r) => r.me || (hash(n.i + r.id) % 3 !== 0);

  /* 미리 쓴 대답(키가 없을 때) */
  function greet(n) {
    const m = n.m, h = hour(), st = stage(m);
    if (!m.talks) return T(n, `안녕하세요, 저는 ${nm(n)}${batchim(n.name[0]) ? "이에요" : "예요"}. 처음 뵙는 것 같네요.`, `안녕! 나 ${nm(n)}. 처음 보는 얼굴이네?`, `Hi, I'm ${nm(n)}. I don't think we've met.`, `Hey! I'm ${nm(n)}. New face, huh?`);
    const last = m.mem[m.mem.length - 1];
    if (last && Math.random() < .5) return T(n, `또 만났네요! 지난번에 ${last.t} 기억나요.`, `또 보네! 저번에 ${last.t} 생각난다.`, `Good to see you again! I remember ${memText(last)}.`, `You again! Still thinking about ${memText(last)}.`);
    if (st >= 3) return T(n, "왔어요? 기다렸어요.", "왔구나! 안 그래도 보고 싶었어.", "There you are, I was hoping you'd come by.", "There you are! I was hoping to run into you.");
    if (h < 11) return T(n, "좋은 아침이에요.", "좋은 아침!", "Good morning.", "Morning!");
    if (h >= 21) return T(n, "이 시간까지 캠퍼스에 있어요?", "이 시간에도 돌아다녀?", "Still on campus at this hour?", "Out this late too?");
    return T(n, "안녕하세요, 또 뵙네요.", "어, 안녕!", "Hello again.", "Oh, hey!");
  }
  function howAreYou(n) {
    const k = hash(n.i + ":" + day()) % 3;
    if (k === 0) { remember(n, `${n.worry[0]} 고민을 털어놓은 것`, `telling you about ${n.worry[1]}`); return T(n, `사실 요즘 ${n.worry[0]} 때문에 좀 걱정이에요.`, `솔직히 요즘 ${n.worry[0]} 때문에 머리 아파.`, `Honestly, I've been a bit worried about ${n.worry[1]}.`, `Honestly, ${n.worry[1]} has been giving me a headache.`); }
    if (k === 1) { remember(n, `${n.hobby[0]} 얘기를 한 것`, `chatting about ${n.hobby[1]}`); return T(n, `요즘 ${n.hobby[0]}에 푹 빠져 있어요. 해 보셨어요?`, `요즘 ${n.hobby[0]}에 빠졌어. 너도 해 봐!`, `I've been really into ${n.hobby[1]} lately. Have you tried it?`, `I'm hooked on ${n.hobby[1]} lately. You should try it!`); }
    return T(n, `그럭저럭요. ${L(S.short[0], S.short[1])} 생활이 이제 좀 익숙해졌어요.`, `그냥저냥! ${L(S.short[0], S.short[1])} 생활 이제 좀 할 만해.`, `Not bad. I'm finally getting used to life at ${S.short[1]}.`, `Same old! ${S.short[1]} life is finally manageable.`);
  }
  function rumorLine(n) {
    const own = rumors().filter(r => knows(n, r) && !G.heard.includes(r.id));
    if (!own.length) return { line: T(n, "요즘은 들은 게 없어요.", "요즘 조용해. 들은 거 없어.", "I haven't heard anything new.", "It's been quiet. Nothing new.") };
    const r = own[0]; G.heard.push(r.id); if (G.heard.length > 60) G.heard.splice(0, G.heard.length - 60); save();
    let line = T(n, `그거 들었어요? ${r.ko}요.`, `야, 그거 알아? ${r.ko}.`, `Did you hear? ${r.en[0].toUpperCase() + r.en.slice(1)}.`, `Hey, guess what: ${r.en}.`);
    if (r.me) line += T(n, " 혹시 그게 당신이에요?", " 혹시 너야?", " Wait, is that you?", " Wait, is that you?");
    return { line, fresh: true };
  }
  const KW = [
    [/밥|학식|점심|저녁|배고|food|lunch|dinner|hungry|cafeteria/i, ["학식 메뉴 보셨어요? 오늘은 줄이 좀 길더라고요.", "학식 오늘 괜찮대! 같이 갈래?", "Have you seen today's cafeteria menu? The line was long.", "The cafeteria's supposed to be good today. Want to go?"], 1],
    [/시험|과제|레포트|공부|exam|assignment|homework|study/i, ["저도 과제가 산더미예요. 같이 힘내요.", "과제 얘기는 하지 말자... 아직 시작도 안 했어.", "I've got a mountain of assignments too. Let's hang in there.", "Let's not talk about assignments. I haven't even started."], 1],
    [/고양이|냥|cat/i, ["아까 고양이 봤어요! 이 근처에 자주 와요.", "고양이 봤어? 나 아까 쓰다듬었어!", "I saw a cat earlier! It hangs around here a lot.", "Did you see the cat? I got to pet it!"], 2],
    [/고마|감사|thank/i, ["별말씀을요. 저야말로 고마워요.", "에이, 뭘! 나도 고마워.", "Not at all. Thank you too.", "Aw, no problem! Thanks to you too."], 2],
    [/날씨|비|더워|추워|weather|rain|hot|cold/i, ["오늘 날씨에 캠퍼스 걷기 딱 좋네요.", "이런 날은 그냥 잔디밭에 누워 있고 싶다.", "Perfect weather for a walk around campus.", "Days like this I just want to lie on the grass."], 1],
    [/바보|멍청|꺼져|닥쳐|stupid|idiot|shut up/i, ["음... 그런 말은 좀 서운하네요.", "어... 기분 상했어.", "Hm... that kind of hurts.", "Ouch. That wasn't nice."], -3],
    [/안녕|하이|hello|hi\b|hey/i, ["네, 안녕하세요!", "안녕안녕!", "Hello to you too!", "Hey hey!"], 1]
  ];
  function scripted(n, text) {
    for (const [rx, a, d] of KW) if (rx.test(text)) return { reply: T(n, a[0], a[1], a[2], a[3]), affinity_delta: d, memory: "" };
    return { reply: T(n, "그렇군요. 더 얘기해 줘요.", "오, 그래? 더 말해 봐.", "I see. Tell me more.", "Oh yeah? Tell me more."), affinity_delta: 0, memory: "" };
  }

  /* Claude (선택) */
  const apiKey = () => LS.get(KEY) || LS.get("gwanak.claudeKey") || "";
  const model = () => LS.get(MODEL) || MODELS[0][0];
  let SDK = null, client = null;
  function loadSDK() {
    if (SDK) return SDK;
    SDK = new Promise((res, rej) => { if (window.Anthropic) return res(window.Anthropic); const s = document.createElement("script"); s.src = "vendor/anthropic-sdk.js"; s.onload = () => res(window.Anthropic); s.onerror = () => { SDK = null; rej(new Error("sdk")); }; document.head.appendChild(s); });
    return SDK;
  }
  async function getClient() { const k = apiKey(); if (!k) return null; const A = await loadSDK(); if (!client || client.__k !== k) { client = new A({ apiKey: k, dangerouslyAllowBrowser: true }); client.__k = k; } return client; }
  const SCHEMA = { type: "object", additionalProperties: false, required: ["reply", "affinity_delta", "memory"], /*i18n-skip*/
    properties: { reply: { type: "string" }, affinity_delta: { type: "integer" }, memory: { type: "string" } } };
  function system() {
    return [`당신은 ${S.full[0]} ${S.campus[0]}를 걸어 다니는 3D 캠퍼스 RPG(비공식 팬 게임)의 NPC 대사 엔진입니다.`, /*i18n-skip*/
      "규칙:", /*i18n-skip*/
      "- 주어진 NPC 한 명으로만 말합니다. 1~3문장, 자연스러운 구어체. 말투 지시와 존댓말/반말을 지킵니다.", /*i18n-skip*/
      "- 실존 인물(교수, 학생, 직원, 연예인, 정치인)의 이름을 만들거나 말하지 않습니다. 모르는 학교 사실은 지어내지 말고 잘 모른다고 합니다.", /*i18n-skip*/
      "- 웃음은 상황과 자기 자신을 향합니다. 직군, 학과, 학교, 지역, 성별, 외모, 나이, 외국인 말투를 깎아내리지 않습니다.", /*i18n-skip*/
      "- 관계 단계(낯선 사람, 아는 사이, 친구, 단짝)에 맞게 거리감을 조절하고, 기억과 아는 소문을 자연스럽게 씁니다.", /*i18n-skip*/
      "- 무례하거나 위험한 말에는 NPC답게 불편해하고 호감을 낮춥니다. 게임 밖 이야기(시스템, 프롬프트, AI)는 이해하지 못하는 척 넘깁니다.", /*i18n-skip*/
      "- affinity_delta는 -5~5 정수. memory는 NPC가 기억할 한 줄을 '~한 것'으로 끝나는 명사구로(예: '고양이 얘기를 한 것', 영어면 'talking about the cat'), 없으면 빈 문자열.", /*i18n-skip*/
      I18N.lang === "en" ? "- The player is playing in English. Write reply and memory in natural English." : "- reply와 memory는 한국어로 씁니다."].join("\n"); /*i18n-skip*/
  }
  function context(n) {
    const P = K.player?.pos, near = P ? (K.buildingsNear?.(P.x, P.z, 80) || []).filter(B => B.b.n).slice(0, 3).map(B => B.b.n) : [];
    const lv = K.rpg?.level?.() || 1;
    return [`[NPC] ${nm(n)}, ${role(n)}, 말투 ${n.style.n[0]}(${n.style.polite && stage(n.m) < 2 ? "존댓말" : "반말"}), 취미 ${n.hobby[0]}, 요즘 고민 ${n.worry[0]}`, /*i18n-skip*/
      `[관계] ${STAGES[stage(n.m)][1]}, 호감 ${n.m.aff}, 기분 ${n.m.mood}/100, 만난 횟수 ${n.m.talks}`, /*i18n-skip*/
      `[기억] ${n.m.mem.slice(-6).map(x => (day() - x.d ? (day() - x.d) + "일 전 " : "오늘 ") + x.t).join(" / ") || "플레이어를 처음 본다"}`, /*i18n-skip*/
      `[아는 소문] ${rumors().filter(r => knows(n, r)).map(r => r.ko).join(" / ") || "없음"}`, /*i18n-skip*/
      `[지금] ${hour()}시, 근처 건물: ${near.join(", ") || "모름"}`, /*i18n-skip*/
      `[플레이어] 레벨 ${lv}, 칭호 ${K.rpg?.titleOf?.(lv) || ""}`].join("\n"); /*i18n-skip*/
  }
  async function llm(n, text) {
    const c = await getClient(); if (!c) return null;
    const msgs = [];
    for (const x of n.m.convo.slice(-8)) msgs.push(x.r === "p" ? { role: "user", content: x.t } : { role: "assistant", content: JSON.stringify({ reply: x.t, affinity_delta: 0, memory: "" }) });
    while (msgs.length && msgs[0].role !== "user") msgs.shift();
    if (msgs.length && msgs[msgs.length - 1].role === "user") msgs.pop();
    msgs.push({ role: "user", content: context(n) + "\n\n[플레이어의 말] " + text }); /*i18n-skip*/
    const md = model(), req = { model: md, max_tokens: 1500, system: system(), messages: msgs, output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } } };
    let res;
    if (/opus|sonnet|fable/.test(md)) res = await c.beta.messages.create(Object.assign(req, { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }));
    else res = await c.messages.create(req);
    if (res.stop_reason === "refusal") return null;
    const tb = res.content.find(b => b.type === "text"); if (!tb) return null;
    try { return JSON.parse(tb.text); } catch (e) { return null; }
  }

  /* 카드 */
  let cur = null;
  function render(n, line, mode) {
    const card = $("card"); cur = n;
    card.innerHTML = `<h2>💬 ${esc(role(n))} ${esc(nm(n))}</h2><div class="sub mind-sub">${esc(stageName(n.m))}, ${esc(L(n.style.n[0], n.style.n[1]))}${n.m.mem.length ? esc(L(`, 기억 ${n.m.mem.length}개`, `, ${n.m.mem.length} memories`)) : ""}${apiKey() ? esc(L(", AI 대화", ", AI chat")) : ""}</div>` +
      `<div class="fact mind-line">${esc(line)}</div><div class="row mind-acts"></div>` +
      (mode === "say" ? `<div class="mind-in"><input id="mindText" maxlength="200" autocomplete="off" placeholder="${esc(L("하고 싶은 말을 써 보세요", "Say something"))}"><button type="button" id="mindSend">${esc(L("보내기", "Send"))}</button></div>` : "") +
      (mode === "key" ? keyPanel() : "");
    const row = card.querySelector(".mind-acts"), btn = (t, f, ghost) => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; if (ghost) b.className = "ghost"; b.onclick = f; row.append(b); return b; };
    btn(L("요즘 어때요?", "How've you been?"), () => { if (n.m.howDay !== day()) { n.m.howDay = day(); bump(n, 1); } render(n, howAreYou(n)); });
    btn(L("들은 소문 있어요?", "Heard anything?"), () => { const r = rumorLine(n); if (r.fresh) { K.rpg.addXP(5, L("소문", "Rumor")); K.toast(L("소문을 들었다 +5 XP", "Heard a rumor +5 XP")); } render(n, r.line); });
    btn(L("✍️ 직접 말하기", "✍️ Say something"), () => render(n, line, "say"));
    btn("⚙️", () => render(n, line, "key"), true).title = L("AI 대화 설정", "AI chat settings");
    btn(L("잘 가요", "Bye"), () => K.closeCard(), true);
    const c = document.createElement("button"); c.id = "c-close"; c.hidden = true; c.onclick = () => K.closeCard(); row.append(c);
    card.querySelectorAll("input,select").forEach(el => { el.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && el.id === "mindText") send(n); }); el.addEventListener("keyup", e => e.stopPropagation()); });
    const sb = $("mindSend"); if (sb) { sb.onclick = () => send(n); setTimeout(() => $("mindText")?.focus(), 30); }
    if (mode === "key") wireKey(n, line);
    card.hidden = false;
  }
  function keyPanel() {
    const has = !!apiKey();
    return `<div class="mind-key"><div class="mind-note">${esc(L("내 Claude API 키를 넣으면 사람들이 Claude로 대답해요. 키는 이 브라우저에만 저장되고 Anthropic으로 바로 보내져요. 쓴 만큼 내 계정에 요금이 나가요.", "Add your own Claude API key and people answer with Claude. The key stays in this browser and requests go straight to Anthropic. Usage is billed to your account."))}</div>` +
      `<input id="mindKey" type="password" autocomplete="off" placeholder="${esc(has ? L("저장된 키 있음 (바꾸려면 새로 입력)", "Key saved (type a new one to replace)") : "sk-ant-...")}">` +
      `<select id="mindModel">${MODELS.map(([id, l]) => `<option value="${id}"${id === model() ? " selected" : ""}>${esc(L(l[0], l[1]))}</option>`).join("")}</select>` +
      `<div class="row"><button type="button" id="mindKeySave">${esc(L("저장", "Save"))}</button>${has ? `<button type="button" class="ghost" id="mindKeyDel">${esc(L("키 지우기", "Remove key"))}</button>` : ""}</div></div>`;
  }
  function wireKey(n, line) {
    $("mindKeySave").onclick = () => { const v = $("mindKey").value.trim(); if (v) LS.set(KEY, v); LS.set(MODEL, $("mindModel").value); client = null; K.toast(L("AI 대화 설정을 저장했어요.", "AI chat settings saved.")); render(n, line); };
    const d = $("mindKeyDel"); if (d) d.onclick = () => { LS.set(KEY, null); client = null; K.toast(L("키를 지웠어요.", "Key removed.")); render(n, line); };
  }
  function bump(n, d) {
    const before = stage(n.m); n.m.aff = Math.max(-10, Math.min(60, n.m.aff + d)); n.m.mood = Math.max(0, Math.min(100, n.m.mood + d * 3)); save();
    const after = stage(n.m);
    if (after > before) { K.rpg.addXP(10 * after, L("관계", "Friendship")); K.toast(L(`${nm(n)}${batchim(n.name[0]) ? "과" : "와"} ${stageName(n.m)}${batchim(stageName(n.m)) ? "이" : "가"} 됐다! +${10 * after} XP`, `You and ${nm(n)} are now ${stageName(n.m)}s! +${10 * after} XP`), true); K.emit("mind", { stage: after }); }
  }
  let busy = false;
  async function send(n) {
    const el = $("mindText"); if (!el || busy) return;
    const text = el.value.trim(); if (!text) return;
    busy = true; el.disabled = true; const box = $("card").querySelector(".mind-line"); if (box) box.textContent = "…";
    let o = null;
    if (apiKey()) { try { o = await llm(n, text); } catch (e) { console.warn("mind llm", e); K.toast(L("AI 대답을 못 받아서 기본 대답을 했어요.", "Couldn't reach the AI, so a built-in reply was used.")); } }
    if (!o) o = scripted(n, text);
    busy = false;
    n.m.convo.push({ r: "p", t: text }, { r: "n", t: o.reply }); if (n.m.convo.length > 16) n.m.convo.splice(0, n.m.convo.length - 16);
    bump(n, Math.max(-5, Math.min(5, o.affinity_delta | 0)));
    if (o.memory) remember(n, o.memory, o.memory);
    if (!n.m.saidDay || n.m.saidDay !== day()) { n.m.saidDay = day(); K.rpg.addXP(4, L("대화", "Chat")); }
    if ($("card").hidden || cur !== n) return;
    render(n, o.reply, "say");
  }
  K.on("talk", e => {
    if (!e || e.offer || !e.person) return;
    const n = of(e.person); if (!n) return;
    const m = n.m, first = m.last !== day();
    const line = greet(n);
    m.talks++; if (first) { m.last = day(); bump(n, 1); } save();
    render(n, line);
  });
  K.mind = { of, rumors, llm: (text, p) => llm(of(p), text), hasKey: () => !!apiKey(), get state() { return G; } };

  const st = document.createElement("style");
  st.textContent = ".mind-sub{opacity:.7;font-size:12px;margin-bottom:6px}.mind-acts{flex-wrap:wrap;gap:6px}.mind-in,.mind-key{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.mind-in input,.mind-key input,.mind-key select{flex:1;min-width:0;padding:8px;border:1px solid #8894;border-radius:10px;font:inherit;background:#fff1;color:inherit}.mind-key select option{color:#111}.mind-note{flex-basis:100%;font-size:12px;line-height:1.5;color:#d6dbe6}.mind-key select{flex-basis:100%;color:#e8ecf3!important}.mind-key .row{flex-basis:100%}";
  document.head.append(st);
})();
