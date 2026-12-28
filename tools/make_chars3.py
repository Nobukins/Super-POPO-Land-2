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


def load_art_rows(name, nth=0):
    # js/art.js の 絵 (文字の ならび) を とりだす。nth = 何番目の ものか (0: ふつうの 敵、1: 宇宙版)
    import re
    src = open(os.path.join(ROOT, "js", "art.js")).read()
    blocks = re.findall(r"\b" + name + r": \[\n(.*?)\n\s*\],", src, re.S)
    return re.findall(r'"([^"]*)"', blocks[nth])


def load_popo(frame="idle"):
    import json
    src = open(os.path.join(ROOT, "js", "sprites.js")).read()
    d = json.loads(src[src.index("{"):src.rindex("}") + 1])
    return d["frames"][frame], d["palette"]


def stamp(p, rows, pal, scale=1, ox=0, oy=0):
    # 文字の 絵を Pic に はる (pal: 文字 → 色、None は とうめい)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            c = pal.get(ch)
            if ch == "." or c is None:
                continue
            for yy in range(scale):
                for xx in range(scale):
                    p.px(ox + x * scale + xx, oy + y * scale + yy, c)


def crown(p, ox, oy):  # キングメテオと おなじ 王かん (28x14)
    p.rect(ox + 2, oy + 6, ox + 25, oy + 13, O)
    p.rect(ox + 3, oy + 7, ox + 24, oy + 12, "#ffd23a")
    for x in (2, 12, 22):
        p.rect(ox + x, oy, ox + x + 3, oy + 6, O)
        p.rect(ox + x + 1, oy + 1, ox + x + 2, oy + 6, "#ffd23a")
    p.rect(ox + 6, oy + 9, ox + 8, oy + 10, "#ff4a6a"); p.rect(ox + 13, oy + 9, ox + 15, oy + 10, "#6af0ff"); p.rect(ox + 20, oy + 9, ox + 22, oy + 10, "#9aff6a")
    p.rect(ox + 3, oy + 7, ox + 24, oy + 7, "#fff2b0")


TOGE_PAL = {"1": O, "2": "#e8403a", "3": "#f4f4f4", "4": "#ffffff", "5": O, "6": "#ffb040"}


def spike(p, bx, by, ang, ln, wd, c):
    # ねもと (bx,by) から ang の むきに のびる トゲ
    a = math.radians(ang)
    tx, ty = bx + math.cos(a) * ln, by + math.sin(a) * ln
    nx, ny = -math.sin(a) * wd, math.cos(a) * wd
    p.poly([(bx + nx, by + ny), (tx, ty), (bx - nx, by - ny)], c)


# ------------------------------------------------------------------ 1 人ずつ
def cookie():  # クッキー: クリスマスの ジンジャークッキーの ポポ (1 つ目、うでと たこ足)
    p = Pic(34, 34)
    B, D, L = "#c8823a", "#8a5020", "#e8a860"
    W = "#ffffff"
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
        p.line(lx, 27, lx, 31, D)
    # しろい アイシング (ぎざぎざの 線)
    for x in (2, 3, 4, 5, 6):
        p.px(x, 24 + (x % 2), W)
    for x in (28, 29, 30, 31, 32):
        p.px(x, 24 + (x % 2), W)
    for lx in (10, 14.5, 19.5, 24):
        p.px(lx - 1, 30, W); p.px(lx, 29, W); p.px(lx + 1, 30, W)
    for sx in (9, 25):
        p.px(sx - 1, 2, W); p.px(sx, 2, W); p.px(sx + 1, 2, W)
    p.ell(17, 13, 6.5, 6.5, W)  # 目 (まわりも アイシング)
    p.ell(17, 13, 5.2, 5.2, O)
    p.ell(17, 13, 4.3, 4.3, "#ffffff")
    p.rect(16, 12, 18, 14, "#3a2010")
    p.px(16, 12, "#ffffff")
    p.rect(14, 21, 20, 21, W)  # にっこり アイシング
    p.px(13, 20, W); p.px(21, 20, W)
    for bx, c in ((13, "#e83a3a"), (21, "#3aa85a")):  # キャンディの ボタン
        p.ell(bx, 24, 1.6, 1.6, c)
    p.ell(17, 25, 1.6, 1.6, "#ffd23a")
    p.outline()
    return p


def togeking():  # トゲキング: 青い トゲに 王かんを かぶせた ボス (トゲの 3 ばい)
    p = Pic(48, 56)
    pal = dict(TOGE_PAL, **{"2": "#3a6ad8", "6": "#ffd23a"})
    stamp(p, load_art_rows("togeA"), pal, 3, 0, 8)
    crown(p, 11, 0)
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
    # まるっこい さんかくの キャタピラ (さんかくを ふくらませた 形)
    C = [(31, 23), (25, 31), (37, 31)]

    def dist_tri(x, y):
        if inside(x, y, C):
            return 0
        best = 99
        for i in range(3):
            (x1, y1), (x2, y2) = C[i], C[(i + 1) % 3]
            dx, dy = x2 - x1, y2 - y1
            t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
            best = min(best, math.hypot(x - x1 - t * dx, y - y1 - t * dy))
        return best
    for y in range(p.h):
        for x in range(p.w):
            d = dist_tri(x + 0.5, y + 0.5)
            if d <= 6.5:
                p.p[y][x] = "#4a4a5a" if d > 4.8 else "#8a8a9a" if d > 1.2 else "#c8c8d8"
            if 5.2 < d <= 6.5 and (x + y) % 3 == 0:
                p.p[y][x] = "#2a2a38"  # キャタピラの みぞ
    for wx, wy in C:
        p.ell(wx, wy, 2.4, 2.4, "#2a2a38")
        p.px(wx - 0.5, wy - 0.5, "#e8e8f0")
    p.outline()
    return p


def pata2():  # パタ (メス): ピンクの まるい 体に しろい つばさ
    p = Pic(42, 28)
    B, D, L = "#ff9ac8", "#e0609a", "#ffd0e8"
    W, WD = "#ffffff", "#e8d0e0"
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


METEO_PAL = {"1": O, "2": "#8a4a3a", "3": "#c87a4a", "4": "#5a2a22", "5": "#ffffff", "6": "#ff8a2a", "7": "#ffe85a", "8": "#f4f4f4"}


def meteo2(frame=0):  # キングメテオ2: もとの キングメテオの ほのおの しっぽを 青く (3 ばい + 王かん)
    p = Pic(48, 54)
    pal = dict(METEO_PAL, **{"6": "#3a7aff", "7": "#a8e0ff"})
    rows = load_art_rows("togeA", 1)
    if frame:  # 2 コマ目: ほのおが ゆらぐ
        rows = [r.translate(str.maketrans("67", "76")) for r in rows]
    stamp(p, rows, pal, 3, 0, 6)
    crown(p, 7, 0)
    return p


def dj(f=0):  # DJ: 銀の ボイラーが 体の きかんしゃ。まよこ (左むき)。ボイラーの 前が 黒い 顔。f = 車りんの まわりぐあい (0〜7)
    p = Pic(56, 46)
    R, RD, RL = "#e83a2a", "#a8201a", "#ff7a5a"
    K, KL = "#2a2a34", "#4a4a5a"
    S, SD, SL, SM = "#c8ccd8", "#7a7e8a", "#ffffff", "#a4a8b6"
    W, G, GD = "#ffffff", "#f0c840", "#b08820"
    a0 = f * math.pi / 4
    # うしろの バンパー と 車体の 下
    p.rect(50, 24, 54, 32, K)
    p.rect(14, 30, 49, 38, K)
    # はいじょき (前の 黒い さく)
    p.poly([(1, 44), (3, 40), (10, 31), (17, 31), (17, 44)], K)
    for x in (5, 8, 11, 14):
        p.line(x + 2, 34 if x > 7 else 38, x, 42, KL)
    p.rect(2, 43, 15, 43, RD)
    # 銀の ボイラー (よこむきの つつ)
    p.rect(13, 10, 37, 28, S)
    p.rect(13, 12, 37, 13, SL)
    p.rect(13, 22, 37, 25, SM)
    p.rect(13, 26, 37, 28, SD)
    for x in (22, 30):  # 赤い 帯
        p.rect(x, 10, x + 2, 28, R)
        p.rect(x + 2, 14, x + 2, 28, RD)
        p.rect(x, 11, x, 14, RL)
    # えんとつ と 金の ドーム
    p.rect(15, 3, 20, 10, R)
    p.rect(16, 3, 16, 9, RL)
    p.rect(20, 3, 20, 10, RD)
    p.rect(14, 1, 21, 3, RD)
    p.ell(27.5, 9.5, 3.5, 3, G)
    p.rect(24, 9, 30, 9, GD)
    p.rect(25, 10, 29, 11, S)
    p.rect(25, 12, 29, 13, SL)
    p.px(26, 7, "#fff4b0")
    # うんてんしつ (やねは うしろへ ピンと はねる)
    p.rect(37, 7, 50, 30, R)
    p.rect(37, 7, 37, 30, RL)
    p.rect(49, 9, 50, 30, RD)
    p.rect(40, 10, 47, 18, O)
    p.rect(41, 11, 46, 17, K)
    p.line(42, 15, 45, 12, KL)
    p.line(42, 16, 46, 12, "#7a7e8a")
    p.poly([(34, 7), (36, 4), (48, 4), (54, 1), (55, 2), (52, 8), (34, 8)], R)
    p.rect(35, 7, 51, 7, RD)
    p.rect(37, 4, 46, 4, RL)
    # 赤い 台 と しろい ぎざぎざ
    p.rect(11, 28, 50, 32, R)
    p.rect(11, 28, 50, 28, RD)
    for x in range(13, 50):
        p.px(x, 31 if x % 4 < 2 else 30, W)
    # 黒い 顔 (ボイラーの 前。まよこなので 目は 1つ)
    p.ell(13, 19, 10.5, 10, RD)
    p.ell(12.5, 19, 9, 8.6, K)
    # 顔より うしろは ボイラーに もどす
    for y in range(8, 30):
        for x in range(16, 25):
            c = p.get(x, y)
            if c in (K, RD) and x < 22 and 11 <= y <= 27:
                p.px(x, y, SL if y in (12, 13) else SM if 22 <= y <= 25 else SD if y > 25 else S)
    p.rect(14, 9, 15, 28, R)  # 顔の ふちの わっか
    p.rect(15, 9, 15, 28, RD)
    p.poly([(5, 17.5), (12.5, 13.5), (12.5, 21), (5, 21)], W)  # おこった 目
    p.rect(6, 18, 8, 20, "#ff3a3a")
    p.px(6, 18, "#ffb0a0")
    p.line(5, 24, 12, 24, KL)  # 口
    p.px(12, 23, KL)
    # 車りん (まんまる) と つなぐ ぼう
    wheels = ((23, 38.5), (42, 38.5))
    for cx, cy in wheels:
        p.ell(cx, cy, 7.2, 7.2, O)
        p.ell(cx, cy, 6.4, 6.4, K)
        p.ring(cx, cy, 5.3, 5.3, "#ff3a3a", 1.1)
        for k in range(4):
            a = a0 + k * math.pi / 2 + math.pi / 4
            p.line(cx - 0.5, cy - 0.5, cx - 0.5 + math.cos(a) * 3.4, cy - 0.5 + math.sin(a) * 3.4, KL)
        p.ell(cx, cy, 1.3, 1.3, S)
    ox, oy = math.cos(a0) * 3, math.sin(a0) * 3
    y = int(round(38 + oy))
    x0, x1 = int(round(22.5 + ox)), int(round(41.5 + ox))
    p.rect(x0 - 1, y - 1, x1 + 1, y + 1, O)
    p.rect(x0, y, x1, y, S)
    p.px(x0, y, G)
    p.px(x1, y, G)
    p.outline()
    return p


def zerotwo():  # ゼロツー: 02 の 体、うしろに ロケット
    p = Pic(40, 34)
    B, D, L = "#5a6ad8", "#36409a", "#9aa8ff"
    p.poly([(30, 14), (38, 6), (38, 26), (30, 20)], "#8a8a9a")  # ロケット
    p.rect(35, 9, 36, 23, "#5a5a6a")
    p.rect(28, 13, 31, 21, "#4a4a5a")
    for fx in (11, 18):  # 足 (黄色)
        p.rect(fx, 25, fx + 2, 29, "#ffd23a")
        p.ell(fx - 1, 31, 4, 2, "#e8a820")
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


KARA_PAL = {"1": O, "2": "#f0902a", "3": "#a85010", "4": "#ffe08a", "5": "#ffffff", "6": O}


def karatree():  # カラツリー: カラの カラが クリスマスツリー。サンタぼうしを かぶっている (カラの 2 ばい)
    p = Pic(36, 40)
    ox, oy = 0, 8
    pal = dict(KARA_PAL, **{"2": "#3aa85a", "3": "#1e6a3a"})
    stamp(p, load_art_rows("karaA"), pal, 2, ox, oy)
    # 金の かざり ひもと かざり玉
    for x in range(14, 30):
        y = oy + 13 + (x - 14) * 0.45
        if p.get(x, int(y)) in ("#3aa85a",):
            p.px(x, y, "#ffd23a")
    for bx, by, c in ((17, 17, "#ff5a6a"), (26, 15, "#5ac8ff"), (21, 25, "#ffd23a"), (27, 23, "#ff5a6a")):
        p.rect(bx + ox, by + oy - 4, bx + ox + 1, by + oy - 3, c)
    # カラの てっぺんに 星
    sx, sy = 23, oy + 4
    p.poly([(sx, sy - 6), (sx + 2, sy - 2), (sx + 6, sy - 2), (sx + 3, sy + 1), (sx + 4, sy + 5), (sx, sy + 2), (sx - 4, sy + 5), (sx - 3, sy + 1), (sx - 6, sy - 2), (sx - 2, sy - 2)], "#ffd23a")
    # サンタぼうし (あたまの 上)
    p.poly([(1, oy + 13), (7, oy + 1), (12, oy + 13)], "#e83a3a")
    p.rect(1, oy + 11, 12, oy + 13, "#ffffff")
    p.ell(7, oy + 1, 1.6, 1.6, "#ffffff")
    p.outline()
    return p


def jetkara():  # ジェットカラ: カラの カラが ジェットエンジン。サングラスを かけている (カラの 2 ばい)
    p = Pic(44, 34)
    ox, oy = 0, 2
    # うしろの ほのお
    p.poly([(28, oy + 12), (42, oy + 8), (39, oy + 13), (43, oy + 16), (37, oy + 20), (28, oy + 20)], "#ff8a2a")
    p.poly([(28, oy + 14), (38, oy + 12), (36, oy + 16), (28, oy + 18)], "#ffd23a")
    pal = dict(KARA_PAL, **{"2": "#b8b8c8", "3": "#5a5a6a"})
    stamp(p, load_art_rows("karaA"), pal, 2, ox, oy)
    # エンジンの すいこみ口 (カラの 中)
    p.ell(ox + 21, oy + 15, 4.5, 4.5, "#3a3a4a")
    for a in range(0, 360, 60):
        p.line(ox + 21, oy + 15, ox + 21 + math.cos(math.radians(a)) * 3.6, oy + 15 + math.sin(math.radians(a)) * 3.6, "#8a8a9a")
    p.px(ox + 21, oy + 15, "#ffd23a")
    p.rect(ox + 28, oy + 10, ox + 30, oy + 20, "#7a7a8a")  # うしろの つつ
    # サングラス (目の ところ)
    p.rect(1, oy + 14, 9, oy + 17, O)
    p.rect(2, oy + 15, 4, oy + 16, "#3a6ad8"); p.rect(6, oy + 15, 8, oy + 16, "#3a6ad8")
    p.px(2, oy + 15, "#9ad8ff"); p.px(6, oy + 15, "#9ad8ff")
    p.outline()
    return p


def hovertoge():  # ホバートゲ: むらさきの トゲ。足の かわりに 小さい ロケット (トゲの 2 ばい)
    p = Pic(32, 34)
    rows = [r for r in load_art_rows("togeA")]
    rows = rows[:12] + ["." * 16] * 4  # 足を とる
    stamp(p, rows, dict(TOGE_PAL, **{"2": "#8a4ac8"}), 2, 0, 0)
    for jx in (9, 21):  # 小さい ロケット
        p.rect(jx - 2, 24, jx + 1, 26, "#a8a8b8")
        p.rect(jx - 1, 24, jx, 26, "#e8e8f0")
        p.rect(jx - 1, 27, jx, 28, "#ffd23a")
        p.px(jx - 1, 29, "#ff8a2a"); p.px(jx, 30, "#ff8a2a")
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


def metalpopo():  # メタルポポ: ポポの 絵を 金ぞくに。目は ねらいの まと、右足は ドリル
    p = Pic(36, 36)
    rows, pal = load_popo("idle")
    M, MD, ML = "#b8c0d0", "#7a8294", "#f0f6ff"
    mp = {"0": M, "1": O, "2": "#9098a8", "3": "#ffffff", "4": "#c8d0e0", "5": "#ff5a6a"}
    rows = [r[:21] + "." * 11 if y >= 25 else r for y, r in enumerate(rows)]  # 右の 足は ドリルに する
    stamp(p, rows, mp, 1, 0, 2)
    # まとの 目 (もとの 目の ところ)
    for y in range(11, 20):
        for x in range(12, 23):
            if p.get(x, y) in ("#ffffff", O) and ((x - 17) ** 2 + (y - 15) ** 2) < 22:
                p.px(x, y, "#ffffff")
    p.ring(17.5, 15.5, 4, 4, "#3a3a4a", 1)
    p.line(17, 11, 17, 19, "#3a3a4a"); p.line(13, 15, 21, 15, "#3a3a4a")
    p.rect(17, 15, 17, 15, "#ff3a3a")
    # ねじ (ぽつぽつ) と つなぎめ
    for x, y in ((9, 13), (9, 17), (25, 13), (25, 17), (12, 23), (16, 24), (20, 23), (16, 8)):
        if p.get(x, y) == M:
            p.px(x, y, MD)
    for y in range(7, 10):
        p.px(16, y, MD)
    for x, y in ((11, 9), (12, 9), (10, 10), (8, 12), (8, 13)):  # ぴかっ
        if p.get(x, y) == M:
            p.px(x, y, ML)
    # ドリル
    p.poly([(21, 27), (29, 27), (27, 32), (25, 36), (23, 32)], "#ffd23a")
    for y in (29, 31, 33):
        p.line(22, y, 28, y - 1, "#c89a20")
    p.rect(21, 26, 29, 27, MD)
    p.outline()
    return p


def saboru():  # サボール: まんまるの ボールの サボテン。ハニワみたいな あなの 目と 口、うでは 上と 下
    p = Pic(40, 38)
    G, GD, GL = "#5ac85a", "#2a8a3a", "#a8f08a"
    H = "#1a2a1a"
    cx, cy, r = 20, 20, 12.5
    # うで (左は 上へ、右は 下へ)
    p.rect(3, 17, 10, 21, G)
    p.ell(5, 12, 2.6, 6, G)
    p.rect(30, 20, 36, 24, G)
    p.ell(34, 28, 2.6, 6, G)
    p.line(5, 8, 5, 19, GD); p.line(34, 24, 34, 33, GD)
    # トゲ (まるい 体の まわりに)
    for k in range(14):
        a = k * 360 / 14 + 8
        if 160 < a < 215 or -10 < a - 360 < 30 or a < 30:
            continue
        spike(p, cx + math.cos(math.radians(a)) * r, cy + math.sin(math.radians(a)) * r, a, 3, 1.1, "#ffffff")
    for x, y, ang in ((2, 9, 180), (36, 31, 0), (4, 20, 90), (35, 20, 270)):
        spike(p, x, y, ang, 3, 1.1, "#ffffff")
    # まるい 体
    p.ell(cx, cy, r, r, G)
    for dx in (-8, 0, 8):  # まるく まがった たての すじ
        for y in range(int(cy - r) + 2, int(cy + r) - 1):
            t = (y - cy) / r
            x = cx + dx * math.sqrt(max(0, 1 - t * t))
            p.px(round(x), y, GD)
    p.shade(cx, cy, r, r, GD, GL)
    # ハニワの あなの 目と 口
    p.ell(15.5, 17, 2, 2.8, H)
    p.ell(24.5, 17, 2, 2.8, H)
    p.ell(20, 26, 2.6, 2, H)
    p.outline()
    return p


CHARS = [
    ("cookie", "クッキー", cookie), ("togeking", "トゲキング", togeking), ("gumicat", "グミウィール キャタピラー", gumicat),
    ("pata2", "パタ (メス)", pata2), ("meteo2", "キングメテオ2", meteo2), ("dj", "DJ", dj),
    ("zerotwo", "ゼロツー", zerotwo), ("giramid", "ギラミッド", giramid), ("karatree", "カラツリー", karatree),
    ("hovertoge", "ホバートゲ", hovertoge), ("jetkara", "ジェットカラ", jetkara), ("tanker", "タンカー", tanker),
    ("takibee", "タキビー", takibee), ("ohana", "オハナーちゃん & カビーン", ohana), ("metalpopo", "メタルポポ", metalpopo),
    ("saboru", "サボール", saboru),
]

KEYS = "123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"


def to_js(name, *pics):  # 2 まい目からは アニメの コマ
    pal = []
    for p in pics:
        for row in p.p:
            for c in row:
                if c is not None and c not in pal:
                    pal.append(c)
    assert len(pal) <= len(KEYS), name
    body = ""
    for p in pics:
        rows = ["".join("." if c is None else KEYS[pal.index(c)] for c in row) for row in p.p]
        body += "      [\n" + "".join('        "%s",\n' % r for r in rows) + "      ],\n"
    return '    %s: {\n      pal: [%s],\n      frames: [\n%s      ],\n    },' % (
        name, ", ".join('"%s"' % c for c in pal), body)


def main():
    pics = [(k, jp, f()) for k, jp, f in CHARS]
    js = ["// 湊が 12/20 の夜に かいた キャラの ドット絵 (tools/make_chars3.py で 自動で 作る。手で 直さない)",
          "// PopoChars (js/chars2.js) に たす。使い方は chars2 と おなじ: PopoChars.img(\"cookie\", 0)",
          "(() => {", '  "use strict";', "  const DATA = {"]
    js += [to_js(k, *([dj(f) for f in range(8)] if k == "dj" else [p])) for k, jp, p in pics]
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
