import sys, math, unicodedata
from pptx import Presentation
from pptx.util import Emu

def cw(ch, size, mono):
    if mono:
        return 0.55 * size
    if unicodedata.east_asian_width(ch) in ("W", "F"):
        return 1.0 * size
    if ch == " ":
        return 0.3 * size
    if ch.isupper() or ch.isdigit():
        return 0.62 * size
    return 0.52 * size

prs = Presentation(sys.argv[1])
bad = 0
for si, slide in enumerate(prs.slides, 1):
    for sh in slide.shapes:
        if not sh.has_text_frame or not sh.text_frame.text.strip():
            continue
        W = Emu(sh.width).inches * 72
        H = Emu(sh.height).inches * 72
        total = 0
        maxline = 0
        for p in sh.text_frame.paragraphs:
            runs = p.runs
            if not runs:
                total += 10
                continue
            size = max((r.font.size.pt if r.font.size else 15) for r in runs)
            mono = any((r.font.name or "") == "Consolas" for r in runs)
            avail = W - (16 if p._p.pPr is not None and p._p.pPr.find('{http://schemas.openxmlformats.org/drawingml/2006/main}buChar') is not None else 0)
            lines = 0
            for seg in "".join(r.text for r in runs).split("\n"):
                w = sum(cw(c, size, mono) for c in seg)
                lines += max(1, math.ceil(w / avail))
                maxline = max(maxline, w)
            spa = 0
            pPr = p._p.pPr
            if pPr is not None:
                sa = pPr.find('{http://schemas.openxmlformats.org/drawingml/2006/main}spcAft')
                if sa is not None and sa[0].get('val'):
                    spa = int(sa[0].get('val')) / 100
            total += lines * size * 1.3 + spa
        if total > H * 1.05:
            bad += 1
            print(f"slide {si}: '{sh.text_frame.text[:30]}' needs {total:.0f}pt, box {H:.0f}pt (w {W:.0f}pt)")
print("flagged", bad)
