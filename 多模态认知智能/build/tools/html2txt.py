import sys, re, html
from html.parser import HTMLParser
sys.stdout.reconfigure(encoding="utf-8")

class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.out=[]; s.skip=0
    def handle_starttag(s,t,a):
        if t in ("script","style","math","table","nav","footer"): s.skip+=1
        if t in ("h1","h2","h3","h4","h5"): s.out.append("\n\n### ")
        if t in ("p","li","figcaption","div") : s.out.append("\n")
    def handle_endtag(s,t):
        if t in ("script","style","math","table","nav","footer"): s.skip=max(0,s.skip-1)
    def handle_data(s,d):
        if not s.skip: s.out.append(d)
    def handle_startendtag(s,t,a):
        pass

src, dst = sys.argv[1], sys.argv[2]
h = open(src, encoding="utf-8", errors="ignore").read()
# math: keep alttext
h = re.sub(r'<math[^>]*alttext="([^"]*)"[^>]*>.*?</math>', lambda m: " $"+html.unescape(m.group(1))+"$ ", h, flags=re.S)
p = P(); p.feed(h)
t = "".join(p.out)
t = re.sub(r"[ \t]+", " ", t)
t = re.sub(r"\n\s*\n+", "\n\n", t)
# drop references section onwards
i = t.find("### References")
if i > 0: t = t[:i]
open(dst, "w", encoding="utf-8").write(t)
print(dst, len(t))
