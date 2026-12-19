// 曲「グミキングのテーマ」: どきどきするボス戦の曲 (イ短調)。ステージの music: "boss" で鳴る。
// 1 つの記号が 8 分音符 1 つ分。"." はお休み。drum の x は強く、h は弱く。
// 持ち主: 音係 (roles/sound.md)
window.Popo.addTune("boss", {
  bpm: 168,
  parts: {
    lead: "A4 A4 . E5 . A4 C5 .  B4 B4 . E5 . G#4 B4 .  A4 A4 . E5 . A5 G5 F5  E5 . D5 . C5 . B4 .  A4 A4 . E5 . A4 C5 .  B4 B4 . E5 . G#4 B4 .  C5 . D5 . E5 . F5 .  G#5 . . . E5 . . .",
    bass: "A2 . A3 . A2 . A3 .  E2 . E3 . E2 . E3 .  F2 . F3 . F2 . F3 .  E2 . E3 . G#2 . E3 .  A2 . A3 . A2 . A3 .  E2 . E3 . E2 . E3 .  F2 . F3 . G2 . G3 .  E2 . E3 . E2 E2 E3 .",
    drum: "x . h x x . h .  x . h x x . h h  x . h x x . h .  x h x h x h x h  x . h x x . h .  x . h x x . h h  x . h x x . h .  x x x x x h x h",
  },
});
