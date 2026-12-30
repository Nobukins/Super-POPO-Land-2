// チップチューン風の効果音と BGM (WebAudio の矩形波・三角波・ノイズだけで鳴らす)
(() => {
  "use strict";

  let ac = null;
  let master = null;
  let musicGain = null;
  let sfxGain = null;
  let noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem("popo.muted") === "1"; } catch (e) { /* storage unavailable */ }

  function ensure() {
    if (ac) {
      // iPhone では "suspended" のほかに "interrupted" (電話・別アプリの音など) で止まることがある
      if (ac.state !== "running") ac.resume().catch(() => {});
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.22;
    master.connect(ac.destination);
    musicGain = ac.createGain();
    musicGain.gain.value = 0.55;
    musicGain.connect(master);
    sfxGain = ac.createGain();
    sfxGain.gain.value = 0.9;
    sfxGain.connect(master);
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

  // オルゴールの音: 澄んだ三角波 + 高い倍音のきらめき。はじいた瞬間が一番大きく、ゆっくり減衰する
  // (正弦波だけだとスマホのスピーカーでは小さすぎて聞こえないので、倍音を足して音量も上げている)
  function bell(freq, start, vol, dest, ring = 1.6) {
    const parts = [
      ["triangle", 1, 1, ring],
      ["sine", 2, 0.45, ring * 0.6],
      ["sine", 3, 0.2, ring * 0.35],
      ["square", 4, 0.05, 0.12], // はじく瞬間の「チン」
    ];
    for (const [type, mult, v, decay] of parts) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq * mult, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(vol * v, start + 0.004);
      g.gain.exponentialRampToValueAtTime(vol * v * 0.35, start + decay * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, start + decay);
      o.connect(g);
      g.connect(dest);
      o.start(start);
      o.stop(start + decay + 0.05);
    }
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

  const NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freqOf(name) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(name);
    if (!m) return 0;
    let n = NOTE_INDEX[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
    const midi = (Number(m[3]) + 1) * 12 + n;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // 連続した音符を鳴らす (効果音用ジングル)
  function seq(notes, step, type = "square", vol = 0.3, start) {
    const t = start === undefined ? ac.currentTime : start;
    notes.forEach((n, i) => {
      if (n) tone(type, freqOf(n), t + i * step, step * 0.95, vol, sfxGain);
    });
  }

  const SFX = {
    jump() { tone("square", 260, ac.currentTime, 0.16, 0.25, sfxGain, 720); },
    // かべキック: タッ! と けってから ぴょーん
    wallkick() {
      const t = ac.currentTime;
      tone("square", 180, t, 0.04, 0.3, sfxGain, 90);
      tone("square", 420, t + 0.04, 0.14, 0.22, sfxGain, 1000);
    },
    // 水の中で およぐ: ぽこっ
    swim() { tone("sine", 420, ac.currentTime, 0.12, 0.22, sfxGain, 900); },
    // 池に とびこむ: ざぶーん
    splash() {
      const t = ac.currentTime;
      tone("triangle", 900, t, 0.25, 0.25, sfxGain, 120);
      tone("sine", 300, t + 0.08, 0.3, 0.2, sfxGain, 1200);
      tone("sine", 500, t + 0.2, 0.2, 0.15, sfxGain, 1400);
    },
    // 村の鐘: カーン… と 長く ひびく
    bell() {
      const t = ac.currentTime;
      for (const [k, d] of [[0, 0], [1, 0.45]]) {
        tone("sine", 784, t + d, 1.4, 0.3, sfxGain);
        tone("sine", 1568, t + d, 0.8, 0.12, sfxGain);
        tone("triangle", 2350, t + d, 0.3, 0.06, sfxGain);
        if (k) break;
      }
    },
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
    kick() { tone("square", 700, ac.currentTime, 0.06, 0.25, sfxGain, 300); },
    bump() { tone("triangle", 160, ac.currentTime, 0.1, 0.5, sfxGain, 90); },
    brick() {
      const t = ac.currentTime;
      noise(t, 0.25, 0.4, sfxGain, 400);
      tone("square", 200, t, 0.12, 0.2, sfxGain, 60);
    },
    appear() { tone("square", 300, ac.currentTime, 0.45, 0.2, sfxGain, 1200); },
    // ポポUFO の 星の弾: ピュッ (たくさん 出るので 小さく みじかく)
    shot() { tone("square", 1400, ac.currentTime, 0.04, 0.07, sfxGain, 2200); },
    // ポポUFO が うきあがる: ふわわーん
    wan() { // ドッグファイターの なきごえ
      const t = ac.currentTime;
      tone("sawtooth", 420, t, 0.09, 0.2, sfxGain, 250);
      tone("square", 520, t + 0.02, 0.12, 0.12, sfxGain, 220);
    },
    ufo() {
      const t = ac.currentTime;
      tone("sine", 300, t, 0.5, 0.25, sfxGain, 900);
      tone("triangle", 600, t + 0.1, 0.4, 0.12, sfxGain, 1500);
    },
    // グミキング: 着地は ドシーン! (ひくい 音と ざざっ)
    kingLand() {
      const t = ac.currentTime;
      tone("square", 110, t, 0.25, 0.4, sfxGain, 40);
      tone("triangle", 70, t, 0.35, 0.5, sfxGain, 30);
      noise(t, 0.3, 0.35, sfxGain, 400);
    },
    // グミキングを ふむ: ぶにょ〜ん (ゴムみたいに はねる)
    kingStomp() {
      const t = ac.currentTime;
      tone("square", 220, t, 0.08, 0.3, sfxGain, 120);
      tone("sine", 160, t + 0.06, 0.3, 0.35, sfxGain, 520);
      tone("triangle", 330, t + 0.12, 0.2, 0.2, sfxGain, 700);
    },
    // 大ジャンプ: びよーん
    kingJump() { tone("triangle", 120, ac.currentTime, 0.35, 0.35, sfxGain, 480); },
    // ぴょこぴょこ: ぷに
    kingHop() { tone("sine", 260, ac.currentTime, 0.07, 0.18, sfxGain, 180); },
    // ほえる: ぐおお
    kingRoar() {
      const t = ac.currentTime;
      tone("sawtooth", 150, t, 0.5, 0.2, sfxGain, 90);
      tone("square", 155, t, 0.5, 0.12, sfxGain, 95);
    },
    siren() { const t = ac.currentTime; tone("square", 620, t, 0.3, 0.13, sfxGain, 980); tone("square", 980, t + 0.3, 0.32, 0.13, sfxGain, 620); }, // きちの サイレン
    // たおれた: ひゅるる〜 ポン!
    kingDown() {
      const t = ac.currentTime;
      tone("square", 900, t, 0.6, 0.2, sfxGain, 150);
      seq(["C5", "E5", "G5", "C6"], 0.09, "square", 0.22, t + 0.7);
    },
    // ぷるクラゲで はねる: ぽよーん
    jelly() {
      const t = ac.currentTime;
      tone("sine", 220, t, 0.25, 0.35, sfxGain, 660);
      tone("triangle", 440, t + 0.05, 0.2, 0.15, sfxGain, 1100);
    },
    // おおあわに 入る: ぷわわん
    awa() {
      const t = ac.currentTime;
      tone("sine", 500, t, 0.3, 0.2, sfxGain, 1000);
      tone("sine", 750, t + 0.08, 0.3, 0.12, sfxGain, 1400);
    },
    // おおあわが われる: パチン
    pop() { tone("square", 1600, ac.currentTime, 0.05, 0.18, sfxGain, 400); },
    // ドカンに 入る: ぷぷぷぷ (下がっていく)
    pipe() {
      const t = ac.currentTime;
      [523, 392, 330, 262, 196, 165].forEach((f, i) => tone("square", f, t + i * 0.09, 0.08, 0.14, sfxGain));
    },
    // しおが みちてくる: ザザーン と ほらがい
    tide() {
      const t = ac.currentTime;
      noise(t, 0.9, 0.18, sfxGain, 900);
      tone("triangle", 220, t, 0.5, 0.18, sfxGain, 260);
      tone("triangle", 330, t + 0.45, 0.6, 0.16, sfxGain, 330);
    },
    // ふぶきの かぜ: ビュオオオ (ノイズが 長く ふく)
    wind() {
      const t = ac.currentTime;
      noise(t, 1.6, 0.22, sfxGain, 600);
      noise(t + 0.3, 1.4, 0.14, sfxGain, 1500);
    },
    // つららが ぴしっ (ふるえる 合図)
    crack() { tone("square", 2400, ac.currentTime, 0.04, 0.12, sfxGain, 1800); tone("square", 2000, ac.currentTime + 0.06, 0.04, 0.1, sfxGain, 1500); },
    // つららが くだける: パリーン
    shatter() {
      const t = ac.currentTime;
      noise(t, 0.2, 0.25, sfxGain, 3000);
      tone("triangle", 2600, t, 0.15, 0.12, sfxGain, 3400);
      tone("triangle", 3200, t + 0.05, 0.12, 0.08, sfxGain, 2200);
    },
    // タネはきグミ: ぷっ
    tane() { tone("triangle", 500, ac.currentTime, 0.08, 0.25, sfxGain, 200); },
    powerup() { seq(["C5", "E5", "G5", "C6", "E6", "G6", "C7"], 0.055, "square", 0.22); },
    star() { seq(["G5", "C6", "E6", "G6", "C7", "E7"], 0.05, "square", 0.2); },
    oneup() { seq(["E6", "G6", "E7", "C7", "D7", "G7"], 0.09, "square", 0.22); },
    hurt() { tone("square", 900, ac.currentTime, 0.4, 0.25, sfxGain, 120); },
    die() { seq(["B5", "F6", null, "F6", "F6", "E6", "D6", "C6", null, "G5", null, "C5"], 0.11, "square", 0.25); },
    flag() { tone("square", 1400, ac.currentTime, 0.9, 0.2, sfxGain, 200); },
    clear() { seq(["G5", "C6", "E6", "G6", null, "E6", "G6", null, null, "A6", "A6", "A6", "B6", "C7"], 0.1, "square", 0.22); },
    gameover() { seq(["C6", null, "G5", null, "E5", "A5", "B5", "A5", "G#5", "A#5", "G#5", "G5", "F5", "G5"], 0.13, "triangle", 0.4); },
    pause() { seq(["E6", "C6", "E6", "C6"], 0.07, "square", 0.2); },
    taiko0() { tone("sine", 150, ac.currentTime, 0.22, 0.6, sfxGain, 70); noise(ac.currentTime, 0.04, 0.12, sfxGain, 700); }, // もりむらの たいこ
    taiko1() { tone("sine", 260, ac.currentTime, 0.18, 0.55, sfxGain, 140); noise(ac.currentTime, 0.04, 0.12, sfxGain, 1200); },
    taiko2() { tone("sine", 420, ac.currentTime, 0.14, 0.5, sfxGain, 240); noise(ac.currentTime, 0.04, 0.12, sfxGain, 2000); },
    bukubuku() { for (let i = 0; i < 6; i++) tone("sine", 240 + (i * 97) % 160, ac.currentTime + i * 0.12, 0.08, 0.16, sfxGain, 520); }, // 7-2
    yu() { const t = ac.currentTime; noise(t, 0.5, 0.22, sfxGain, 2600); tone("sine", 260, t, 0.35, 0.22, sfxGain, 1100); },
    gatan() { const t = ac.currentTime; noise(t, 0.03, 0.1, sfxGain, 1500); noise(t + 0.06, 0.03, 0.07, sfxGain, 1100); }, // 7-3 トロッコ
    hanten() { const t = ac.currentTime; tone("sine", 220, t, 0.3, 0.3, sfxGain, 1100); tone("triangle", 1100, t + 0.04, 0.3, 0.16, sfxGain, 220); }, // じゅうりょくが ひっくりかえる
    koori() { seq(["B6", "E7", "G6", "B6", "E7", "B7"], 0.045, "sine", 0.24); }, // アイスポポに へんしん
    kachin() { const t = ac.currentTime; tone("square", 2600, t, 0.05, 0.16, sfxGain, 3200); tone("sine", 1900, t + 0.05, 0.22, 0.2, sfxGain, 1500); noise(t, 0.05, 0.12, sfxGain, 5000); }, // カチーン
    achichi() { tone("square", 700, ac.currentTime, 0.07, 0.2, sfxGain, 1300); tone("square", 900, ac.currentTime + 0.08, 0.16, 0.2, sfxGain, 1900); noise(ac.currentTime, 0.12, 0.1, sfxGain, 4000); },
    hone() { for (let i = 0; i < 4; i++) tone("square", 1100 - i * 160, ac.currentTime + i * 0.05, 0.04, 0.16, sfxGain); },
    gogogo() { for (let i = 0; i < 6; i++) { const t = ac.currentTime + i * 0.2; tone("sawtooth", 52 + (i % 2) * 9, t, 0.19, 0.3, sfxGain, 44); noise(t, 0.16, 0.12, sfxGain, 220); } }, // 7-1 の ふんか
    dokkan() { const t = ac.currentTime; noise(t, 0.9, 0.5, sfxGain, 420); tone("sine", 130, t, 0.6, 0.6, sfxGain, 34); tone("sawtooth", 90, t, 0.4, 0.25, sfxGain, 30); },
    iwa() { const t = ac.currentTime; noise(t, 0.16, 0.24, sfxGain, 500); tone("sine", 120, t, 0.16, 0.4, sfxGain, 50); },
    select() { tone("square", 880, ac.currentTime, 0.08, 0.2, sfxGain, 1320); },
    check() { seq(["C6", "E6", "G6", "C7"], 0.07, "square", 0.2); },
    hurry() { seq(["C6", "G5", "C6", "G5", "C6", "G5"], 0.07, "square", 0.2); },
    // ポチッとスイッチの のこり 3・2・1
    pochiTick() { const t = ac.currentTime; tone("square", 880, t, 0.08, 0.2, sfxGain); tone("square", 1320, t + 0.08, 0.06, 0.15, sfxGain); },
    honk() { const t = ac.currentTime; for (const [d, n] of [[0, 0.1], [0.15, 0.22]]) for (const f of [392, 494]) tone("square", f, t + d, n, 0.1, sfxGain); }, // 車の クラクション
    tick() { tone("square", 1760, ac.currentTime, 0.02, 0.12, sfxGain); },
    shoot() { tone("square", 1200, ac.currentTime, 0.08, 0.14, sfxGain, 500); },
    laser() { tone("sawtooth", 500, ac.currentTime, 0.12, 0.08, sfxGain, 160); },
    explode() {
      const t = ac.currentTime;
      noise(t, 0.5, 0.5, sfxGain, 200);
      tone("triangle", 180, t, 0.4, 0.4, sfxGain, 40);
    },
    march1() { tone("triangle", 98, ac.currentTime, 0.07, 0.35, sfxGain); },
    march2() { tone("triangle", 87, ac.currentTime, 0.07, 0.35, sfxGain); },
  };

  // ------------------------------------------------------------- BGM (すべてオリジナル曲)
  // 1 トークン = 8 分音符。"-" は前の音を伸ばす、"." は休符
  const SONGS = {
    grass: {
      bpm: 144,
      lead: "E5 . G5 E5 C5 . D5 E5 F5 . E5 D5 C5 . . . D5 . F5 D5 B4 . C5 D5 E5 . D5 C5 G4 . . . " +
        "E5 . G5 E5 C6 . B5 A5 G5 . E5 G5 A5 . F5 A5 G5 . E5 C5 D5 . E5 D5 C5 . . G4 C5 . . .",
      bass: "C3 . G3 . C3 . G3 . F3 . C4 . F3 . C4 . G3 . D4 . G3 . D4 . C3 . G3 . E3 . G3 . " +
        "C3 . G3 . A3 . E3 . F3 . C4 . D3 . A3 . G3 . G3 . G3 . B3 . C3 . G3 . C3 . . .",
      drums: "k . h . s . h . k . h . s . h h",
    },
    // ポポの丘 (1-1) ポポランドII アレンジ: はじまりは 1 作目の grass と同じ。
    // 後ろ半分のメロディを変えて、まん中のところ (C) を足した 12 小節。ベースは 1 オクターブとびはねる
    // ワールドマップ (ポポのはらっぱ): のんびり歩きたくなる曲
    map: {
      bpm: 120,
      lead: "C5 . E5 G5 A5 . G5 . F5 . A5 . G5 - - . E5 . G5 C6 B5 . A5 . G5 . E5 . D5 - - . " +
        "C5 . E5 G5 A5 . G5 . F5 . A5 . C6 - - . B5 . A5 G5 F5 . D5 . C5 - - . . . . .",
      bass: "C3 . G3 . E3 . G3 . F2 . C3 . C3 . G3 . C3 . G3 . A2 . E3 . G2 . D3 . G2 . B2 . " +
        "C3 . G3 . E3 . G3 . F2 . C3 . F2 . A2 . G2 . D3 . G2 . B2 . C3 . G3 . C3 . . .",
      drums: "k . h . s . h .",
    },
    // ひみつの池: ゆらゆら ただよう 水の中の曲 (ゆっくり、ひくめ)
    pond: {
      bpm: 96,
      lead: "E5 - G5 - B5 - A5 G5 E5 - - - D5 - E5 - G5 - - - F#5 - E5 - D5 - B4 - - - . . " +
        "E5 - G5 - B5 - D6 - C6 - B5 A5 G5 - - - A5 - G5 - F#5 - D5 - E5 - - - - - . .",
      bass: "E3 . B3 . G3 . B3 . C3 . G3 . E3 . G3 . D3 . A3 . F#3 . A3 . B2 . F#3 . B2 . D3 . " +
        "E3 . B3 . G3 . B3 . C3 . G3 . E3 . G3 . A2 . E3 . B2 . F#3 . E3 . B3 . E3 . . .",
      drums: "k . . . h . . . s . . . h . . .",
    },
    // ポポみなと: ふねのり たちの げんきな 歌 (ゆれる 6/8 っぽい リズム)
    port: {
      bpm: 132,
      lead: "D5 . A4 . D5 . F#5 . A5 - F#5 . D5 - - . E5 . G5 . B5 . G5 . E5 - C#5 . A4 - - . " +
        "D5 . F#5 . A5 . D6 . C#6 . B5 . A5 - - . G5 . F#5 . E5 . C#5 . D5 - - - - - . .",
      bass: "D3 . A2 . D3 . A2 . D3 . A2 . F#3 . A2 . E3 . B2 . E3 . B2 . A2 . E3 . A2 . C#3 . " +
        "D3 . A2 . F#3 . A2 . G2 . D3 . G2 . B2 . A2 . E3 . A2 . C#3 . D3 . A2 . D3 . . .",
      drums: "k . h k s . h .",
    },
    // ポポむら: のどかで ほっとする曲 (3 拍子っぽく ゆれる)
    village: {
      bpm: 108,
      lead: "G5 . E5 . C5 . E5 G5 A5 - G5 . E5 - - . F5 . A5 . C6 . A5 . G5 - E5 . C5 - - . " +
        "D5 . F5 . A5 . G5 F5 E5 - G5 . C6 - - . B5 . A5 G5 F5 . D5 . C5 - - . . . . .",
      bass: "C3 . . . G2 . . . F2 . . . C3 . . . F2 . . . C3 . . . G2 . . . C3 . . . " +
        "D3 . . . G2 . . . C3 . . . A2 . . . F2 . . . G2 . . . C3 . G2 . C3 . . .",
      drums: "k . . h s . . h",
    },
    // ポポ諸島の マップ: ゆったり あるきたくなる 南の 島の 曲
    // ワールド 4 ポポさばくの マップ: ゆらゆら かげろうの ような、のんびりした さばくの 曲
    desertMap: {
      bpm: 96,
      lead: "E5 . F5 . G#5 . . A5 G#5 . F5 . E5 - - . B4 . C5 . D5 . C5 . B4 . A4 . B4 - - . " +
        "E5 . G#5 . B5 . A5 . G#5 . F5 . E5 . F5 . G#5 . F5 . E5 . D5 . E5 - - - - - . .",
      bass: "E2 . B2 . E2 . B2 . E2 . B2 . E2 . B2 . A2 . E3 . A2 . E3 . E2 . B2 . E2 . B2 . " +
        "E2 . B2 . E2 . B2 . A2 . E3 . A2 . E3 . D2 . A2 . F2 . C3 . E2 . B2 . E2 . . .",
      drums: "k . . h k . s . k . . h k . s h",
    },
    // 5-1 くものうえ ふたたび: 1 作目の 1-3 (sky) の アレンジ。はじまりは 同じ メロディで、とちゅうから もっと 高く はずむ
    sora: {
      bpm: 160,
      lead: "C5 F5 A5 C6 A5 F5 G5 A5 Bb5 - A5 G5 F5 - - . D5 G5 Bb5 D6 Bb5 G5 A5 Bb5 C6 - D6 E6 F6 - - . " +
        "F6 . E6 D6 C6 . A5 . Bb5 . C6 D6 G5 - - . A5 C6 F6 . E6 D6 C6 . Bb5 G5 A5 . F5 - - .",
      bass: "F2 . F3 . F2 . F3 . Bb2 . Bb3 . Bb2 . Bb3 . G2 . G3 . G2 . G3 . C3 . C4 . C3 . Bb2 . " +
        "A2 . A3 . D3 . D4 . G2 . G3 . C3 . C4 . F2 . F3 . D3 . D4 . Bb2 . C3 . F2 . C3 .",
      drums: "k h s h k k s h",
    },
    // 5-2 かぜの みち: ビュンビュン かけぬける 曲
    kaze: {
      bpm: 172,
      lead: "A5 - - E5 A5 - B5 - C6 - B5 A5 B5 - - . G5 - - D5 G5 - A5 - B5 - A5 G5 E5 - - . " +
        "F5 - - C5 F5 - A5 - C6 - D6 C6 A5 - - . B5 - C6 D6 E6 - D6 C6 B5 - G#5 - A5 - - .",
      bass: "A2 . A3 A2 . A2 A3 . A2 . A3 A2 . A2 A3 . G2 . G3 G2 . G2 G3 . E2 . E3 E2 . E2 E3 . " +
        "F2 . F3 F2 . F2 F3 . F2 . F3 F2 . F2 F3 . E2 . E3 E2 . E2 E3 . E2 . E3 . A2 . A2 .",
      drums: "k h h s h h k h k h h s h k s h",
    },
    // 5-5 クレインぐんの 大ゆそうき: あやしい 行進きょく
    yusou: {
      bpm: 150,
      lead: "C5 . . C5 D#5 - D5 C5 F#5 - - - F5 D#5 D5 . C5 . . C5 D#5 - G5 F#5 G#5 - - - G5 - . . " +
        "G#5 . . G#5 G5 - F5 D#5 D5 - F5 - B4 - . . C5 . D#5 . F#5 . G5 . G#5 - G5 B4 C5 - . .",
      bass: "C2 . C3 C2 . C2 C3 . F#2 . F#3 F#2 . F#2 G2 . C2 . C3 C2 . C2 C3 . G#2 . G#3 G#2 . G2 G3 . " +
        "F2 . F3 F2 . F2 F3 . G2 . G3 G2 . G2 G3 . C2 . C3 . D#2 . D#3 . G#2 . G2 . C2 . C2 .",
      drums: "k . k s k . s . k . k s k s s s",
    },
    // 5-4 そらの だいくうせん: いさましい マーチ
    kusen: {
      bpm: 164,
      lead: "E5 - B4 E5 G5 - F#5 E5 B5 - - A5 G5 - F#5 - A5 - E5 A5 C6 - B5 A5 B5 - - - . . B4 D5 " +
        "E5 - B4 E5 G5 - A5 B5 D6 - - C6 B5 - A5 - C6 - B5 A5 G5 - F#5 D#5 E5 - - - E5 . . .",
      bass: "E2 E3 . E2 E2 E3 . E2 G2 G3 . G2 G2 G3 . G2 A2 A3 . A2 A2 A3 . A2 B2 B3 . B2 B2 B3 . B2 " +
        "E2 E3 . E2 E2 E3 . E2 G2 G3 . G2 G2 G3 . G2 A2 A3 . A2 B2 B3 . B2 E2 E3 . E2 E2 E2 E2 .",
      drums: "k h s s k h s h k h s s k k s s",
    },
    // 5-3 ポポUFO くもの たび: ぐんぐん とぶ シューティングの 曲
    kumoufo: {
      bpm: 156,
      lead: "D5 . D5 E5 F#5 . A5 . B5 - A5 . F#5 . E5 . D5 . D5 E5 F#5 . A5 . D6 - C#6 . B5 . A5 . " +
        "G5 . B5 . D6 . B5 . A5 - F#5 . D5 . F#5 . E5 . G5 . B5 . C#6 . D6 - - . A5 . D6 .",
      bass: "D2 D3 D2 D3 D2 D3 D2 D3 B2 B3 B2 B3 B2 B3 B2 B3 D2 D3 D2 D3 D2 D3 D2 D3 G2 G3 G2 G3 A2 A3 A2 A3 " +
        "G2 G3 G2 G3 G2 G3 G2 G3 F#2 F#3 F#2 F#3 B2 B3 B2 B3 E2 E3 E2 E3 A2 A3 A2 A3 D2 D3 D2 D3 A2 A3 A2 A3",
      drums: "k h s h k h s k k h s h k k s s",
    },
    // ポポそらじまの マップ: ふわふわ うかぶ、すんだ 空の 曲
    skyMap: {
      bpm: 116,
      lead: "C6 - G5 . E5 . G5 . D6 - C6 . G5 - - . A5 . C6 . F6 - E6 . D6 - C6 . D6 - - . " +
        "E6 - D6 . C6 . G5 . A5 - C6 . E5 - - . F5 . A5 . C6 . D6 . C6 - - - - - . .",
      bass: "C3 . G3 . E3 . G3 . B2 . G3 . D3 . G3 . F2 . C3 . A2 . C3 . G2 . D3 . B2 . D3 . " +
        "A2 . E3 . C3 . E3 . E2 . B2 . G2 . B2 . F2 . C3 . G2 . D3 . C3 . G2 . C3 . . .",
      drums: "k . h . . . h . s . h . . . h h",
    },
    // 6-1 ツタで ビューン!: たいこが ドコドコ、ターザンみたいに はずむ 曲
    jungle: {
      bpm: 156,
      lead: "A4 . C5 D5 . E5 . . G5 . E5 D5 . C5 D5 . E5 . A5 . . G5 E5 . D5 . E5 G5 - - . . " +
        "F5 . F5 A5 . C6 . A5 G5 . E5 . C5 D5 E5 . D5 . F5 . . E5 D5 C5 B4 . D5 . A4 - - .",
      bass: "A2 . A2 . E3 . A2 . A2 . A2 . E3 . G2 . A2 . A2 . E3 . A2 . G2 . G2 . D3 . G2 . " +
        "F2 . F2 . C3 . F2 . C3 . C3 . G3 . C3 . D3 . D3 . A3 . D3 . E3 . E3 . A2 . A2 .",
      drums: "k h k s k k s h",
    },
    // 7-1 ふんかの 山みち: ドコドコ 走る、あつい 曲
    funka: {
      bpm: 160,
      lead: "A4 . A4 C5 . A4 D5 - . C5 . A4 G4 . E4 . A4 . A4 C5 . E5 D#5 - . D5 . C5 A4 - . . F5 . F5 E5 . C5 F5 - . E5 . C5 A4 . C5 . E5 . D#5 E5 . B4 G#4 - . B4 . D5 C5 B4 A4 .",
      bass: "A2 A2 . A2 C3 . A2 . A2 A2 . A2 G2 . E2 . A2 A2 . A2 C3 . D3 . D#3 D3 . C3 A2 . G2 . F2 F2 . F2 A2 . F2 . F2 F2 . F2 G2 . A2 . E2 E2 . E2 G#2 . B2 . E3 D3 . B2 G#2 . E2 .",
      drums: "k h k k s h k h",
    },
    // 2-4 クレイン軍の せんかん: ザッザッと すすむ、あやしい 行進曲
    senkan: {
      bpm: 138,
      lead: "A4 . A4 A4 C5 . B4 . A4 . E5 . D#5 . E5 - A4 . A4 A4 D5 . C5 . B4 . G#4 . E4 - - . " +
        "F5 . F5 F5 E5 . D5 . C5 . E5 . A5 - - . G5 . F5 . E5 . D#5 . E5 . B4 . A4 - . .",
      bass: "A2 . E2 . A2 . E2 . A2 . E2 . B2 . E2 . D2 . A2 . D2 . A2 . E2 . B2 . E2 . G#2 . " +
        "F2 . C3 . D2 . A2 . A2 . E2 . A2 . C3 . B2 . F2 . B2 . F2 . E2 . G#2 . A2 E2 A2 .",
      drums: "k . s s k . s h",
    },
    // 2-3 サーフィンで GO!: かけぬける 夏の 海の 曲
    surf: {
      bpm: 176,
      lead: "E5 E5 . E5 G5 . A5 . B5 . A5 G5 E5 - . . D5 D5 . D5 F#5 . A5 . B5 A5 F#5 D5 E5 - . . " +
        "C6 . B5 A5 G5 . E5 . A5 . G5 E5 D5 - . . E5 G5 A5 B5 C6 B5 A5 G5 A5 . B5 . E5 - . .",
      bass: "E2 . E3 E2 G2 . A2 . E2 . E3 E2 G2 . B2 . D2 . D3 D2 F#2 . A2 . E2 . E3 E2 G2 . B2 . " +
        "C2 . C3 C2 E2 . G2 . A2 . A3 A2 G2 . D3 . C2 . C3 C2 D2 . D3 D2 E2 . B2 . E2 E3 B2 .",
      drums: "k h s h k k s h",
    },
    // 7-3 マグマこうざん: ガタンゴトン、いそげ いそげ
    kouzan: {
      bpm: 176,
      lead: "D5 . D5 F5 . D5 A5 . G5 F5 . E5 F5 . D5 . C5 . C5 E5 . C5 G5 . F5 E5 . D5 C5 . A4 . A#4 . A#4 D5 . F5 A#5 . A5 G5 . F5 G5 . E5 . A5 - . G5 F5 . E5 . C#5 . E5 G5 F5 E5 C#5 A4",
      bass: "D2 . D3 . D2 . D3 . D2 . D3 . A2 . F2 . C2 . C3 . C2 . C3 . C2 . C3 . G2 . E2 . A#2 . A#3 . A#2 . A#3 . G2 . G3 . G2 . D3 . A2 . A3 . A2 . A3 . A2 . E3 . C#3 . A2 .",
      drums: "k h s h k k s h",
    },
    // 7-5 さかさま どうくつ: まん中から さかさまに 読んでも 同じ メロディー
    sakasa: {
      bpm: 156,
      lead: "E5 . B4 . G4 . B4 . C5 . A4 . F#4 . A4 . G4 . B4 . E5 . G5 . F#5 . D#5 . B4 . D#5 . . D#5 . B4 . D#5 . F#5 . G5 . E5 . B4 . G4 . A4 . F#4 . A4 . C5 . B4 . G4 . B4 . E5",
      bass: "E2 . E3 . B2 . E3 . A2 . A3 . D3 . F#2 . E2 . G2 . C3 . G2 . B2 . F#2 . B2 . A2 . . A2 . B2 . F#2 . B2 . G2 . C3 . G2 . E2 . F#2 . D3 . A3 . A2 . E3 . B2 . E3 . E2",
      drums: "k . h s h . k s",
    },
    // 7-4 よるの ようがん海: しずかに はじまって、あつく もえる 夜の 曲
    yogan: {
      bpm: 152,
      lead: "E5 - . B4 E5 . G5 . F#5 - . D5 A4 . D5 . E5 - . C5 G4 . C5 . B4 - . . B4 C5 D5 D#5 E5 - . B4 E5 . G5 . A5 - . F#5 D5 . A5 . B5 - A5 G5 F#5 . D#5 . E5 - - . B4 . E5 .",
      bass: "E2 . B2 E3 . B2 E2 . D2 . A2 D3 . A2 D2 . C2 . G2 C3 . G2 C2 . B1 . F#2 B2 . F#2 B1 . E2 . B2 E3 . B2 E2 . D2 . A2 D3 . A2 D2 . B1 . F#2 B2 . F#2 B2 . E2 . B2 E3 . B2 E2 .",
      drums: "k . h h s . k h",
    },
    // 7-2 間けつせんの 谷: ポカポカ、はずむ 曲
    onsen: {
      bpm: 138,
      lead: "C5 . E5 . G5 - A5 G5 . E5 . C5 D5 - . . E5 . G5 . A5 - C6 A5 . G5 . E5 G5 - . . F5 . A5 . C6 - A5 F5 . E5 . G5 C5 - . . D5 . F5 E5 . D5 . G4 A4 . B4 . C5 - . .",
      bass: "C3 . G3 . C3 . G3 . A2 . E3 . A2 . E3 . C3 . G3 . C3 . G3 . E3 . B3 . G2 . D3 . F2 . C3 . F2 . C3 . C3 . G3 . A2 . E3 . D3 . A3 . G2 . D3 . G2 . B2 . C3 . G2 .",
      drums: "k . h . s . h k",
    },
    // 6-2 ワニカーの 川くだり: ザブザブ ながれる、いそがしい 曲
    kawa: {
      bpm: 168,
      lead: "D5 . F5 G5 A5 - G5 F5 G5 . A5 . D5 - - . F5 . A5 Bb5 C6 - Bb5 A5 G5 . F5 . G5 - - . " +
        "A5 . A5 D6 . C6 A5 . Bb5 . Bb5 A5 . G5 F5 . E5 . G5 . Bb5 A5 G5 E5 F5 . E5 . D5 - - .",
      bass: "D2 D3 A2 D3 D2 D3 A2 D3 G2 G3 D3 G3 D2 D3 A2 D3 F2 F3 C3 F3 F2 F3 C3 F3 C2 C3 G2 C3 C2 C3 G2 C3 " +
        "D2 D3 A2 D3 F2 F3 A2 F3 Bb2 Bb3 F3 Bb3 G2 G3 D3 G3 C2 C3 G2 C3 E2 E3 G2 E3 A2 A3 E3 A3 D2 A2 D3 .",
      drums: "k h s h k h s s",
    },
    // 6-3 いせきの とう: なぞめいた、ズン… と おもい 曲
    iseki: {
      bpm: 138,
      lead: "E5 . . F5 E5 . B4 . D5 . C5 . B4 - - . A4 . . B4 C5 . E5 . F5 - E5 D5 E5 - - . " +
        "G5 . . A5 G5 . E5 . F5 . E5 . D5 - - . C5 . E5 . D5 C5 B4 . G#4 . B4 . A4 - - .",
      bass: "A2 . . A2 . . E2 . F2 . . F2 . . E2 . A2 . . A2 . . C3 . D3 . . D3 E3 . E2 . " +
        "C3 . . C3 . . G2 . D3 . . D3 . . A2 . F2 . . F2 G2 . G2 . E2 . E2 . A2 . A2 .",
      drums: "k . h . s . h k k . h . s . k h",
    },
    // 6-6 おばけフラワー: ねむたくて ちょっと ぶきみな 森の 曲
    obakeFlower: {
      bpm: 126,
      lead: "E5 . B4 . G4 . B4 . D#5 - . B4 . . F#4 . E5 . G5 . F#5 . E5 . B4 - - . . . . . " +
        "C5 . G4 . E4 . G4 . C5 . D5 . D#5 . B4 . E5 . D#5 . C5 . A#4 . B4 - - . E4 - . .",
      bass: "E2 . . B2 E3 . B2 . B1 . . F#2 B2 . F#2 . E2 . . B2 E3 . B2 . G2 . . D3 G3 . D3 . " +
        "C2 . . G2 C3 . G2 . G2 . . D3 B2 . . . A2 . . E2 F#2 . F#2 . B2 . B1 . E2 . E2 .",
      drums: "k . h h s . h . k . k h s . h h",
    },
    // 6-5 タンカーの きち: ぬき足 さし足、しのび足の 曲
    kichi: {
      bpm: 132,
      lead: "D4 . . F4 . . G#4 . A4 . . . F4 . D4 . C4 . . D#4 . . F#4 . G4 . . . D#4 . C4 . " +
        "D4 . F4 . A4 . D5 . C#5 . . A4 . . F4 . G4 . A#4 . A4 . G4 . F4 . E4 . D4 - . .",
      bass: "D2 . . . D2 . . D3 . . D2 . . . A2 . C2 . . . C2 . . C3 . . C2 . . . G2 . " +
        "D2 . . . F2 . . F3 . . A2 . . . A1 . G2 . . . A#2 . . . A2 . . . D2 . D2 .",
      drums: "k . h . . h s . k . h . . h s h",
    },
    // 6-4 DJの トレイン: ドン・ドンと ビートの きいた ファンキーな 曲
    dj: {
      bpm: 150,
      lead: "A4 . A4 C5 . A4 D5 . E5 . D5 C5 . A4 G4 . A4 . A4 C5 . A4 E5 . G5 - E5 . D5 C5 . . " +
        "F5 . F5 E5 . D5 C5 . D5 . E5 G5 . E5 D5 . C5 . D5 E5 . A4 . C5 A4 - - . A5 G5 E5 .",
      bass: "A2 . A3 . A2 A2 . A3 A2 . A3 . G2 . G3 . A2 . A3 . A2 A2 . A3 C3 . C4 . G2 . G3 . " +
        "F2 . F3 . F2 F2 . F3 G2 . G3 . G2 G2 . G3 A2 . A3 . A2 A2 . A3 A2 . A3 . E2 . E3 .",
      drums: "k h s h k h s h k h s h k k s h",
    },
    // ポポジャングルの マップ: ポコポコ たいこの たんけんの 曲
    jungleMap: {
      bpm: 124,
      lead: "A4 . . C5 . . D5 . E5 . D5 C5 A4 . . . A4 . . C5 . . D5 . G5 . E5 D5 E5 - - . " +
        "G5 . . A5 . . G5 . E5 . D5 E5 C5 . . . D5 . . E5 . . D5 . C5 . A4 G4 A4 - - .",
      bass: "A2 . . A2 . . E2 . A2 . . A2 . G2 . E2 A2 . . A2 . . E2 . C3 . . C3 . B2 . G2 " +
        "C3 . . C3 . . G2 . A2 . . A2 . G2 . E2 D3 . . D3 . . A2 . E2 . . E2 A2 . E2 .",
      drums: "k . h k . h k . s . h k . k s h",
    },
    // ポポかざんの マップ: グツグツ もえる、おもい 曲
    volcanoMap: {
      bpm: 112,
      lead: "D5 - - . F5 . E5 . D5 . C#5 . D5 - - . A4 . D5 . G5 - F5 . E5 . F5 . E5 - - . " +
        "A5 - - . G5 . F5 . E5 . F5 . D5 - - . A#4 . D5 . C#5 . E5 . D5 - - - - - . .",
      bass: "D2 . D3 D2 . D2 D3 . D2 . D3 D2 . D2 C#3 . G2 . G3 G2 . G2 G3 . A2 . A3 A2 . A2 G2 . " +
        "F2 . F3 F2 . F2 F3 . A#2 . A#3 A#2 . A#2 A#3 . G2 . G3 . A2 . A3 . D2 . D3 D2 D2 . . .",
      drums: "k . . k s . h . k k . h s . k h",
    },
    kasei: { // 9-1: 赤い 大地と 機械の 門。ズンズン すすむ
      bpm: 156,
      lead: "E4 . E4 . G4 . E4 A#4 - A4 G4 . E4 . . . E4 . E4 . G4 . B4 D5 - C#5 B4 . G4 . . . C5 . C5 . B4 . A4 C5 - B4 A4 . F#4 . . . B4 . A#4 . B4 . D#5 F#5 - E5 D#5 . B4 . D#4 .",
      bass: "E2 E2 E3 . E2 E2 E3 . E2 E2 E3 . D2 . D#2 . E2 E2 E3 . E2 E2 E3 . G2 G2 G3 . D2 . D#2 . A1 A1 A2 . A1 A1 A2 . D2 D2 D3 . D2 . D3 . B1 B1 B2 . B1 B1 B2 . B1 B1 B2 . D#2 . F#2 .",
      drums: "k h s h k k s h",
    },
    // キングメテオワールドの マップ (ワールド 9): 凶悪な 機械の きち。ズンズン ひくい 曲
    meteoMap: {
      bpm: 138,
      lead: "E4 . . E4 F4 . E4 . A#4 - . A4 E4 . . . E4 . . E4 F4 . G4 . B4 - . A#4 F4 . . . " +
        "E5 - . D5 C5 . B4 . A#4 - . B4 F4 . E4 . C5 . B4 . A#4 . F4 . E4 - - - . . D#4 .",
      bass: "E2 E2 . E2 E2 . E3 . E2 E2 . E2 F2 . F2 . E2 E2 . E2 E2 . E3 . G2 G2 . G2 F2 . F2 . " +
        "A1 A1 . A1 A2 . A1 . A#1 A#1 . A#1 A#2 . A#1 . F2 F2 . F2 B1 . B1 . E2 E2 . E2 E2 E3 D#3 B1",
      drums: "k . h k s h k . k k h . s h s h",
    },
    // のっとられた ポポシティの マップ: ネオンの 街を ビュンビュン 走る 曲
    cityMap: {
      bpm: 164,
      lead: "D5 . D5 F5 . D5 G5 . A5 - . G5 F5 . D5 . C5 . C5 E5 . C5 G5 . E5 - . D5 C5 . A4 . " +
        "A#4 . A#4 D5 . F5 A5 . G5 - . F5 G5 . A5 . C6 - A5 . G5 . E5 . D5 - - - . . A4 C5",
      bass: "D2 D3 . D2 D3 . D2 D3 D2 D3 . D2 D3 . D2 D3 C2 C3 . C2 C3 . C2 C3 C2 C3 . C2 C3 . C2 C3 " +
        "A#1 A#2 . A#1 A#2 . A#1 A#2 G2 G3 . G2 G3 . G2 G3 A2 A3 . A2 A3 . A2 A3 D2 D3 . D2 D3 . A2 C3",
      drums: "k h s h k k s h k h s h k k s s",
    },
    // ポポくもむら: ふわふわ のんびり、空に うかぶ 曲
    kumomura: {
      bpm: 108,
      lead: "E5 - . G5 C6 - . B5 A5 - G5 . E5 - . . F5 - . A5 C6 - . D6 B5 - - . G5 . . . " +
        "E6 - . D6 C6 - . G5 A5 - C6 . F5 - . . G5 - E5 . F5 . D5 . C5 - - . G5 . C6 .",
      bass: "C3 . . G3 E3 . . G3 A2 . . E3 C3 . . E3 F2 . . C3 A2 . . C3 G2 . . D3 B2 . . D3 " +
        "C3 . . G3 E3 . . G3 F2 . . C3 A2 . . C3 E3 . . B2 D3 . . G2 C3 . . G2 C3 . . .",
      drums: "k . . h s . . h k . h . s . h .",
    },
    // ポポもりむら: たいこが ぽこぽこ なる、森の 村の 曲
    morimura: {
      bpm: 116,
      lead: "G5 . E5 G5 A5 . G5 . E5 . D5 E5 C5 - . . D5 . D5 E5 G5 . E5 . D5 - . G5 A5 . B5 . " +
        "C6 . B5 A5 G5 . E5 . A5 . G5 E5 D5 - . . E5 . G5 E5 D5 . C5 D5 C5 - . G5 C5 - . .",
      bass: "C3 . G2 . C3 . E3 G3 A2 . E2 . A2 . C3 E3 D3 . A2 . D3 . F3 A3 G2 . D3 . G2 . B2 D3 " +
        "C3 . G2 . C3 . E3 G3 F2 . C3 . G2 . B2 D3 C3 . E3 . G2 . B2 . C3 . G2 . C3 . . .",
      drums: "k . h k s . k h k . h k s h h .",
    },
    // ポポゆきむら: だんろの そばで ほっと する、きらきらの 曲
    yukimura: {
      bpm: 100,
      lead: "G5 . E5 . C5 . E5 . G5 - A5 . G5 - . . F5 . D5 . B4 . D5 . F5 - G5 . E5 - - . " +
        "A5 . F5 . C5 . F5 . A5 - C6 . G5 - . . F5 . E5 . D5 . G5 . C5 - - . C6 . . .",
      bass: "C3 . G3 . E3 . G3 . C3 . G3 . E3 . G3 . G2 . D3 . B2 . D3 . G2 . D3 . C3 . G3 . " +
        "F2 . C3 . A2 . C3 . F2 . C3 . E3 . G3 . D3 . A2 . G2 . D3 . C3 . G2 . C3 . . .",
      drums: "k . h . s . h . k . h h s . h .",
    },
    // ポポすなまち: 水が なくて しょんぼり。でも どこか あたたかい まちの 曲
    sunamachi: {
      bpm: 84,
      lead: "A4 . C5 . E5 - D5 . C5 . B4 . A4 - - . G#4 . B4 . D5 . C5 . B4 - A4 . G#4 - - . " +
        "A4 . C5 . E5 . A5 . G#5 - F5 . E5 - - . D5 . C5 . B4 . D5 . C5 - B4 . A4 - - - . .",
      bass: "A2 . E3 . A2 . E3 . A2 . E3 . A2 . E3 . E2 . B2 . E2 . B2 . E2 . B2 . E2 . G#2 . " +
        "A2 . E3 . A2 . E3 . F2 . C3 . F2 . C3 . D2 . A2 . E2 . B2 . A2 . E3 . A2 . . .",
      drums: "k . . . h . . . k . h . . . h .",
    },
    // 4-1 さらさら さばくの みち: ラクダが はずむ ような、げんきな さばくの 曲
    desert: {
      bpm: 132,
      lead: "E5 . E5 F5 G#5 . E5 . A5 . G#5 F5 E5 . . . B5 . A5 . G#5 . F5 . G#5 . F5 . E5 - - . " +
        "C6 . B5 . A5 . G#5 . A5 . B5 . G#5 . E5 . F5 . G#5 . A5 . F5 . E5 - - . E6 . . .",
      bass: "E2 . E3 . E2 . E3 . E2 . E3 . E2 . E3 . F2 . F3 . F2 . F3 . E2 . E3 . E2 . E3 . " +
        "A2 . A3 . A2 . A3 . E2 . E3 . E2 . E3 . D2 . D3 . F2 . F3 . E2 . B2 . E2 . . .",
      drums: "k . h k s . h . k k h . s . h h",
    },
    // 4-4 せんやの じゅうたん: 夜空を すべる ような、ふしぎな おどりの 曲
    senya: {
      bpm: 122,
      lead: "D5 . D#5 . F#5 - G5 . F#5 . D#5 . D5 - - . A5 . A#5 A5 G5 . F#5 . G5 . F#5 D#5 D5 - - . " +
        "D6 . C6 . A#5 - A5 . G5 . A5 . A#5 - A5 . G5 . F#5 . D#5 . F#5 . D5 - - - . . . .",
      bass: "D3 . . A2 D3 . F#3 . D3 . . A2 D3 . F#3 . G2 . . D3 G2 . A#2 . D3 . . A2 D3 . F#3 . " +
        "G2 . . D3 G2 . A#2 . C3 . . G2 C3 . D#3 . D3 . A2 . D#3 . A2 . D3 . A2 . D3 . . .",
      drums: "k . h . s . k h k . h k s . h h",
    },
    // 4-5 とうぞくの どうくつ: ぬきあし さしあしの 曲
    touzoku: {
      bpm: 116,
      lead: "A4 . . A4 . C5 . . B4 . . B4 . D#5 . . E5 . D#5 . E5 . C5 . A4 - - . . . . . " +
        "D5 . . D5 . F5 . . E5 . . E5 . G#5 . . A5 . G#5 . F5 . E5 . D#5 . E5 - - . . .",
      bass: "A2 . . . E2 . . . A2 . . . B2 . . . A2 . . . E2 . . . A2 . E2 . A2 . G#2 . " +
        "D3 . . . A2 . . . E3 . . . B2 . . . F2 . . . C3 . . . E2 . B2 . E2 . G#2 .",
      drums: "k . h . . . h . s . h . . h h .",
    },
    // 4-6 ピラミッドの 中: おもい あしどりと なぞの ふえ
    pyramid: {
      bpm: 108,
      lead: "E5 - - F5 E5 . D#5 . C5 - B4 . C5 - - . A4 . C5 . E5 - D#5 . E5 - - - . . . . " +
        "G5 - - A5 G5 . F5 . E5 - D#5 . E5 - - . C5 . B4 . A4 . G#4 . A4 - - - . . . .",
      bass: "A2 . . A2 . . E2 . A2 . . A2 . . E2 . F2 . . F2 . . C3 . E2 . . E2 . . B2 . " +
        "C3 . . C3 . . G2 . C3 . . C3 . . G2 . F2 . . F2 . . E2 . A2 . . E2 A2 . . .",
      drums: "k . . h s . . h k . k h s . h .",
    },
    // 5-6 かみなりの お城: ゴロゴロ ひくい 音の あやしい 曲
    raijo: {
      bpm: 132,
      lead: "D5 . . F5 . . A5 - G#5 - . F5 D5 . . . D5 . . F5 . . A#5 - A5 - . F5 E5 . . . " +
        "G5 . . A#5 . . D6 - C#6 - . A#5 G5 . . . F5 . E5 . C#5 . E5 . D5 - - - . . . .",
      bass: "D2 . D3 . D2 . D3 . D2 . D3 . G#2 . A2 . D2 . D3 . D2 . D3 . A#2 . A#3 . A2 . A3 . " +
        "G2 . G3 . G2 . G3 . A#2 . A#3 . A#2 . A#3 . A2 . A3 . A2 . A3 . D2 . D3 . D2 . A2 .",
      drums: "k . h . s . h k k . h . s . h h",
    },
    // メタルポポとの たたかい: ガシャンガシャン 機械の 曲
    metal: {
      bpm: 166,
      lead: "D5 D5 . D5 F5 . D5 . G#5 - G5 . F5 . D5 . D5 D5 . D5 F5 . A5 . C6 - B5 . G#5 . F5 . " +
        "A#5 . A5 . F5 . A5 . G#5 . F5 . D5 . F5 . E5 G5 A#5 C#6 E6 . C#6 . D6 - - . D5 . . .",
      bass: "D2 D3 D2 D3 D2 D3 D2 D3 G#2 G#3 G2 G3 F2 F3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 F2 F3 G2 G3 G#2 G#3 A2 A3 " +
        "A#2 A#3 A#2 A#3 A#2 A#3 A#2 A#3 D2 D3 D2 D3 D2 D3 D2 D3 A2 A3 A2 A3 A2 A3 A2 A3 D2 D3 D2 D3 D2 . D2 .",
      drums: "k h s h k k s s",
    },
    // ギラミッドとの たたかい
    gira: {
      bpm: 158,
      lead: "A4 . A4 A#4 C#5 . A4 . D5 C#5 A#4 . A4 . . . A4 . A4 A#4 C#5 . E5 . F5 E5 C#5 . D5 . . . " +
        "F5 . E5 . D5 C#5 D5 . E5 . C#5 . A4 . . . A#4 . C#5 . E5 . G5 . F5 E5 D5 C#5 A4 - - .",
      bass: "A2 A2 A3 A2 A2 A2 A3 A2 A#2 A#2 A#3 A#2 A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2 D3 D3 D4 D3 D3 D3 D4 D3 " +
        "D3 D3 D4 D3 D3 D3 D4 D3 A2 A2 A3 A2 A2 A2 A3 A2 G2 G2 G3 G2 E2 E2 E3 E2 A#2 A#2 A#3 A#2 A2 A2 A3 A2",
      drums: "k h s h k k s h",
    },
    // アラビアンな お城: キラキラした ひろまの 曲
    shiro: {
      bpm: 100,
      lead: "A5 - G5 . F5 . E5 . F5 - A5 . D6 - - . C#6 . D6 . E6 . D6 . C#6 - A#5 . A5 - - . " +
        "G5 . A#5 . D6 - C6 . A#5 . A5 . G5 - F5 . E5 . F5 . G5 . C#5 . D5 - - - . . . .",
      bass: "D3 . A3 . F3 . A3 . D3 . A3 . F3 . A3 . A2 . E3 . C#3 . E3 . A2 . E3 . C#3 . E3 . " +
        "G2 . D3 . A#2 . D3 . F2 . C3 . A2 . C3 . A2 . E3 . C#3 . E3 . D3 . A2 . D3 . . .",
      drums: "k . . h . . h . s . . h . . h .",
    },
    beachMap: {
      bpm: 112,
      lead: "G5 . E5 . C5 . E5 . G5 - A5 . G5 - - . F5 . A5 . C6 - A5 . G5 . E5 . D5 - - . " +
        "E5 . G5 . C6 - B5 . A5 . G5 . E5 - - . F5 . E5 . D5 . G5 . C5 - - - - - . .",
      bass: "C3 . . G2 C3 . . G2 A2 . . E2 A2 . . E2 F2 . . C3 F2 . . C3 G2 . . D3 G2 . . B2 " +
        "C3 . . G2 C3 . . G2 A2 . . E2 A2 . . E2 F2 . . C3 G2 . . D3 C3 . G2 . C3 . . .",
      drums: "k . h . s h . h",
    },
    // ポポゆきやまの マップ: しんしんと 雪が ふる、ベルの 音みたいな 曲
    snowMap: {
      bpm: 100,
      lead: "E6 . B5 . G5 . B5 . E6 - D6 . B5 - - . C6 . A5 . E5 . A5 . C6 - B5 . G5 - - . " +
        "A5 . C6 . E6 . D6 . C6 - B5 . A5 - - . B5 . G5 . E5 . F#5 . E5 - - - - - . .",
      bass: "E3 . B3 . G3 . B3 . E3 . B3 . G3 . B3 . A2 . E3 . C3 . E3 . A2 . E3 . C3 . E3 . " +
        "F2 . C3 . A2 . C3 . G2 . D3 . B2 . D3 . E3 . B2 . B2 . D#3 . E3 . B2 . E3 . . .",
      drums: "k . . . h . . . s . . . h . . .",
    },
    // 3-1 つるつる こおりの みち: はずむ ように すべっていく 元気な 冬の 曲
    snow: {
      bpm: 138,
      lead: "B5 . G5 . D5 . G5 . B5 . D6 . C6 - - . A5 . F#5 . D5 . F#5 . A5 . C6 . B5 - - . " +
        "G5 . B5 . D6 . G6 . F#6 . E6 . D6 . B5 . C6 . A5 . F#5 . A5 . G5 - - - - - . .",
      bass: "G2 . D3 . G3 . D3 . E2 . B2 . E3 . B2 . D2 . A2 . D3 . A2 . G2 . D3 . G3 . D3 . " +
        "E2 . B2 . E3 . B2 . C3 . G3 . C3 . G3 . D3 . A3 . D2 . A2 . G2 . D3 . G2 . . .",
      drums: "k . h . s . h h k . h k s . h .",
    },
    // オバケやしき (3-3): そろり そろり 歩く、ちょっと こわくて ちょっと おどけた 曲
    obake: {
      bpm: 112,
      lead: "E5 . . G5 F#5 . D#5 . E5 . . . B4 . . . C5 . . E5 D#5 . B4 . C5 . A4 . B4 - - . " +
        "E5 . G5 . A#5 . A5 . G5 . E5 . D#5 . E5 . F#5 . G5 . F#5 . D#5 . B4 . E5 - - - . . . .",
      bass: "E2 . B2 . E2 . B2 . E2 . B2 . E2 . B2 . A2 . E3 . A2 . E3 . B2 . F#3 . B2 . D#3 . " +
        "E2 . B2 . E2 . B2 . C3 . G3 . C3 . G3 . A2 . E3 . B2 . F#3 . E2 . B2 . E2 . . . .",
      drums: "k . . h . . s . k . h . s . . h",
    },
    // こおりの どうくつ (3-5): キラキラ ひびく こおりの 曲 (はやい アルペジオ)
    icecave: {
      bpm: 126,
      lead: "B5 . F#5 . D5 . F#5 . B5 . A5 . G5 . F#5 . E5 . G5 . B5 . E6 . D6 . B5 . A5 - - . " +
        "G5 . B5 . D6 . B5 . F#5 . A5 . C#6 . A5 . G5 . F#5 . E5 . D5 . F#5 . E5 . B4 - - .",
      bass: "B2 . F#3 . B2 . F#3 . G2 . D3 . G2 . D3 . E2 . B2 . E2 . B2 . F#2 . C#3 . F#2 . A#2 . " +
        "G2 . D3 . G2 . D3 . F#2 . C#3 . F#2 . C#3 . E2 . B2 . E2 . G2 . F#2 . A#2 . B2 . . .",
      drums: "k . h . s . h h",
    },
    // ふぶきの よる (3-4): つめたい 風の中を すすむ、きんちょう する 曲
    fubuki: {
      bpm: 138,
      lead: "D5 . F5 . A5 . . G5 F5 . E5 . D5 . . . C5 . D5 . E5 . F5 . E5 . C5 . A4 - - . " +
        "D5 . F5 . A5 . D6 . C6 . A5 . F5 . G5 . A5 . G5 . F5 . E5 . C5 . D5 - - - . .",
      bass: "D3 D3 A3 D3 D3 D3 A3 D3 A#2 A#2 F3 A#2 A#2 A#2 F3 A#2 C3 C3 G3 C3 C3 C3 G3 C3 A2 A2 E3 A2 A2 A2 C#3 E3 " +
        "D3 D3 A3 D3 D3 D3 A3 D3 A#2 A#2 F3 A#2 A#2 A#2 F3 A#2 C3 C3 G3 C3 A2 A2 C#3 E3 D3 . A2 . D3 . . .",
      drums: "k h s h k k s h",
    },
    // ゆうやけ クラゲかいがん (ワールド 2): ゆったり ゆれる 南の 島の 曲 (ウクレレっぽく はねる)
    beach: {
      bpm: 120,
      lead: "E5 . G5 . A5 - G5 . E5 . D5 . C5 - - . D5 . E5 . G5 - E5 . D5 - C5 . A4 - - . " +
        "C5 . E5 . G5 - A5 . C6 . A5 . G5 - - . A5 . G5 . E5 - D5 . E5 - D5 . C5 - - .",
      bass: "C3 . G3 C4 G3 . C3 . A2 . E3 A3 E3 . A2 . F2 . C3 F3 C3 . F2 . G2 . D3 G3 D3 . G2 . " +
        "C3 . G3 C4 G3 . C3 . A2 . E3 A3 E3 . A2 . F2 . C3 F3 G2 . D3 G3 C3 . G3 C4 C3 . . .",
      drums: "k . h s . h k h",
    },
    // かべキックの とう: ぴょん ぴょん 上へ のぼっていく 元気な曲 (音が だんだん 上がる)
    tower: {
      bpm: 156,
      lead: "C5 . E5 . G5 . C6 . B5 . G5 . A5 - - . D5 . F5 . A5 . D6 . C6 . A5 . B5 - - . " +
        "E5 . G5 . B5 . E6 . D6 . B5 . C6 . A5 . G5 . E5 . F5 . D5 . G5 - - - C6 - - .",
      bass: "C3 C4 C3 C4 E3 E4 E3 E4 F3 F4 F3 F4 G3 G4 G3 G4 D3 D4 D3 D4 F3 F4 F3 F4 G3 G4 G3 G4 B2 B3 B2 B3 " +
        "E3 E4 E3 E4 G3 G4 G3 G4 A2 A3 A2 A3 C3 C4 C3 C4 F3 F4 F3 F4 G3 G4 G3 G4 C3 C4 G3 G4 C3 . . .",
      drums: "k . h k s . h . k . h k s . s s",
    },
    hill2: {
      bpm: 150,
      lead: "E5 . G5 E5 C5 . D5 E5 F5 . E5 D5 C5 . . . D5 . F5 A5 G5 . F5 D5 E5 . C5 D5 E5 - - . " +
        "E5 . G5 E5 C6 . B5 A5 G5 . E5 G5 A5 . C6 A5 G5 F5 E5 D5 E5 . G5 . C5 . E5 G5 C6 - - . " +
        "F5 . A5 . C6 . A5 . G5 . E5 . C5 . E5 . F5 . A5 . D6 . C6 B5 G5 - - . G4 . B4 D5",
      bass: "C3 . C4 . G3 . C4 . F2 . F3 . C3 . C4 . D3 . D4 . G2 . G3 . C3 . G3 . C3 . E3 . " +
        "C3 . C4 . A2 . A3 . C3 . C4 . F2 . F3 . G2 . G3 . G2 . B2 . C3 . G3 . C4 . . . " +
        "F2 . F3 . C3 . F3 . C3 . C4 . G3 . C4 . F2 . F3 . G2 . G3 . G2 . G3 . D3 . B2 .",
      drums: "k . h k s . h . k . h . s h h h",
    },
    cave: {
      bpm: 112,
      lead: "A4 . C5 . E5 . D5 C5 B4 - - - G4 - - . A4 . C5 . E5 . G5 F5 E5 - - - - - - . " +
        "F5 . E5 . D5 . C5 . B4 . C5 . D5 - - . E5 . C5 . A4 . B4 . A4 - - - - - - .",
      bass: "A2 . A2 . E3 . A2 . G2 . G2 . D3 . G2 . F2 . F2 . C3 . F2 . E2 . E2 . B2 . E2 . " +
        "D3 . D3 . A2 . D3 . G2 . G2 . B2 . G2 . C3 . E3 . A2 . E2 . A2 . E3 . A2 . . .",
      drums: "k . . h s . . h",
    },
    sky: {
      bpm: 152,
      lead: "C5 F5 A5 C6 A5 F5 G5 A5 Bb5 - A5 G5 F5 - - . D5 G5 Bb5 D6 Bb5 G5 A5 Bb5 C6 - Bb5 A5 G5 - - . " +
        "A5 . C6 . F5 . A5 . G5 . Bb5 . E5 . G5 . F5 A5 G5 E5 F5 . C5 . F5 - - - - - - .",
      bass: "F3 . C4 . F3 . C4 . Bb2 . F3 . Bb2 . F3 . G2 . D3 . G2 . D3 . C3 . G3 . C3 . G3 . " +
        "F3 . C4 . D3 . A3 . Bb2 . F3 . C3 . G3 . F3 . C3 . F3 . C3 . F3 . C3 . F2 . . .",
      drums: "k h h h s h h h",
    },
    // 毒沼: ちょっと不気味でゆらゆらした曲
    swamp: {
      bpm: 118,
      lead: "E4 . G4 . F4 . E4 . B3 - - . E4 . G4 . A4 . G4 . F4 . E4 . D#4 - - - - - . . " +
        "E5 . D5 . C5 . B4 . C5 - - . B4 . A4 . G4 . F4 . E4 . F4 . E4 - - - - - . .",
      bass: "E2 . B2 . E2 . B2 . E2 . B2 . E2 . B2 . F2 . C3 . F2 . C3 . B1 . F#2 . B1 . B2 . " +
        "C3 . G2 . C3 . G2 . A2 . E2 . A2 . E2 . F2 . C3 . F2 . C3 . E2 . B2 . E2 . . .",
      drums: "k . h . s . h h",
    },
    // プロローグ (紙芝居): 溶岩城の曲をオルゴール調に (ポポランドII)。
    // メロディと伴奏を 1 オクターブ上げてオルゴールの音で鳴らす。
    // 溶岩城の伴奏は 8 分音符でずっと同じ音を刻むので、4 つに 1 つだけ鳴らしてやさしくする
    prologue: {
      bpm: 100,
      voice: "musicbox",
      transpose: { lead: 12, bass: 12 },
      bassEvery: 4,
      from: "castle",
      drums: ".",
    },
    // 1 作目の紙芝居の曲 (クリスタル洞窟のオルゴール版)。いまは使っていない
    prologueCave: {
      bpm: 92,
      voice: "musicbox",
      transpose: { lead: 12, bass: 24 },
      from: "cave",
      drums: ".",
    },
    castle: {
      bpm: 160,
      lead: "D5 D5 . D5 F5 . E5 D5 C#5 - - - A4 - - . D5 D5 . D5 G5 . F5 E5 F5 - - - E5 - - . " +
        "Bb5 . A5 . G5 . F5 . E5 . F5 . G5 . A5 . D6 . C6 . Bb5 . A5 . C#5 . E5 . A5 - - .",
      bass: "D3 D3 D3 D3 D3 D3 D3 D3 A2 A2 A2 A2 A2 A2 A2 A2 Bb2 Bb2 Bb2 Bb2 Bb2 Bb2 Bb2 Bb2 A2 A2 A2 A2 C3 C3 C3 C3 " +
        "G2 G2 G2 G2 G2 G2 G2 G2 C3 C3 C3 C3 C3 C3 C3 C3 Bb2 Bb2 Bb2 Bb2 G2 G2 G2 G2 A2 A2 A2 A2 A2 A2 A2 A2",
      drums: "k h s h k k s h",
    },
    star: {
      bpm: 180,
      lead: "C6 . C6 . C6 . D6 C6 . C6 . D6 C6 . E6 . B5 . B5 . B5 . C6 B5 . B5 . C6 B5 . D6 .",
      bass: "C3 C4 C3 C4 C3 C4 C3 C4 C3 C4 C3 C4 C3 C4 C3 C4 G2 G3 G2 G3 G2 G3 G2 G3 G2 G3 G2 G3 G2 G3 G2 G3",
      drums: "k h s h k h s h",
    },
    space: {
      bpm: 150,
      lead: "E5 . B4 . E5 G5 F#5 E5 D5 . A4 . D5 F#5 E5 D5 C5 . G4 . C5 E5 D5 C5 B4 - - . D#5 - - . " +
        "E5 G5 B5 G5 E5 G5 B5 G5 D5 F#5 A5 F#5 D5 F#5 A5 F#5 C5 E5 G5 E5 C5 E5 A5 G5 F#5 - D#5 - B4 - - .",
      bass: "E2 E3 E2 E3 E2 E3 E2 E3 D2 D3 D2 D3 D2 D3 D2 D3 C2 C3 C2 C3 C2 C3 C2 C3 B1 B2 B1 B2 B1 B2 B1 B2",
      drums: "k h s h k k s h",
    },
    boss: {
      bpm: 170,
      lead: "E5 F5 E5 D#5 E5 . B4 . C5 C#5 C5 B4 C5 . G4 . A4 Bb4 A4 G#4 A4 . E5 . F#5 - D#5 - B4 - - .",
      bass: "E2 E2 E3 E2 E2 E2 E3 E2 C2 C2 C3 C2 C2 C2 C3 C2 A1 A1 A2 A1 A1 A1 A2 A1 B1 B1 B2 B1 B1 B1 B2 B1",
      drums: "k h s h k s s h",
    },
    kaitei: { // 2-5: 海の そこ
      bpm: 112,
      lead: "A3 . E4 . A4 - G4 E4 F4 - C4 . F4 - . . G3 . D4 . G4 - F4 D4 E4 - C4 . E4 - . . A3 . E4 . A4 - C5 B4 A4 - F4 . A4 - . . D4 . F4 . A4 - G4 F4 E4 - G#4 . B4 - . .",
      bass: "A2 - . E2 A2 - . E2 F2 - . C3 F2 - . C3 G2 - . D3 G2 - . D3 C3 - . G2 C3 - . G2 A2 - . E2 A2 - . E2 F2 - . C3 F2 - . C3 D3 - . A2 D3 - . A2 E2 - . B2 E2 - G#2 B2",
      drums: "k . h . s . h .",
    },
    fushigi: { // 2-6: ふしぎな しま
      bpm: 138,
      lead: "D5 . A4 D5 F#5 - E5 D5 B4 - D5 . A4 - . . D5 . A4 D5 F#5 . G5 F#5 E5 - C#5 . A4 - . . B4 . D5 G5 F#5 - E5 D5 C#5 . E5 A5 G5 - F#5 E5 D5 . F#5 A5 B5 A5 F#5 D5 E5 - C#5 . D5 - . .",
      bass: "D3 . A2 . D3 . A2 . G2 . D3 . D3 . A2 . D3 . A2 . D3 . A2 . A2 . E3 . A2 . E3 . G2 . D3 . G2 . D3 . A2 . E3 . A2 . E3 . D3 . A2 . B2 . F#3 . A2 . E3 . D3 . A2 .",
      drums: "k h . h s h k .",
    },
    biru: { // 8-6: クレインビルの エレベーター
      bpm: 132,
      lead: "A3 . C4 E4 . A4 . G4 E4 - . . D4 E4 . - A3 . C4 E4 . A4 . B4 C5 - B4 . G4 - . . F4 . A4 C5 . F5 . E5 C5 - . . A4 C5 . - E4 . G#4 B4 . E5 . D5 B4 - G#4 . E4 - . .",
      bass: "A1 . A2 . A1 . A2 . A1 . A2 . G1 . G2 . A1 . A2 . A1 . A2 . A1 . A2 . G1 . G2 . F1 . F2 . F1 . F2 . F1 . F2 . D2 . F2 . E2 . E3 . E2 . E3 . E2 . E3 . E2 . G#2 .",
      drums: "k h h h s h h k",
    },
    kessen: { // 8-6: クレインとの けっせん
      bpm: 176,
      lead: "D5 . D5 A4 D5 . F5 - E5 D5 C5 . D5 - . . D5 . D5 A4 D5 . G5 - F5 E5 F5 . A5 - . . A#5 . A5 G5 F5 . D5 - A#4 D5 F5 . G5 - . . A5 . G5 E5 C#5 . A4 - C#5 E5 A5 . G5 F5 E5 .",
      bass: "D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 D2 D3 C2 C3 C2 C3 D2 D3 D2 D3 D2 D3 D2 D3 F2 F3 F2 F3 C2 C3 C2 C3 A#1 A#2 A#1 A#2 A#1 A#2 A#1 A#2 G2 G3 G2 G3 G2 G3 G2 G3 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 A2 A1 B1 C#2 E2",
      drums: "k h s h k k s h",
    },
    kojo: { // 8-5: ガッシャン ガッシャン こうじょう
      bpm: 144,
      lead: "E4 . E4 G4 . E4 A4 - G4 . E4 D4 . E4 - . E4 . E4 G4 . A4 B4 - D5 B4 A4 G4 . E4 - . C5 . C5 B4 . A4 G4 - A4 . B4 C5 . B4 - . F#4 . A4 D5 . C5 B4 - A4 F#4 G4 A4 B4 . B4 .",
      bass: "E2 E2 . E2 G2 . E2 . E2 E2 . E2 D2 . E2 . E2 E2 . E2 G2 . E2 . E2 E2 . E2 D2 . E2 . C2 C2 . C2 E2 . C2 . C2 C2 . C2 G2 . C2 . D2 D2 . D2 F#2 . D2 . B1 B1 . B1 D2 . B1 .",
      drums: "k h s h k k s h",
    },
    odori: { // 8-4: ネオンの 大通り
      bpm: 152,
      lead: "G4 . C5 E5 . G5 E5 C5 D5 - E5 D5 C5 . A4 . G4 . C5 E5 . G5 A5 G5 E5 - D5 C5 D5 - . . A5 . G5 E5 . C5 E5 G5 F5 - E5 D5 E5 . C5 . D5 . D5 E5 F5 . A5 . G5 - F5 D5 C5 - . .",
      bass: "C2 . C3 G2 C2 . C3 G2 G2 . D3 G2 A2 . E3 A2 C2 . C3 G2 C2 . C3 G2 G2 . D3 G2 G2 . B2 D3 A2 . E3 A2 A2 . E3 A2 F2 . C3 F2 C2 . G2 C3 D2 . A2 D3 D2 . A2 D3 G2 . D3 G2 C2 . G2 B2",
      drums: "k h s h k h s k",
    },
    okujo: { // 8-3: 夕やけの 屋上
      bpm: 160,
      lead: "E5 . G5 A5 . B5 A5 G5 E5 - D5 E5 - . B4 D5 E5 . G5 A5 . C6 B5 A5 B5 - G5 E5 - . . . C5 . E5 G5 . A5 G5 E5 D5 - B4 G4 - . A4 B4 C5 - B4 A4 B4 - D5 F#5 G5 - A5 B5 - . . .",
      bass: "E2 . B2 E3 . B2 E3 . E2 . B2 E3 . B2 D3 . E2 . B2 E3 . B2 E3 . G2 . D3 G3 . D3 F#3 . C2 . G2 C3 . G2 C3 . G2 . D3 G3 . D3 G3 . A2 . E3 A3 . E3 A3 . B2 . F#3 B3 . A3 F#3 D#3",
      drums: "k h s h k k s h",
    },
    metro: { // 8-2: まっくら 地下鉄
      bpm: 148,
      lead: "D4 . D4 F4 . D4 A4 - G4 F4 . D4 C4 - D4 . D4 . D4 F4 . A4 C5 - D5 C5 . A4 G4 - A4 . A#4 - A4 G4 - F4 G4 . A4 - G4 F4 - D4 E4 . F4 E4 D4 . C#4 - E4 A4 . G4 . E4 C#4 - . .",
      bass: "D2 . D3 D2 . D2 D3 . D2 . D3 D2 . C2 C#2 . D2 . D3 D2 . D2 D3 . F2 . F3 F2 . E2 D#2 . A#1 . A#2 A#1 . A#1 A#2 . F2 . F3 F2 . F2 F3 . G2 . G3 G2 . G2 G3 . A1 . A2 A1 . B1 C#2 .",
      drums: "k h s h k k s h",
    },
    race: { // 8-1: ネオン ハイウェイ
      bpm: 172,
      lead: "A4 . C5 E5 A5 - G5 E5 G5 - E5 D5 E5 - . . F4 . A4 C5 F5 - E5 C5 D5 - B4 G4 B4 D5 G5 . A5 . A5 G5 E5 - D5 C5 D5 E5 G5 E5 D5 - C5 . F5 - E5 D5 C5 - A4 C5 B4 - D5 E5 G#5 - B5 .",
      bass: "A2 A2 A3 A2 A2 A2 A3 A2 A2 A2 A3 A2 G2 G2 G3 G2 F2 F2 F3 F2 F2 F2 F3 F2 G2 G2 G3 G2 G2 G2 G3 G2 A2 A2 A3 A2 A2 A2 A3 A2 C3 C3 C4 C3 G2 G2 G3 G2 F2 F2 F3 F2 F2 F2 F3 F2 E2 E2 E3 E2 E2 E2 E3 E2",
      drums: "k h s h k k s h",
    },
    dragon: { // 7-6: ドラゴンに のって 空へ
      bpm: 158,
      lead: "C5 - E5 G5 C6 - B5 G5 A5 - G5 E5 F5 - G5 . A4 - C5 F5 A5 - G5 F5 E5 - D5 C5 D5 - - . C5 - E5 G5 C6 - D6 E6 D6 - B5 G5 A5 - B5 . C6 - A5 F5 G5 - E5 C5 D5 - B4 D5 C5 - - .",
      bass: "C3 G3 C3 G3 C3 G3 C3 G3 F2 C3 F2 C3 F2 C3 G2 D3 F2 C3 F2 C3 F2 C3 F2 C3 G2 D3 G2 D3 G2 D3 G2 D3 A2 E3 A2 E3 A2 E3 A2 E3 G2 D3 G2 D3 G2 D3 G2 D3 F2 C3 F2 C3 C3 G3 C3 G3 G2 D3 G2 D3 C3 G2 C3 .",
      drums: "k h s h k k s h",
    },
    title: {
      bpm: 128,
      lead: "G5 . E5 . C5 . E5 G5 C6 - - . B5 - A5 . G5 . E5 . F5 . A5 . G5 - - - - - - . " +
        "A5 . F5 . D5 . F5 A5 B5 - - . A5 - G5 . E5 . G5 . C6 . B5 . C6 - - - - - - .",
      bass: "C3 . G3 . C3 . G3 . A2 . E3 . A2 . E3 . F2 . C3 . F2 . C3 . G2 . D3 . G2 . D3 . " +
        "D3 . A3 . D3 . A3 . G2 . D3 . G2 . D3 . C3 . G3 . G2 . D3 . C3 . G3 . C3 . . .",
      drums: "k . h . s . h .",
    },
  };

  function parseTrack(str) {
    return str.trim().split(/\s+/);
  }

  let current = null; // { name, song, step, nextTime, timer }

  function scheduleStep(song, step, time) {
    const eighth = 60 / song.bpm / 2;
    if (song.voice === "musicbox") {
      for (const [key, vol] of [["lead", 0.75], ["bass", 0.4]]) {
        const track = song[key];
        const tok = track[step % track.length];
        if (tok === "." || tok === "-") continue;
        if (key === "bass" && song.bassEvery && step % song.bassEvery) continue;
        const f = freqOf(tok) * Math.pow(2, (song.transpose[key] || 0) / 12);
        bell(f, time, vol, musicGain, key === "lead" ? 2.2 : 1.5);
      }
      return;
    }
    const voices = [["lead", "square", 0.16], ["bass", "triangle", 0.4]];
    for (const [key, type, vol] of voices) {
      const track = song[key];
      const tok = track[step % track.length];
      if (tok === "." || tok === "-") continue;
      let len = 1;
      while (track[(step + len) % track.length] === "-" && len < track.length) len++;
      tone(type, freqOf(tok), time, eighth * len * 0.92, vol, musicGain);
    }
    const dr = song.drums[step % song.drums.length];
    if (dr === "k") tone("triangle", 140, time, 0.08, 0.5, musicGain, 50);
    else if (dr === "s") noise(time, 0.08, 0.18, musicGain, 1500);
    else if (dr === "h") noise(time, 0.025, 0.08, musicGain, 6000);
  }

  function playMusic(name) {
    if (!ensure()) return;
    if (current && current.name === name) return;
    stopMusic();
    let raw = SONGS[name];
    if (!raw) return;
    if (raw.from) raw = { ...SONGS[raw.from], ...raw }; // 別の曲の音符を借りる (アレンジ違い)
    const song = {
      bpm: raw.bpm, voice: raw.voice, transpose: raw.transpose || {}, bassEvery: raw.bassEvery || 0,
      lead: parseTrack(raw.lead), bass: parseTrack(raw.bass), drums: parseTrack(raw.drums),
    };
    current = { name, song, step: 0, nextTime: ac.currentTime + 0.08 };
    const eighth = 60 / song.bpm / 2;
    current.timer = setInterval(() => {
      if (!current) return;
      while (current.nextTime < ac.currentTime + 0.15) {
        scheduleStep(current.song, current.step, current.nextTime);
        current.step++;
        current.nextTime += eighth;
      }
    }, 25);
  }

  function stopMusic() {
    if (current) clearInterval(current.timer);
    current = null;
  }

  function play(name) {
    if (!ensure() || !SFX[name]) return;
    SFX[name]();
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem("popo.muted", m ? "1" : "0"); } catch (e) { /* storage unavailable */ }
    if (master) master.gain.value = m ? 0 : 0.22;
  }

  window.PopoAudio = {
    unlock: ensure,
    play,
    playMusic,
    stopMusic,
    toggleMute() { setMuted(!muted); return muted; },
    get muted() { return muted; },
    get music() { return current ? current.name : null; },
    // いま なっている 曲の なん拍目か (なっていなければ null)。6-4 の DJ トレインが つかう
    beat(name) { return current && current.name === name && ac && ac.state === "running" ? (current.step - (current.nextTime - ac.currentTime) * current.song.bpm / 30) / 2 : null; },
  };
})();
