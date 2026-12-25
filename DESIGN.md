# Moria Vault — DESIGN.md

House design system, written for humans and coding agents. Spec follows the
[design.md](https://github.com/google-labs-code/design.md) convention (see also
[VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md)).

## Hard constraints (check these before any change)

1. **Zero external requests.** No CDN fonts, scripts, icons, analytics. Icons are inline SVG.
   Fonts are the system stack. Charts are inline SVG. Data ships inline (`<script type="application/json">`).
2. **No build step.** Every page is a single self-contained HTML file with inline CSS/JS.
3. **No-JS safety.** Content must be fully visible with JavaScript disabled; animations are
   progressive enhancement only (see Motion).
4. **Speed DNA.** Every transition ≤120ms. No spinners, no skeleton loaders, no layout shift.
5. **G-W1 (PII):** no personal contact data on public pages — institution-level only.
6. **G-W2 (numbers):** published counts byte-match COVERAGE. Do not invent, round, or reformat:
   holdings **24,556,066** · 13F filings **77,576** · census **510,677,371** persons / **8,360,945**
   companies · as-of **2026-12-06**. Vendor numbers quoted in comparisons must carry their source
   and as-of date, or the literal words "not public".

## Voice

Forensic ledger. Calm, precise, evidence-first. No hype words, no fake urgency, no emoji in copy.
Every claim names its document; every table row can answer "where did this come from?".
Where we can't verify something, we publish the absence instead of an estimate.

## Palette

Dark (default, index/probe/docs/evidence/status/pricing):

- `--bg #0b0d10` · `--ink #e6e8ea` · `--dim #8b9298` · `--hair #1e2328` · `--rs 10px`
- Accent gold `#d9a441` — reserved for links, key figures, and CTAs. Never body text.

Light (learn/, compare/, 404):

- bg `#faf9f6` · ink `#1c1e22` · muted `#33363c` · hairline `#d8d4cc`
- Accent `#c9a86a` links / `#8a6414` headings (AA-checked on this background).

Both modes ship together via `prefers-color-scheme`; never ship a mode toggle script.

## Type

- Stack: `ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif`; mono:
  `ui-monospace,Consolas,monospace` for numbers, identifiers, code, badges.
- Body 16px/1.65; H1 1.9–2.2rem with `letter-spacing:-.01em`; H2 in ledgers uses
  small-caps gold with `.08em` tracking.
- Numbers: `Intl.NumberFormat('en')` in UI; byte-exact strings in copy (G-W2).

## Components

- `.btn` gold fill, dark text, 1px lift + soft gold glow on hover; `.btn-ghost` hairline outline.
- `.note` — gold left-rule callout for framing claims (always cites its source).
- Tables — hairline borders, gold header row, first column no-wrap. Used for every
  price/provenance comparison; no cards-for-tables gimmicks.
- `.badge` — uppercase pill for page tags ("Moria Vault vs PitchBook").
- Footer — © line, contact mailto, cross-links to probe/pricing/evidence/status, corrections
  address on claim-bearing pages.

## Motion

- **Reveal pattern** (adapted from AOS/scrollreveal, ~15 lines, zero-dep): elements carry
  `data-rv`; `IntersectionObserver` adds `.rv-in` (10px rise, 120ms ease-out, once,
  threshold .12). Hidden state is scoped to `html.js` so no-JS clients see everything;
  disabled under `prefers-reduced-motion`.
- Page-to-page speed comes from `speculationrules` prefetch/prerender, not JS routers.
- The site deliberately does **not** use: GSAP/anime/motion (weight), particles/canvas
  backgrounds (wrong register for a financial evidence product), confetti, typing effects.

## File map

`index.html` (+ `index.html.tpl` template, gitignored) · `probe/pricing/docs/evidence/status.html` ·
`learn/` · `compare/` · `dealpartners/` · `agentskill/` · `agents.md` · `llms.txt` ·
`sw.js` (versioned SHELL, bump on file additions) · `sitemap.xml` · `404.html` · `favicon.ico` ·
`robots.txt` · `CNAME`.
