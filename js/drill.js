/* Moria Vault — the drill layer.
   LittleSis-style loop inside the tasking console:
   company dossier -> board / investors -> person profile -> back to company.
   Sources: data/company_pages.json (the 5-company sample island) and
   data/dossiers.json (person dossiers; optional, resolves null when absent).
   All client-side, same-origin, zero external requests.
   Every rendered string passes txt(): emoji stripped, email gate enforced. */

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{1F1E6}-\u{1F1FF}\u{2190}-\u{21BB}]/gu;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g;
export const txt = v => {
  if (v == null) return '';
  return String(v).replace(EMAIL, 'suppressed').replace(EMOJI, '').replace(/@/g, '').replace(/\s+/g, ' ').trim();
};
const norm = s => txt(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const slugify = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/* local FNV-1a digest, same convention as the readout receipts */
function digest(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return 'rc_' + h.toString(16).padStart(8, '0');
}

const fmtInt = n => Number(n).toLocaleString('en-US');
const fmtUsd = v => (v == null || isNaN(Number(v)) ? '—' : '$' + Math.round(Number(v)).toLocaleString('en-US'));
const fmtMusd = v => (v == null || isNaN(Number(v)) ? '—' : (Number(v) / 1e6).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const fmtStake = v => {
  if (v == null || v === '') return '—';
  if (typeof v === 'number') return (Math.round(v * 1000) / 10) + '%';
  const s = txt(v);
  return s || '—';
};
/* confidence arrives as 0..1 fractions or 0..100 percents depending on the rail */
const fmtConf = v => {
  if (v == null || v === '' || isNaN(Number(v))) return dash(v);
  const n = Number(v);
  return (n <= 1 ? Math.round(n * 100) : Math.round(n)) + '%';
};
const dash = v => { const s = txt(v); return s || '—'; };
/* fact_board_seat.role is dirty: some rows carry name-lists instead of roles */
const roleText = v => { const s = txt(v); return (!s || s.length > 32 || s.includes(',')) ? 'board member' : s; };
/* raw internal enums (A_FORMD) never reach the UI */
const tierText = v => { const s = txt(v); if (!s) return '—'; const m = s.match(/^([A-Z])_([A-Z0-9]+)$/); return m ? m[2].replace('FORMD', 'FORM D').replace(/_/g, ' ') + ' · TIER ' + m[1] : s.replace(/_/g, ' '); };

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
/* same-origin JSON, read synchronously during module parse so the load-hold
   (and therefore one-shot headless captures) sees the drill already rendered.
   Falls back to null on any failure so the scene never waits on it. */
function sameOriginJson(url) {
  try {
    const x = new XMLHttpRequest();
    x.open('GET', url, false);
    x.send();
    if (x.status === 200) return JSON.parse(x.responseText);
  } catch (e) { console.warn('island data unavailable', url, e); }
  return null;
}

export function initDrill(opts) {
  const { numbers, asOf } = opts;
  const drill = document.getElementById('drill');
  const readout = document.getElementById('readout');
  const chipsEl = document.getElementById('chips');
  const params = new URLSearchParams(location.search);

  const state = { island: null, dossiers: null, stack: [], open: null };
  state.island = sameOriginJson('data/company_pages.json') || {};
  state.dossiers = sameOriginJson('data/dossiers.json');
  const ready = Promise.resolve(state);

  /* ---------- island helpers ---------- */
  const entries = () => Object.entries(state.island || {});
  const islandSize = () => entries().length;

  function findCompany(q) {
    const nq = norm(q);
    if (!nq) return null;
    /* short forms the dossier rails use for island companies */
    const ALIAS = { spacex: 'space-exploration-technologies-corp', 'space exploration': 'space-exploration-technologies-corp', twilio: 'twilio-inc', stripe: 'stripe-inc', databricks: 'databricks-inc', generate: 'generate-capital-pbc' };
    if (ALIAS[nq] && state.island && state.island[ALIAS[nq]]) return [ALIAS[nq], state.island[ALIAS[nq]]];
    for (const [slug, c] of entries()) {
      if (norm(slug) === nq || slugify(c.company) === nq) return [slug, c];
      if (c.domain && (c.domain === nq || c.domain.split('.')[0] === nq)) return [slug, c];
    }
    for (const [slug, c] of entries()) {
      const nc = norm(c.company);
      if (nc && (nc.includes(nq) || nq.includes(nc) || norm(slug).includes(nq) || nq.includes(norm(slug)))) return [slug, c];
    }
    return null;
  }

  /* every island appearance of a person: staff rows and investor rows */
  function islandAppearances(name) {
    const n = norm(name);
    const hits = [];
    if (!n) return hits;
    for (const [slug, c] of entries()) {
      for (const p of c.people || []) if (norm(p.name) === n) hits.push({ slug, co: c, kind: 'staff', row: p });
      for (const p of c.named_investors || []) if (norm(p.name) === n) hits.push({ slug, co: c, kind: 'investor', row: p });
    }
    return hits;
  }

  function findDossier(name) {
    const d = state.dossiers;
    if (!d) return null;
    if (d[name]) return d[name];
    const n = norm(name);
    for (const k of Object.keys(d)) {
      if (norm(k) === n || (d[k] && d[k].name_norm && norm(d[k].name_norm) === n)) return d[k];
    }
    return null;
  }

  /* company names inside dossier rows resolve back into the island (the loop) */
  function companyButton(name) {
    const hit = findCompany(name);
    const label = el('span', 'dname', dash(name));
    if (!hit) return label;
    const b = el('button', 'dname link', txt(name));
    b.type = 'button';
    b.addEventListener('click', () => openCompany(hit[0], true));
    return b;
  }

  function personButton(name) {
    const b = el('button', 'dname link', txt(name));
    b.type = 'button';
    b.addEventListener('click', () => openPerson(txt(name), true));
    return b;
  }

  /* ---------- table scaffolding ---------- */
  function rowCells(tr, cells) {
    for (const c of cells) {
      const td = el('td', c.cls);
      if (c.node) td.append(c.node); else td.textContent = c.text;
      if (c.title) td.title = c.title;
      tr.append(td);
    }
  }
  function provenanceCells(grade, source, rc) {
    const gTitle = grade === 'A' ? 'Grade A: primary SEC filing' : grade === 'B' ? 'Grade B: registry / filing aggregate' : grade === 'C' ? 'Grade C: derived' : '';
    return [
      { cls: 'mono grade', text: grade || '—', title: gTitle },
      { cls: 'mono', text: source },
      { cls: 'mono rcpt', text: rc, title: 'Local digest of the source row' }
    ];
  }
  function makeTable(headers, rows) {
    const table = el('table', 'ro-table');
    const thead = el('thead');
    const htr = el('tr');
    for (const h of headers) {
      const th = el('th', h.r ? 'r' : null, h.label);
      th.scope = 'col';
      htr.append(th);
    }
    thead.append(htr);
    const tbody = el('tbody');
    for (const cells of rows) {
      const tr = el('tr');
      rowCells(tr, cells);
      tbody.append(tr);
    }
    table.append(thead, tbody);
    return table;
  }
  function block(kind, title, table, footBits) {
    const sec = el('div', 'dblock');
    sec.append(el('p', 'lbl', kind), el('h3', 'dtitle', title));
    if (table) sec.append(table);
    else sec.append(el('p', 'dnote', 'No record returned on this rail.'));
    const foot = el('div', 'dfoot');
    for (const [k, v] of footBits) foot.append(el('span', null, k), el('span', 'mono', v));
    sec.append(foot);
    return sec;
  }

  /* ---------- company dossier ---------- */
  function openCompany(query, push) {
    const hit = typeof query === 'string' ? findCompany(query) : query;
    if (!hit) return false;
    const [slug, c] = hit;
    if (push && (!state.open || state.open.kind !== 'company' || state.open.slug !== slug)) state.stack.push(state.open);
    state.open = { kind: 'company', slug, name: txt(c.company) };
    setUrl('co', slug);

    const rcpt = c.receipt || {};
    const grade = rcpt.grade || 'B';
    const source = rcpt.source || 'SEC Form D + 13F (public filings)';
    const verified = asOf || rcpt.as_of || '—';

    drill.textContent = '';
    drill.append(bar('DOSSIER / COMPANY', txt(c.company)));
    drill.append(el('h2', 'drill-name', txt(c.company)));
    const subBits = [];
    if (c.domain) subBits.push(txt(c.domain));
    if (c.company_id != null) subBits.push('id ' + c.company_id);
    if (c.cohorts) subBits.push('cohort ' + txt(c.cohorts));
    drill.append(el('p', 'drill-sub', subBits.join(' / ')));

    const fund = c.funding || {};
    const dl = el('dl', 'ro-brief');
    const brief = [
      ['FUNDING FILINGS', fund.filings != null ? String(fund.filings) : '—'],
      ['TOTAL RAISED', fund.total_usd != null ? fmtUsd(fund.total_usd) : '—'],
      ['PROVENANCE', source],
      ['AS OF', verified]
    ];
    for (const [k, v] of brief) { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); dl.append(d); }
    drill.append(dl);

    /* funding rounds */
    const rounds = (fund.rounds || []).map((r, i) => [
      { cls: 'mono', text: dash(r.date) },
      { cls: 'mono r', text: fmtUsd(r.amount_usd) },
      { text: dash(r.industry) },
      ...provenanceCells(grade, 'Form D', digest(slug + '|d|' + (r.date || i) + '|' + (r.amount_usd || 0)))
    ]);
    drill.append(block('/0.1 FUNDING', 'Rounds filed on Form D',
      rounds.length ? makeTable([{ label: 'DATE' }, { label: 'AMOUNT $', r: 1 }, { label: 'INDUSTRY' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], rounds) : null,
      [['TABLE', digest(slug + '|funding')], ['GRADE', grade], ['SOURCE', source], ['VERIFIED', verified]]));

    /* board / people */
    const people = (c.people || []).map(p => [
      { node: personButton(p.name) },
      { text: dash(p.title) },
      { cls: 'mono', text: dash(p.seniority) },
      ...provenanceCells(grade, 'Form D signers', digest(slug + '|p|' + norm(p.name)))
    ]);
    drill.append(block('/0.2 BOARD', 'People of record',
      people.length ? makeTable([{ label: 'NAME' }, { label: 'TITLE' }, { label: 'SENIORITY' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], people) : null,
      [['TABLE', digest(slug + '|people')], ['GRADE', grade], ['SOURCE', source], ['VERIFIED', verified]]));

    /* named investors */
    const inv = (c.named_investors || []).map(p => {
      const rec = el('div');
      rec.append(personButton(p.name));
      const det = [dash(p.role), p.employer ? txt(p.employer) : null].filter(Boolean).join(' / ');
      rec.append(el('span', 'rec-detail', det));
      return [
        { node: rec },
        { cls: 'mono', text: dash(p.state) },
        { cls: 'mono r', text: fmtMusd(p.sold_usd) },
        { cls: 'mono', text: tierText(p.tier) },
        { cls: 'mono', text: dash(p.last_q) },
        ...provenanceCells(grade, 'Form D', digest(slug + '|i|' + norm(p.name)))
      ];
    });
    drill.append(block('/0.3 INVESTORS', 'Named signers and buyers',
      inv.length ? makeTable([{ label: 'NAME' }, { label: 'STATE' }, { label: 'SOLD $M', r: 1 }, { label: 'TIER' }, { label: 'LAST Q' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], inv) : null,
      [['TABLE', digest(slug + '|investors')], ['GRADE', grade], ['SOURCE', source], ['VERIFIED', verified]]));

    /* institutional holders */
    const inst = (c.institutional_holders || []).map(m => [
      { text: dash(m.manager) },
      { cls: 'mono', text: dash(m.cik) },
      { cls: 'mono r', text: m.value_musd != null ? Number(m.value_musd).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '—' },
      ...provenanceCells('A', '13F-HR', digest(slug + '|h|' + (m.cik || norm(m.manager))))
    ]);
    if (inst.length) drill.append(block('/0.4 HOLDERS', 'Institutional holders, 13F',
      makeTable([{ label: 'MANAGER' }, { label: 'CIK' }, { label: 'VALUE $M', r: 1 }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], inst),
      [['TABLE', digest(slug + '|holders')], ['GRADE', 'A'], ['SOURCE', 'SEC Form 13F-HR'], ['VERIFIED', verified]]));

    /* placement agents */
    const agents = (c.placement_agents || []).map(a => [
      { text: dash(a.name) },
      { cls: 'mono', text: dash(a.crd) },
      { text: [dash(a.city), dash(a.state)].filter(s => s !== '—').join(', ') || '—' },
      { cls: 'mono', text: dash(a.round_date) },
      ...provenanceCells(grade, 'Form D agent', digest(slug + '|a|' + (a.crd || norm(a.name))))
    ]);
    if (agents.length) drill.append(block('/0.5 AGENTS', 'Placement agents of record',
      makeTable([{ label: 'AGENT' }, { label: 'CRD' }, { label: 'LOCATION' }, { label: 'ROUND DATE' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], agents),
      [['TABLE', digest(slug + '|agents')], ['GRADE', grade], ['SOURCE', source], ['VERIFIED', verified]]));

    show();
    return true;
  }

  /* ---------- person profile ---------- */
  function coSeats(name, dossier) {
    /* island-derived: other persons of record sharing a company with this one */
    const seen = new Map();
    const addFrom = (slug, c, self) => {
      const pool = [...(c.people || []), ...(c.named_investors || [])];
      for (const p of pool) {
        if (norm(p.name) === norm(self)) continue;
        if (!seen.has(norm(p.name))) seen.set(norm(p.name), { name: txt(p.name), co: txt(c.company), slug });
      }
    };
    for (const a of islandAppearances(name)) addFrom(a.slug, a.co, name);
    if (dossier) {
      for (const b of dossier.boards || []) {
        const hit = findCompany(b.company);
        if (hit) addFrom(hit[0], hit[1], name);
      }
    }
    return [...seen.values()].slice(0, 12);
  }

  function openPerson(query, push) {
    const name = typeof query === 'string' ? txt(query) : query;
    if (!name) return false;
    const d = findDossier(name);
    const app = islandAppearances(name);
    if (!d && !app.length) return false;
    if (push && (!state.open || state.open.kind !== 'person' || state.open.name !== name)) state.stack.push(state.open);
    state.open = { kind: 'person', name };
    setUrl('person', name);

    drill.textContent = '';
    drill.append(bar('PROFILE / PERSON', name));
    drill.append(el('h2', 'drill-name', name));

    const ids = d && Array.isArray(d.person_ids) ? d.person_ids.map(v => txt(v)).filter(Boolean) : [];
    drill.append(el('p', 'drill-sub', ids.length ? 'person ids: ' + ids.slice(0, 6).join(' / ') : 'no persistent ids in the sample island'));

    if (d) {
      const cov = d.coverage && typeof d.coverage === 'object' ? Object.entries(d.coverage).slice(0, 6) : [];
      if (cov.length) {
        const dl = el('dl', 'ro-brief');
        for (const [k, v] of cov) { const e = el('div'); e.append(el('dt', null, txt(k).toUpperCase()), el('dd', 'mono', typeof v === 'number' ? fmtInt(v) : dash(v))); dl.append(e); }
        drill.append(dl);
      }

      const own = (d.ownership || []).map(o => [
        { node: companyButton(o.holder) },
        { node: companyButton(o.company) },
        { cls: 'mono r', text: fmtStake(o.stake) },
        { text: dash(o.instrument) },
        { cls: 'mono', text: fmtConf(o.conf) },
        ...provenanceCells('B', dash(o.source) || 'registry', digest('own|' + norm(name) + '|' + norm(o.company) + '|' + (o.stake || '')))
      ]);
      drill.append(block('/0.1 OWNERSHIP', 'Stakes held',
        own.length ? makeTable([{ label: 'HOLDER' }, { label: 'COMPANY' }, { label: 'STAKE', r: 1 }, { label: 'INSTRUMENT' }, { label: 'CONF' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], own) : null,
        [['TABLE', digest('own|' + norm(name))], ['GRADE', 'B'], ['SOURCE', 'ownership rails'], ['VERIFIED', asOf || '—']]));

      const boards = (d.boards || []).map(b => [
        { text: roleText(b.role) },
        { node: companyButton(b.company) },
        ...provenanceCells('B', dash(b.source) || 'registry', digest('brd|' + norm(name) + '|' + norm(b.company) + '|' + dash(b.role)))
      ]);
      drill.append(block('/0.2 SEATS', 'Board seats',
        boards.length ? makeTable([{ label: 'ROLE' }, { label: 'COMPANY' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], boards) : null,
        [['TABLE', digest('brd|' + norm(name))], ['GRADE', 'B'], ['SOURCE', 'board registry'], ['VERIFIED', asOf || '—']]));

      const work = (d.work || []).map(w => [
        { node: companyButton(w.company) },
        { text: dash(w.title) },
        { cls: 'mono', text: dash(w.seniority) },
        { cls: 'mono', text: dash(w.period) },
        ...provenanceCells('C', dash(w.source) || 'derived', digest('wrk|' + norm(name) + '|' + norm(w.company) + '|' + dash(w.period)))
      ]);
      drill.append(block('/0.3 EMPLOYMENT', 'Work history',
        work.length ? makeTable([{ label: 'COMPANY' }, { label: 'TITLE' }, { label: 'SENIORITY' }, { label: 'PERIOD' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], work) : null,
        [['TABLE', digest('wrk|' + norm(name))], ['GRADE', 'C'], ['SOURCE', 'derived rails'], ['VERIFIED', asOf || '—']]));

      const homes = (d.homes || []).map(h => [
        { text: dash(h.city_state) },
        { cls: 'mono', text: dash(h.zip) },
        { cls: 'mono r', text: fmtUsd(h.sale_price) },
        { cls: 'mono', text: dash(h.sale_date) },
        { cls: 'mono r', text: fmtUsd(h.assessed) },
        { cls: 'mono', text: h.owner_occupied == null ? '—' : (h.owner_occupied ? 'Y' : 'N') },
        ...provenanceCells('B', dash(h.source) || 'county deeds', digest('hom|' + norm(name) + '|' + dash(h.zip) + '|' + dash(h.sale_date)))
      ]);
      drill.append(block('/0.4 PROPERTY', 'Deeds of record',
        homes.length ? makeTable([{ label: 'LOCATION' }, { label: 'ZIP' }, { label: 'SALE $', r: 1 }, { label: 'SALE DATE' }, { label: 'ASSESSED $', r: 1 }, { label: 'OCC' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], homes) : null,
        [['TABLE', digest('hom|' + norm(name))], ['GRADE', 'B'], ['SOURCE', 'county deeds'], ['VERIFIED', asOf || '—']]));
    }

    /* island context: what company_pages proves about this name */
    if (app.length) {
      const rows = app.map(a => {
        const rec = el('div');
        rec.append(el('span', 'rec-name', a.kind === 'staff' ? 'Staff of record' : 'Named investor'));
        rec.append(el('span', 'rec-detail', a.kind === 'staff' ? dash(a.row.title) : [dash(a.row.role), dash(a.row.employer)].filter(s => s !== '—').join(' / ')));
        const cells = [
          { node: companyButton(a.co.company) },
          { node: rec }
        ];
        if (a.kind === 'investor') {
          cells.push({ cls: 'mono', text: dash(a.row.state) }, { cls: 'mono r', text: fmtMusd(a.row.sold_usd) }, { cls: 'mono', text: tierText(a.row.tier) });
        } else {
          cells.push({ cls: 'mono', text: dash(a.row.seniority) }, { cls: 'mono', text: '' }, { cls: 'mono', text: '' });
        }
        cells.push(...provenanceCells((a.co.receipt || {}).grade || 'B', 'Form D', digest(a.slug + '|x|' + norm(name))));
        return cells;
      });
      drill.append(block('/0.5 ISLAND', 'Appears in the sample island',
        makeTable([{ label: 'COMPANY' }, { label: 'CAPACITY' }, { label: 'STATE' }, { label: 'SOLD $M', r: 1 }, { label: 'TIER' }, { label: 'GRADE' }, { label: 'SOURCE' }, { label: 'RECEIPT' }], rows),
        [['TABLE', digest('isl|' + norm(name))], ['GRADE', 'B'], ['SOURCE', 'SEC Form D + 13F (public filings)'], ['VERIFIED', asOf || '—']]));
    }

    /* co-seats: the network hop back out */
    const co = coSeats(name, d);
    if (co.length) {
      const wrap = el('div', 'coseats');
      for (const p of co) {
        const b = el('button', 'chip co-seat', p.name);
        b.type = 'button';
        b.title = 'Shared: ' + p.co;
        b.addEventListener('click', () => openPerson(p.name, true));
        wrap.append(b, el('span', 'co-seat-co', p.co));
      }
      const sec = el('div', 'dblock');
      sec.append(el('p', 'lbl', '/0.6 CO-SEATS'), el('h3', 'dtitle', 'Shared boards in the island'), wrap);
      drill.append(sec);
    }

    if (!d) {
      drill.append(el('p', 'dnote', 'dossier pull: available via API. Shown here: what the sample island proves.'));
    }
    show();
    return true;
  }

  /* ---------- shell ---------- */
  function bar(kind, label) {
    const b = el('div', 'drill-bar');
    const back = el('button', 'back', 'BACK');
    back.type = 'button';
    back.addEventListener('click', goBack);
    b.append(back, el('span', 'drill-kind', kind), el('span', 'drill-crumb', label));
    return b;
  }
  function goBack() {
    const prev = state.stack.pop();
    if (!prev) { close(); return; }
    if (prev.kind === 'company') openCompany([prev.slug, state.island[prev.slug]]);
    else openPerson(prev.name);
  }
  function show() {
    readout.hidden = true;
    drill.hidden = false;
    /* scroll once the chamber is on screen; deep links render before showInside,
       so watch for the class flip and land the dossier under the chrome */
    const panel = document.getElementById('inside');
    const tryScroll = () => {
      if (panel && panel.classList.contains('show')) { drill.scrollIntoView({ block: 'start', behavior: 'auto' }); return true; }
      return false;
    };
    if (!tryScroll() && panel && window.MutationObserver) {
      const mo = new MutationObserver(() => { if (tryScroll()) mo.disconnect(); });
      mo.observe(panel, { attributes: true, attributeFilter: ['class'] });
    }
  }
  function close() {
    const wasOpen = !drill.hidden;
    state.open = null;
    state.stack = [];
    drill.hidden = true;
    drill.textContent = '';
    readout.hidden = false;
    setUrl(null);
    if (wasOpen) readout.scrollIntoView({ block: 'start', behavior: 'auto' });
  }
  function setUrl(key, value) {
    try {
      const p = new URLSearchParams(location.search);
      p.delete('co'); p.delete('person');
      if (key && value) p.set(key, value);
      history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p.toString() : ''));
    } catch (e) { /* blocked history: deep links still work on load */ }
  }

  function renderChips() {
    if (!chipsEl || !islandSize()) return;
    const row = el('div', 'chips chips-co');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Sample island companies');
    for (const [slug, c] of entries()) {
      const b = el('button', 'chip', txt(c.company));
      b.type = 'button';
      b.addEventListener('click', () => openCompany(slug, true));
      row.append(b);
    }
    chipsEl.insertAdjacentElement('afterend', row);
  }

  /* tasking input: island first, then slice (handled by the caller) */
  function tryQuery(text) {
    const co = findCompany(text);
    if (co) { state.stack = []; return openCompany(co, true); }
    const name = txt(text);
    if (findDossier(name) || islandAppearances(name).length) { state.stack = []; return openPerson(name, true); }
    return false;
  }

  function deepLink() {
    const co = params.get('co');
    const person = params.get('person');
    return ready.then(() => {
      if (co && openCompany(co)) return true;
      if (person && openPerson(person)) return true;
      return false;
    });
  }

  renderChips();
  return { ready, tryQuery, openCompany, openPerson, close, deepLink, islandSize, hasDossiers: () => !!state.dossiers };
}
