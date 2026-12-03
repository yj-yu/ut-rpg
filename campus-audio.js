/* campus-audio.js: 파일 없이 Web Audio로 만드는 소리. 낮 새소리, 한여름 낮 매미, 분수 물소리, 밤 풀벌레, 초여름 밤 연못 개구리, 차 엔진, 발소리, 주먹, 알림음, 레벨업.
   첫 클릭이나 키 입력 뒤에 켜진다(브라우저 정책). 🔊 버튼으로 끄고 켜며, 설정은 SCHOOL.id + ".audio"에 저장. */
(function () {
  "use strict";
  const K = window.KRPG, L = (a, b) => I18N.L(a, b), KEY = window.SCHOOL.id + ".audio";
  let on = true; try { on = localStorage.getItem(KEY) !== "0"; } catch (e) {}
  let frogScan = 0, frogDist = 1e9, nextFrog = 0, ambF = null, gust = 0, cicGain = null, fGain = null, cicT = 0, ctx = null, master = null, engine = null, engineGain = null, amb = null, ambGain = null, rain = null, rainGain = null, nextChirp = 0;
  function start() {
    if (ctx || !on || navigator.webdriver) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = .5; master.connect(ctx.destination);
    // 엔진: 톱니파 + 저역 필터, 속도에 따라 음높이
    engine = ctx.createOscillator(); engine.type = "sawtooth"; engine.frequency.value = 40;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 380;
    engineGain = ctx.createGain(); engineGain.gain.value = 0; engine.connect(lp).connect(engineGain).connect(master); engine.start();
    // 배경: 걸러 낸 잡음(바람, 먼 차 소리)
    const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = n.getChannelData(0);
    for (let i = 0, last = 0; i < d.length; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3; }
    amb = ctx.createBufferSource(); amb.buffer = n; amb.loop = true;
    const bp = ambF = ctx.createBiquadFilter(); bp.type = "lowpass"; bp.frequency.value = 600;
    ambGain = ctx.createGain(); ambGain.gain.value = .08; amb.connect(bp).connect(ambGain).connect(master); amb.start();
    // 빗소리: 흰 잡음을 높은 음역만 남겨 '쏴아' 하게. 실제 날씨(campus-weather.js)가 비일 때만 커진다
    const w = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), wd = w.getChannelData(0);
    for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
    rain = ctx.createBufferSource(); rain.buffer = w; rain.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 2600; hp.Q.value = .5;
    rainGain = ctx.createGain(); rainGain.gain.value = 0; rain.connect(hp).connect(rainGain).connect(master); rain.start();
    // 매미: 같은 잡음을 높은 음역에서 좁게 거르고 초당 스무 번쯤 떨리게(진폭 변조). 7~8월 낮에만 커진다
    const cic = ctx.createBufferSource(); cic.buffer = w; cic.loop = true;
    const cf = ctx.createBiquadFilter(); cf.type = "bandpass"; cf.frequency.value = 4700; cf.Q.value = 3.5;
    const am = ctx.createGain(); am.gain.value = .5; const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.type = "square"; lfo.frequency.value = 21; lg.gain.value = .5; lfo.connect(lg).connect(am.gain); lfo.start();
    cicGain = ctx.createGain(); cicGain.gain.value = 0; cic.connect(cf).connect(am).connect(cicGain).connect(master); cic.start();
    // 분수 물소리: 빗소리 잡음을 조금 낮은 음역으로 걸러, 분수(campus-fountain.js)에 가까울수록 크게
    const ff = ctx.createBiquadFilter(); ff.type = "bandpass"; ff.frequency.value = 1500; ff.Q.value = .7;
    fGain = ctx.createGain(); fGain.gain.value = 0; rain.connect(ff).connect(fGain).connect(master);
  }
  function blip(freq, dur, type, vol, slide) {
    if (!ctx || !on) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || .15, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + .02);
  }
  const tune = notes => notes.forEach(([f, at, dur]) => setTimeout(() => blip(f, dur, "triangle", .12), at));
  // 화면 단추 하나를 옛 #menu와 (있으면) 아래 행동 줄 #hx-bar에 같이 단다. 다른 생활 기능 모듈도 쓴다.
  K.addButton = (id, icon, label, fn) => {
    const m = document.getElementById("menu"), b = document.createElement("button");
    b.type = "button"; b.id = "b-" + id; b.textContent = icon; b.title = label; b.setAttribute("aria-label", label);
    b.onclick = () => { b.blur(); fn(); }; m && m.prepend(b);
    const place = () => {
      const bar = document.getElementById("hx-bar"); if (!bar || document.getElementById("hx-" + id)) return;
      const d = document.createElement("button"); d.type = "button"; d.id = "hx-" + id; d.title = label;
      const i = document.createElement("span"); i.className = "i"; i.setAttribute("aria-hidden", "true"); i.textContent = icon;
      const t = document.createElement("span"); t.textContent = label.replace(/\s*\(.*\)$/, ""); d.append(i, t);
      d.onclick = () => { d.blur(); fn(); }; bar.insertBefore(d, document.getElementById("hx-more"));
    };
    place(); setTimeout(place, 0);
    return b;
  };
  K.audio = {
    blip, tune,
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (e) {} if (ctx) master.gain.value = on ? .5 : 0; else start(); return on; }
  };
  addEventListener("pointerdown", start, { once: true }); addEventListener("keydown", start, { once: true });
  // 휴대폰에서 다른 앱으로 가면 소리를 멈추고(엔진 소리가 뒤에서 계속 나지 않게), 돌아오면 다시. iOS는 전화 등으로 끊긴 뒤 다음 손가락에 깨운다
  document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (on) ctx.resume().catch(() => {}); });
  addEventListener("pointerdown", () => { if (ctx && on && ctx.state !== "running" && !document.hidden) ctx.resume().catch(() => {}); });
  K.on("xp", () => blip(880, .12, "sine", .08, 1320));
  K.on("levelup", () => tune([[523, 0, .2], [659, 120, .2], [784, 240, .2], [1047, 360, .45]]));
  K.on("quest", () => tune([[659, 0, .15], [988, 140, .35]]));
  K.on("targetHealth", () => blip(120, .14, "square", .12, 60));
  K.on("vehicleExplosion", () => blip(80, .9, "sawtooth", .3, 30));
  // 천둥(campus-thunder.js): 번개가 친 뒤 거리만큼 늦게, 낮게 우르릉 울리다 잦아든다
  let thunderBuf = null;
  K.on("thunder", e => {
    if (!ctx || !on) return;
    if (!thunderBuf) { const n = Math.floor(ctx.sampleRate * 3.5); thunderBuf = ctx.createBuffer(1, n, ctx.sampleRate); const d = thunderBuf.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * .985 + (Math.random() * 2 - 1) * .15; d[i] = v; } }
    const t = ctx.currentTime + (e?.delay || 1.5), src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), pw = (e?.power || .8) * (K.inside ? .5 : 1);
    src.buffer = thunderBuf; src.playbackRate.value = .7 + Math.random() * .3; f.type = "lowpass"; f.frequency.value = 220;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55 * pw, t + .12); g.gain.setTargetAtTime(.25 * pw, t + .4, .4); g.gain.setTargetAtTime(0, t + 1.4, .7);
    src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + 4);
  });
  K.onBuilt(() => {
    const b = K.addButton("audio", on ? "🔊" : "🔇", L("소리", "Sound"), () => {
      K.audio.toggle(); const ic = on ? "🔊" : "🔇"; b.textContent = ic;
      const d = document.querySelector("#hx-audio .i"); if (d) d.textContent = ic;
      K.toast(on ? L("소리 켬", "Sound on") : L("소리 끔", "Sound off"));
    });
  });
  // 발소리: 걸을 때 짧은 잡음 한 토막. 뛰면 빨라지고, 땅이 젖었으면 높고 길게(찰박), 눈이 쌓였으면 낮고 부드럽게(뽀드득),
  // 풀밭이나 흙 위(자연 모듈 KRPG.nature.landAt가 길, 건물이 아니라고 하는 곳)는 낮고 작게(사박)
  let stepBuf = null, stepAcc = 0;
  function footstep(wet, snow, soft) {
    if (!stepBuf) { stepBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .12), ctx.sampleRate); const d = stepBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    const t = ctx.currentTime, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = stepBuf; src.playbackRate.value = (snow ? .6 : wet ? (soft ? 1 : 1.3) : soft ? .7 : .85) * (.92 + Math.random() * .16);
    f.type = "bandpass"; f.frequency.value = snow ? 900 : wet ? (soft ? 1500 : 2400) : soft ? 750 : 1300; f.Q.value = wet ? 1.2 : soft ? .6 : .8;
    g.gain.value = (wet ? .07 : .045) * (soft && !snow ? .7 : 1) * (.8 + Math.random() * .4);
    src.connect(f).connect(g).connect(master); src.start(t);
  }
  K.onFrame((dt, end, wallDt) => {
    if (!ctx || !on || !end) return;
    {
      const P = K.player, sp = P && !K.vehicles?.active ? P.speed || 0 : 0;
      if (sp > .6) { stepAcc += (wallDt || dt) * Math.min(3.2, 1.1 + sp * .32); if (stepAcc >= 1) { stepAcc -= 1; const la = !K.inside && K.nature?.landAt ? K.nature.landAt(P.pos.x, P.pos.z) : 3; footstep((K.weather?.wet || 0) > .3, (K.weather?.snow || 0) > .4, la !== 3); } }
      else stepAcc = .7;
    }
    const v = K.vehicles?.active, sp = v ? Math.abs(v.speed || 0) : 0, t = ctx.currentTime;
    engine.frequency.setTargetAtTime(v ? 38 + sp * 4.2 : 40, t, .12);
    engineGain.gain.setTargetAtTime(v ? .05 + Math.min(.08, sp * .003) : 0, t, .2);
    const night = !!K.clock?.night, wk = K.weather?.kind, wet = wk === "rain" || wk === "snow";
    // 바람(campus-wind.js)이 세면 배경 바람 소리가 커지고 가끔 휙 불어온다. 건물 안에선 낮게
    gust += (wallDt || dt) * (.15 + Math.random() * .1); const ws = K.wind?.strength ?? .1, g2 = Math.max(0, Math.sin(gust)) ** 3 * Math.max(0, ws - .15) * 2;
    ambGain.gain.setTargetAtTime((v ? .03 : .07) * (.75 + ws * 1.6 + g2) * (K.inside ? .5 : 1), t, .5); ambF.frequency.setTargetAtTime(500 + ws * 900 + g2 * 600, t, .5);
    { const fo = K.fountain; fGain.gain.setTargetAtTime(fo?.on ? .06 * Math.max(0, 1 - fo.dist / 60) ** 2 : 0, t, .4); }
    // 비의 세기(Open-Meteo 코드): 이슬비 51~57은 작게, 센 비 65, 82와 뇌우 95~99는 크게
    const wc = K.weather?.code ?? -1, rk = wc >= 51 && wc <= 57 ? .45 : [65, 67, 82, 95, 96, 99].includes(wc) ? 1.6 : 1;
    rainGain.gain.setTargetAtTime(wk === "rain" ? (K.inside ? .015 : v ? .03 : .05) * rk : 0, t, .8);
    if (wet) nextChirp = Math.max(nextChirp, t + 1); // 비나 눈이 오면 새와 풀벌레는 쉰다
    // 매미는 한여름(실제 달력 7~8월) 맑은 낮, 22°C 넘을 때 몇 초씩 크게 울다 잦아들기를 되풀이한다
    { const m0 = new Date().getMonth(), h = K.clock?.hour ?? 12, tp0 = K.weather?.temp, hot = !Number.isFinite(tp0) || tp0 >= 22;
      const want = (m0 === 6 || m0 === 7) && h > 8 && h < 18.5 && !wet && hot;
      cicT += wallDt || dt; const sw = Math.max(0, Math.sin(cicT * .55)) ** .6;
      cicGain.gain.setTargetAtTime(want ? .035 * sw * (K.inside ? .3 : 1) * (v ? .5 : 1) : 0, t, .6); }
    // 개구리: 실제 달력 5~8월 밤(15°C 넘을 때) 연못(KRPG.nature.inPond)이 50m 안에 있으면 가까울수록 크게 개굴개굴 운다
    { const m1 = new Date().getMonth(), tp1 = K.weather?.temp, P = K.player?.pos;
      if ((frogScan -= wallDt || dt) <= 0 && P) { frogScan = 1.5; frogDist = 1e9;
        if (night && m1 >= 4 && m1 <= 7 && !wet && !K.inside && (!Number.isFinite(tp1) || tp1 >= 15) && K.nature?.inPond)
          for (const r of [0, 12, 25, 38, 50]) for (let a = 0; a < 6.283 && frogDist > r; a += r ? 6.283 / 12 : 7) if (K.nature.inPond(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r) != null) { frogDist = r; break; } }
      if (frogDist < 60 && t > nextFrog) {
        const k = (1 - frogDist / 60) ** 1.5 * (v ? .4 : 1), f0 = 260 + Math.random() * 140, n = 2 + (Math.random() * 3 | 0);
        for (let i = 0; i < n; i++) setTimeout(() => { blip(f0, .07, "square", .022 * k, f0 * .8); setTimeout(() => blip(f0 * 1.25, .05, "square", .016 * k, f0), 60); }, i * 170);
        nextFrog = t + .35 + Math.random() * 1.1; K.audio.frogs = (K.audio.frogs || 0) + 1;
      } }
    // 풀벌레는 따뜻한 철(실제 달력 4~10월, 10°C 넘을 때)에만 운다. 겨울밤은 조용하다
    const mo = new Date().getMonth(), tp = K.weather?.temp;
    if (night && (mo < 3 || mo > 9 || (Number.isFinite(tp) && tp < 10))) nextChirp = Math.max(nextChirp, t + 1);
    if (t > nextChirp) {
      if (night) { for (let i = 0; i < 3; i++) setTimeout(() => blip(4200 + Math.random() * 300, .05, "sine", .025), i * 70); nextChirp = t + .8 + Math.random() * 1.2; }
      else { const f = 2200 + Math.random() * 1400; blip(f, .09, "sine", .03, f * 1.3); setTimeout(() => blip(f * 1.1, .07, "sine", .025, f * .9), 120); nextChirp = t + 2 + Math.random() * 5; }
    }
  });
})();
