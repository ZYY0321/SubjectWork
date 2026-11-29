import re, sys, html, os; sys.stdout.reconfigure(encoding="utf-8")
d = sys.argv[1]
for k in ["seeclick", "showui", "aguvis", "sspro", "guiactor"]:
    t = open(os.path.join(d, k + ".html"), encoding="utf-8", errors="ignore").read()
    print("=====", k)
    for m in re.finditer(r'<figure id="([^"]*)" class="([^"]*)"(.*?)</figure>', t, re.S):
        fid, cls, body = m.groups()
        imgs = re.findall(r'<img[^>]*src="([^"]+)"', body)
        cap = re.search(r'<figcaption[^>]*>(.*?)</figcaption>', body, re.S)
        cap = re.sub(r"<[^>]+>", "", cap.group(1)) if cap else ""
        cap = html.unescape(re.sub(r"\s+", " ", cap)).strip()
        if "ltx_table" in cls and not imgs:
            print(f"  [TABLE-html] {fid}: {cap[:110]}")
        else:
            print(f"  {fid} imgs={imgs[:3]} :: {cap[:130]}")


