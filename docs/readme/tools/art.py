"""Builds the README's animated SVG art (docs/readme/*.svg).

Every word is turned into vector paths from the site's own fonts (Unbounded, Inter), because an SVG shown
as an <img> on GitHub cannot load fonts. Animations are CSS keyframes inside each SVG, transform and
opacity only, so they play on github.com without any script.

usage: python3 art.py <fonts dir> <emblem.svg> <icons.json> <book.jpg> <emblem.png> <out dir>
needs: pip install fonttools brotli
"""
import base64, json, math, os, re, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONTS, EMBLEM, ICONS, BOOK, EMBPNG, OUT = sys.argv[1:7]
os.makedirs(OUT, exist_ok=True)

INK, RED, PAPER, CARD, MUTE = "#141416", "#ff2e1f", "#efebe3", "#f8f5ef", "#6b675f"
HAIR = "rgba(20,20,22,.08)"
EXPO = "cubic-bezier(.16,1,.3,1)"


def num(v):
    s = f"{v:.1f}"
    return s[:-2] if s.endswith(".0") else s


class Font:
    def __init__(self, path, wght=None):
        f = TTFont(path)
        if wght and "fvar" in f:
            from fontTools.varLib.instancer import instantiateVariableFont
            f = instantiateVariableFont(f, {"wght": wght})
        self.gs, self.cmap, self.upm, self.hmtx = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm, f["hmtx"]

    def adv(self, ch, size, track=0):
        g = self.cmap.get(ord(ch)) or self.cmap.get(32)
        return self.hmtx[g][0] * size / self.upm + track

    def width(self, text, size, track=0):
        return sum(self.adv(c, size, track) for c in text) - (track if text else 0)

    def glyphs(self, text, size, x, y, anchor="start", track=0):
        """[(char, path d, advance x)] with the text's left edge placed by anchor."""
        w = self.width(text, size, track)
        x -= {"start": 0, "middle": w / 2, "end": w}[anchor]
        out, s = [], size / self.upm
        for c in text:
            g = self.cmap.get(ord(c))
            if g and c != " ":
                pen = SVGPathPen(self.gs, ntos=num)
                self.gs[g].draw(TransformPen(pen, (s, 0, 0, -s, x, y)))
                out.append((c, pen.getCommands(), x))
            x += self.adv(c, size, track)
        return out

    def d(self, text, size, x, y, anchor="start", track=0):
        return "".join(g[1] for g in self.glyphs(text, size, x, y, anchor, track))


UNB = Font(f"{FONTS}/unbounded-latin-400-normal.woff2")
UNB3 = Font(f"{FONTS}/unbounded-latin-300-normal.woff2")
INT = Font(f"{FONTS}/inter-latin-wght-normal.woff2", 400)
INT6 = Font(f"{FONTS}/inter-latin-wght-normal.woff2", 600)
ICON = json.load(open(ICONS))
b64 = lambda p, mime: f"data:{mime};base64," + base64.b64encode(open(p, "rb").read()).decode()


def P(d, fill=INK, extra=""):
    return f'<path d="{d}" fill="{fill}"{extra}/>'


def svg(name, w, h, body, css="", defs="", label=""):
    doc = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">'
           f'<defs>{defs}<clipPath id="card"><rect width="{w}" height="{h}" rx="36"/></clipPath>'
           f'<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/>'
           f'<feColorMatrix values="0 0 0 0 .08 0 0 0 0 .07 0 0 0 0 .05 0 0 0 .07 0"/></filter></defs>'
           f'<style>{css}@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}}}</style>'
           f'<g clip-path="url(#card)"><rect width="{w}" height="{h}" fill="{PAPER}"/>'
           f'<rect width="{w}" height="{h}" filter="url(#grain)"/>{body}</g>'
           f'<rect x=".5" y=".5" width="{w-1}" height="{h-1}" rx="35.5" fill="none" stroke="{HAIR}"/></svg>')
    doc = re.sub(r">\s+<", "><", doc)
    open(f"{OUT}/{name}.svg", "w").write(doc)
    print(f"{name}.svg {len(doc)//1024} KB")


def icon(k, x, y, size, cls="", style=""):
    s = size / 64
    return (f'<g transform="translate({num(x - size/2)} {num(y - size/2)}) scale({s:.3f})">'
            f'<g class="{cls}" style="{style}">{ICON[k]}</g></g>')


def rise(glyphs, fill, delay, step, cls="up"):
    """Glyph-by-glyph rise from below a baseline mask (Skiper-style text reveal)."""
    return "".join(f'<path class="{cls}" style="animation-delay:{delay + i*step:.2f}s" d="{d}" fill="{fill}"/>'
                   for i, (_, d, _) in enumerate(glyphs))


# ---------------------------------------------------------------- hero
def hero():
    W, H = 1280, 720
    t1 = UNB.glyphs("Class", 150, 0, 0)
    w1, w2, gap = UNB.width("Class", 150), UNB.width("2022", 150), 44
    x0 = (W - (w1 + gap + w2)) / 2
    base = 292
    cls_g = UNB.glyphs("Class", 150, x0, base)
    yr_g = UNB.glyphs("2022", 150, x0 + w1 + gap, base)
    yr_d = "".join(g[1] for g in yr_g)
    sub = P(INT.d("The graduates of IIT Bhubaneswar", 21, W/2, 346, "middle"), MUTE, ' class="fade" style="animation-delay:.9s"')
    icons = [("cse", 112, 180, 104, 1), ("me", 1170, 170, 112, 1), ("ee", 196, 440, 82, 1), ("ece", 1084, 446, 86, 1),
             ("ce", 106, 640, 120, 1), ("mme", 1172, 626, 104, 1), ("mme", 380, 128, 44, .45), ("ee", 900, 126, 40, .45),
             ("cse", 318, 590, 62, .7), ("ece", 962, 590, 66, .7), ("me", 46, 336, 48, .45), ("ce", 1236, 330, 50, .45)]
    ic = ""
    for i, (k, x, y, s, o) in enumerate(icons):
        dur, dl = 9 + (i * 37 % 7), -(i * 13 % 8)
        fx, fy = ((i * 29 % 13) - 6) * 1.6, -10 - (i * 17 % 9)
        ic += (f'<g class="pop" style="animation-delay:{.35 + i*.07:.2f}s;opacity:{o}">'
               + icon(k, x, y, s, "flt", f"animation-duration:{dur}s;animation-delay:{dl}s;--fx:{fx:.0f}px;--fy:{fy:.0f}px").replace(
                   'class="flt"', f'class="flt f{i}"') + "</g>")
    fl_css = "".join(f".f{i}{{animation-name:fl{i}}}@keyframes fl{i}{{0%,100%{{transform:none}}50%{{transform:translate({((i*29%13)-6)*1.6:.0f}px,{-10-(i*17%9)}px)}}}}" for i in range(len(icons)))
    hdr = (f'<g class="drop"><rect x="64" y="26" width="1152" height="64" rx="22" fill="#fbf9f5" fill-opacity=".86" stroke="{HAIR}"/>'
           f'<rect x="76" y="34" width="48" height="48" rx="14" fill="#fff" stroke="{HAIR}"/>'
           f'<image href="{b64(EMBPNG, "image/png")}" x="82" y="40" width="36" height="36"/>'
           + P(INT6.d("Yearbook 2026", 17, 138, 56)) + P(INT.d("IIT Bhubaneswar", 13, 138, 74), MUTE)
           + "".join(f'<rect x="1172" y="{y}" width="20" height="2" rx="1" fill="{INK}"/>' for y in (51, 57, 63)) + "</g>")
    book = (f'<g class="book"><rect x="426" y="388" width="428" height="430" rx="10" fill="#000" opacity=".18" filter="url(#soft)"/>'
            f'<image href="{b64(BOOK, "image/jpeg")}" x="430" y="380" width="420" height="422" clip-path="url(#bk)"/></g>')
    mist = (f'<ellipse class="mist" cx="640" cy="760" rx="760" ry="190" fill="url(#mistg)"/>')
    cta = (f'<g class="cta"><rect x="548" y="640" width="184" height="48" rx="24" fill="{INK}"/>'
           f'<circle cx="574" cy="664" r="5" fill="{RED}"/><circle class="ping" cx="574" cy="664" r="5" fill="none" stroke="{RED}" stroke-width="2"/>'
           + P(INT6.d("Open the book", 16, 590, 670), "#fff") + "</g>")
    defs = (f'<linearGradient id="foil" x1="0" y1="{base-110}" x2="0" y2="{base}" gradientUnits="userSpaceOnUse">'
            f'<stop offset="0" stop-color="#d9c08a"/><stop offset=".5" stop-color="#b8945a"/><stop offset="1" stop-color="#8c6c3c"/></linearGradient>'
            f'<linearGradient id="sheen" x1="-260" x2="0" y1="0" y2="0" gradientUnits="userSpaceOnUse">'
            f'<stop offset="0" stop-color="#fff6dc" stop-opacity="0"/><stop offset=".5" stop-color="#fff6dc" stop-opacity=".95"/><stop offset="1" stop-color="#fff6dc" stop-opacity="0"/>'
            f'<animateTransform attributeName="gradientTransform" type="translate" values="{x0+w1}  0;{x0+w1+w2+520} 0;{x0+w1+w2+520} 0" keyTimes="0;.45;1" dur="5s" begin="1.8s" repeatCount="indefinite"/></linearGradient>'
            f'<clipPath id="yr"><path d="{yr_d}"/></clipPath>'
            f'<clipPath id="line"><rect x="0" y="0" width="{W}" height="{base + 36}"/></clipPath>'
            f'<clipPath id="bk"><rect x="430" y="380" width="420" height="422" rx="8"/></clipPath>'
            f'<radialGradient id="mistg"><stop offset="0" stop-color="#fbfaf7"/><stop offset=".55" stop-color="#f6f3ed" stop-opacity=".9"/><stop offset="1" stop-color="{PAPER}" stop-opacity="0"/></radialGradient>'
            f'<radialGradient id="glow" cx=".5" cy=".42" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
            f'<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>')
    css = (f".up{{transform:translateY(118px);animation:up 1.1s {EXPO} both}}@keyframes up{{to{{transform:none}}}}"
           f".fade{{opacity:0;animation:fade .9s ease-out both}}@keyframes fade{{to{{opacity:1}}}}"
           f".drop{{opacity:0;transform:translateY(-24px);animation:drop .9s {EXPO} .05s both}}@keyframes drop{{to{{opacity:1;transform:none}}}}"
           f".pop{{animation:pop 1s {EXPO} both}}@keyframes pop{{from{{opacity:0;transform:scale(.6)}}}}"
           f".pop{{transform-box:fill-box;transform-origin:center}}"
           f".flt{{animation:9s ease-in-out infinite}}{fl_css}"
           f".book{{transform:translateY(300px);animation:rise 2.2s {EXPO} .7s both}}@keyframes rise{{to{{transform:none}}}}"
           f".mist{{animation:mist 2.6s ease-out .7s both}}@keyframes mist{{from{{opacity:1;transform:translateY(-160px)}}to{{opacity:.5;transform:translateY(70px)}}}}"
           f".cta{{opacity:0;transform:translateY(14px);animation:drop .8s {EXPO} 2.1s both}}"
           f".ping{{transform-box:fill-box;transform-origin:center;animation:ping 2s ease-out 2.4s infinite}}@keyframes ping{{0%{{opacity:.9;transform:scale(1)}}80%,100%{{opacity:0;transform:scale(2.4)}}}}")
    body = (f'<rect width="{W}" height="{H}" fill="url(#glow)"/>{ic}{hdr}'
            f'<g clip-path="url(#line)">{rise(cls_g, INK, .25, .06)}{rise(yr_g, "url(#foil)", .55, .07)}</g>'
            f'<rect x="{x0+w1}" y="{base-120}" width="{w2+60}" height="130" fill="url(#sheen)" clip-path="url(#yr)" class="fade" style="animation-delay:1.6s"/>'
            f'{sub}{book}{mist}{cta}')
    svg("hero", W, H, body, css, defs, "Yearbook 2026. Class 2022, the graduates of IIT Bhubaneswar")


# ---------------------------------------------------------------- chapter title cards
def chapter(n, title, kicker):
    W, H = 1280, 168
    t = UNB.glyphs(title, 46, 64, 118)
    css = (f".up{{transform:translateY(64px);animation:up 1s {EXPO} both}}@keyframes up{{to{{transform:none}}}}"
           f".tick{{transform-box:fill-box;transform-origin:0 50%;transform:scaleX(0);animation:tk 1s {EXPO} .1s both}}@keyframes tk{{to{{transform:none}}}}"
           f".fade{{opacity:0;animation:fade .8s ease-out .5s both}}@keyframes fade{{to{{opacity:1}}}}")
    big = UNB3.d(f"{n:02d}", 120, W - 56, 140, "end")
    body = (f'<path d="{big}" fill="none" stroke="rgba(20,20,22,.12)" stroke-width="1.4" class="fade"/>'
            f'<rect class="tick" x="64" y="50" width="34" height="3" rx="1.5" fill="{RED}"/>'
            + P(INT6.d(f"CHAPTER {n:02d}  ·  {kicker.upper()}", 13, 112, 56, track=2.2), MUTE)
            + f'<clipPath id="cl"><rect x="0" y="0" width="{W}" height="132"/></clipPath>'
            + f'<g clip-path="url(#cl)">{rise(t, INK, .15, .03)}</g>')
    svg(f"chapter-{n:02d}", W, H, body, css, label=f"Chapter {n}: {title}")


# ---------------------------------------------------------------- contents card
def contents(items):
    W, H = 1280, 120 + 62 * len(items) + 40
    css = (f".row{{opacity:0;transform:translateX(-18px);animation:in .9s {EXPO} both}}@keyframes in{{to{{opacity:1;transform:none}}}}"
           f".dot{{stroke-dasharray:2 7;stroke-dashoffset:60;animation:dots 1.4s ease-out both}}@keyframes dots{{to{{stroke-dashoffset:0}}}}")
    body = P(UNB.d("Contents", 40, 64, 92)) + P(INT.d("Turn to a chapter. Every page below is a real piece of the site.", 16, 1216, 90, "end"), MUTE)
    for i, (title, note) in enumerate(items):
        y = 160 + 62 * i
        tw = UNB.width(title, 24)
        nx = 64 + 52 + tw + 18
        body += (f'<g class="row" style="animation-delay:{.15 + i*.09:.2f}s">'
                 + P(INT6.d(f"{i+1:02d}", 14, 64, y - 2, track=1), RED)
                 + P(UNB.d(title, 24, 116, y))
                 + P(INT.d(note, 15, nx, y - 2), MUTE)
                 + f'<line class="dot" style="animation-delay:{.3 + i*.09:.2f}s" x1="{nx + INT.width(note, 15) + 16:.0f}" y1="{y-6}" x2="1170" y2="{y-6}" stroke="rgba(20,20,22,.35)" stroke-width="2" stroke-linecap="round"/>'
                 + P(UNB3.d(f"{i+1:02d}", 22, 1216, y, "end")) + "</g>")
        if i < len(items) - 1:
            body += f'<line x1="64" x2="1216" y1="{y+26}" y2="{y+26}" stroke="{HAIR}"/>'
    svg("contents", W, H, body, css, label="Contents")


# ---------------------------------------------------------------- branch marquee
BRANCHES = [("cse", "CSE", "Computer Science and Engineering"), ("ece", "ECE", "Electronics and Communication"),
            ("ee", "EE", "Electrical Engineering"), ("secs", "SECS", "Electrical and Computer Sciences"),
            ("me", "ME", "Mechanical Engineering"), ("ce", "CIVIL", "Civil Engineering"),
            ("mme", "MME", "Metallurgical and Materials")]


def marquee():
    W, H = 1280, 236

    def row(items, y, flip):
        x, out = 0, ""
        for k, code, name in items:
            cw = 76 + UNB.width(code, 20) + 14 + INT.width(name, 15) + 26
            out += (f'<g transform="translate({x:.0f} {y})"><rect width="{cw:.0f}" height="64" rx="22" fill="{CARD}" stroke="{HAIR}"/>'
                    + icon(k, 36, 32, 36) + P(UNB.d(code, 20, 64, 40)) + P(INT.d(name, 15, 64 + UNB.width(code, 20) + 14, 38), MUTE) + "</g>")
            x += cw + 16
        return out, x
    r1, L1 = row(BRANCHES, 0, False)
    r2, L2 = row(BRANCHES[3:] + BRANCHES[:3], 0, True)
    defs = ('<linearGradient id="edge"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".08" stop-color="#fff"/>'
            '<stop offset=".92" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
            f'<mask id="fade"><rect width="{W}" height="{H}" fill="url(#edge)"/></mask>')
    css = (f".m1{{animation:m1 46s linear infinite}}@keyframes m1{{to{{transform:translateX(-{L1:.0f}px)}}}}"
           f".m2{{animation:m2 52s linear infinite}}@keyframes m2{{from{{transform:translateX(-{L2:.0f}px)}}to{{transform:none}}}}")
    defs += f'<g id="r1">{r1}</g><g id="r2">{r2}</g>'
    body = (f'<g mask="url(#fade)"><g transform="translate(0 40)"><g class="m1"><use href="#r1"/><use href="#r1" x="{L1:.0f}"/></g></g>'
            f'<g transform="translate(0 132)"><g class="m2"><use href="#r2"/><use href="#r2" x="{L2:.0f}"/></g></g></g>')
    svg("chapters", W, H, body, css, defs, "The seven B.Tech chapters: CSE, ECE, EE, SECS, ME, Civil, MME")


# ---------------------------------------------------------------- bento of features
def cell(x, y, w, h, n, kicker, title, lines, art, delay):
    t = (f'<g class="cell" style="animation-delay:{delay:.2f}s"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="28" fill="{CARD}" stroke="{HAIR}"/>'
         f'<rect x="{x+28}" y="{y+36}" width="22" height="3" rx="1.5" fill="{RED}"/>'
         + P(INT6.d(f"{n:02d}  ·  {kicker.upper()}", 11.5, x + 60, y + 41, track=1.8), MUTE)
         + P(UNB.d(title, 25, x + 28, y + 86)))
    for i, ln in enumerate(lines):
        t += P(INT.d(ln, 15, x + 28, y + 120 + i * 23), "#4a4740")
    return t + art + "</g>"


def bento():
    W, H, M, G = 1280, 860, 32, 20
    cw = (W - 2 * M - 2 * G) / 3
    rh = (H - 2 * M - G) / 2
    x1, x2, x3, y1, y2 = M, M + cw + G, M + 2 * (cw + G), M, M + rh + G

    # 01 the book: cover swings open on its spine, page 1 underneath
    bx, by, bw, bh = x1 + 2 * cw + G - 300, y1 + 72, 200, 262
    page1 = (f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="6" fill="#efe2c4"/>'
             + P(UNB.d("CLASS OF", 22, bx + bw/2, by + 52, "middle", 1), "#7a1f1a")
             + P(UNB.d("2022", 58, bx + bw/2, by + 118, "middle"), RED)
             + "".join(f'<rect x="{bx+18}" y="{by+142+i*14}" width="{bw-36 - (i%3)*30}" height="6" rx="3" fill="rgba(20,20,22,{.5 if i==0 else .14})"/>' for i in range(6))
             + f'<rect x="{bx+18}" y="{by+232}" width="{bw-36}" height="22" rx="5" fill="#2b2926" opacity=".85"/>')
    cover = (f'<g class="cv"><rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="7" fill="#2e2d2b"/>'
             f'<rect x="{bx+12}" y="{by+12}" width="{bw-24}" height="{bh-24}" rx="6" fill="none" stroke="#c7a76c" stroke-width="1.4"/>'
             f'<use href="#emb" transform="translate({bx+bw/2-34} {by+40}) scale({68/96:.4f})" opacity=".9" style="filter:sepia(1) saturate(.6) brightness(1.15)"/>'
             + P(UNB.d("CLASS OF", 11, bx + bw/2, by + 150, "middle", 3), "#d6bd88")
             + P(UNB.d("2022", 40, bx + bw/2, by + 196, "middle"), "url(#gold)")
             + P(INT6.d("YEARBOOK 2026", 9, bx + bw/2, by + 226, "middle", 2.6), "#cdb37d") + "</g>"
             f'<g class="ci"><rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="7" fill="#e9e1cf"/>'
             f'<g transform="matrix(-1 0 0 1 {2*bx+bw} 0)"><use href="#emb" transform="translate({bx+bw/2-30} {by+90}) scale({60/96:.4f})"/>'
             + P(UNB.d("Yearbook 2026", 15, bx + bw/2, by + 176, "middle"), INK) + "</g></g>")
    art1 = (f'<ellipse cx="{bx+bw/2}" cy="{by+bh+16}" rx="190" ry="14" fill="#000" opacity=".1" filter="url(#bl)"/>'
            f'<g class="bk">{page1}{cover}</g>')
    c1 = cell(x1, y1, 2 * cw + G, rh, 1, "The book", "A book you can hold",
              ["A photoreal leather book rises out of the mist", "as you scroll. Click it and the cover swings",
               "open, landing pixel exact on page one.", "", "Leather, foil and gilt are baked in a worker", "by the Rust core, so scrolling never waits."],
              art1, .1)

    # 02 the curl: right page folds over the spine
    sx, sy, pw, ph = x3 + cw/2, y1 + 230, 132, 150
    lines = lambda px, flip: "".join(f'<rect x="{px + 16}" y="{sy + 22 + i*16}" width="{pw - 32 - ((i+flip)%3)*22}" height="6" rx="3" fill="rgba(20,20,22,{.55 if i==0 else .13})"/>' for i in range(7))
    art2 = (f'<rect x="{sx-pw}" y="{sy}" width="{pw}" height="{ph}" rx="6" fill="#f3ecdd"/>{lines(sx-pw,0)}'
            f'<rect x="{sx}" y="{sy}" width="{pw}" height="{ph}" rx="6" fill="#f3ecdd"/>{lines(sx,1)}'
            f'<rect x="{sx-1}" y="{sy}" width="2" height="{ph}" fill="rgba(20,20,22,.18)"/>'
            f'<g class="pg"><rect x="{sx}" y="{sy}" width="{pw}" height="{ph}" rx="6" fill="#fbf6ea"/>{lines(sx,2)}'
            f'<rect x="{sx}" y="{sy}" width="{pw}" height="{ph}" rx="6" fill="url(#fold)"/></g>')
    c2 = cell(x3, y1, cw, rh, 2, "The reader", "Pages that curl",
              ["Drag a corner, flick, tap or use", "the arrow keys. Transforms only,", "so every turn stays on the GPU."], art2, .2)

    # 03 60 fps frame graph
    gx, gy, gw, gh = x1 + 28, y2 + 220, cw - 56, 120
    pts = []
    for i in range(0, 121):
        v = 10.5 + 1.8 * math.sin(i * .7) * math.sin(i * .23) + (2.2 if i % 17 == 0 else 0)
        pts.append(f"{i * (gw / 60):.1f},{gy + gh - v / 25 * gh:.1f}")
    art3 = (f'<rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" rx="14" fill="#fff" stroke="{HAIR}"/>'
            f'<line x1="{gx}" x2="{gx+gw}" y1="{gy + gh - 16.7/25*gh:.1f}" y2="{gy + gh - 16.7/25*gh:.1f}" stroke="{RED}" stroke-width="1.4" stroke-dasharray="5 5"/>'
            + P(INT6.d("16.7 ms budget", 11, gx + gw - 10, gy + gh - 16.7/25*gh - 8, "end"), RED)
            + f'<clipPath id="gc"><rect x="{gx}" y="{gy}" width="{gw}" height="{gh}" rx="14"/></clipPath>'
            f'<g clip-path="url(#gc)"><g transform="translate({gx} 0)"><polyline class="gr" points="{" ".join(pts)}" fill="none" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/></g></g>'
            + P(UNB.d("60", 64, x1 + cw - 28, y2 + 90, "end"), INK) + P(INT6.d("FPS", 12, x1 + cw - 28, y2 + 110, "end", 2), MUTE))
    c3 = cell(x1, y2, cw, rh, 3, "Speed", "Built for 60",
              ["Rust in WebAssembly bakes the", "leather and walks the crowd. The", "3D scene sleeps while you read."], art3, .3)

    # 04 share link
    lx, ly = x2 + 28, y2 + 214
    url = "…/2026-Yearbook-IITBBS/#m-sree-ganesh"
    uw = INT.width(url, 13.5)
    art4 = (f'<rect x="{lx}" y="{ly}" width="{cw-56}" height="46" rx="16" fill="#fff" stroke="{HAIR}"/>'
            f'<clipPath id="ty"><rect class="type" x="{lx+16}" y="{ly}" width="{uw+4:.0f}" height="46"/></clipPath>'
            f'<g clip-path="url(#ty)">' + P(INT.d(url, 13.5, lx + 16, ly + 28), INK) + "</g>"
            f'<g class="btn"><rect x="{lx + cw - 56 - 112}" y="{ly + 66}" width="112" height="40" rx="20" fill="{INK}"/>'
            + P(INT6.d("Share", 14, lx + cw - 56 - 56, ly + 91, "middle"), "#fff") + "</g>"
            f'<g class="toast"><rect x="{lx}" y="{ly + 66}" width="148" height="40" rx="20" fill="#fff" stroke="{HAIR}"/>'
            f'<circle cx="{lx+22}" cy="{ly+86}" r="9" fill="{RED}"/><path d="M{lx+17.5} {ly+86}l3 3 6-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
            + P(INT6.d("Link copied", 13.5, lx + 40, ly + 91), INK) + "</g>"
            f'<g class="cur"><path d="M{lx + cw - 120} {ly + 92}l0 22 6-6 4 9 4-2-4-9 8 0z" fill="{INK}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></g>')
    c4 = cell(x2, y2, cw, rh, 4, "Share", "A link per page",
              ["Every graduate has their own", "address. Send it and the book", "opens straight on their spread."], art4, .4)

    # 05 locked and static
    kx, ky = x3 + cw/2, y2 + 280
    art5 = (f'<path class="sh" pathLength="1" d="M{kx} {ky-70}l58 22v40c0 38-26 62-58 76c-32-14-58-38-58-76v-40z" fill="none" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
            f'<path class="ck" pathLength="1" d="M{kx-22} {ky}l15 15 31-32" fill="none" stroke="{RED}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
    c5 = cell(x3, y2, cw, rh, 5, "Safety", "Static and sealed",
              ["No server, no outside requests,", "a strict Content Security Policy,", "every field escaped. Only the", "owner can change a page."], art5, .5)

    defs = (f'<image id="emb" href="{b64(EMBPNG, "image/png")}" width="96" height="89"/>'
            '<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ead4a0"/><stop offset="1" stop-color="#a98446"/></linearGradient>'
            '<linearGradient id="fold" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".16"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".85" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient>'
            '<filter id="bl" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="8"/></filter>')
    css = (f".cell{{opacity:0;transform:translateY(26px);animation:cell 1s {EXPO} both}}@keyframes cell{{to{{opacity:1;transform:none}}}}"
           # 01: closed (0-25%), cover swings open (25-45%), open (45-80%), closes (80-100%)
           f".cv,.ci{{transform-box:view-box;transform-origin:{bx}px 0}}"
           f".cv{{animation:cv 7s ease-in-out infinite}}@keyframes cv{{0%,25%{{transform:none}}35%,90%{{transform:scaleX(0)}}100%{{transform:none}}}}"
           f".ci{{transform:scaleX(0);animation:ci 7s ease-in-out infinite}}@keyframes ci{{0%,35%{{transform:scaleX(0)}}45%,80%{{transform:scaleX(-1)}}90%,100%{{transform:scaleX(0)}}}}"
           f".bk{{animation:bk 7s ease-in-out infinite}}@keyframes bk{{0%,25%{{transform:none}}45%,80%{{transform:translateX({bw/2}px)}}100%{{transform:none}}}}"
           # 02: page curl
           f".pg{{transform-box:view-box;transform-origin:{sx}px 0;animation:pg 4.5s cubic-bezier(.6,0,.3,1) infinite}}"
           f"@keyframes pg{{0%,20%{{transform:none}}55%,100%{{transform:scaleX(-1)}}}}"
           # 03: frame graph scrolls
           f".gr{{animation:gr 6s linear infinite}}@keyframes gr{{to{{transform:translateX(-{gw:.0f}px)}}}}"
           # 04: url types, cursor clicks share, toast
           f".type{{transform-box:fill-box;transform-origin:0 0;animation:type 6s steps(36) infinite}}@keyframes type{{0%{{transform:scaleX(0)}}30%,100%{{transform:none}}}}"
           f".cur{{animation:cur 6s {EXPO} infinite}}@keyframes cur{{0%,32%{{transform:translate(40px,40px);opacity:0}}45%,100%{{transform:none;opacity:1}}}}"
           f".btn{{transform-box:fill-box;transform-origin:center;animation:btn 6s ease infinite}}@keyframes btn{{0%,47%,53%,100%{{transform:none}}50%{{transform:scale(.92)}}}}"
           f".toast{{opacity:0;animation:toast 6s {EXPO} infinite}}@keyframes toast{{0%,52%{{opacity:0;transform:translateY(10px)}}60%,92%{{opacity:1;transform:none}}100%{{opacity:0}}}}"
           # 05: shield draws, check ticks
           f".sh{{stroke-dasharray:1;stroke-dashoffset:1;animation:sh 5s ease-in-out infinite}}@keyframes sh{{0%{{stroke-dashoffset:1}}35%,90%{{stroke-dashoffset:0}}100%{{stroke-dashoffset:1}}}}"
           f".ck{{stroke-dasharray:1;stroke-dashoffset:1;animation:ck 5s {EXPO} infinite}}@keyframes ck{{0%,35%{{stroke-dashoffset:1}}50%,90%{{stroke-dashoffset:0}}100%{{stroke-dashoffset:1}}}}")
    svg("inside", W, H, c1 + c2 + c3 + c4 + c5, css, defs, "What's inside: the book, the reader, speed, share links, safety")


# ---------------------------------------------------------------- sapling emblem
def sapling():
    W, H = 1280, 500
    src = open(EMBLEM).read()
    paths = re.findall(r'<path d="([^"]+)" fill="([^"]+)"', src)
    RING, RIB, LEAF = [0, 4], [1, 5], [2, 3, 6]
    CORE = [7, 41, 46, 48, 53, 54, 55, 56, 58, 62, 66, 68, 72, 76, 78, 85, 87, 88, 90, 91, 93, 95, 96, 97, 98]
    core = set(RING + RIB + LEAF + CORE)
    grp = lambda ids: "".join(f'<path d="{paths[i][0]}" fill="{paths[i][1]}"/>' for i in ids)
    text = [i for i in range(len(paths)) if i not in core]
    s = 330 / 2385
    ex, ey = (W - 2580 * s) / 2, 56
    emb = (f'<g transform="translate({ex:.1f} {ey}) scale({s:.4f})">'
           f'<g class="ring">{grp(RING)}</g><g class="rib">{grp(RIB)}</g>'
           f'<clipPath id="lc"><rect x="0" y="-480" width="2580" height="2567"/></clipPath>'
           f'<g clip-path="url(#lc)"><g class="leaf">{grp(LEAF + CORE)}</g></g><g class="txt">{grp(text)}</g></g>')
    halo = f'<circle class="halo" cx="{W/2}" cy="{ey + 165}" r="230" fill="url(#halo)"/>'
    bar = (f'<rect x="{W/2-60}" y="{H-62}" width="120" height="3" rx="1.5" fill="rgba(20,20,22,.1)"/>'
           f'<rect class="bar" x="{W/2-60}" y="{H-62}" width="120" height="3" rx="1.5" fill="{INK}"/>')
    cap = P(INT6.d("Yearbook 2026", 15, W/2, H - 84, "middle"), INK, ' class="cap"')
    side_l = P(UNB.d("Sapling", 34, 64, 110)) + "".join(P(INT.d(t, 15, 64, 150 + i * 23), "#4a4740") for i, t in enumerate(
        ["The loading screen. The torch rises", "out of the book, the ring closes, the", "ribbon unfurls, then the lettering settles."]))
    side_r = "".join(P(INT.d(t, 15, W - 64, 150 + i * 23, "end"), "#4a4740") for i, t in enumerate(
        ["Drawn from the official IITBBS emblem,", "vector paths only. It holds until the", "3D book is ready, never longer."])) + P(UNB.d("on cue", 34, W - 64, 110, "end"))
    defs = f'<radialGradient id="halo"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".6" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
    T = "7s"
    css = (f".ring,.rib,.txt,.leaf{{transform-box:fill-box}}"
           f".ring{{transform-origin:center;animation:ring {T} {EXPO} infinite}}@keyframes ring{{0%{{opacity:0;transform:scale(.86)}}14%,88%{{opacity:1;transform:none}}100%{{opacity:0}}}}"
           f".leaf{{animation:leaf {T} {EXPO} infinite}}@keyframes leaf{{0%,4%{{transform:translateY(78%)}}24%,100%{{transform:none}}}}"
           f".rib{{transform-origin:50% 75%;animation:rib {T} {EXPO} infinite}}@keyframes rib{{0%,9%{{opacity:0;transform:scaleX(.18)}}23%,88%{{opacity:1;transform:none}}100%{{opacity:0}}}}"
           f".txt{{animation:txt {T} {EXPO} infinite}}@keyframes txt{{0%,16%{{opacity:0;transform:translateY(2%)}}28%,88%{{opacity:1;transform:none}}100%{{opacity:0}}}}"
           f".leaf{{animation-name:leaf2}}@keyframes leaf2{{0%,4%{{transform:translateY(78%)}}24%,88%{{transform:none;opacity:1}}100%{{transform:none;opacity:0}}}}"
           f".halo{{transform-box:fill-box;transform-origin:center;animation:halo {T} ease-out infinite}}@keyframes halo{{0%{{opacity:0;transform:scale(.6)}}22%,88%{{opacity:1;transform:none}}100%{{opacity:0}}}}"
           f".bar{{transform-box:fill-box;transform-origin:0 50%;animation:bar {T} cubic-bezier(.4,0,.2,1) infinite}}@keyframes bar{{0%{{transform:scaleX(0)}}36%{{transform:scaleX(.85)}}44%,90%{{transform:none;opacity:1}}100%{{transform:none;opacity:0}}}}"
           f".cap{{animation:fade {T} ease-out infinite}}@keyframes fade{{0%{{opacity:0}}8%,88%{{opacity:1}}100%{{opacity:0}}}}")
    svg("sapling", W, H, halo + emb + bar + cap + side_l + side_r, css, defs, "Sapling, the IITBBS emblem loading screen")


# ---------------------------------------------------------------- stack chips with a travelling spotlight
def stack():
    W, H = 1280, 150
    chips = [("Rust", "WebAssembly core"), ("TypeScript", "every page"), ("three.js", "the leather book"),
             ("Vite", "build"), ("Canvas", "the crowd"), ("Zero", "backend")]
    widths = [52 + UNB.width(a, 16) + 10 + INT.width(b, 13.5) for a, b in chips]
    gap = 12
    x = (W - sum(widths) - gap * (len(chips) - 1)) / 2
    body, n = "", len(chips)
    for i, ((a, b), w) in enumerate(zip(chips, widths)):
        body += (f'<g transform="translate({x:.1f} 48)"><rect width="{w:.0f}" height="54" rx="20" fill="{CARD}" stroke="{HAIR}"/>'
                 f'<rect class="lit" style="animation-delay:{i*.5:.1f}s" width="{w:.0f}" height="54" rx="20" fill="none" stroke="{RED}" stroke-width="1.6"/>'
                 f'<circle cx="22" cy="27" r="4" fill="{RED if i % 2 == 0 else INK}"/>'
                 + P(UNB.d(a, 16, 36, 33)) + P(INT.d(b, 13.5, 36 + UNB.width(a, 16) + 10, 32), MUTE) + "</g>")
        x += w + gap
    css = f".lit{{opacity:0;animation:lit {n*.5:.1f}s ease-in-out infinite}}@keyframes lit{{0%,100%{{opacity:0}}8%{{opacity:1}}24%{{opacity:0}}}}"
    svg("stack", W, H, body, css, label="Rust WebAssembly, TypeScript, three.js, Vite, Canvas, zero backend")


# ---------------------------------------------------------------- colophon / maker credit
def maker():
    W, H = 1280, 380
    name = UNB.glyphs("M Sree Ganesh", 84, W / 2, 196, "middle")
    strokes = "".join(f'<path class="ink" pathLength="1" style="animation-delay:{.2+i*.08:.2f}s" d="{d}"/>' for i, (_, d, _) in enumerate(name))
    fills = "".join(f'<path class="fil" style="animation-delay:{1.2+i*.05:.2f}s" d="{d}" fill="{INK}"/>' for i, (_, d, _) in enumerate(name))
    css = (f".ink{{fill:none;stroke:{INK};stroke-width:1.6;stroke-dasharray:1;stroke-dashoffset:1;animation:ink 9s ease-in-out infinite}}"
           f"@keyframes ink{{0%{{stroke-dashoffset:1;opacity:1}}22%,88%{{stroke-dashoffset:0;opacity:1}}100%{{stroke-dashoffset:0;opacity:0}}}}"
           f".fil{{opacity:0;animation:fil 9s ease-out infinite}}@keyframes fil{{0%,8%{{opacity:0}}26%,88%{{opacity:1}}100%{{opacity:0}}}}"
           f".nick{{opacity:0;animation:nick 9s {EXPO} infinite}}@keyframes nick{{0%,24%{{opacity:0;transform:translateY(10px)}}34%,88%{{opacity:1;transform:none}}100%{{opacity:0}}}}"
           f".line{{transform-box:fill-box;transform-origin:center;animation:line 9s {EXPO} infinite}}@keyframes line{{0%,28%{{transform:scaleX(0)}}40%,88%{{transform:none}}100%{{transform:scaleX(0)}}}}")
    meta = "22CS01065   ·   Computer Science and Engineering   ·   Class of 2022"
    body = (P(INT6.d("MADE BY", 13, W/2, 88, "middle", 3.2), MUTE)
            + f'<g>{fills}{strokes}</g>'
            + f'<g class="nick">' + P(UNB3.d("“Ganni Bhai”", 34, W/2, 252, "middle"), "url(#gold2)") + "</g>"
            + f'<rect class="line" x="{W/2-40}" y="282" width="80" height="2" rx="1" fill="{RED}"/>'
            + P(INT.d(meta, 15, W/2, 322, "middle"), MUTE))
    defs = '<linearGradient id="gold2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfb27a"/><stop offset="1" stop-color="#8c6c3c"/></linearGradient>'
    svg("maker", W, H, body, css, defs, "Made by M Sree Ganesh, Ganni Bhai, 22CS01065")


hero()
contents([("The book", "a leather cover that opens"), ("Seven chapters", "one per B.Tech branch"),
          ("What's inside", "the features, animated"), ("Under the hood", "Rust, WebAssembly, TypeScript"),
          ("For the owner", "run, deploy, lock down"), ("Colophon", "who made it")])
for n, (t, k) in enumerate([("The book", "cover to page one"), ("Seven chapters", "every branch, every graduate"),
                            ("What's inside", "five small wonders"), ("Under the hood", "how it stays at 60"),
                            ("For the owner", "the keys"), ("Colophon", "the maker")], 1):
    chapter(n, t, k)
marquee()
bento()
sapling()
stack()
maker()
