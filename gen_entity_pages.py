# gen_entity_pages.py — renders data/company_pages/*.json into static entity
# evidence pages under entity/<slug>.html + an entity/index.html hub.
# House rules enforced by assertions: zero external requests (no http(s)
# src/href except moriavault.com self-links), no 'const' in inline JS,
# JSON-LD parses and uses only @context/@type/@id keywords (no emails/PII).
# Stdlib only. Idempotent: full rebuild of entity/ from the JSONs.
import json, re, html, pathlib, collections

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "data" / "company_pages"
OUT = ROOT / "entity"
SITE = "https://moriavault.com"
AS_OF = "2026-12-25"

def esc(s):
    return html.escape(str(s), quote=True)

def usd(v):
    return "${:,.0f}".format(v) if v is not None else "—"

def slug_of(fname):
    return pathlib.Path(fname).stem

def jsonld_block(obj):
    # </script> inside a JSON string would terminate the island
    return json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")

def org_ld(d, slug):
    url = f"{SITE}/entity/{slug}.html"
    ld = {"@context": "https://schema.org", "@type": "Organization", "@id": url,
          "name": d["company"], "url": url,
          "description": (f"Company evidence page: SEC Form D funding history, 13F "
                          f"institutional holders, named investors and placement "
                          f"agents for {d['company']}, graded with receipts.")}
    inds = [r.get("industry") for r in d.get("funding", {}).get("rounds", []) if r.get("industry")]
    if inds:
        ld["industry"] = collections.Counter(inds).most_common(1)[0][0]
    if d.get("company_id") is not None:
        ld["identifier"] = {"@type": "PropertyValue", "propertyID": "SEC company identifier",
                            "value": str(d["company_id"])}
    # foundingDate: not present in the source JSONs — omitted, never invented.
    return ld

STYLE = """
:root{color-scheme:dark light;--foreground:#e8e6e1;--muted-foreground:#9aa0a8;--accent:#c9a86a;--border:#2a2f36;--card:#161a1f}
body{font:16px/1.65 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:2.5rem 1.25rem;color:var(--foreground)}
h1{font-size:1.9rem;letter-spacing:.01em;margin:0 0 .4rem}
h2{font-size:1.05rem;margin:2.2rem 0 .6rem;color:var(--accent);text-transform:uppercase;letter-spacing:.08em}
p,li{color:var(--foreground)}
a{color:var(--accent)}
code{font:13px ui-monospace,Consolas,monospace;color:var(--muted-foreground);word-break:break-all}
.badge{display:inline-block;font-size:.72rem;letter-spacing:.12em;text-transform:uppercase;border:1px solid var(--border);border-radius:99px;padding:.15rem .6rem;color:var(--muted-foreground);margin-bottom:1rem}
.note{border-left:3px solid var(--accent);padding:.5rem .9rem;background:var(--card);color:var(--muted-foreground);font-size:.92rem}
table{border-collapse:collapse;width:100%;font-size:.95rem;margin:.4rem 0}
th,td{border:1px solid var(--border);padding:.5rem .7rem;text-align:left;vertical-align:top}
th{color:var(--accent);font-weight:600}
td.num{text-align:right;font-family:ui-monospace,Consolas,monospace;white-space:nowrap}
.empty{color:var(--muted-foreground);font-size:.92rem;margin:.3rem 0}
.btn{display:inline-block;background:var(--accent);color:#0d0f12;font-weight:600;text-decoration:none;border-radius:6px;padding:.65rem 1.2rem;margin:.4rem .5rem .4rem 0}
.btn-ghost{display:inline-block;border:1px solid var(--accent);color:var(--accent);text-decoration:none;border-radius:6px;padding:.65rem 1.2rem;margin:.4rem 0}
footer{margin-top:3rem;padding-top:1.2rem;border-top:1px solid var(--border);font-size:.85rem;color:var(--muted-foreground)}
@media(max-width:40rem){th,td{font-size:.85rem;padding:.4rem .5rem}}
@media(prefers-color-scheme:light){:root{--foreground:#1c1e22;--muted-foreground:#5a5d63;--accent:#8a6414;--border:#d8d4cc;--card:#f0eee9}.btn{color:#faf9f6}}
"""

def head(title, desc, slug, ld):
    canonical = f"{SITE}/entity/{slug}.html"
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{canonical}">
<meta property="og:type" content="article">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:site_name" content="Moria Vault">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">{jsonld_block(ld)}</script>
<style>{STYLE}</style>
</head>
<body>
"""

def table(headers, rows):
    out = ["<table><tr>" + "".join(f"<th>{esc(h)}</th>" for h in headers) + "</tr>"]
    for r in rows:
        out.append("<tr>" + "".join(c for c in r) + "</tr>")
    out.append("</table>")
    return "".join(out)

def td(text, num=False):
    return f'<td class="num">{text}</td>' if num else f"<td>{text}</td>"

def render_company(d, slug):
    name = d["company"]
    funding = d.get("funding", {})
    rounds = funding.get("rounds", [])
    holders = d.get("institutional_holders", [])
    people = d.get("people", [])
    investors = d.get("named_investors", [])
    agents = d.get("placement_agents", [])
    receipt = d.get("receipt", {})
    inds = sorted({r["industry"] for r in rounds if r.get("industry")})
    first = min((r["date"] for r in rounds if r.get("date")), default=None)
    last = max((r["date"] for r in rounds if r.get("date")), default=None)

    desc = (f"{name}: {funding.get('filings', 0)} SEC Form D filings, "
            f"{usd(funding.get('total_usd'))} raised, 13F holders, named investors "
            f"and placement agents — evidence-graded sample page. As of {AS_OF}.")
    parts = [head(f"{name} — ownership evidence — Moria Vault", desc, slug, org_ld(d, slug))]
    parts.append('<span class="badge">Moria Vault · entity evidence page</span>\n')
    parts.append(f"<h1>{esc(name)}</h1>\n")
    parts.append(f'<p class="note">Static sample rendered from filed bytes (SEC Form D + 13F). '
                 f"Receipt: source <b>{esc(receipt.get('source', '—'))}</b>, grade "
                 f"<b>{esc(receipt.get('grade', '—'))}</b>, as of <b>{esc(receipt.get('as_of', '—'))}</b>. "
                 f"The live endpoint returns the full record with a receipt_id per value.</p>\n")

    # key facts
    facts = [("Domain", esc(d["domain"]) if d.get("domain") else "—"),
             ("Company ID", str(d["company_id"]) if d.get("company_id") is not None else "—"),
             ("Cohorts", esc(d.get("cohorts", "—"))),
             ("Total raised (Form D)", usd(funding.get("total_usd"))),
             ("Form D filings", str(funding.get("filings", "—"))),
             ("First round", esc(first) if first else "—"),
             ("Last round", esc(last) if last else "—"),
             ("Industry group(s)", esc(", ".join(inds)) if inds else "—")]
    parts.append("<h2>Key facts</h2>\n")
    parts.append(table(["Fact", "Value"], [[td(a), td(b)] for a, b in facts]) + "\n")

    # rounds
    parts.append("<h2>Funding rounds (SEC Form D)</h2>\n")
    if rounds:
        rows = [[td(esc(r.get("date", "—"))), td(usd(r.get("amount_usd")), num=True),
                 td(esc(r.get("industry", "—")))] for r in rounds]
        parts.append(table(["Date", "Amount", "Industry group"], rows) + "\n")
    else:
        parts.append('<p class="empty">No rounds in this sample slice — pull live via the API.</p>\n')

    # holders
    parts.append("<h2>Institutional holders (13F)</h2>\n")
    if holders:
        rows = [[td(esc(h.get("manager", "—"))), td(esc(h.get("cik", "—"))),
                 td(("${:,.1f}M").format(h["value_musd"]) if h.get("value_musd") is not None else "—", num=True)]
                for h in holders]
        parts.append(table(["Manager", "CIK", "Reported value"], rows) + "\n")
    else:
        parts.append('<p class="empty">No 13F holder rows in this sample slice — pull live via '
                     '<code>GET /v1/13f/&lt;company&gt;</code>.</p>\n')

    # people
    parts.append("<h2>People</h2>\n")
    if people:
        rows = [[td(esc(p.get("name", "—"))), td(esc(p.get("title", "—"))),
                 td(esc(p.get("seniority", "—"))),
                 td(f"<code>{esc(p['linkedin'])}</code>" if p.get("linkedin") else "—")]
                for p in people]
        parts.append(table(["Name", "Title", "Seniority", "LinkedIn"], rows) + "\n")
    else:
        parts.append('<p class="empty">No people rows in this sample slice — pull live via the API.</p>\n')

    # named investors
    parts.append("<h2>Named investors (Form D signatories)</h2>\n")
    if investors:
        rows = []
        for ni in investors:
            loc = ", ".join(x for x in (ni.get("city"), ni.get("state")) if x) or "—"
            email = (f"<code>{esc(ni['email'])}</code>"
                     if ni.get("email") and ni.get("email_domain_verified") else "—")
            li = ni.get("linkedin")
            rows.append([td(esc(ni.get("name", "—"))), td(esc(ni.get("role", "—"))),
                         td(esc(ni.get("employer")) if ni.get("employer") else "—"),
                         td(esc(loc)), td(usd(ni.get("sold_usd")), num=True),
                         td(esc(ni.get("tier", "—"))), td(email),
                         td(f"<code>{esc(li)}</code>" if li else "—")])
        parts.append(table(["Name", "Role", "Employer", "Location", "Sold", "Tier",
                            "Email (domain-verified)", "LinkedIn"], rows) + "\n")
    else:
        parts.append('<p class="empty">No named investors in this sample slice — pull live via '
                     '<code>GET /v1/company-page/&lt;key&gt;</code>.</p>\n')

    # placement agents
    parts.append("<h2>Placement agents (CRD-registered)</h2>\n")
    if agents:
        rows = [[td(esc(a.get("name", "—"))), td(esc(a.get("crd", "—"))),
                 td(esc(", ".join(x for x in (a.get("city"), a.get("state")) if x) or "—")),
                 td(esc(a.get("round_date", "—")))] for a in agents]
        parts.append(table(["Firm", "CRD", "Location", "Round date"], rows) + "\n")
    else:
        parts.append('<p class="empty">No placement agents in this sample slice — pull live via '
                     '<code>GET /v1/company-page/&lt;key&gt;</code>.</p>\n')

    # CTA
    parts.append("<h2>Pull this page live via the API</h2>\n")
    parts.append(f'<p>The full record — every round, holder, person, named investor and '
                 f'placement agent, each with grade, source document, verified_at date and '
                 f'receipt_id — is one pull: <code>GET /v1/company-page/{esc(slug)}</code> '
                 f'($2.00, charged only on verified value).</p>\n')
    parts.append('<p><a class="btn" href="../docs.html">Read the API docs</a>'
                 '<a class="btn-ghost" href="../pricing.html">Pricing</a>'
                 '<a class="btn-ghost" href="index.html">All entity pages</a>'
                 '<a class="btn-ghost" href="../probe.html">Free probe</a></p>\n')
    parts.append(f'<footer>© 2026 Moria Vault · data as of {esc(receipt.get("as_of", "2026"))} · '
                 f'corrections: <a href="../docs.html">docs</a> · <a href="../pricing.html">pricing</a> · '
                 f'<a href="../index.html">Home</a></footer>\n</body>\n</html>')
    return "".join(parts)

def render_hub(pages):
    desc = (f"Static entity evidence pages: {len(pages)} sample companies with SEC Form D "
            f"funding history, 13F holders, named investors and placement agents. As of {AS_OF}.")
    ld = {"@context": "https://schema.org", "@type": "ItemList", "name": "Moria Vault entity pages",
          "url": f"{SITE}/entity/", "numberOfItems": len(pages)}
    parts = [head("Entity pages — company evidence samples — Moria Vault", desc, "index", ld)]
    parts.append('<span class="badge">Moria Vault · entity pages</span>\n')
    parts.append("<h1>Entity pages</h1>\n")
    parts.append(f'<p class="note">{len(pages)} sample company evidence pages rendered from filed '
                 f'bytes (SEC Form D + 13F), as of {AS_OF}. Each page links the live API pull. '
                 f'The full private-capital leaderboard — 5,216 US issuers that sold $50M+ since '
                 f'2008 — lives on <a href="../unicorn.html">The Private Capital Index</a> and '
                 f'behind <code>GET /v1/index</code>.</p>\n')
    parts.append("<h2>All pages, ranked by total raised</h2>\n")
    rows = []
    for i, p in enumerate(sorted(pages, key=lambda x: -(x["total"] or 0)), 1):
        counts = " · ".join(f"{p[k]} {lbl}" for k, lbl in
                            [("holders", "holders"), ("people", "people"),
                             ("investors", "investors"), ("agents", "agents")])
        rows.append([td(str(i), num=True), td(f'<a href="{esc(p["slug"])}.html">{esc(p["name"])}</a>'),
                     td(esc(p["industry"]) or "—"), td(usd(p["total"]), num=True),
                     td(str(p["filings"]), num=True), td(esc(p["last"]) or "—"), td(esc(counts))])
    parts.append(table(["#", "Company", "Industry", "Total raised", "Filings", "Last round", "Rows on file"], rows) + "\n")
    parts.append('<p><a class="btn" href="../docs.html">API docs</a>'
                 '<a class="btn-ghost" href="../pricing.html">Pricing</a>'
                 '<a class="btn-ghost" href="../unicorn.html">Private Capital Index</a></p>\n')
    parts.append(f'<footer>© 2026 Moria Vault · <a href="../index.html">Home</a> · '
                 f'<a href="../llms.txt">llms.txt</a> · <a href="../llms-full.txt">llms-full.txt</a></footer>\n</body>\n</html>')
    return "".join(parts)

# ---- assertions (house speed DNA) ----
EXT = re.compile(r'(?:href|src)="(https?://[^"]+)"', re.I)
ALLOWED_HOST = re.compile(r'^https?://(?:www\.)?moriavault\.com/', re.I)
SCRIPT = re.compile(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', re.S | re.I)
AT_KEYS = {"@context", "@type", "@id"}

def check_page(text, path):
    errs = []
    for url in EXT.findall(text):
        if not ALLOWED_HOST.match(url):
            errs.append(f"external ref: {url}")
    for body in SCRIPT.findall(text):
        if re.search(r'\bconst\b', body):
            errs.append("'const' in inline JS")
        if 'src=' in body.lower():
            errs.append("suspicious src in inline script")
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S):
        try:
            obj = json.loads(block.replace("<\\/", "</"))
        except Exception as e:
            errs.append(f"JSON-LD parse fail: {e}")
            continue
        def walk(o):
            if isinstance(o, dict):
                for k, v in o.items():
                    if k.startswith("@") and k not in AT_KEYS:
                        errs.append(f"stray JSON-LD key: {k}")
                    walk(v)
            elif isinstance(o, list):
                for v in o:
                    walk(v)
            elif isinstance(o, str) and "@" in o:
                errs.append(f"'@' in JSON-LD string value: {o[:60]}")
        walk(obj)
    if errs:
        raise AssertionError(f"{path.name}: " + "; ".join(errs))

def main():
    OUT.mkdir(exist_ok=True)
    pages, meta = 0, []
    for f in sorted(SRC.glob("*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        slug = slug_of(f.name)
        text = render_company(d, slug)
        check_page(text, OUT / f"{slug}.html")
        (OUT / f"{slug}.html").write_text(text, encoding="utf-8")
        pages += 1
        rounds = d.get("funding", {}).get("rounds", [])
        inds = sorted({r["industry"] for r in rounds if r.get("industry")})
        meta.append({"slug": slug, "name": d["company"],
                     "total": d.get("funding", {}).get("total_usd"),
                     "filings": d.get("funding", {}).get("filings"),
                     "last": max((r["date"] for r in rounds if r.get("date")), default=None),
                     "industry": inds[0] if inds else None,
                     "holders": len(d.get("institutional_holders", [])),
                     "people": len(d.get("people", [])),
                     "investors": len(d.get("named_investors", [])),
                     "agents": len(d.get("placement_agents", []))})
    hub = render_hub(meta)
    check_page(hub, OUT / "index.html")
    (OUT / "index.html").write_text(hub, encoding="utf-8")
    print(f"GENERATED {pages} entity pages + hub -> {OUT}")
    print(f"ASSERTIONS OK: no external refs, no 'const', JSON-LD clean on {pages + 1} files")

if __name__ == "__main__":
    main()
