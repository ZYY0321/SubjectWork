import re, sys, html, os
sys.stdout.reconfigure(encoding="utf-8")
d = sys.argv[1]
want = {"seeclick": ["T4", "T5"], "showui": ["T4", "T5", "T6", "F9"], "aguvis": ["T1", "T6", "T7", "T14", "T15"],
        "sspro": ["T5"], "guiactor": ["T1", "T5", "T6"]}

def clean(s):
    s = re.sub(r"<annotation.*?</annotation>", "", s, flags=re.S)
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()

for k, ids in want.items():
    t = open(os.path.join(d, k + ".html"), encoding="utf-8", errors="ignore").read()
    starts = [(m.start(), m.group(1)) for m in re.finditer(r'<figure id="([^"]+)"', t)]
    for n, (pos, fid) in enumerate(starts):
        base = fid.split(".")[1] if "." in fid else fid
        if base not in ids: continue
        end = starts[n + 1][0] if n + 1 < len(starts) else len(t)
        seg = t[pos:end]
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", seg, re.S)
        if not rows: continue
        cap = re.search(r"<figcaption[^>]*>(.*?)</figcaption>", seg, re.S)
        print(f"===== {k} {fid}: {clean(cap.group(1))[:120] if cap else ''}")
        for row in rows:
            cells = [clean(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", row, re.S)]
            if any(cells): print(" | ".join(cells))
