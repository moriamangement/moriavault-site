/* Moria Vault — the apparatus layer.
   Census telemetry, the tasking console readout, and the 13F rail.
   Every figure on the page is read from data/slice.json; no count is typed into markup.
   Receipts shown here are local FNV-1a digests of the source row (the API issues the signed receipt).
   The drill layer (js/drill.js) adds the sample-island loop: company dossier, person profile. */

import { initDrill } from './drill.js';

const fmtInt = n => Number(n).toLocaleString('en-US');
const fmtM = v => (v / 1e6).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function digest(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'rc_' + h.toString(16).padStart(8, '0');
}

/* same-origin JSON, read synchronously during module parse so the load-hold makes
   one-shot headless screenshots deterministic; resolves null on failure so the
   scene never waits on it forever */
export function loadSlice() {
  try {
    const x = new XMLHttpRequest();
    x.open('GET', 'data/slice.json', false);
    x.send();
    if (x.status === 200) return Promise.resolve(JSON.parse(x.responseText));
  } catch (e) { console.warn('slice.json sync read failed', e); }
  return fetch('data/slice.json')
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .catch(e => { console.warn('slice.json unavailable', e); return null; });
}

/* telemetry band + every [data-num] field */
export function renderCensus(data) {
  const n = data && data.numbers;
  const band = document.getElementById('telemetry');
  band.textContent = '';
  const cell = (k, v) => { const c = el('span', 'tm'); c.append(el('span', 'tm-k', k), el('span', 'tm-v', v)); band.append(c); };
  if (!n) { cell('CENSUS', 'OFFLINE'); return; }
  cell('PERSONS', fmtInt(n.persons));
  cell('COMPANIES', fmtInt(n.companies));
  cell('HOLDINGS', fmtInt(n.holdings_13f));
  cell('MANAGERS', fmtInt(n.named_managers));
  cell('AS OF', n.as_of);
  document.querySelectorAll('[data-num]').forEach(e => {
    const v = n[e.dataset.num];
    if (v != null) e.textContent = typeof v === 'number' ? fmtInt(v) : v;
  });
}

/* tasking console: objective chips, free-text sight, graded readout, 13F rail */
export function initConsole(data, conciergeURL) {
  const $ = id => document.getElementById(id);
  const numbers = (data && data.numbers) || null;
  const companies = (data && data.companies) || [];
  const asOf = numbers ? numbers.as_of : '';
  const TOP = 6;
  const drill = initDrill({ numbers, asOf });

  // institution index: one record per filer CIK
  const mgrs = new Map();
  for (const c of companies) for (const m of c.mgrs || []) {
    let r = mgrs.get(m.cik);
    if (!r) mgrs.set(m.cik, r = { cik: m.cik, name: m.name, value: 0, holds: [] });
    r.value += m.value;
    r.holds.push({ company: c.name, period: c.period, value: m.value });
  }
  const byCount = [...mgrs.values()].sort((a, b) => b.holds.length - a.holds.length || b.value - a.value);
  const byValue = [...mgrs.values()].sort((a, b) => b.value - a.value);
  const byHolders = [...companies].sort((a, b) => b.n - a.n || b.value - a.value);
  const byCoValue = [...companies].sort((a, b) => b.value - a.value);

  const mgrRow = r => ({ record: r.name, detail: `${r.holds.length} positions in the slice`, value: r.value, source: `13F-HR CIK ${r.cik}`, key: r.cik });
  const coRow = c => ({ record: c.name, detail: `${c.n} filers, period ${c.period}`, value: c.value, source: `13F-HR ${c.period}`, key: c.name + c.period });
  const holderRow = (m, c) => ({ record: m.name, detail: `holds ${c.name}, ${c.period}`, value: m.value, source: `13F-HR CIK ${m.cik}`, key: m.cik + c.name + c.period });
  const posRow = (h, r) => ({ record: h.company, detail: `filed by ${r.name}, ${h.period}`, value: h.value, source: `13F-HR CIK ${r.cik}`, key: r.cik + h.company + h.period });

  const Q = {
    investors: () => ({ query: 'Filers with the most positions', rows: byCount.slice(0, TOP).map(mgrRow) }),
    capital: () => ({ query: 'Filers with the deepest reported value', rows: byValue.slice(0, TOP).map(mgrRow) }),
    deals: () => ({ query: 'Companies with the widest holder base', rows: byHolders.slice(0, TOP).map(coRow) }),
    comps: () => ({ query: 'Companies with the largest reported value', rows: byCoValue.slice(0, TOP).map(coRow) }),
    holders: c => ({ query: `Holders of ${c.name}`, rows: [...c.mgrs].sort((a, b) => b.value - a.value).slice(0, TOP).map(m => holderRow(m, c)) }),
    book: r => ({ query: `Positions filed by ${r.name}`, rows: [...r.holds].sort((a, b) => b.value - a.value).slice(0, TOP).map(h => posRow(h, r)) })
  };
  const GOALS = [
    ['Raise capital', Q.capital],
    ['Find investors', Q.investors],
    ['Source deals', Q.deals],
    ['Sell a company', Q.comps],
    ['Diligence a counterparty', () => byHolders[0] ? Q.holders(byHolders[0]) : Q.deals()],
    ['Map a network', () => byCount[0] ? Q.book(byCount[0]) : Q.investors()]
  ];

  const state = { goal: null };
  const chipsEl = $('chips');
  const chips = GOALS.map(([label, run]) => {
    const b = el('button', 'chip', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { press(b); render(label, run()); });
    chipsEl.append(b);
    return b;
  });
  function press(btn) { chips.forEach(c => c.setAttribute('aria-pressed', String(c === btn))); }

  function search(text) {
    const t = text.toLowerCase();
    const co = companies.find(c => c.name.toLowerCase().includes(t));
    if (co) return Q.holders(co);
    const m = byCount.find(r => r.name.toLowerCase().includes(t));
    if (m) return Q.book(m);
    /* honest miss: never dress an unrelated filer up as the answer */
    const island = drill.islandSize();
    if (numbers) {
      const total = fmtInt(numbers.companies);
      return {
        query: `Not in the sample slice. ${total} companies searched, this demo carries ${island}`,
        rows: [],
        note: `No record for “${text}” in the sample island (${island} companies) or the 13F slice. The census holds ${total} companies; the API answers against all of them.`
      };
    }
    return { query: 'No direct match', rows: [], note: 'The slice did not load. The readout has no record to grade.' };
  }

  function render(goal, res) {
    state.goal = goal;
    drill.close();
    const dl = $('roBrief'); dl.textContent = '';
    const corpus = numbers ? `${fmtInt(numbers.persons)} persons, ${fmtInt(numbers.companies)} companies` : 'Census offline';
    [['OBJECTIVE', goal || 'Untasked'], ['QUERY', res.query], ['CORPUS', corpus], ['AS OF', asOf || '—']].forEach(([k, v]) => {
      const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); dl.append(d);
    });
    const body = $('roBody'); body.textContent = '';
    if (!res.rows.length) {
      const tr = el('tr'); const td = el('td', 'ro-empty', res.note || 'The slice did not load. The readout has no record to grade.');
      td.colSpan = 6; tr.append(td); body.append(tr); return;
    }
    for (const r of res.rows) {
      const tr = el('tr');
      const rec = el('td', 'rec'); rec.append(el('span', 'rec-name', r.record), el('span', 'rec-detail', r.detail));
      const grade = el('td', 'mono grade', 'A'); grade.title = 'Grade A: primary SEC filing';
      const rc = el('td', 'mono rcpt', digest(`${r.key}|${r.value}|${asOf}`)); rc.title = 'Local digest of the source row';
      tr.append(rec, el('td', 'mono r', fmtM(r.value)), grade, el('td', 'mono', r.source), el('td', 'mono', asOf), rc);
      body.append(tr);
    }
  }

  $('askForm').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('freeText').value.trim();
    if (!v) { $('freeText').focus(); return; }
    press(null);
    /* the sample island answers first: dossier / profile, never a fake row */
    if (drill.tryQuery(v)) { $('freeText').value = ''; return; }
    render(v, search(v));
  });
  $('runBtn').addEventListener('click', () => {
    const q = state.goal ? '?goal=' + encodeURIComponent(state.goal) : '';
    location.href = conciergeURL + q;
  });

  // 13F rail: the widest holder bases in the slice, institutions only
  const rail = $('railBody'); rail.textContent = '';
  if (numbers) $('railSub').textContent = `${fmtInt(numbers.slice_companies)} companies and ${fmtInt(numbers.slice_holders)} institutional filers in this slice. Latest period ${numbers.latest_13f_period}.`;
  byHolders.slice(0, 10).forEach(c => {
    const tr = el('tr');
    tr.tabIndex = 0;
    tr.setAttribute('aria-label', `Show holders of ${c.name}`);
    const name = el('td', 'co', c.name); name.title = c.name;
    tr.append(name, el('td', 'mono', c.period), el('td', 'mono r', String(c.n)), el('td', 'mono r', fmtM(c.value)));
    const go = () => {
      press(null);
      render(`Diligence ${c.name}`, Q.holders(c));
      $('readout').scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    };
    tr.addEventListener('click', go);
    tr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    rail.append(tr);
  });

  render(null, companies.length ? Q.investors() : { query: 'Slice unavailable', rows: [] });
  /* deep links: ?pose=inside&co=stripe / ?pose=inside&person=Name / ?pose=inside&q=Text */
  drill.deepLink();
  const q = new URLSearchParams(location.search).get('q');
  if (q) {
    press(null);
    if (!drill.tryQuery(q)) render(q, search(q));
  }
  return { render, Q, drill };
}
