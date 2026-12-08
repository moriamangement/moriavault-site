"""Inline data-URI favicon on every page (kills the /favicon.ico 404, zero extra requests)."""
import pathlib

root = pathlib.Path(r"C:/Users/Lucas Percy/moriavault-site")
SVG = ("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>"
       "<rect width='32' height='32' fill='%230b0d10'/>"
       "<rect x='1' y='1' width='30' height='30' fill='none' stroke='%23d9a441' stroke-width='2'/>"
       "<text x='16' y='23' font-family='monospace' font-size='18' font-weight='bold' "
       "fill='%23d9a441' text-anchor='middle'>M</text></svg>")
LINK = f"<link rel=\"icon\" href=\"data:image/svg+xml,{SVG}\">\n"

for name in ("index.html.tpl", "probe.html.tpl", "evidence.html", "pricing.html",
             "status.html", "docs.html"):
    p = root / name
    h = p.read_text(encoding="utf-8")
    if "rel=\"icon\"" in h:
        print("skip", name); continue
    i = h.index("<title>")
    p.write_text(h[:i] + LINK + h[i:], encoding="utf-8")
    print("favicon ->", name)
