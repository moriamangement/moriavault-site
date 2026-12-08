# Polish layer v1 — commercial-product skin over the terminal aesthetic.
# Idempotent: POLISH marker inside each <style>; markup patches guarded by sentinels.
import re, sys

POLISH = """
/*==POLISH v1==*/
:root{
  --bg:#0a0c10;--ink:#eef1f5;--dim:#a3adb8;--faint:#78828e;
  --accent:#e0a640;--accent-hi:#f2c268;--cool:#74a9ff;
  --line:#1b212b;--line2:#333e4e;
  --panel:#0f131a;--panel2:#161c28;
  --r:12px;--rs:8px;
  --elev:0 16px 48px -16px rgba(0,0,0,.7);
  --hair:rgba(255,255,255,.10);
}
body{
  background:
    radial-gradient(1200px 560px at 10% -10%,rgba(224,166,64,.08),transparent 62%),
    radial-gradient(1000px 520px at 92% -6%,rgba(116,169,255,.065),transparent 58%),
    var(--bg)!important;
  background-attachment:fixed;
  color:var(--ink);
}
a{color:var(--accent)}
::selection{background:rgba(224,166,64,.3)}
h1{font-weight:700;letter-spacing:-.02em}
.sub{color:var(--dim);font-size:14px;line-height:1.65}

/* nav — both variants */
header.mast,header{position:sticky;top:0;z-index:60;
  background:rgba(10,12,16,.82)!important;
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  border-bottom:1px solid var(--hair)!important;align-items:center}
.wordmark,.wm{color:var(--ink)!important}
nav a,.mastnav a{color:var(--dim);transition:color 80ms}
nav a:hover,.mastnav a:hover{color:var(--ink);text-decoration:none}

/* buttons */
.btn{display:inline-flex;align-items:center;gap:7px;
  background:linear-gradient(180deg,var(--accent-hi),var(--accent));
  color:#171208;font-weight:650;font-size:12.5px;letter-spacing:.01em;
  padding:8px 16px;border-radius:var(--rs);border:none;cursor:pointer;
  box-shadow:0 6px 20px -6px rgba(224,166,64,.45),inset 0 1px 0 rgba(255,255,255,.25);
  transition:transform 80ms ease,box-shadow 80ms ease;text-decoration:none;white-space:nowrap}
.btn:hover{transform:translateY(-1px);box-shadow:0 10px 26px -8px rgba(224,166,64,.55),inset 0 1px 0 rgba(255,255,255,.25);text-decoration:none;color:#171208}
.btn-ghost{display:inline-flex;align-items:center;gap:7px;
  color:var(--ink);font-weight:600;font-size:12.5px;
  padding:8px 16px;border-radius:var(--rs);
  border:1px solid var(--line2);background:rgba(255,255,255,.02);
  transition:border-color 80ms,background 80ms,color 80ms;text-decoration:none;white-space:nowrap}
.btn-ghost:hover{border-color:var(--accent);color:var(--accent);text-decoration:none;background:rgba(224,166,64,.06)}

/* eyebrow pill */
.eyebrow{display:inline-flex;align-items:center;gap:8px;
  font-family:ui-monospace,Consolas,monospace;font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;
  color:var(--dim);border:1px solid var(--hair);border-radius:999px;
  padding:5px 13px;background:rgba(255,255,255,.025);margin-bottom:18px}
.eyebrow .dot{width:6px;height:6px;border-radius:50%;background:var(--accent);box-shadow:0 0 10px rgba(224,166,64,.8)}

/* hero */
section.thesis{padding:84px 0 48px}
h1.thesis-l1,h1.thesis-l2{font-size:47px;font-weight:700;letter-spacing:-.028em;line-height:1.12}
h1.thesis-l2{color:var(--accent)}
p.thesis-sub{font-size:15px;max-width:660px;color:var(--dim);margin-top:16px;line-height:1.6}
.hero-cta{display:flex;gap:12px;margin-top:26px;align-items:center;flex-wrap:wrap}
.trust{margin-top:28px;color:var(--faint);font-size:11px;letter-spacing:.06em}
.trust b{color:var(--dim);font-weight:600}

/* stat cards */
.strip{border:none!important}
.strip .wrap{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding-top:10px;padding-bottom:36px}
.stat{border:1px solid var(--hair)!important;border-left:1px solid var(--hair)!important;
  border-radius:var(--rs);padding:16px 18px!important;
  background:linear-gradient(180deg,rgba(255,255,255,.03),rgba(255,255,255,.008)),var(--panel);
  transition:transform 80ms,border-color 80ms}
.stat:hover{transform:translateY(-1px);border-color:rgba(224,166,64,.45)!important}
.stat .v{font-size:24px;color:var(--ink)}
.stat .k{color:var(--faint)}

/* walker panel */
.walk-grid{border:1px solid var(--line2)!important;border-radius:var(--r);overflow:hidden;
  box-shadow:var(--elev);background:linear-gradient(180deg,var(--panel2),var(--panel));
  height:min(70vh,760px)!important}
.walk-cta{border-top:1px solid var(--hair);padding:12px 14px;font-size:11.5px;color:var(--dim);
  background:rgba(10,13,18,.4);font-family:ui-monospace,Consolas,monospace}
.walk-cta b{color:var(--ink);font-weight:600}
.walk-left{background:rgba(10,13,18,.55);border-right:1px solid var(--hair)!important}
.searchbox{border-bottom:1px solid var(--hair)!important}
.searchbox input{border-radius:var(--rs);background:#0b0e13;border-color:var(--line2)}
.searchbox input:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(224,166,64,.12)}
.sugg{border-radius:var(--rs);box-shadow:var(--elev);background:#121722;border-color:var(--line2)}
.sugg .item.active,.sugg .item:hover{background:rgba(224,166,64,.08)}
.legend{border-top:1px solid var(--hair)!important}
table.holders td{border-bottom:1px solid var(--hair)}
table.holders th{border-bottom:1px solid var(--line2)}
.chip{border-radius:999px;background:rgba(255,255,255,.03);border-color:var(--line2)}
.node rect{fill:#171f2e;stroke:#3d4a5e;rx:6}
.node text{fill:#d4dbe3}
.node.holder rect{stroke:#333e4e}
.node.holder text{fill:#a9b3bf}
.node.center rect{stroke:var(--accent)}
.edge{stroke:rgba(148,168,192,.45)}
.edge.hot{stroke:var(--accent)}
#wtip{border-radius:var(--rs);box-shadow:var(--elev);background:#121722;border-color:var(--line2)}
.walk-empty{padding:24px;color:var(--dim);font-size:12.5px}

/* pricing teaser cards */
section.teaser{border-top:none!important}
/* static pages: centered content column */
.wrapc{max-width:1080px;margin:0 auto}
.wrapc table{max-width:none!important}
.tiers{max-width:none!important;border-top:none!important;gap:14px}
.teaser .wrap{gap:14px;padding-top:30px;padding-bottom:8px}
.tier{border:1px solid var(--hair)!important;border-left:1px solid var(--hair)!important;
  border-radius:var(--r);padding:22px 24px!important;background:var(--panel);
  transition:transform 80ms,border-color 80ms}
.tier:hover{transform:translateY(-1px);border-color:var(--line2)!important}
.tier.hot{border-color:rgba(224,166,64,.5)!important;box-shadow:0 0 44px -14px rgba(224,166,64,.35)}
.tier .p{font-size:19px}
.teaser-note{border-top:none!important}
.teaser-note .wrap{padding-top:18px;padding-bottom:8px}

/* probe page */
main{flex:0 1 auto!important}
body{min-height:0!important}
.probe-title{font-size:30px;font-weight:700;letter-spacing:-.02em}
.probe-sub{font-size:14px}
.probe-form{border:1px solid var(--line2);border-radius:var(--r);overflow:hidden;box-shadow:var(--elev);background:var(--panel)}
.probe-form input{background:transparent;padding:16px 18px;font-size:15px}
.probe-form button{border-left:1px solid var(--hair)!important;background:linear-gradient(180deg,var(--accent-hi),var(--accent));transition:filter 80ms}
.probe-form button:hover{filter:brightness(1.06)}
.steps{border:none!important;gap:12px;margin-top:46px}
.step{border:1px solid var(--hair)!important;border-left:1px solid var(--hair)!important;border-radius:var(--r);background:var(--panel);padding:20px 22px!important}
.ghost{border:1px solid var(--hair);border-radius:var(--r);background:linear-gradient(180deg,rgba(255,255,255,.025),transparent),var(--panel);padding:20px 22px!important;margin-top:30px}
.grow{border-left:2px solid var(--line2)}
.tryrow{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.trychip{border-radius:999px}
.miss .try button{border-radius:var(--rs)}
.receipt{border-top-color:var(--hair)}

/* persistent probe sections */
.psect{margin-top:46px}
.psect h2{font-size:17px;font-weight:700;letter-spacing:-.01em}
.phead{display:flex;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap}
.pk{font-family:ui-monospace,Consolas,monospace;font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--faint)}
.codecard{border:1px solid var(--line2);border-radius:var(--r);background:#0c1017;box-shadow:var(--elev);overflow:hidden}
.cbar{display:flex;align-items:center;gap:6px;padding:10px 14px;border-bottom:1px solid var(--hair);background:rgba(255,255,255,.02)}
.cdot{width:9px;height:9px;border-radius:50%;background:var(--line2)}
.codecard pre{padding:16px 18px;font-size:12px;line-height:1.7;overflow-x:auto;color:var(--dim);font-family:ui-monospace,Consolas,monospace}
.jk{color:var(--cool)}.jv{color:var(--ink)}.jn{color:var(--accent)}.jc{color:var(--faint)}
.integr{display:flex;gap:10px;flex-wrap:wrap}
.ig{border:1px solid var(--hair);border-radius:999px;padding:6px 14px;font-size:11.5px;color:var(--dim);background:var(--panel);font-family:ui-monospace,Consolas,monospace}
.faq details{border:1px solid var(--hair);border-radius:var(--rs);background:var(--panel);padding:13px 16px;margin-top:8px}
.faq summary{cursor:pointer;font-weight:600;font-size:13px;list-style:none}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";float:right;color:var(--accent);font-family:ui-monospace,monospace}
.faq details[open] summary::after{content:"\\2013"}
.faq p{margin-top:9px;color:var(--dim);font-size:12.5px;line-height:1.6}
.ctaband{margin-top:46px;border:1px solid rgba(224,166,64,.35);border-radius:var(--r);
  background:linear-gradient(120deg,rgba(224,166,64,.1),rgba(116,169,255,.05));
  padding:26px 28px;display:flex;align-items:center;gap:20px;flex-wrap:wrap}
.cb-t{font-size:16px;font-weight:700;letter-spacing:-.01em}
.cb-s{color:var(--dim);font-size:12.5px;margin-top:3px}

/* generic code/pre on static pages */
pre{border:1px solid var(--hair);border-radius:var(--rs);background:#0c1017;padding:14px 16px;overflow-x:auto}
table{border-collapse:collapse}
td,th{border-color:var(--hair)!important}

/* footer */
footer{border-top:1px solid var(--hair)!important}
footer .fm,footer .prov{color:var(--dim)!important}
.hl{color:var(--accent)}
*::-webkit-scrollbar-thumb{border-radius:6px}

@media (max-width:900px){
  h1.thesis-l1,h1.thesis-l2{font-size:30px}
  .strip .wrap{grid-template-columns:repeat(2,1fr)}
  section.thesis{padding:52px 0 34px}
  .mast .tag{display:none}
}
/*==END POLISH==*/
"""

def strip_polish(s):
    return re.sub(r"/\*==POLISH v1==\*/.*?/\*==END POLISH==\*/", "", s, flags=re.S)

def add_polish(path):
    s = open(path, encoding="utf-8").read()
    s = strip_polish(s)
    i = s.rindex("</style>")
    s = s[:i] + POLISH + s[i:]
    open(path, "w", encoding="utf-8", newline="").write(s)
    print("polish ->", path)

# ---------- index tpl markup ----------
def patch_index():
    p = "index.html.tpl"
    s = open(p, encoding="utf-8").read()
    if 'class="eyebrow"' not in s:
        s = s.replace(
            '<div class="tag mono">per-pull evidence API</div>',
            '<div class="tag mono">per-pull evidence API</div>\n    <a class="btn" href="probe.html">Start free probe</a>')
        s = s.replace(
            '<h1 class="thesis-l1">Everyone sells claims about people.</h1>',
            '<div class="eyebrow"><span class="dot"></span>Live demo &middot; no signup &middot; source-traceable</div>\n    <h1 class="thesis-l1">Everyone sells claims about people.</h1>')
        s = s.replace(
            'so you pay for evidence you actually retrieved.</p>',
            'so you pay for evidence you actually retrieved.</p>\n    <div class="hero-cta"><a class="btn" href="probe.html">Probe the graph &rarr;</a><a class="btn-ghost" href="docs.html">Read the docs</a></div>\n    <div class="trust mono">Built source-direct on <b>SEC EDGAR</b> &mdash; <b>77,576</b> Form 13F filings &middot; <b>24,556,066</b> holdings rows &middot; every row cites its document</div>')
        s = s.replace(
            '<div class="tier"><div class="p">$0.15</div>',
            '<div class="tier hot"><div class="p">$0.15</div>')
        open(p, "w", encoding="utf-8", newline="").write(s)
        print("markup -> index.html.tpl")
    else:
        print("index already patched")

# ---------- probe tpl markup ----------
PROBE_SECTIONS = """
<div class="psect">
  <div class="phead"><h2>What comes back</h2><span class="pk">contract v0.2 &middot; illustrative shape</span></div>
  <div class="codecard">
    <div class="cbar"><span class="cdot"></span><span class="cdot"></span><span class="cdot"></span><span class="mono" style="font-size:10.5px;color:var(--faint);margin-left:6px">GET /v1/company/X-ENERGY%20INC/holders</span></div>
    <pre>{
  <span class="jk">"company"</span>: <span class="jv">"X-ENERGY INC"</span>,
  <span class="jk">"period"</span>: <span class="jv">"30-JUN-2026"</span>,
  <span class="jk">"holders"</span>: [ {
    <span class="jk">"name"</span>: <span class="jv">"AMAZON COM INC"</span>,
    <span class="jk">"cik"</span>: <span class="jv">"0001018724"</span>,
    <span class="jk">"value_usd"</span>: <span class="jn">1210000000</span>,
    <span class="jk">"source"</span>: <span class="jv">"SEC Form 13F"</span>,
    <span class="jk">"accession"</span>: <span class="jv">"0001018724-26-XXXXXX"</span>,  <span class="jc">// pointer to the filing</span>
    <span class="jk">"receipt_id"</span>: <span class="jv">"rc_&hellip;"</span>,               <span class="jc">// replayable pull</span>
    <span class="jk">"verified_at"</span>: <span class="jv">"2026-12-05"</span>
  } ],
  <span class="jk">"credits_charged"</span>: <span class="jn">0.15</span>,   <span class="jc">// misses cost nothing; cache hits free</span>
  <span class="jk">"cache"</span>: <span class="jv">"miss"</span>,
  <span class="jk">"denominator"</span>: <span class="jv">"24,556,066 holdings rows searched"</span>
}</pre>
  </div>
</div>
<div class="psect">
  <div class="phead"><h2>Machine surfaces</h2><span class="pk">no dashboard required</span></div>
  <div class="integr">
    <span class="ig">REST &middot; bearer keys</span><span class="ig">OpenAPI 0.2 contract</span><span class="ig">llms.txt</span><span class="ig">per-row receipt ids</span><span class="ig">credits_charged echo</span><span class="ig">honest 404 + denominator</span>
  </div>
</div>
<div class="psect faq">
  <div class="phead"><h2>Questions a buyer asks</h2></div>
  <details open><summary>Where does the data come from?</summary><p>SEC EDGAR Form 13F filings, parsed source-direct: 77,576 filings, 24,556,066 holdings rows, 11,772 named managers. No brokers, no resellers, no model guesses.</p></details>
  <details><summary>What is a receipt?</summary><p>Every returned row cites the filing that produced it &mdash; CIK, accession pointer, report period, verified timestamp. You can click through to the document or replay the exact pull later.</p></details>
  <details><summary>What does an honest miss look like?</summary><p>If a name is not in the evidence, you get a miss with the denominator we searched &mdash; never an invented row. Misses cost nothing.</p></details>
  <details><summary>How is it priced?</summary><p>Per pull: $0.15 verified contact, $2.00 company dossier, $0.10 source-page dork. Cache hits are free forever. No seats, no annual contract.</p></details>
</div>
<div class="ctaband">
  <div><div class="cb-t">The demo is the pitch.</div><div class="cb-s">Unlimited probes on the 600-company slice &middot; 10 authenticated API probes / month &middot; no card.</div></div>
  <div style="margin-left:auto;display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="index.html">See the full graph demo</a><a class="btn-ghost" href="pricing.html">Pricing</a></div>
</div>
"""

def patch_probe():
    p = "probe.html.tpl"
    s = open(p, encoding="utf-8").read()
    if 'class="psect"' not in s:
        s = s.replace("Type below for the live dossier", "Type above for the live dossier")
        # insert persistent sections after #result closes, inside .wrap
        s = s.replace("""</div>
  </div>
</main>""", """</div>
""" + PROBE_SECTIONS + """  </div>
</main>""", 1)
        open(p, "w", encoding="utf-8", newline="").write(s)
        print("markup -> probe.html.tpl")
    else:
        print("probe already patched")

# ---------- static pages nav CTA ----------
def patch_static():
    for f in ("evidence.html", "pricing.html", "status.html", "docs.html"):
        s = open(f, encoding="utf-8").read()
        if 'class="btn"' not in s:
            s = s.replace('<span class="tag">every fact carries a document</span>',
                          '<span class="tag">every fact carries a document</span>\n<a class="btn" href="probe.html">Free probe</a>')
            s = s.replace('<span class="tag">', '<span class="tag">')  # no-op guard
            # pages whose tag text differs — put the button right after the existing tag
            if 'class="btn"' not in s:
                s = re.sub(r'(<span class="tag">[^<]*</span>)', r'\1\n<a class="btn" href="probe.html">Free probe</a>', s, count=1)
            open(f, "w", encoding="utf-8", newline="").write(s)
            print("cta ->", f)
        else:
            print("cta ok ->", f)

def wrap_static():
    for f in ("evidence.html", "pricing.html", "status.html", "docs.html"):
        s = open(f, encoding="utf-8").read()
        if "wrapc" not in s.split("</style>")[1]:  # markup guard (CSS has the class)
            i = s.index("</header>") + len("</header>")
            j = s.index("<footer")
            s = s[:i] + "\n<div class=\"wrapc\">" + s[i:j] + "</div>\n" + s[j:]
            open(f, "w", encoding="utf-8", newline="").write(s)
            print("wrapc ->", f)
        else:
            print("wrapc ok ->", f)

add_polish("index.html.tpl")
add_polish("probe.html.tpl")
for f in ("evidence.html", "pricing.html", "status.html", "docs.html"):
    add_polish(f)
patch_index()
patch_probe()
patch_static()
wrap_static()
print("DONE")
