#!/usr/bin/env python3
"""Builds the English picture guide of Zinax Stock.

  python3 build.py PICTURES_DIR FONT_DIR OUT.pdf

PICTURES_DIR holds what GuidePicturesTest draws (name.png + name.json with the place of every text and button);
FONT_DIR holds Roboto-Regular/Medium/Bold.ttf. The text of the guide is in content.py.
"""
import io, json, sys
from PIL import Image, ImageDraw, ImageFilter
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

PICS, FONTS, OUT = sys.argv[1:4]
for f in ("Regular", "Medium", "Bold"):
    pdfmetrics.registerFont(TTFont("R-" + f, f"{FONTS}/Roboto-{f}.ttf"))
pdfmetrics.registerFontFamily("R-Regular", normal="R-Regular", bold="R-Bold", italic="R-Regular", boldItalic="R-Bold")

W, H = A4
GREEN, DARK, SOFT, LINE = HexColor("#0B8F55"), HexColor("#073D30"), HexColor("#F1F8F4"), HexColor("#CFE5DA")
GREY, MARK = HexColor("#4B5B63"), HexColor("#D9145B")
ML, MR, TOP, BOTTOM = 16 * mm, 16 * mm, H - 30 * mm, 17 * mm


PROBLEMS = []


def problem(text):
    """Collected, so one run shows everything that no longer fits the pictures."""
    if text not in PROBLEMS: PROBLEMS.append(text)
    return (10, 10, 60, 60)


def style(size, color=DARK, font="R-Regular", lead=1.36, **k):
    return ParagraphStyle("s", fontName=font, fontSize=size, leading=size * lead, textColor=color, **k)


BODY, INTRO = style(10.2, HexColor("#22313A")), style(10.8, GREY)
H1, H2 = style(19, DARK, "R-Bold", 1.2), style(13, DARK, "R-Bold", 1.2)
NOTE = style(9.6, HexColor("#3A4A42"))


def para(c, text, st, x, top, w):
    p = Paragraph(text, st)
    _, h = p.wrap(w, 9999)
    p.drawOn(c, x, top - h)
    return top - h


def height(text, st, w):
    return Paragraph(text, st).wrap(w, 9999)[1]


# ---- Pictures ---------------------------------------------------------------------------------------------------

class Shot:
    """One screen, cut to what it shows, with the place of its buttons."""

    def __init__(self, name, until=None):
        self.name = name
        self.im = Image.open(f"{PICS}/{name}.png").convert("RGB")
        try:
            self.nodes = json.load(open(f"{PICS}/{name}.json"))["nodes"]
        except FileNotFoundError:
            self.nodes = []
        self.top_layer = max([n["layer"] for n in self.nodes], default=0)
        w, h = self.im.size
        self.y0, self.y1 = 0, h
        if name == "camera":
            self.camera()
        if self.top_layer:
            ns = [n for n in self.nodes if n["layer"] == self.top_layer]
            a, b = min(n["y"] for n in ns), max(n["y"] + n["h"] for n in ns)
            self.y0, self.y1 = max(0, int(a) - 120), min(h, int(b) + 110)
        else:
            px, bg = self.im.load(), self.im.getpixel((6, h - 4))
            y = h - 1
            while y > 200 and all(sum(abs(p - q) for p, q in zip(px[x, y], bg)) < 14 for x in range(0, w, 4)):
                y -= 1
            self.y1 = min(h, y + 44)
        if until is not None:
            self.y1 = min(self.y1, int(until * h))
        self.im = self.im.crop((0, self.y0, w, self.y1))
        self.w, self.h = self.im.size

    def camera(self):
        """What the phone sees: a label on a roll. There is no camera where the pictures are drawn."""
        x0, y0, x1, y1 = 69, 299, 699, 929  # the green frame
        a = Image.new("RGB", (x1 - x0, y1 - y0), "#B98F63")
        d = ImageDraw.Draw(a)
        for i in range(0, a.width, 46): d.rectangle((i, 0, i + 20, a.height), fill="#B3885B")
        a = a.filter(ImageFilter.GaussianBlur(9))
        lab = Image.open(f"{PICS}/label-roll.png").convert("RGBA").resize((500, 336)).rotate(4, expand=True, resample=Image.BICUBIC)
        a.paste(lab, ((a.width - lab.width) // 2, (a.height - lab.height) // 2), lab)
        mask = Image.new("L", (a.width * 2, a.height * 2), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, mask.width - 1, mask.height - 1), 84, fill=255)
        self.im.paste(a, (x0, y0), mask.resize(a.size))
        ImageDraw.Draw(self.im).rounded_rectangle((x0, y0, x1, y1), 42, outline="#075C48", width=15)
        self.nodes = [n for n in self.nodes if "Could not open" not in n["t"]]

    def find(self, q):
        """The box of a text or button. `text#2` is the second one; a tuple is the box around several."""
        if isinstance(q, tuple) and isinstance(q[0], str):
            bs = [self.find(x) for x in q]
            return (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))
        if isinstance(q, tuple):
            return (q[0], q[1] - self.y0, q[2], q[3] - self.y0)
        if q.endswith(">"):  # a line with a switch at its right end
            b = self.find(q[:-1])
            return (b[0], b[1] - 8, self.w - 34, b[3] + 8)
        plain = q.startswith("=")  # only the text, not the button it stands on
        q = q.lstrip("=")
        nth, many = 1, "#" in q
        if "#" in q: q, k = q.rsplit("#", 1); nth = int(k)
        def rank(n):
            t = n["t"]
            kind = 0 if t == q else 1 if t.startswith(q) else 2 if q in t else 9
            return (kind, 0 if n["click"] else 1, n["w"] * n["h"])
        ns = sorted((n for n in self.nodes if n["layer"] == self.top_layer and q in n["t"]), key=rank)
        if not ns: return problem(f"{self.name}: \"{q}\" is not on the picture")
        best = rank(ns[0])
        # A counted text is taken wherever it stands, on a button or not.
        ns = [n for n in ns if (rank(n)[0] == best[0] and not n["merged"] if many else rank(n)[:2] == best[:2])]
        uniq = sorted({(n["x"], n["y"], n["x"] + n["w"], n["y"] + n["h"]) for n in ns}, key=lambda b: (b[1], b[0]))
        if nth > len(uniq): return problem(f"{self.name}: only {len(uniq)} times \"{q}\"")
        x0, y0, x1, y1 = uniq[nth - 1]
        if not plain:
            around = [n for n in self.nodes if n["layer"] == self.top_layer and n["click"] and n["h"] <= 250
                      and n["x"] <= x0 + 9 and n["y"] <= y0 + 16 and n["x"] + n["w"] >= x1 - 9 and n["y"] + n["h"] >= y1 - 9]
            if around:
                n = min(around, key=lambda n: n["w"] * n["h"])
                x0, y0, x1, y1 = min(x0, n["x"]), min(y0, n["y"]), max(x1, n["x"] + n["w"]), max(y1, n["y"] + n["h"])
        return (x0, y0 - self.y0, x1, y1 - self.y0)

    def blocked(self, b, side):
        """Whether a line from the edge of the phone to the box runs over other text."""
        y = (b[1] + b[3]) / 2 + self.y0
        x0, x1 = (0, b[0]) if side == "L" else (b[2], self.w)
        for n in self.nodes:
            if n["layer"] != self.top_layer or n["merged"]: continue
            if n["x"] < x1 - 2 and n["x"] + n["w"] > x0 + 2 and n["y"] - 3 < y < n["y"] + n["h"] + 3: return True
        return False


GUTTER = 8.5 * mm


def badge(c, x, y, n, r=2.55 * mm):
    c.setFillColor(MARK); c.setStrokeColor(white); c.setLineWidth(.8)
    c.circle(x, y, r, stroke=1, fill=1)
    c.setFillColor(white); c.setFont("R-Bold", 8.6)
    c.drawCentredString(x, y - 3, str(n))


def draw_shot(c, shot, marks, x, top, w, first=1):
    """Draws the phone at x with the pointers of its marks in the gutters; returns its bottom."""
    k = w / shot.w
    h = shot.h * k
    y = top - h
    buf = io.BytesIO()
    shot.im.save(buf, "JPEG", quality=86, subsampling=0)
    buf.seek(0)
    c.saveState()
    p = c.beginPath(); p.roundRect(x, y, w, h, 3 * mm); c.clipPath(p, stroke=0)
    c.drawImage(ImageReader(buf), x, y, w, h)
    c.restoreState()
    c.setStrokeColor(HexColor("#8FA89C")); c.setLineWidth(1); c.roundRect(x, y, w, h, 3 * mm, stroke=1, fill=0)
    sides, late = {"L": [], "R": [], "ON": []}, []
    for i, m in enumerate(marks):
        if m[0] is None: continue
        b = shot.find(m[0])
        # A hair of air around the target, kept inside the picture.
        b = (max(b[0] - 5, 3), max(b[1] - 4, 3), min(b[2] + 5, shot.w - 3), min(b[3] + 4, shot.h - 3))
        if b[3] <= b[1] or b[1] > shot.h: problem(f"{shot.name}: {m[0]} is cut off")
        mid, wide = (b[0] + b[2]) / 2 / shot.w, (b[2] - b[0]) / shot.w
        side = m[3] if len(m) > 3 else ("R" if wide > .6 or mid > .5 else "L")
        if shot.blocked(b, side): side = "R" if side == "L" else "L"
        if shot.blocked(b, side): side = "ON"
        sides[side].append([first + i, b, top - (b[1] + b[3]) / 2 * k])
    # No free way to the edge: the number sits on the frame itself, where it covers the least text.
    r = 2.2 * mm / k
    taken = []
    for n, b, _ in sides.pop("ON"):
        def cost(p):
            c2 = sum(max(0, min(p[0] + r, t["x"] + t["w"]) - max(p[0] - r, t["x"])) * max(0, min(p[1] + r, t["y"] - shot.y0 + t["h"]) - max(p[1] - r, t["y"] - shot.y0))
                     for t in shot.nodes if t["layer"] == shot.top_layer and not t["merged"])
            return c2 + sum(1e6 for q in taken if abs(q[0] - p[0]) < 2 * r and abs(q[1] - p[1]) < 2 * r)
        mx, my = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        px, py = min([(mx, b[1]), (mx, b[3]), (b[0], b[1]), (b[2], b[1]), (b[0], b[3]), (b[2], b[3]), (b[0], my), (b[2], my)], key=cost)
        taken.append((px, py))
        c.setStrokeColor(MARK); c.setLineWidth(1.3)
        c.roundRect(x + b[0] * k, top - b[3] * k, (b[2] - b[0]) * k, (b[3] - b[1]) * k, min(1.6 * mm, (b[3] - b[1]) * k / 2.2), stroke=1, fill=0)
        late.append((x + px * k, top - py * k, n))
    for side, ms in sides.items():
        ms.sort(key=lambda m: -m[2])
        gap = 5.9 * mm
        pos = [m[2] for m in ms]
        for _ in range(200):
            for j in range(len(pos) - 1):
                d = pos[j] - pos[j + 1]
                if d < gap:
                    s = (gap - d) / 2
                    pos[j] += s; pos[j + 1] -= s
        for (n, b, cy), by in zip(ms, pos):
            x0, y0, x1, y1 = x + b[0] * k, top - b[3] * k, x + b[2] * k, top - b[1] * k
            c.setStrokeColor(MARK); c.setLineWidth(1.3)
            c.roundRect(x0, y0, x1 - x0, y1 - y0, min(1.6 * mm, (y1 - y0) / 2.2), stroke=1, fill=0)
            bx = x - GUTTER * .6 if side == "L" else x + w + GUTTER * .6
            ex = x0 if side == "L" else x1
            # Straight in from the edge of the phone, so the line does not cross the text above or below.
            edge = x - 1 if side == "L" else x + w + 1
            c.setLineWidth(1); path = c.beginPath(); path.moveTo(bx, by); path.lineTo(edge, cy); path.lineTo(ex, cy); c.drawPath(path)
            badge(c, bx, by, n)
    for bx, by, n in late: badge(c, bx, by, n, 2.2 * mm)
    return y


def marks_height(marks, w):
    return sum(height(f"<b>{m[1]}</b>  {m[2]}", BODY, w - 8 * mm) + 2.1 * mm for m in marks)


def draw_marks(c, marks, x, top, w, first=1):
    for i, m in enumerate(marks):
        badge(c, x + 2.6 * mm, top - 2.35 * mm, first + i)
        top = para(c, f"<b>{m[1]}</b>  {m[2]}", BODY, x + 8 * mm, top, w - 8 * mm) - 2.1 * mm
    return top


def note_height(text, w):
    return height(text, NOTE, w - 9 * mm) + 5.5 * mm


def draw_note(c, text, x, top, w):
    h = note_height(text, w)
    c.setFillColor(SOFT); c.setStrokeColor(LINE); c.setLineWidth(.7)
    c.roundRect(x, top - h, w, h, 2 * mm, stroke=1, fill=1)
    c.setFillColor(GREEN); c.rect(x + 2.4 * mm, top - h + 2.4 * mm, 1 * mm, h - 4.8 * mm, stroke=0, fill=1)
    para(c, text, NOTE, x + 6 * mm, top - 2.6 * mm, w - 9 * mm)
    return top - h


# ---- Pages ------------------------------------------------------------------------------------------------------

class Guide:
    def __init__(self, toc):
        self.toc, self.seen, self.page, self.chapter, self.low = toc, [], 0, "", None
        self.c = canvas.Canvas(OUT, pagesize=A4, pageCompression=1)
        self.c.setTitle("Zinax Stock: illustrated user guide"); self.c.setAuthor("Zinax"); self.c.setSubject("How to use every feature of the Zinax Stock app")

    def start(self, chapter, title, need=None):
        """A new page, or the rest of the open one if the section needs no more than that."""
        c = self.c
        if self.low is not None:
            if need and chapter == self.chapter and self.low - 12 * mm - need > BOTTOM:
                top = self.low - 7 * mm
                c.setStrokeColor(LINE); c.setLineWidth(1); c.line(ML, top, W - MR, top)
                key = f"p{self.page}b{int(top)}"
                c.bookmarkHorizontal(key, 0, top)
                c.addOutlineEntry(title, key, 1)
                self.seen.append((chapter, title, self.page, key))
                return para(c, title, H1, ML, top - 5 * mm, W - ML - MR) - 2 * mm
            self.flush()
        self.page += 1
        c.setFillColor(GREEN); c.rect(0, H - 11 * mm, W, 11 * mm, stroke=0, fill=1)
        c.setFillColor(white); c.setFont("R-Medium", 9.5); c.drawString(ML, H - 7.2 * mm, chapter)
        c.setFont("R-Regular", 9); c.drawRightString(W - MR, H - 7.2 * mm, "Zinax Stock guide")
        c.setFillColor(GREY); c.setFont("R-Regular", 9); c.drawCentredString(W / 2, 9 * mm, str(self.page))
        key = f"p{self.page}"
        c.bookmarkPage(key)
        if chapter != self.chapter:
            self.chapter = chapter
            c.addOutlineEntry(chapter, key, 0)
        if title:
            c.addOutlineEntry(title, key, 1)
            self.seen.append((chapter, title, self.page, key))
            return para(c, title, H1, ML, H - 18 * mm, W - ML - MR) - 2 * mm
        return H - 18 * mm

    def end(self, low=None):
        """Closes the page; with [low], the bottom of what is on it, a short section may still follow."""
        self.low = low
        if low is None: self.c.showPage()

    def flush(self):
        if self.low is not None: self.low = None; self.c.showPage()

    def one(self, chapter, title, intro, shot, marks, note=None, width=None, until=None):
        """One large picture, its steps beside it."""
        c = self.c
        s = Shot(shot, until)
        top = self.start(chapter, title, 22 * mm + height(intro, INTRO, W - ML - MR) + (width or 84) * mm * s.h / s.w)
        top = para(c, intro, INTRO, ML, top, W - ML - MR) - 5 * mm
        left = any((m[3] if len(m) > 3 else "") == "L" or self.goes_left(s, m) for m in marks)
        x = ML + (GUTTER if left else 0)
        w = min((width or 84) * mm, (top - BOTTOM) * s.w / s.h)
        bottom = draw_shot(c, s, marks, x, top, w)
        tx = x + w + GUTTER + 4 * mm
        tw = W - MR - tx
        y = draw_marks(c, marks, tx, top, tw)
        if note:
            y -= 1.5 * mm
            if y - note_height(note, tw) < BOTTOM:
                y = bottom - 4 * mm; y = draw_note(c, note, ML, y, W - ML - MR)
            else: y = draw_note(c, note, tx, y, tw)
        self.check(title, y)
        self.end(min(y, bottom))

    @staticmethod
    def goes_left(s, m):
        if m[0] is None or len(m) > 3: return False
        b = s.find(m[0])
        return not ((b[2] - b[0]) / s.w > .6 or (b[0] + b[2]) / 2 / s.w > .5)

    def two(self, chapter, title, intro, blocks, note=None, pic=None):
        """Two pictures side by side, each with its own steps under it; the numbers run on."""
        c = self.c
        gap = 7 * mm
        cw = (W - ML - MR - gap) / 2
        shots = [Shot(b["shot"], b.get("until")) for b in blocks]
        text = max(marks_height(b["marks"], cw) for b in blocks)
        heads = max(height(b["title"], H2, cw) for b in blocks) + 2.5 * mm
        rest = text + heads + 5 * mm + (note_height(note, W - ML - MR) + 3 * mm if note else 0)
        full = min((pic or 64) * mm, cw - 2 * GUTTER)
        need = 12 * mm + (height(intro, INTRO, W - ML - MR) + 4 * mm if intro else 3 * mm) + rest + max(full * s.h / s.w for s in shots)
        if self.low is not None and chapter == self.chapter:
            # A little smaller is fine when that saves a page.
            room = self.low - 12.5 * mm - BOTTOM - (need - max(full * s.h / s.w for s in shots))
            w = min(room * s.w / s.h for s in shots)
            if 54 * mm <= w < full: full, need = w, need - max((full - w) * s.h / s.w for s in shots)
        top = self.start(chapter, title, need)
        top = para(c, intro, INTRO, ML, top, W - ML - MR) - 4 * mm if intro else top - 3 * mm
        space = top - BOTTOM - rest
        n, low = 1, top
        bottoms = []
        for i, (b, s) in enumerate(zip(blocks, shots)):
            x = ML + i * (cw + gap)
            para(c, b["title"], H2, x, top, cw)
            w = min(full, space * s.w / s.h)
            bottoms.append(draw_shot(c, s, b["marks"], x + (cw - w) / 2, top - heads, w, n))
            n += len(b["marks"])
        y, n = min(bottoms) - 5 * mm, 1
        for i, b in enumerate(blocks):
            low = min(low, draw_marks(c, b["marks"], ML + i * (cw + gap), y, cw, n))
            n += len(b["marks"])
        if note: low = draw_note(c, note, ML, low - 1 * mm, W - ML - MR)
        self.check(title, low)
        self.end(low)

    def table(self, x, top, widths, rows, head=True):
        c = self.c
        for r, row in enumerate(rows):
            st = style(9.4, white, "R-Medium") if head and r == 0 else BODY
            h = max(height(t, st, w - 5 * mm) for t, w in zip(row, widths)) + 3.4 * mm
            if head and r == 0: c.setFillColor(GREEN); c.rect(x, top - h, sum(widths), h, stroke=0, fill=1)
            elif r % 2 == 0: c.setFillColor(SOFT); c.rect(x, top - h, sum(widths), h, stroke=0, fill=1)
            xx = x
            for t, w in zip(row, widths):
                para(c, t, st, xx + 2.5 * mm, top - 1.5 * mm, w - 5 * mm); xx += w
            c.setStrokeColor(LINE); c.setLineWidth(.6); c.line(x, top - h, x + sum(widths), top - h)
            top -= h
        return top

    def check(self, title, y):
        if y < BOTTOM - 3 * mm: problem(f"page {self.page} \"{title}\": text runs {(BOTTOM - y) / mm:.0f} mm too low")


if __name__ == "__main__":
    import content
    # The contents page needs the page numbers, so the guide is laid out twice.
    toc = []
    for _ in range(2):
        g = Guide(toc)
        content.write(g, sys.modules[__name__])
        g.flush()
        toc = g.seen
    g.c.save()
    print(g.page, "pages")
    if PROBLEMS: raise SystemExit("\n".join(PROBLEMS))
