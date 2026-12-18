// 曲「ポポのおか」: 明るくはずむ草原の曲。ステージの music: "hill" で鳴る。
// 1 つの記号が 8 分音符 1 つ分。"." はお休み。drum の x は強く、h は弱く。
// 持ち主: 音係 (roles/sound.md)
window.Popo.addTune("hill", {
  bpm: 140,
  parts: {
    lead: "E5 . G5 . C6 . G5 E5  F5 . A5 . F5 . . .  D5 . F5 . B5 . A5 G5  E5 . C5 . . . . .",
    bass: "C3 . G3 . C3 . G3 .  F3 . C4 . F3 . C4 .  G3 . D4 . G3 . D4 .  C3 . G3 . C3 . G3 .",
    drum: "x . h . x . h h  x . h . x . h h  x . h . x . h h  x . h . x h x h",
  },
});
