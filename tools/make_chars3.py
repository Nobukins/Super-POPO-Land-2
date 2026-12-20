# 湊が 12/20 の夜に かいた 16 人の キャラを ドット絵に する。
# かたち (まる・さんかく・四角) を ならべて かき、まわりに 黒い ふちを つける。
# 出力: js/chars3.js (PopoChars に たす) と assets/chars3_preview.png (一覧)
#   python3 tools/make_chars3.py
import math, os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
O = "#1a1020"  # ふちの 色


class Pic:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.p = [[None] * w for _ in range(h)]

    def px(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.p[y][x] = c

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.p[y][x]
        return None

    def ell(self, cx, cy, rx, ry, c, only=None):
        for y in range(self.h):
            for x in range(self.w):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    if only is None or self.p[y][x] is not None:
                        self.p[y][x] = c

    def ring(self, cx, cy, rx, ry, c, t=1.0):
        for y in range(self.h):
            for x in range(self.w):
                d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2
                d2 = ((x + 0.5 - cx) / max(0.5, rx - t)) ** 2 + ((y + 0.5 - cy) / max(0.5, ry - t)) ** 2
                if d <= 1 and d2 > 1:
                    self.p[y][x] = c

    def poly(self, pts, c):
        for y in range(self.h):
            for x in range(self.w):
                if inside(x + 0.5, y + 0.5, pts):
                    self.p[y][x] = c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def line(self, x0, y0, x1, y1, c):
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / max(1, n)
            self.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c)

    def shade(self, cx, cy, rx, ry, dark, light=None, dx=-1.6, dy=-1.6):
        # まるい ものの かげ (右下が こく、左上が あかるい)
        base = {}
        for y in range(self.h):
            for x in range(self.w):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    base[(x, y)] = self.p[y][x]
        for (x, y) in base:
            if ((x + 0.5 - cx - dx) / rx) ** 2 + ((y + 0.5 - cy - dy) / ry) ** 2 > 1:
                self.p[y][x] = dark
        if light:
            for (x, y) in base:
                if ((x + 0.5 - (cx - rx * 0.45)) / (rx * 0.28)) ** 2 + ((y + 0.5 - (cy - ry * 0.5)) / (ry * 0.2)) ** 2 <= 1:
                    self.p[y][x] = light

    def outline(self):
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.p[y][x] is None:
                    for ax, ay in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        v = self.get(x + ax, y + ay)
                        if v is not None and v != O:
                            add.append((x, y))
                            break
        for x, y in add:
            self.p[y][x] = O


def inside(x, y, pts):
    c = False
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def spike(p, bx, by, ang, ln, wd, c):
    # ねもと (bx,by) から ang の むきに のびる トゲ
    a = math.radians(ang)
    tx, ty = bx + math.cos(a) * ln, by + math.sin(a) * ln
    nx, ny = -math.sin(a) * wd, math.cos(a) * wd
    p.poly([(bx + nx, by + ny), (tx, ty), (bx - nx, by - ny)], c)


# ------------------------------------------------------------------ 1 人ずつ
def cookie():  # クッキー: 1 つ目で、うでと たこ足の 宇宙人
    p = Pic(34, 34)
    B, D, L = "#8ad0ff", "#4a90d8", "#d8f4ff"
    for sx in (9, 25):  # しょっかくの わっか
        p.ell(sx, 5, 4, 4, B)
        p.ell(sx, 5, 2, 2, None)
        p.rect(sx - 1, 7, sx + 1, 10, B)
    p.ell(7, 21, 5, 3, B)  # うで
    p.ell(4, 24, 3, 3, B)
    p.ell(27, 21, 5, 3, B)
    p.ell(30, 24, 3, 3, B)
    for lx in (10, 14.5, 19.5, 24):  # たこ足
        p.ell(lx, 28, 3, 4, B)
    p.ell(17, 16, 11, 11, B)
    p.shade(17, 16, 11, 11, D, L)
    for lx in (12, 17, 22):
        p.line(lx, 26, lx, 31, D)
    p.ell(17, 13, 6, 6, O)  # 大きい 目
    p.ell(17, 13, 5, 5, "#ffffff")
    p.ring(17, 13, 3.6, 3.6, "#7ac8a8", 1)
    p.rect(16, 12, 17, 14, "#2a8a5a")
    p.px(15, 11, "#ffffff")
    p.rect(14, 21, 20, 21, O)  # 口と したべろ
    p.rect(13, 20, 13, 20, O)
    p.rect(21, 20, 21, 20, O)
    p.rect(16, 22, 18, 23, "#ff7a9a")
    p.px(17, 22, "#ffb0c8")
    p.outline()
    return p


def togeking():  # トゲキング: トゲトゲの 王さま。王かんと 4 本足
    p = Pic(50, 42)
    B, D, L, S = "#6a5ac8", "#3e3488", "#9a8ae8", "#f0f0f8"
    for bx, by, a in ((12, 14, 215), (8, 24, 190), (18, 8, 245), (36, 9, 300), (44, 26, 350), (12, 32, 160)):
        spike(p, bx, by, a, 9, 3.5, S)
    for fx in (12, 19, 30, 37):  # 足
        p.ell(fx, 37, 4, 3, D)
    p.ell(26, 22, 19, 15, B)
    p.shade(26, 22, 19, 15, D, L, -2, -2)
    # 王かん
    p.poly([(19, 9), (19, 2), (22, 5), (25, 1), (28, 5), (31, 2), (31, 9)], "#ffd23a")
    p.rect(19, 8, 31, 9, "#d8a020")
    for cx in (19, 25, 31):
        p.px(cx, 1 if cx == 25 else 2, "#ff5a6a")
    # おこった 目
    p.poly([(14, 22), (29, 14), (26, 28)], O)
    p.poly([(16, 22), (27.5, 16), (25, 26.5)], "#ffffff")
    p.rect(22, 19, 23, 24, "#2a2a48")
    p.px(22, 19, "#ffffff")
    p.outline()
    return p


def gumicat():  # グミウィール キャタピラー: グミの 体に さんかくの キャタピラ
    p = Pic(44, 38)
    G, GD, GL = "#2fc0a8", "#1f8a78", "#a8fff0"
    p.ell(18, 15, 14, 14, G)
    p.shade(18, 15, 14, 14, GD, GL)
    p.poly([(11, 13), (20, 6), (17, 20)], O)  # おこった 目
    p.poly([(12.5, 13), (19, 8), (16.5, 18.5)], "#ffffff")
    p.poly([(12.5, 13), (15.5, 11), (14.5, 16)], "#2a2a38")
    p.px(10, 22, O)  # はなの あな
    # さんかくの キャタピラ
    tri = [(31, 17), (42, 35), (20, 35)]
    p.poly([(31, 15), (43, 36), (19, 36)], "#4a4a5a")
    p.poly(tri, "#8a8a9a")
    p.poly([(31, 23), (36, 32), (26, 32)], "#4a4a5a")
    p.poly([(31, 26), (34, 31), (28, 31)], "#c8c8d8")
    for i in range(8):  # キャタピラの みぞ
        t = i / 8
        p.px(20 + 22 * t, 35, "#2a2a38")
    for wx, wy in ((31, 19), (23, 33), (39, 33)):
        p.ell(wx, wy, 2.5, 2.5, "#2a2a38")
        p.px(wx - 0.5, wy - 0.5, "#c8c8d8")
    p.outline()
    return p


def pata2():  # パタ (×2): まるい 体に つばさ 2 まい
    p = Pic(42, 28)
    B, D, L = "#ffcf6a", "#e09a2a", "#fff0b0"
    W, WD = "#ffffff", "#9ac8ff"
    for s in (-1, 1):  # つばさ
        cx = 21 + s * 13
        p.poly([(21 + s * 7, 13), (cx + s * 5, 2), (cx + s * 8, 6), (cx + s * 7, 16), (21 + s * 8, 17)], W)
        for k in range(3):
            p.px(cx + s * (3 + k * 2), 15 - k, WD)
            p.px(cx + s * (3 + k * 2), 14 - k, WD)
    p.ell(21, 15, 10, 10, B)
    p.shade(21, 15, 10, 10, D, L)
    for ex in (17, 25):  # 大きい 目
        p.ell(ex, 13, 3.5, 4.5, O)
        p.ell(ex, 13, 2.6, 3.6, "#ffffff")
        p.rect(ex, 12, ex, 14, O)
    p.px(13, 9, O); p.px(29, 9, O)  # まつげ
    p.line(18, 20, 21, 22, O)  # にっこり
    p.line(21, 22, 25, 19, O)
    p.outline()
    return p


def meteo2():  # キングメテオ2: きずと 青い ほのお
    p = Pic(52, 46)
    R, RD, RL = "#c83a2a", "#7a1a1a", "#ff7a5a"
    F1, F2, F3 = "#3a6aff", "#6ab8ff", "#d8f0ff"
    # 青い ほのお (うしろ)
    p.poly([(28, 6), (38, 2), (36, 10), (46, 8), (42, 18), (50, 20), (44, 28), (51, 36), (40, 38), (34, 40)], F1)
    p.poly([(32, 10), (39, 7), (38, 14), (44, 14), (41, 22), (46, 26), (40, 32), (34, 34)], F2)
    p.poly([(36, 16), (40, 18), (39, 24), (36, 28)], F3)
    for bx, by, a in ((10, 14, 210), (7, 26, 180), (11, 37, 150), (20, 42, 110), (16, 7, 235), (26, 4, 265)):
        spike(p, bx, by, a, 7, 3, R)
    p.ell(24, 24, 17, 17, R)
    p.shade(24, 24, 17, 17, RD, RL)
    # おこった 目 (左は しろ、右は ひかる)
    p.poly([(12, 17), (21, 22), (14, 27)], O)
    p.poly([(13.5, 19), (19, 22), (15, 25.5)], "#ffffff")
    p.rect(15, 22, 16, 24, O)
    p.poly([(26, 21), (36, 15), (35, 26), (28, 27)], O)
    p.poly([(27.5, 21.5), (34.5, 17), (34, 25), (29, 26)], "#c8ff5a")
    p.rect(31, 20, 33, 22, "#ffffff")
    # きず (ななめの 線)
    for i in range(30):
        x, y = 9 + i, 36 - i * 0.95
        if p.get(int(x), int(y)) not in (None, O):
            p.px(x, y, "#ffd0c0")
            p.px(x + 1, y, RD)
    p.rect(17, 33, 28, 34, O)  # へ の 口
    p.px(16, 35, O); p.px(29, 35, O)
    p.outline()
    return p


def dj():  # DJ: ポポシティ鉄道の きかんしゃ。顔は 前
    p = Pic(52, 42)
    N, ND, NL = "#3a4a8a", "#24305a", "#5a6ab8"
    G = "#ffd23a"
    p.rect(14, 4, 19, 6, N); p.rect(15, 7, 18, 14, N)  # えんとつ
    p.ell(26, 12, 2.5, 3, G)  # ドーム
    p.rect(14, 13, 40, 27, N)  # ボイラー
    for x in range(14, 41):
        p.px(x, 13, NL)
    for bx in (22, 30):
        p.rect(bx, 14, bx + 1, 27, ND)
    p.rect(34, 4, 50, 29, N)  # うんてんしつ
    p.rect(33, 3, 51, 5, ND)
    p.rect(37, 8, 42, 14, "#9ad8ff"); p.rect(45, 8, 48, 14, "#9ad8ff")
    p.rect(24, 18, 32, 21, G)  # なまえの いた
    p.ell(9, 18, 9, 11, "#8a8a9a")  # 顔 (前)
    p.shade(9, 18, 9, 11, "#5a5a6a", "#c8c8d8")
    p.poly([(3, 12), (8, 16), (4, 21)], O)  # おこった 目
    p.poly([(4, 14), (7, 16.5), (4.5, 19.5)], "#ffffff")
    p.poly([(10, 16), (15, 11), (14, 21)], O)
    p.poly([(11, 16), (14, 13), (13.5, 19.5)], "#ffffff")
    p.px(5, 17, O); p.px(12, 16, O); p.px(12, 17, O)
    p.poly([(1, 30), (14, 28), (14, 33), (3, 33)], "#c83a3a")  # はいじょき
    for wx, r in ((20, 5), (31, 5), (44, 6)):  # 車りん
        p.ell(wx, 34, r, r, "#c83a3a")
        p.ell(wx, 34, r - 2, r - 2, "#2a2a38")
        p.px(wx - 0.5, 33.5, G)
    p.rect(18, 33, 46, 33, "#c8c8d8")
    p.outline()
    return p


def zerotwo():  # ゼロツー: 02 の 体、うしろに ロケット
    p = Pic(40, 34)
    B, D, L = "#5a6ad8", "#36409a", "#9aa8ff"
    p.poly([(30, 14), (38, 6), (38, 26), (30, 20)], "#8a8a9a")  # ロケット
    p.rect(35, 9, 36, 23, "#5a5a6a")
    p.rect(28, 13, 31, 21, "#4a4a5a")
    for fx in (11, 18):  # 足
        p.rect(fx, 25, fx + 2, 29, D)
        p.ell(fx - 1, 31, 4, 2, D)
    p.ell(17, 15, 13, 12, B)
    p.shade(17, 15, 13, 12, D, L)
    p.line(7, 9, 13, 8, O)  # とじた 目
    p.line(13, 8, 15, 9, O)
    # 02
    Y = "#ffd23a"
    p.rect(17, 13, 20, 13, Y); p.rect(17, 19, 20, 19, Y); p.rect(17, 13, 17, 19, Y); p.rect(20, 13, 20, 19, Y)
    p.rect(22, 13, 25, 13, Y); p.rect(25, 13, 25, 16, Y); p.rect(22, 16, 25, 16, Y); p.rect(22, 16, 22, 19, Y); p.rect(22, 19, 25, 19, Y)
    p.rect(16, 21, 26, 21, Y)
    p.outline()
    return p


def giramid():  # ギラミッド: 1 つ目の ピラミッド
    p = Pic(42, 36)
    S, SD, SL = "#e8c070", "#b08a40", "#fff0b8"
    p.poly([(21, 1), (39, 28), (3, 28)], S)
    p.poly([(21, 1), (39, 28), (30, 28)], SD)
    p.rect(1, 28, 40, 33, SD)
    p.rect(2, 28, 39, 29, S)
    for y, xs in ((9, (17, 25)), (16, (13, 22, 28)), (22, (9, 17, 26, 33))):  # レンガ
        for x in range(3, 40):
            if p.get(x, y) in (S, SD):
                p.px(x, y, SD if p.get(x, y) == S else "#8a6a30")
        for x in xs:
            p.px(x, y + 1, SD); p.px(x, y + 2, SD)
    p.ell(21, 13, 7, 3.5, O)  # 目
    p.ell(21, 13, 6, 2.5, "#ffffff")
    p.rect(20, 11, 22, 15, "#3aa85a")
    p.rect(21, 11, 21, 15, O)
    p.outline()
    return p


def karatree():  # カラッツリー: ツリーの カラの カタツムリ
    p = Pic(40, 40)
    B, BD = "#a8d8ff", "#6a9ad8"
    G, GD, GL = "#3aa85a", "#1e6a3a", "#7ad87a"
    p.poly([(8, 12), (14, 12), (16, 30), (36, 31), (37, 36), (5, 36)], B)  # 体
    p.ell(11, 13, 4, 5, B)
    p.rect(6, 33, 36, 36, BD)
    p.ell(24, 21, 12, 11, G)  # カラ
    p.shade(24, 21, 12, 11, GD, GL)
    for gx in (20, 27):  # 金の かざり ひも
        for y in range(10, 33):
            if p.get(gx + (y - 10) // 6, y) in (G, GD, GL):
                p.px(gx + (y - 10) // 6, y, "#ffd23a")
    for bx, by, c in ((16, 17, "#ff5a6a"), (24, 26, "#5ac8ff"), (31, 18, "#ff5a6a"), (30, 27, "#ffd23a"), (19, 25, "#ffd23a")):
        p.ell(bx, by, 1.6, 1.6, c)
        p.px(bx, by - 2, O)
    p.poly([(28, 11), (36, 4), (38, 8), (33, 12)], "#8a5428")  # 上の みき
    p.poly([(36, 4), (39, 1), (39, 9), (38, 8)], "#8a5428")
    p.poly([(5, 8), (10, 0), (16, 8)], "#e83a3a")  # サンタぼうし
    p.rect(4, 7, 16, 9, "#ffffff")
    p.ell(10, 1, 1.5, 1.5, "#ffffff")
    for ex in (8, 12):
        p.ell(ex, 13, 1.5, 3, O)
        p.rect(ex, 12, ex, 13, "#ffffff")
    p.outline()
    return p


def hovertoge():  # ホバートゲ: ゴーグルの 1 つ目、下から ジェット
    p = Pic(42, 40)
    B, D, L, S = "#c85aa8", "#8a2a6a", "#f09ad8", "#f0f0f8"
    for bx, by, a in ((10, 12, 215), (17, 6, 250), (27, 6, 290), (34, 12, 320), (6, 20, 185), (38, 23, 5)):
        spike(p, bx, by, a, 7, 3, S)
    for jx in (15, 26):  # ジェット と ほのお
        p.poly([(jx - 3, 32), (jx + 3, 32), (jx + 1, 39), (jx - 1, 39)], "#5ac8ff")
        p.poly([(jx - 1.5, 32), (jx + 1.5, 32), (jx, 37)], "#ffffff")
        p.ell(jx, 30, 4.5, 3, "#8a8a9a")
        p.rect(jx - 4, 30, jx + 4, 31, "#5a5a6a")
    p.ell(21, 19, 16, 12, B)
    p.shade(21, 19, 16, 12, D, L)
    p.ell(13, 17, 6, 6, O)  # ゴーグル
    p.ell(13, 17, 5, 5, "#c8c8d8")
    p.ell(13, 17, 3.6, 3.6, "#3a6ad8")
    p.ell(13, 18, 3.6, 2, "#1e3a8a", only=True)
    p.rect(11, 15, 12, 15, "#ffffff")
    p.rect(19, 16, 36, 17, "#2a2a38")  # ゴーグルの ベルト
    p.outline()
    return p


def jetkara():  # ジェットカラ: サングラスの カタツムリ、カラは ジェットエンジン
    p = Pic(46, 34)
    B, BD = "#c8e85a", "#8aa82a"
    M, MD, ML = "#a8a8b8", "#6a6a7a", "#e8e8f0"
    # ジェットの ほのお
    p.poly([(34, 8), (45, 2), (43, 7), (46, 10), (40, 16), (34, 16)], "#ff8a2a")
    p.poly([(34, 10), (42, 6), (41, 11), (35, 14)], "#ffd23a")
    p.poly([(6, 6), (12, 6), (14, 28), (34, 29), (35, 33), (3, 33)], B)
    p.ell(9, 7, 4, 5, B)
    p.rect(4, 31, 35, 33, BD)
    p.ell(21, 18, 11, 10, M)  # エンジンの カラ
    p.shade(21, 18, 11, 10, MD, ML)
    p.ell(19, 18, 6, 6, "#4a4a5a")
    p.ring(19, 18, 6, 6, "#2a2a38", 1)
    for a in range(0, 360, 60):
        p.line(19, 18, 19 + math.cos(math.radians(a)) * 5, 18 + math.sin(math.radians(a)) * 5, "#8a8a9a")
    p.ell(19, 18, 1.5, 1.5, "#ffd23a")
    p.poly([(28, 10), (35, 8), (35, 16), (29, 17)], MD)  # うしろの つつ
    p.rect(4, 5, 14, 8, O)  # サングラス
    p.rect(5, 6, 8, 7, "#3a6ad8"); p.rect(10, 6, 13, 7, "#3a6ad8")
    p.px(5, 6, "#9ad8ff"); p.px(10, 6, "#9ad8ff")
    p.rect(6, 11, 9, 11, O)  # 口
    p.outline()
    return p


def tanker():  # タンカー: クレイン軍の せんしゃ。ほうしんの 先が 目
    p = Pic(54, 38)
    G, GD, GL = "#6a7a4a", "#3e4a2a", "#9aa870"
    p.ell(30, 9, 9, 7, G)  # ドーム
    p.shade(30, 9, 9, 7, GD, GL)
    p.poly([(20, 12), (40, 12), (44, 22), (18, 22)], G)  # ほうとう
    p.rect(18, 20, 44, 22, GD)
    p.rect(8, 14, 22, 16, GD)  # ほうしん
    p.ell(6, 15, 5, 6, G)  # 先の 目
    p.ell(6, 15, 3.5, 4.5, "#ffffff")
    p.rect(5, 13, 6, 17, O)
    p.ell(25, 16, 2, 2, "#ffd23a")
    p.poly([(4, 22), (50, 22), (52, 28), (2, 28)], G)  # 車体
    p.rect(3, 26, 51, 28, GD)
    p.ell(34, 25, 3, 2.5, "#ffffff")  # K の マーク
    p.line(33, 23, 33, 27, O)
    p.line(34, 25, 36, 23, O); p.line(34, 25, 36, 27, O)
    for x in (39, 41, 43):
        p.rect(x, 24, x, 25, GL)
    p.rect(3, 29, 51, 36, "#4a4a5a")  # キャタピラ
    p.rect(3, 29, 51, 29, "#2a2a38")
    for wx in range(8, 50, 7):
        p.ell(wx, 32.5, 3, 3, "#8a8a9a")
        p.px(wx - 0.5, 32, "#2a2a38")
    p.outline()
    return p


def takibee():  # タキビー: あたまで たきびが もえている
    p = Pic(34, 40)
    B, D, L = "#ff8a4a", "#c84a1a", "#ffc08a"
    p.poly([(5, 13), (8, 3), (11, 9), (14, 1), (17, 8), (20, 2), (23, 9), (26, 3), (29, 13)], "#ff5a1a")  # ほのお
    p.poly([(9, 13), (11, 7), (14, 11), (17, 5), (20, 11), (23, 7), (25, 13)], "#ffd23a")
    p.poly([(13, 13), (17, 9), (21, 13)], "#fff6c0")
    p.rect(5, 12, 29, 17, "#8a5428")  # まき の わっか
    p.rect(5, 15, 29, 15, "#5a3418")
    p.ell(6, 14.5, 1.5, 1.5, "#c8c8d8"); p.ell(28, 14.5, 1.5, 1.5, "#c8c8d8")
    p.ell(9, 35, 6, 3.5, D)  # 足
    p.ell(25, 35, 6, 3.5, D)
    p.ell(17, 25, 12, 10, B)
    p.shade(17, 25, 12, 10, D, L)
    for ex in (13, 21):  # 目
        p.ell(ex, 23, 3, 4.5, O)
        p.ell(ex, 23, 2, 3.5, "#ffffff")
        p.rect(ex, 23, ex, 25, O)
    p.ell(17, 30, 1.2, 1.2, O)
    p.outline()
    return p


def ohana():  # オハナーちゃん & カビーン: 顔の ある 花と、目の ある うえきばち
    p = Pic(36, 48)
    for a in range(0, 360, 30):  # 花びら
        r = math.radians(a)
        p.ell(18 + math.cos(r) * 7, 10 + math.sin(r) * 7, 3, 3, "#ffffff")
    p.ell(18, 10, 5, 5, "#ffd23a")
    p.px(16, 9, O); p.px(20, 9, O)  # 顔
    p.line(16, 12, 18, 13, O); p.line(18, 13, 20, 12, O)
    p.rect(17, 17, 18, 27, "#3aa85a")  # くき
    p.poly([(17, 25), (6, 21), (10, 27)], "#3aa85a")  # は
    p.poly([(18, 25), (30, 21), (26, 27)], "#3aa85a")
    p.rect(5, 26, 31, 29, "#e86a3a")  # はちの ふち
    p.poly([(7, 29), (29, 29), (26, 42), (10, 42)], "#d8582a")
    p.poly([(22, 29), (29, 29), (26, 42), (21, 42)], "#a83a1a")
    for ex in (14, 21):  # 目
        p.ell(ex, 34, 3, 4, O)
        p.ell(ex, 34, 2.2, 3.2, "#ffffff")
        p.rect(ex, 34, ex, 36, O)
    p.ell(12, 45, 3.5, 2, "#a83a1a")  # 足
    p.ell(24, 45, 3.5, 2, "#a83a1a")
    p.outline()
    return p


def metalpopo():  # メタルポポ: ねじの ポポ。目は ねらいの まと、うでは ドリル
    p = Pic(38, 40)
    M, MD, ML = "#a8b0c0", "#5a6070", "#e8f0ff"
    for sx in (11, 25):  # しょっかく
        p.rect(sx - 1, 4, sx + 1, 10, M)
        p.ell(sx, 4, 3, 2.5, M)
    p.ell(12, 33, 5, 4, M)  # くつの 足
    p.rect(9, 27, 13, 31, M)
    p.rect(16, 27, 19, 36, M)  # まん中の 足
    p.ell(17.5, 36, 2, 2, M)
    p.poly([(23, 27), (31, 27), (29, 33), (27, 38), (25, 33)], "#ffd23a")  # ドリル
    for y in (29, 31, 33):
        p.line(24, y, 30, y - 1, "#c89a20")
    p.ell(18, 17, 12, 11, M)
    p.shade(18, 17, 12, 11, MD, ML)
    for x in range(8, 29, 3):  # ねじ
        if p.get(x, 24) not in (None, O):
            p.px(x, 24, MD)
    p.line(18, 6, 18, 9, MD)
    p.ell(18, 15, 6, 6, O)  # まとの 目
    p.ell(18, 15, 5, 5, "#e8f0ff")
    p.ring(18, 15, 3.5, 3.5, "#3a3a4a", 1)
    p.line(18, 10, 18, 20, "#3a3a4a"); p.line(13, 15, 23, 15, "#3a3a4a")
    p.ell(18, 15, 1.3, 1.3, "#ff3a3a")
    p.rect(17, 22, 19, 22, O); p.px(18, 23, "#ff7a9a")
    p.outline()
    return p


def saboru():  # サボール: トゲの はえた サボテンの おばけ
    p = Pic(34, 34)
    G, GD, GL = "#5ac85a", "#2a8a3a", "#a8f08a"
    body = [(8, 30), (6, 18), (9, 9), (15, 4), (22, 5), (26, 12), (27, 22), (31, 28), (29, 31)]
    for i in range(len(body) - 1):
        x0, y0 = body[i]; x1, y1 = body[i + 1]
        for t in (0.3, 0.75):
            mx, my = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            nx, ny = (y1 - y0), -(x1 - x0)
            if nx * (mx - 17) + ny * (my - 18) < 0:
                nx, ny = -nx, -ny
            spike(p, mx, my, math.degrees(math.atan2(ny, nx)), 4.5, 1.4, "#ffffff")
    p.poly(body, G)
    p.ell(16, 17, 9, 12, G)
    p.shade(16, 17, 9, 12, GD, GL)
    p.ell(13, 14, 2.5, 4, "#3a6ad8")  # 目
    p.ell(19, 14, 2.5, 4, "#3aa8c8")
    p.px(12, 12, "#ffffff"); p.px(18, 12, "#ffffff")
    p.ell(16, 21, 1.8, 1.8, "#3a6ad8")
    p.outline()
    return p


CHARS = [
    ("cookie", "クッキー", cookie), ("togeking", "トゲキング", togeking), ("gumicat", "グミウィール キャタピラー", gumicat),
    ("pata2", "パタ (×2)", pata2), ("meteo2", "キングメテオ2", meteo2), ("dj", "DJ", dj),
    ("zerotwo", "ゼロツー", zerotwo), ("giramid", "ギラミッド", giramid), ("karatree", "カラッツリー", karatree),
    ("hovertoge", "ホバートゲ", hovertoge), ("jetkara", "ジェットカラ", jetkara), ("tanker", "タンカー", tanker),
    ("takibee", "タキビー", takibee), ("ohana", "オハナーちゃん & カビーン", ohana), ("metalpopo", "メタルポポ", metalpopo),
    ("saboru", "サボール", saboru),
]

KEYS = "123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"


def to_js(name, p):
    pal = []
    for row in p.p:
        for c in row:
            if c is not None and c not in pal:
                pal.append(c)
    assert len(pal) <= len(KEYS), name
    rows = ["".join("." if c is None else KEYS[pal.index(c)] for c in row) for row in p.p]
    body = ",\n".join('        "%s"' % r for r in rows)
    return '    %s: {\n      pal: [%s],\n      frames: [\n      [\n%s,\n      ],\n      ],\n    },' % (
        name, ", ".join('"%s"' % c for c in pal), body)


def main():
    pics = [(k, jp, f()) for k, jp, f in CHARS]
    js = ["// 湊が 12/20 の夜に かいた キャラの ドット絵 (tools/make_chars3.py で 自動で 作る。手で 直さない)",
          "// PopoChars (js/chars2.js) に たす。使い方は chars2 と おなじ: PopoChars.img(\"cookie\", 0)",
          "(() => {", '  "use strict";', "  const DATA = {"]
    js += [to_js(k, p) for k, jp, p in pics]
    js += ["  };", "  if (window.PopoChars) window.PopoChars.add(DATA);", "})();", ""]
    with open(os.path.join(ROOT, "js", "chars3.js"), "w") as f:
        f.write("\n".join(js))
    # 一覧の 画像
    S, CW, CH, COLS = 5, 300, 300, 4
    rows = (len(pics) + COLS - 1) // COLS
    sheet = Image.new("RGB", (CW * COLS, CH * rows + 60), "#2a2440")
    d = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", 22)
    big = ImageFont.truetype("/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", 30)
    d.text((16, 14), "SUPER POPO LAND II  湊の 新キャラ 16人", fill="#ffd23a", font=big)
    for i, (k, jp, p) in enumerate(pics):
        im = Image.new("RGBA", (p.w, p.h), (0, 0, 0, 0))
        for y in range(p.h):
            for x in range(p.w):
                c = p.p[y][x]
                if c:
                    im.putpixel((x, y), tuple(int(c[j:j + 2], 16) for j in (1, 3, 5)) + (255,))
        im = im.resize((p.w * S, p.h * S), Image.NEAREST)
        cx, cy = (i % COLS) * CW, (i // COLS) * CH + 60
        sheet.paste(im, (cx + (CW - im.width) // 2, cy + 20 + (240 - im.height) // 2), im)
        tw = d.textlength(jp, font=font)
        d.text((cx + (CW - tw) / 2, cy + 266), jp, fill="#ffffff", font=font)
    sheet.save(os.path.join(ROOT, "assets", "chars3_preview.png"))


if __name__ == "__main__":
    main()
