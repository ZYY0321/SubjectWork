"""Approximate slide renderer for visual QA (no PowerPoint available).
Draws pictures, filled shapes, lines, tables and wrapped text; reports text/table overflow."""
import sys, io, os
from pptx import Presentation
from pptx.util import Emu
from pptx.enum.shapes import MSO_SHAPE_TYPE
from PIL import Image, ImageDraw, ImageFont

sys.stdout.reconfigure(encoding="utf-8")
SCALE = 110  # px per inch
FONT = r"C:\Windows\Fonts\msyh.ttc"; FONTB = r"C:\Windows\Fonts\msyhbd.ttc"
SCHEME = {"tx1": "222222", "dk1": "222222", "bg1": "FFFFFF", "lt1": "FFFFFF", "tx2": "1F3864", "dk2": "1F3864", "bg2": "F6F7F9", "lt2": "F6F7F9",
          "accent1": "1F3864", "accent2": "A61C2E", "accent3": "4A6FA5", "accent4": "BFC6D1", "accent5": "6B7280", "accent6": "EEF2F8"}
_fc = {}
def font(pt, bold):
    k = (pt, bold)
    if k not in _fc:
        _fc[k] = ImageFont.truetype(FONTB if bold else FONT, max(6, int(pt / 72 * SCALE)))
    return _fc[k]

def px(v): return int(Emu(v).inches * SCALE)

def color_of(el_parent):
    """find srgbClr / schemeClr under an lxml element"""
    if el_parent is None: return None
    for e in el_parent.iter():
        tag = e.tag.split("}")[1]
        if tag == "srgbClr": return "#" + e.get("val")
        if tag == "schemeClr": return "#" + SCHEME.get(e.get("val"), "888888")
    return None

def wrap(text, f, width):
    lines = []
    for para in text.split("\n"):
        cur = ""
        for ch in para:
            if f.getlength(cur + ch) > width and cur:
                lines.append(cur); cur = ch
            else:
                cur += ch
        lines.append(cur)
    return lines

def draw_tf(d, tf, x, y, w, h, default_pt=14):
    ty = y
    for p in tf.paragraphs:
        runs = p.runs
        if not runs:
            ty += int(default_pt / 72 * SCALE * 0.6); continue
        r0 = runs[0]
        pt = (r0.font.size.pt if r0.font.size else default_pt)
        bold = bool(r0.font.bold)
        f = font(pt, bold)
        rpr = r0._r.find("{http://schemas.openxmlformats.org/drawingml/2006/main}rPr")
        col = color_of(rpr.find("{http://schemas.openxmlformats.org/drawingml/2006/main}solidFill")) if rpr is not None and rpr.find("{http://schemas.openxmlformats.org/drawingml/2006/main}solidFill") is not None else "#222222"
        bullet = p._p.pPr is not None and p._p.pPr.find("{http://schemas.openxmlformats.org/drawingml/2006/main}buChar") is not None
        ind = int(0.2 * SCALE) if bullet else 0
        text = "".join(r.text for r in runs)
        for i, ln in enumerate(wrap(text, f, w - ind)):
            if bullet and i == 0: d.text((x, ty), "•", font=f, fill=col)
            d.text((x + ind, ty), ln, font=f, fill=col)
            ty += int(pt / 72 * SCALE * 1.3)
        ty += int(4 / 72 * SCALE)
    return ty - y

def render(path, outdir):
    prs = Presentation(path)
    W, H = px(prs.slide_width), px(prs.slide_height)
    issues = []
    for si, slide in enumerate(prs.slides, 1):
        im = Image.new("RGB", (W, H), "white"); d = ImageDraw.Draw(im)
        shapes = list(slide.slide_layout.shapes) + list(slide.shapes)
        for sh in shapes:
            x, y, w, h = px(sh.left or 0), px(sh.top or 0), px(sh.width or 0), px(sh.height or 0)
            if sh.is_placeholder and sh in slide.slide_layout.shapes and not sh.has_text_frame: continue
            if sh.is_placeholder and sh in list(slide.slide_layout.shapes):
                continue
            if sh.shape_type == MSO_SHAPE_TYPE.PICTURE:
                try:
                    pic = Image.open(io.BytesIO(sh.image.blob)).convert("RGB").resize((max(1, w), max(1, h)))
                    im.paste(pic, (x, y))
                except Exception as e:
                    d.rectangle([x, y, x + w, y + h], outline="red")
                continue
            if sh.has_table if hasattr(sh, "has_table") else False:
                tbl = sh.table; cy = y
                for r in tbl.rows:
                    rh = px(r.height); need = rh
                    cx = x
                    cells = list(r.cells)
                    heights = []
                    for ci, c in enumerate(cells):
                        cw = px(tbl.columns[ci].width)
                        tcPr = c._tc.tcPr
                        fill = color_of(tcPr.find("{http://schemas.openxmlformats.org/drawingml/2006/main}solidFill")) if tcPr is not None and tcPr.find("{http://schemas.openxmlformats.org/drawingml/2006/main}solidFill") is not None else None
                        heights.append((cx, cw, fill, c))
                        cx += cw
                    # measure
                    for cx_, cw, fill, c in heights:
                        tmp = Image.new("RGB", (10, 10)); td = ImageDraw.Draw(tmp)
                        hh = draw_tf(td, c.text_frame, 0, 0, cw - 12, 9999, 12) + 6
                        need = max(need, hh)
                    for cx_, cw, fill, c in heights:
                        if fill: d.rectangle([cx_, cy, cx_ + cw, cy + need], fill=fill)
                        draw_tf(d, c.text_frame, cx_ + 6, cy + 3, cw - 12, need, 12)
                    d.line([x, cy + need, x + w, cy + need], fill="#DDDDDD")
                    cy += need
                if cy > y + h + 4:
                    issues.append(f"slide {si}: table grows {Emu((cy - y - h) / SCALE * 914400).inches:.2f}in beyond its frame (bottom at {cy / SCALE:.2f}in)")
                d.rectangle([x, y, x + w, cy], outline="#1F3864")
                continue
            # autoshape / line / textbox
            spPr = sh._element.find("{http://schemas.openxmlformats.org/presentationml/2006/main}spPr")
            if sh.shape_type == MSO_SHAPE_TYPE.LINE or sh._element.tag.endswith("cxnSp"):
                ln = sh._element.find(".//{http://schemas.openxmlformats.org/drawingml/2006/main}ln")
                d.line([x, y, x + w, y + h], fill=color_of(ln) or "#888888", width=2)
                continue
            if spPr is not None:
                sf = spPr.find("{http://schemas.openxmlformats.org/drawingml/2006/main}solidFill")
                if sf is not None:
                    d.rectangle([x, y, x + w, y + h], fill=color_of(sf))
            if sh.has_text_frame and sh.text_frame.text.strip():
                used = draw_tf(d, sh.text_frame, x, y, w, h)
                if used > h + 6 and h > 0:
                    issues.append(f"slide {si}: text '{sh.text_frame.text[:25]}' needs {used / SCALE:.2f}in, box {h / SCALE:.2f}in")
        # placeholders from layout with text on slide
        im.save(os.path.join(outdir, f"s{si:02d}.png"))
    for i in issues: print(i)
    print("slides", len(prs.slides), "issues", len(issues))

render(sys.argv[1], sys.argv[2])
