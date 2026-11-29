import sys
sys.stdout.reconfigure(encoding="utf-8")
from pptx import Presentation
p = Presentation(sys.argv[1]); tot = 0; who = {}; out = []
for i, s in enumerate(p.slides, 1):
    t = s.notes_slide.notes_text_frame.text if s.has_notes_slide else ""
    body = t.split("\n", 1)[1] if "\n" in t else ""
    n = len(body.replace("\n", "")); tot += n
    k = t[1:4]; who[k] = who.get(k, 0) + n
    title = ""
    for sh in s.shapes:
        if sh.is_placeholder and sh.has_text_frame:
            title = sh.text_frame.text; break
    if not title: title = "封面" if i == 1 else "结束页"
    out.append(f"### 第 {i} 页　{title}\n\n" + t.replace("\n", "\n\n") + "\n")
open(sys.argv[2], "w", encoding="utf-8").write("\n".join(out))
print("total", tot, "min@280", round(tot / 280, 1), {k: round(v / 280, 1) for k, v in who.items()})
