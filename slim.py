"""Live-site data slim: name cleanup + edge externalization.
- collapse multi-space junk in names (data-quality bug: '23Andme     Holding     Co')
- move EDGES (598KB, name-strings per edge) out of the inline island into
  data/edges.json as index triples -> page paints from ~700KB, graph loads on idle.
Idempotent: skips if slice.json already has no edges.
"""
import json, re, pathlib

root = pathlib.Path(r"C:/Users/Lucas Percy/moriavault-site")
p = root / "data" / "slice.json"
D = json.loads(p.read_text(encoding="utf-8"))

def clean(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()

if "edges" not in D:
    print("already slimmed"); raise SystemExit

edges = D.pop("edges")
# clean names everywhere
for c in D["companies"]:
    c["name"] = clean(c["name"])
    for m in c.get("mgrs", []):
        m["name"] = clean(m["name"])
for h in D["holders"]:
    h["name"] = clean(h["name"])
    h["cos"] = sorted({clean(x) for x in h.get("cos", []) if clean(x)})

# index triples
co_names = [c["name"] for c in D["companies"]]
co_ix = {n: i for i, n in enumerate(co_names)}
via_names = sorted({clean(e["via"]) for e in edges})
via_ix = {n: i for i, n in enumerate(via_names)}
b_ix = {n: i for i, n in enumerate(co_names)}

triples = []
dropped = 0
for e in edges:
    a, b, v = clean(e["a"]), clean(e["b"]), clean(e["via"])
    if a in co_ix and b in co_ix:
        triples.append([co_ix[a], co_ix[b], via_ix[v]])
    else:
        dropped += 1

E = {"cn": co_names, "vn": via_names, "e": triples}
(root / "data" / "edges.json").write_text(
    json.dumps(E, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
p.write_text(json.dumps(D, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
print("slice:", p.stat().st_size, "B | edges:", (root/"data"/"edges.json").stat().st_size,
      "B | triples:", len(triples), "dropped:", dropped)
