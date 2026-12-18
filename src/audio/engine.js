// 音のしくみ: チップチューン風の効果音と BGM (WebAudio の矩形波・三角波・ノイズだけで鳴らす)。
// 元のポポランドの js/audio.js のやり方をもとにしている。
// 本体 (src/core/main.js) からは audio サービスの play(名前) / music(曲名 or null) / unlock() だけが呼ばれる。
// 効果音の名前は docs/contracts.md の「イベント」を見る。曲は tune-*.js に 1 曲 1 ファイルで足す。
// 持ち主: 音係 (roles/sound.md)
(() => {
  "use strict";

  const P = window.Popo;
  const AC = window.AudioContext || window.webkitAudioContext;
  let ac = null;
  let master = null;
  let sfxGain = null;
  let musicGain = null;
  let noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem("popo2.muted") === "1"; } catch (e) { /* 保存できない環境 */ }

  function ensure() {
    if (!AC) return false;
    if (ac) {
      if (ac.state !== "running") ac.resume().catch(() => {});
      return true;
    }
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.22;
    master.connect(ac.destination);
    sfxGain = ac.createGain();
    sfxGain.gain.value = 0.9;
    sfxGain.connect(master);
    musicGain = ac.createGain();
    musicGain.gain.value = 0.5;
    musicGain.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function tone(type, freq, start, dur, vol, dest, slideTo) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(vol, start);
    g.gain.setValueAtTime(vol, start + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(dest);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  function noise(start, dur, vol, dest, hp = 1000) {
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = hp;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    s.start(start);
    s.stop(start + dur + 0.02);
  }

  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freqOf(name) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(name);
    if (!m) return 0;
    const n = NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    return 440 * Math.pow(2, ((Number(m[3]) + 1) * 12 + n - 69) / 12);
  }

  function jingle(notes, step, type = "square", vol = 0.28) {
    const t = ac.currentTime;
    notes.forEach((n, i) => { if (n) tone(type, freqOf(n), t + i * step, step * 0.95, vol, sfxGain); });
  }

  // 効果音。名前は本体のイベント名 (jump / coin / stomp / bump / hurt / checkpoint / clear)
  const SFX = {
    jump() { tone("square", 260, ac.currentTime, 0.16, 0.25, sfxGain, 720); },
    coin() {
      const t = ac.currentTime;
      tone("square", 988, t, 0.06, 0.25, sfxGain);
      tone("square", 1319, t + 0.06, 0.28, 0.25, sfxGain);
    },
    stomp() {
      const t = ac.currentTime;
      tone("square", 420, t, 0.09, 0.3, sfxGain, 120);
      noise(t, 0.06, 0.25, sfxGain, 2000);
    },
    bump() { tone("triangle", 140, ac.currentTime, 0.08, 0.4, sfxGain, 90); },
    hurt() { stopMusic(); jingle(["B4", "F5", null, "F5", "F5", "E5", "D5", "C5"], 0.11); },
    checkpoint() { jingle(["C5", "E5", "G5", "C6"], 0.07); },
    clear() { stopMusic(); jingle(["G4", "C5", "E5", "G5", "C6", "E6", "G6", null, "E6"], 0.1); },
  };

  // ---------------------------------------------------------------- BGM
  const tunes = {};
  let current = null;
  let timer = null;

  function stopMusic() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function startMusic(name) {
    stopMusic();
    current = name;
    const tune = tunes[name];
    if (!tune || !ensure()) return;
    const step = 60 / tune.bpm / 2; // 1 文字 = 8 分音符
    const parts = Object.entries(tune.parts).map(([inst, line]) => [inst, line.trim().split(/\s+/)]);
    const len = Math.max(...parts.map(([, n]) => n.length));
    let i = 0;
    let next = ac.currentTime + 0.1;
    timer = setInterval(() => {
      while (next < ac.currentTime + 0.25) {
        for (const [inst, notes] of parts) {
          const n = notes[i % notes.length];
          if (!n || n === ".") continue;
          if (inst === "drum") noise(next, 0.05, n === "x" ? 0.2 : 0.1, musicGain, n === "x" ? 1500 : 5000);
          else tone(inst === "bass" ? "triangle" : "square", freqOf(n), next, step * 0.9, inst === "bass" ? 0.5 : 0.18, musicGain);
        }
        i = (i + 1) % len;
        next += step;
      }
    }, 50);
  }

  function setMuted(v) {
    muted = !!v;
    try { localStorage.setItem("popo2.muted", muted ? "1" : "0"); } catch (e) { /* 保存できない環境 */ }
    if (master) master.gain.value = muted ? 0 : 0.22;
  }

  // 曲を足す: tune-*.js から呼ぶ
  P.addTune = (name, tune) => { tunes[name] = tune; };

  P.provide("audio", {
    unlock() {
      const first = !ac;
      if (ensure() && first && current) startMusic(current);
    },
    play(name) {
      if (!ac || muted) return;
      const fn = SFX[name];
      if (fn) fn();
    },
    music(name) {
      current = name;
      if (!name) stopMusic();
      else if (ac) startMusic(name);
    },
    setMuted,
    isMuted: () => muted,
  });
})();
