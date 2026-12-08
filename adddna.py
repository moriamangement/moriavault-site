"""Add speed DNA to all live pages: speculation rules + SW registration.
Idempotent — skips files that already carry the markers."""
import pathlib, json

root = pathlib.Path(r"C:/Users/Lucas Percy/moriavault-site")
PAGES = ["index.html.tpl", "probe.html.tpl", "evidence.html", "pricing.html",
         "status.html", "docs.html"]
ALL = ["index.html", "probe.html", "evidence.html", "pricing.html", "status.html", "docs.html"]
SW_SNIPPET = ('<script>if("serviceWorker" in navigator){navigator.serviceWorker'
              '.register("sw.js",{scope:"./"}).catch(function(){});}</script>')

for name in PAGES:
    p = root / name
    h = p.read_text(encoding="utf-8")
    own = name.replace(".tpl", "")
    changed = False
    if "speculationrules" not in h:
        urls = [u for u in ALL if u != own]
        rules = {"prefetch": [{"urls": urls, "eagerness": "moderate"}]}
        if own == "index.html":
            rules["prerender"] = [{"urls": ["probe.html"], "eagerness": "moderate"}]
        block = ('<script type="speculationrules">'
                 + json.dumps(rules, separators=(",", ":")) + "</script>")
        anchor = "<style>"
        i = h.index(anchor)
        h = h[:i] + block + "\n" + h[i:]
        changed = True
    if "serviceWorker" not in h:
        j = h.rindex("</body>")
        h = h[:j] + SW_SNIPPET + h[j:]
        changed = True
    if changed:
        p.write_text(h, encoding="utf-8")
        print("DNA ->", name)
    else:
        print("skip", name)
print("done")
