// Module 01: 1D Tolerance Stack-Up Calculator (self-contained mount/unmount view).
import {
  MM_PER_INCH,
  parseNum,
  fmt,
  fmtPct,
  convertChainUnits,
  computeStackup,
  makeExampleChain,
  makeBlankChain,
} from './math.js?v=1.0.0';
import { $, esc } from '../../js/ui.js?v=1.0.0';

const ACTIVE_KEY = 'qatoolkit.stackup.active.v1';
const SAVED_KEY = 'qatoolkit.stackup.chains.v1';

function loadSavedChains() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function writeSavedChains(list) {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch { }
}
function loadActiveChain() {
  try {
    const raw = JSON.parse(localStorage.getItem(ACTIVE_KEY) || 'null');
    if (raw && Array.isArray(raw.links) && raw.links.length) return raw;
  } catch { }
  return makeExampleChain();
}

export function buildCsv(c, res) {
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const row = (arr) => arr.map(cell).join(',');
  const u = res.unit;
  const lines = [
    row(['QA Toolkit — Tolerance Stack-Up Summary', c.name || 'Untitled Stack-Up']),
    row(['Units', u]),
    row(['Notes', c.notes || '']),
    row(['Target Min Gap', res.targetMin !== null ? fmt(res.targetMin, u) : '']),
    row(['Target Max Gap', res.targetMax !== null ? fmt(res.targetMax, u) : '']),
    '',
    row(['#', 'Link Name', 'Direction', `Nominal (${u})`, `+Tol (${u})`, `-Tol (${u})`, `Min Limit (${u})`, `Max Limit (${u})`, `Mean (${u})`, `Half-Tol Ti (${u})`, 'WC Contrib %', 'RSS Contrib %']),
  ];
  res.rows.forEach((r, idx) => {
    lines.push(row([
      idx + 1,
      r.name,
      r.dir > 0 ? '+' : '-',
      fmt(r.nominal, u),
      fmt(r.tolPlus, u),
      fmt(r.tolMinus, u),
      fmt(r.minLim, u),
      fmt(r.maxLim, u),
      fmt(r.mean, u),
      fmt(r.halfTol, u),
      r.wcPct.toFixed(2) + '%',
      r.rssPct.toFixed(2) + '%',
    ]));
  });
  lines.push('');
  lines.push(row(['Result Metric', `Value (${u})`, 'Verdict']));
  lines.push(row(['Nominal Gap', fmt(res.nominalGap, u), '']));
  lines.push(row(['Mean (Midpoint) Gap', fmt(res.meanGap, u), res.hasAsymmetric ? `Shift ${fmt(res.meanShift, u, true)}` : 'Symmetric']));
  lines.push(row(['Worst-Case Min', fmt(res.wcMin, u), res.wcEval.status === 'none' ? '' : res.wcEval.status.toUpperCase()]));
  lines.push(row(['Worst-Case Max', fmt(res.wcMax, u), '']));
  lines.push(row(['Worst-Case Half-Tol (±)', fmt(res.wcHalf, u), '']));
  lines.push(row(['RSS (3-sigma) Min', fmt(res.rssMin, u), res.rssEval.status === 'none' ? '' : res.rssEval.status.toUpperCase()]));
  lines.push(row(['RSS (3-sigma) Max', fmt(res.rssMax, u), '']));
  lines.push(row(['RSS Half-Tol (±)', fmt(res.rssHalf, u), '']));
  if (res.primaryDriver) {
    lines.push(row(['Primary Sensitivity Driver', res.primaryDriver.name, `${fmtPct(res.primaryDriver.rssPct)} RSS / ${fmtPct(res.primaryDriver.wcPct)} WC`]));
  }
  return lines.join('\r\n') + '\r\n';
}

export function mount(root, { actionsRoot, toast }) {
  let chain = loadActiveChain();
  let pendingUnit = null;
  const persistActive = () => { try { localStorage.setItem(ACTIVE_KEY, JSON.stringify(chain)); } catch { } };

  // Module top-bar actions
  actionsRoot.innerHTML = `
    <div class="unit-seg" role="group" aria-label="Units">
      <button type="button" class="u-btn" data-unit="mm" aria-pressed="true">mm</button>
      <button type="button" class="u-btn" data-unit="in" aria-pressed="false">in</button>
    </div>
    <button type="button" class="btn sm" id="btnSaved" aria-haspopup="dialog">Saved <span class="badge" id="savedCount">0</span></button>
    <button type="button" class="btn sm" id="btnCsv">CSV</button>
    <button type="button" class="btn sm primary" id="btnPrint">Print / PDF</button>
  `;

  // Module workspace markup
  root.innerHTML = `
    <div class="shell">
      <section class="col-left">
        <div class="card chain-head">
          <div class="chain-title-row">
            <span class="ex-badge" id="exampleBadge" hidden>EXAMPLE</span>
            <input type="text" id="chainName" class="title-in" aria-label="Chain name" placeholder="Stack-up title (e.g. Shaft Axial Clearance)">
          </div>
          <div class="chain-actions">
            <button type="button" class="btn sm primary" id="btnSaveChain">Save Chain</button>
            <button type="button" class="btn sm" id="btnNewChain">New Blank</button>
            <button type="button" class="btn sm" id="btnLoadExample">Load Example</button>
          </div>
          <textarea id="chainNotes" class="notes-in" rows="2" aria-label="Notes" placeholder="Optional engineering notes, drawing number, or revision…"></textarea>
        </div>

        <div class="card target-card">
          <div class="card-h">
            <h2>Target Gap Range</h2>
            <span class="unit-tag" id="targetUnitTag">mm</span>
          </div>
          <p class="hint">Set acceptable minimum &amp; maximum gap (negative = interference). Leave blank to skip Pass/Fail.</p>
          <div class="target-grid">
            <label class="field-box">
              <span>Target Min Gap</span>
              <input type="number" step="any" id="targetMin" placeholder="e.g. 0.05" inputmode="decimal">
            </label>
            <label class="field-box">
              <span>Target Max Gap</span>
              <input type="number" step="any" id="targetMax" placeholder="e.g. 0.45" inputmode="decimal">
            </label>
          </div>
        </div>

        <div class="card links-card">
          <div class="card-h">
            <h2>Dimension Chain <span class="count-pill" id="linkCount">0 links</span></h2>
            <button type="button" class="btn sm primary" id="btnAddLink">+ Add Link</button>
          </div>
          <p class="hint"><strong>+</strong> adds to the gap (goes right) · <strong>−</strong> subtracts from the gap (returns left). Enter <strong>+Tol</strong> and <strong>−Tol</strong> independently for asymmetric limits.</p>
          <div id="linksList" class="links-list"></div>
          <button type="button" class="btn wide add-bottom" id="btnAddLinkBottom">+ Add Dimension Link</button>
        </div>
      </section>

      <section class="col-right">
        <div class="card results-card" id="resultsCard">
          <div class="card-h">
            <h2>Stack-Up Results</h2>
            <span class="unit-tag" id="resUnitTag">mm</span>
          </div>
          <div class="kpi-grid">
            <div class="kpi">
              <span class="kpi-l">Nominal Gap</span>
              <strong class="kpi-v mono" id="resNom">0.0000</strong>
              <span class="kpi-s mono" id="resMeanShift">Mean: 0.0000</span>
            </div>
            <div class="kpi kpi-wc">
              <div class="kpi-top">
                <span class="kpi-l">Worst-Case (WC)</span>
                <span class="verdict" id="wcVerdict" hidden></span>
              </div>
              <strong class="kpi-v mono" id="resWcRange">0.0000 to 0.0000</strong>
              <span class="kpi-s mono" id="resWcTol">±0.0000</span>
              <span class="kpi-m mono" id="resWcMargin"></span>
            </div>
            <div class="kpi kpi-rss">
              <div class="kpi-top">
                <span class="kpi-l">RSS (Statistical 3σ)</span>
                <span class="verdict" id="rssVerdict" hidden></span>
              </div>
              <strong class="kpi-v mono" id="resRssRange">0.0000 to 0.0000</strong>
              <span class="kpi-s mono" id="resRssTol">±0.0000</span>
              <span class="kpi-m mono" id="resRssMargin"></span>
            </div>
          </div>
          <div class="gauge-wrap">
            <div class="gauge-title">Gap Range vs. Target Window</div>
            <svg id="gapGauge" class="gap-gauge" viewBox="0 0 560 96" role="img" aria-label="Gap range comparison chart"></svg>
          </div>
          <div class="driver-box" id="driverBox"></div>
        </div>

        <div class="card contrib-card">
          <div class="card-h">
            <h2>Contribution &amp; Sensitivity</h2>
            <span class="hint">Ranked by RSS variance</span>
          </div>
          <div class="table-wrap">
            <table class="data-tbl">
              <thead>
                <tr>
                  <th>Link</th>
                  <th>Dir</th>
                  <th class="num">Limits (Min / Max)</th>
                  <th class="num">±T<sub>i</sub></th>
                  <th class="num">WC %</th>
                  <th class="num">RSS %</th>
                </tr>
              </thead>
              <tbody id="contribBody"></tbody>
            </table>
          </div>
        </div>

        <div class="card formula-card">
          <details open>
            <summary class="card-h formula-sum">
              <h2>Formulas &amp; Hand-Check Math</h2>
              <span class="hint">Pure float64 · no intermediate rounding</span>
            </summary>
            <div id="formulaBody" class="formula-body"></div>
          </details>
        </div>
      </section>
    </div>

    <div id="savedModal" class="modal" hidden role="dialog" aria-modal="true" aria-labelledby="savedTitle">
      <div class="modal-card">
        <div class="modal-h">
          <h2 id="savedTitle">Saved Chains (This Device)</h2>
          <button type="button" class="btn sm" id="btnCloseSaved" aria-label="Close">✕</button>
        </div>
        <p class="hint">Stored locally in your browser. Nothing is uploaded.</p>
        <div id="savedList" class="saved-list"></div>
      </div>
    </div>

    <div id="unitModal" class="modal" hidden role="dialog" aria-modal="true" aria-labelledby="unitTitle">
      <div class="modal-card compact">
        <div class="modal-h">
          <h2 id="unitTitle">Switch Units</h2>
          <button type="button" class="btn sm" id="btnCloseUnit" aria-label="Close">✕</button>
        </div>
        <p class="hint" id="unitMsg">Convert existing numbers using exact 1 in = 25.4 mm, or only change the unit label?</p>
        <div class="modal-btns">
          <button type="button" class="btn primary" id="btnUnitConvert">Convert Values (×/÷ 25.4)</button>
          <button type="button" class="btn" id="btnUnitLabelOnly">Keep Numbers, Change Label</button>
        </div>
      </div>
    </div>
  `;

  function syncHeaderInputs() {
    $('#exampleBadge', root).hidden = !chain.isExample;
    if ($('#chainName', root).value !== (chain.name || '')) $('#chainName', root).value = chain.name || '';
    if ($('#chainNotes', root).value !== (chain.notes || '')) $('#chainNotes', root).value = chain.notes || '';
    const tMinStr = chain.targetMin === '' || chain.targetMin == null ? '' : String(chain.targetMin);
    const tMaxStr = chain.targetMax === '' || chain.targetMax == null ? '' : String(chain.targetMax);
    if ($('#targetMin', root).value !== tMinStr) $('#targetMin', root).value = tMinStr;
    if ($('#targetMax', root).value !== tMaxStr) $('#targetMax', root).value = tMaxStr;
    for (const b of actionsRoot.querySelectorAll('.u-btn')) {
      b.setAttribute('aria-pressed', String(b.dataset.unit === chain.unit));
    }
    $('#targetUnitTag', root).textContent = chain.unit;
    $('#resUnitTag', root).textContent = chain.unit;
    $('#savedCount', actionsRoot).textContent = String(loadSavedChains().length);
  }

  function renderLinks() {
    const list = $('#linksList', root);
    list.innerHTML = '';
    $('#linkCount', root).textContent = `${chain.links.length} link${chain.links.length === 1 ? '' : 's'}`;
    const u = chain.unit;

    chain.links.forEach((l, idx) => {
      const pos = Number(l.dir) >= 0;
      const card = document.createElement('div');
      card.className = `link-card ${pos ? 'dir-pos' : 'dir-neg'}`;
      card.dataset.linkId = l.id;

      const limA = (parseNum(l.nominal) ?? 0) + (parseNum(l.tolPlus) ?? 0);
      const limB = (parseNum(l.nominal) ?? 0) - (parseNum(l.tolMinus) ?? 0);
      const lo = Math.min(limA, limB), hi = Math.max(limA, limB);

      card.innerHTML = `
        <div class="link-top">
          <button type="button" class="dir-btn ${pos ? 'pos' : 'neg'}" data-act="dir" title="Toggle direction (+ adds to gap, - subtracts)" aria-label="Direction ${pos ? 'positive' : 'negative'}">${pos ? '+' : '−'}</button>
          <input type="text" class="link-name" data-f="name" value="${esc(l.name)}" placeholder="Dimension ${idx + 1}" aria-label="Link ${idx + 1} name">
          <div class="link-tools">
            <button type="button" class="ico-btn" data-act="up" title="Move up" aria-label="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="ico-btn" data-act="down" title="Move down" aria-label="Move down" ${idx === chain.links.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="ico-btn del" data-act="del" title="Delete link" aria-label="Delete link">✕</button>
          </div>
        </div>
        <div class="link-nums">
          <label class="field-box">
            <span>Nominal (${u})</span>
            <input type="number" step="any" inputmode="decimal" data-f="nominal" value="${esc(l.nominal)}">
          </label>
          <label class="field-box">
            <span>+ Tol (${u})</span>
            <input type="number" step="any" inputmode="decimal" data-f="tolPlus" value="${esc(l.tolPlus)}">
          </label>
          <label class="field-box">
            <span>− Tol (${u})</span>
            <input type="number" step="any" inputmode="decimal" data-f="tolMinus" value="${esc(l.tolMinus)}">
          </label>
        </div>
        <div class="link-meta">
          <label class="sym-lbl"><input type="checkbox" data-f="symmetric" ${l.symmetric ? 'checked' : ''}> ± Symmetric</label>
          <span class="mono link-lim" data-role="lim">Limits: ${fmt(lo, u)} .. ${fmt(hi, u)} ${u}</span>
        </div>
      `;

      card.querySelector('[data-act="dir"]').onclick = () => { l.dir = pos ? -1 : 1; onChainMutated(true); };
      card.querySelector('[data-act="up"]').onclick = () => { if (idx <= 0) return; [chain.links[idx - 1], chain.links[idx]] = [chain.links[idx], chain.links[idx - 1]]; onChainMutated(true); };
      card.querySelector('[data-act="down"]').onclick = () => { if (idx >= chain.links.length - 1) return; [chain.links[idx + 1], chain.links[idx]] = [chain.links[idx], chain.links[idx + 1]]; onChainMutated(true); };
      card.querySelector('[data-act="del"]').onclick = () => { chain.links.splice(idx, 1); onChainMutated(true); };

      const nameIn = card.querySelector('[data-f="name"]');
      const nomIn = card.querySelector('[data-f="nominal"]');
      const plusIn = card.querySelector('[data-f="tolPlus"]');
      const minusIn = card.querySelector('[data-f="tolMinus"]');
      const symCb = card.querySelector('[data-f="symmetric"]');
      const limEl = card.querySelector('[data-role="lim"]');

      const updateLim = () => {
        const a = (parseNum(l.nominal) ?? 0) + (parseNum(l.tolPlus) ?? 0);
        const b = (parseNum(l.nominal) ?? 0) - (parseNum(l.tolMinus) ?? 0);
        limEl.textContent = `Limits: ${fmt(Math.min(a, b), chain.unit)} .. ${fmt(Math.max(a, b), chain.unit)} ${chain.unit}`;
      };

      nameIn.oninput = () => { l.name = nameIn.value; onChainMutated(false); };
      nomIn.oninput = () => { l.nominal = nomIn.value === '' ? '' : Number(nomIn.value); updateLim(); onChainMutated(false); };
      plusIn.oninput = () => {
        l.tolPlus = plusIn.value === '' ? '' : Number(plusIn.value);
        if (l.symmetric) { l.tolMinus = l.tolPlus; minusIn.value = plusIn.value; }
        updateLim(); onChainMutated(false);
      };
      minusIn.oninput = () => {
        l.tolMinus = minusIn.value === '' ? '' : Number(minusIn.value);
        if (l.symmetric && minusIn.value !== plusIn.value) { l.symmetric = false; symCb.checked = false; }
        updateLim(); onChainMutated(false);
      };
      symCb.onchange = () => {
        l.symmetric = symCb.checked;
        if (l.symmetric) { l.tolMinus = l.tolPlus; minusIn.value = plusIn.value; updateLim(); }
        onChainMutated(false);
      };

      list.append(card);
    });
  }

  function setVerdict(el, ev, marginEl, u) {
    if (ev.status === 'none') {
      el.hidden = true;
      marginEl.textContent = 'Set target range for Pass/Fail';
      return;
    }
    el.hidden = false;
    el.textContent = ev.status === 'pass' ? 'PASS' : 'FAIL';
    el.className = `verdict ${ev.status}`;
    const parts = [];
    if (ev.minMargin !== null) parts.push(`Min margin: ${fmt(ev.minMargin, u, true)}`);
    if (ev.maxMargin !== null) parts.push(`Max margin: ${fmt(ev.maxMargin, u, true)}`);
    marginEl.textContent = parts.join(' · ');
  }

  function renderGauge(res) {
    const svg = $('#gapGauge', root);
    const u = res.unit;
    const pts = [res.wcMin, res.wcMax, res.rssMin, res.rssMax, res.nominalGap, res.meanGap];
    if (res.targetMin !== null) pts.push(res.targetMin);
    if (res.targetMax !== null) pts.push(res.targetMax);
    let lo = Math.min(...pts), hi = Math.max(...pts);
    const span = hi - lo || 1;
    lo -= span * 0.14;
    hi += span * 0.14;
    const xOf = (v) => 24 + ((v - lo) / (hi - lo)) * 512;

    const tMinX = res.targetMin !== null ? xOf(res.targetMin) : null;
    const tMaxX = res.targetMax !== null ? xOf(res.targetMax) : null;
    let targetSvg = '';
    if (tMinX !== null && tMaxX !== null) {
      targetSvg = `<rect x="${Math.min(tMinX, tMaxX).toFixed(1)}" y="14" width="${Math.max(2, Math.abs(tMaxX - tMinX)).toFixed(1)}" height="54" rx="4" fill="rgba(52,211,153,0.16)" stroke="#34d399" stroke-width="1.2" stroke-dasharray="4 3"/>`;
    } else if (tMinX !== null) {
      targetSvg = `<line x1="${tMinX.toFixed(1)}" y1="14" x2="${tMinX.toFixed(1)}" y2="68" stroke="#34d399" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    } else if (tMaxX !== null) {
      targetSvg = `<line x1="${tMaxX.toFixed(1)}" y1="14" x2="${tMaxX.toFixed(1)}" y2="68" stroke="#34d399" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    }

    const zeroSvg = (lo < 0 && hi > 0)
      ? `<line x1="${xOf(0).toFixed(1)}" y1="10" x2="${xOf(0).toFixed(1)}" y2="74" stroke="#f87171" stroke-width="1" stroke-dasharray="2 2"/><text x="${Math.max(54, Math.min(506, xOf(0))).toFixed(1)}" y="88" text-anchor="middle" fill="#f87171" font-size="10" font-family="monospace">0 (interference)</text>`
      : '';

    const wcX1 = xOf(res.wcMin), wcX2 = xOf(res.wcMax);
    const rssX1 = xOf(res.rssMin), rssX2 = xOf(res.rssMax);
    const meanX = xOf(res.meanGap);

    svg.innerHTML = `
      <line x1="24" y1="68" x2="536" y2="68" stroke="#2d415c" stroke-width="1"/>
      ${targetSvg}
      ${zeroSvg}
      <rect x="${wcX1.toFixed(1)}" y="24" width="${Math.max(3, wcX2 - wcX1).toFixed(1)}" height="12" rx="4" fill="#f59e0b" opacity="0.85"/>
      <text x="${wcX1.toFixed(1)}" y="20" fill="#fbbf24" font-size="10" font-family="monospace">WC ${fmt(res.wcMin, u)}</text>
      <text x="${wcX2.toFixed(1)}" y="20" text-anchor="end" fill="#fbbf24" font-size="10" font-family="monospace">${fmt(res.wcMax, u)}</text>
      <rect x="${rssX1.toFixed(1)}" y="44" width="${Math.max(3, rssX2 - rssX1).toFixed(1)}" height="12" rx="4" fill="#22d3ee"/>
      <text x="${rssX1.toFixed(1)}" y="64" fill="#22d3ee" font-size="10" font-family="monospace">RSS ${fmt(res.rssMin, u)}</text>
      <text x="${rssX2.toFixed(1)}" y="64" text-anchor="end" fill="#22d3ee" font-size="10" font-family="monospace">${fmt(res.rssMax, u)}</text>
      <line x1="${meanX.toFixed(1)}" y1="18" x2="${meanX.toFixed(1)}" y2="62" stroke="#ffffff" stroke-width="1.5"/>
      <circle cx="${meanX.toFixed(1)}" cy="40" r="3" fill="#ffffff"/>
    `;
  }

  function renderResults() {
    const res = computeStackup(chain);
    const u = res.unit;

    $('#resNom', root).textContent = `${fmt(res.nominalGap, u)} ${u}`;
    $('#resMeanShift', root).textContent = res.hasAsymmetric
      ? `Mean: ${fmt(res.meanGap, u)} (shift ${fmt(res.meanShift, u, true)})`
      : `Mean: ${fmt(res.meanGap, u)} (symmetric)`;

    $('#resWcRange', root).textContent = `${fmt(res.wcMin, u)} to ${fmt(res.wcMax, u)}`;
    $('#resWcTol', root).textContent = `Mean ± ${fmt(res.wcHalf, u)} ${u}`;
    setVerdict($('#wcVerdict', root), res.wcEval, $('#resWcMargin', root), u);

    $('#resRssRange', root).textContent = `${fmt(res.rssMin, u)} to ${fmt(res.rssMax, u)}`;
    $('#resRssTol', root).textContent = `Mean ± ${fmt(res.rssHalf, u)} ${u}`;
    setVerdict($('#rssVerdict', root), res.rssEval, $('#resRssMargin', root), u);

    renderGauge(res);

    const drv = res.primaryDriver;
    if (drv) {
      $('#driverBox', root).innerHTML = `
        <strong>Primary Sensitivity Driver:</strong> ${esc(drv.name)} drives
        <strong>${fmtPct(drv.rssPct)}</strong> of RSS variance (${fmtPct(drv.wcPct)} of Worst-Case).
        Tightening this single link's tolerance by 50% cuts total RSS half-tolerance by
        <span class="mono"><strong>${fmt(drv.rssSavingsIfHalved, u)} ${u}</strong></span>.
      `;
    } else {
      $('#driverBox', root).textContent = 'Add tolerances to see which link drives the stack-up.';
    }

    const tbody = $('#contribBody', root);
    tbody.innerHTML = '';
    for (let i = 0; i < res.sensitivity.length; i++) {
      const r = res.sensitivity[i];
      const tr = document.createElement('tr');
      if (i === 0 && r.halfTol > 0) tr.className = 'top-driver-row';
      tr.innerHTML = `
        <td>${i === 0 && r.halfTol > 0 ? '★ ' : ''}${esc(r.name)}</td>
        <td><span class="dir-pill ${r.dir > 0 ? 'pos' : 'neg'}">${r.dir > 0 ? '+' : '−'}</span></td>
        <td class="num">${fmt(r.minLim, u)} / ${fmt(r.maxLim, u)}</td>
        <td class="num">${fmt(r.halfTol, u)}</td>
        <td class="num bar-cell">${fmtPct(r.wcPct)}<div class="pct-bar"><div class="pct-fill wc" style="width:${Math.min(100, r.wcPct).toFixed(1)}%"></div></div></td>
        <td class="num bar-cell">${fmtPct(r.rssPct)}<div class="pct-bar"><div class="pct-fill rss" style="width:${Math.min(100, r.rssPct).toFixed(1)}%"></div></div></td>
      `;
      tbody.append(tr);
    }

    const nomTerms = res.rows.map(r => `${r.dir > 0 ? '+' : '−'}${fmt(r.nominal, u)}`).join(' ') || '0';
    const meanTerms = res.rows.map(r => `${r.dir > 0 ? '+' : '−'}${fmt(r.mean, u)}`).join(' ') || '0';
    const wcTerms = res.rows.map(r => fmt(r.halfTol, u)).join(' + ') || '0';
    const rssTerms = res.rows.map(r => `${fmt(r.halfTol, u)}²`).join(' + ') || '0';

    $('#formulaBody', root).innerHTML = `
      <div class="eq-block">
        <div class="eq-title">1. Link Midpoint &amp; Bilateral Half-Tolerance (Asymmetric-Safe)</div>
        <div class="eq-math">M_i = (D_max,i + D_min,i) / 2    |    T_i = (D_max,i − D_min,i) / 2</div>
      </div>
      <div class="eq-block">
        <div class="eq-title">2. Nominal &amp; Mean Gap</div>
        <div class="eq-math">G_nom  = Σ(dir_i · N_i) = ${nomTerms} = ${fmt(res.nominalGap, u)} ${u}
G_mean = Σ(dir_i · M_i) = ${meanTerms} = ${fmt(res.meanGap, u)} ${u}</div>
      </div>
      <div class="eq-block">
        <div class="eq-title">3. Worst-Case (WC) Min &amp; Max</div>
        <div class="eq-math">T_WC   = Σ T_i = ${wcTerms} = ${fmt(res.wcHalf, u)} ${u}
WC Min = G_mean − T_WC = ${fmt(res.meanGap, u)} − ${fmt(res.wcHalf, u)} = ${fmt(res.wcMin, u)} ${u}
WC Max = G_mean + T_WC = ${fmt(res.meanGap, u)} + ${fmt(res.wcHalf, u)} = ${fmt(res.wcMax, u)} ${u}</div>
      </div>
      <div class="eq-block">
        <div class="eq-title">4. RSS (Root-Sum-Square, 3σ) Min &amp; Max</div>
        <div class="eq-math">T_RSS   = √(Σ T_i²) = √(${rssTerms}) = √(${res.sumT2.toFixed(10)}) = ${fmt(res.rssHalf, u)} ${u}
RSS Min = G_mean − T_RSS = ${fmt(res.meanGap, u)} − ${fmt(res.rssHalf, u)} = ${fmt(res.rssMin, u)} ${u}
RSS Max = G_mean + T_RSS = ${fmt(res.meanGap, u)} + ${fmt(res.rssHalf, u)} = ${fmt(res.rssMax, u)} ${u}</div>
      </div>
      <div class="eq-block">
        <div class="eq-title">5. Contribution % (WC &amp; RSS)</div>
        <div class="eq-math">WC %_i  = (T_i / T_WC) × 100%    |    RSS %_i = (T_i² / Σ T_j²) × 100%</div>
      </div>
    `;
  }

  function onChainMutated(rebuildLinks) {
    persistActive();
    syncHeaderInputs();
    if (rebuildLinks) renderLinks();
    renderResults();
  }

  function renderSavedModal() {
    const list = loadSavedChains();
    const box = $('#savedList', root);
    box.innerHTML = '';
    if (!list.length) {
      box.innerHTML = '<p class="hint">No saved chains yet. Click <strong>Save Chain</strong> to store your current stack-up on this device.</p>';
      return;
    }
    for (const item of list) {
      const r = computeStackup(item);
      const row = document.createElement('div');
      row.className = 'saved-item';
      row.innerHTML = `
        <div class="saved-meta">
          <div class="saved-name">${esc(item.name || 'Untitled Stack-Up')}</div>
          <div class="saved-sub">${item.links.length} links · ${item.unit} · WC ${fmt(r.wcMin, item.unit)}..${fmt(r.wcMax, item.unit)}</div>
        </div>
        <div class="saved-btns">
          <button type="button" class="btn sm primary" data-act="load">Load</button>
          <button type="button" class="btn sm danger" data-act="del" aria-label="Delete">✕</button>
        </div>
      `;
      row.querySelector('[data-act="load"]').onclick = () => {
        chain = structuredClone(item);
        $('#savedModal', root).hidden = true;
        onChainMutated(true);
        toast(`Loaded “${chain.name}”`);
      };
      row.querySelector('[data-act="del"]').onclick = () => {
        writeSavedChains(loadSavedChains().filter(x => x.id !== item.id));
        syncHeaderInputs();
        renderSavedModal();
        toast('Deleted saved chain.');
      };
      box.append(row);
    }
  }

  // Wire events
  $('#chainName', root).oninput = (e) => { chain.name = e.target.value; if (chain.isExample && !chain.name.startsWith('EXAMPLE')) chain.isExample = false; onChainMutated(false); };
  $('#chainNotes', root).oninput = (e) => { chain.notes = e.target.value; persistActive(); };
  $('#targetMin', root).oninput = (e) => { chain.targetMin = e.target.value === '' ? '' : Number(e.target.value); onChainMutated(false); };
  $('#targetMax', root).oninput = (e) => { chain.targetMax = e.target.value === '' ? '' : Number(e.target.value); onChainMutated(false); };

  const addLink = () => {
    const u = chain.unit;
    chain.links.push({
      id: 'l-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name: `Dimension ${chain.links.length + 1}`,
      dir: -1,
      nominal: u === 'in' ? 0.500 : 10.0,
      tolPlus: u === 'in' ? 0.005 : 0.05,
      tolMinus: u === 'in' ? 0.005 : 0.05,
      symmetric: true,
    });
    onChainMutated(true);
  };
  $('#btnAddLink', root).onclick = addLink;
  $('#btnAddLinkBottom', root).onclick = addLink;

  $('#btnSaveChain', root).onclick = () => {
    const list = loadSavedChains();
    if (chain.isExample) {
      chain.isExample = false;
      chain.id = 'chain-' + Date.now().toString(36);
      if (chain.name.startsWith('EXAMPLE:')) chain.name = chain.name.replace(/^EXAMPLE:\s*/, '');
    }
    const snap = { ...structuredClone(chain), savedAt: Date.now() };
    const idx = list.findIndex(x => x.id === snap.id);
    if (idx >= 0) list[idx] = snap; else list.unshift(snap);
    writeSavedChains(list);
    onChainMutated(false);
    toast(`Saved “${snap.name || 'Untitled Stack-Up'}” to device.`);
  };

  $('#btnNewChain', root).onclick = () => { chain = makeBlankChain(chain.unit); onChainMutated(true); toast('Started a new blank chain.'); };
  $('#btnLoadExample', root).onclick = () => { chain = makeExampleChain(); onChainMutated(true); toast('Loaded worked EXAMPLE.'); };

  for (const b of actionsRoot.querySelectorAll('.u-btn')) {
    b.onclick = () => {
      const target = b.dataset.unit;
      if (target === chain.unit) return;
      pendingUnit = target;
      $('#unitTitle', root).textContent = `Switch to ${target === 'in' ? 'Inches (in)' : 'Millimeters (mm)'}`;
      $('#unitMsg', root).textContent = target === 'in'
        ? `Convert all dimensions & target limits from mm to inches (÷ ${MM_PER_INCH}), or only change the unit label?`
        : `Convert all dimensions & target limits from inches to mm (× ${MM_PER_INCH}), or only change the unit label?`;
      $('#unitModal', root).hidden = false;
    };
  }
  $('#btnUnitConvert', root).onclick = () => {
    if (pendingUnit) chain = convertChainUnits(chain, pendingUnit);
    pendingUnit = null;
    $('#unitModal', root).hidden = true;
    onChainMutated(true);
    toast(`Converted values to ${chain.unit}.`);
  };
  $('#btnUnitLabelOnly', root).onclick = () => {
    if (pendingUnit) chain.unit = pendingUnit;
    pendingUnit = null;
    $('#unitModal', root).hidden = true;
    onChainMutated(true);
    toast(`Switched unit label to ${chain.unit}.`);
  };
  $('#btnCloseUnit', root).onclick = () => { pendingUnit = null; $('#unitModal', root).hidden = true; };

  $('#btnSaved', actionsRoot).onclick = () => { renderSavedModal(); $('#savedModal', root).hidden = false; };
  $('#btnCloseSaved', root).onclick = () => { $('#savedModal', root).hidden = true; };
  $('#savedModal', root).onclick = (e) => { if (e.target === $('#savedModal', root)) $('#savedModal', root).hidden = true; };
  $('#unitModal', root).onclick = (e) => { if (e.target === $('#unitModal', root)) { pendingUnit = null; $('#unitModal', root).hidden = true; } };

  $('#btnCsv', actionsRoot).onclick = () => {
    const res = computeStackup(chain);
    const csv = buildCsv(chain, res);
    const safeName = (chain.name || 'tolerance-stackup').replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'tolerance-stackup';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${safeName}.csv`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`Exported ${safeName}.csv`);
  };
  $('#btnPrint', actionsRoot).onclick = () => window.print();

  const onKey = (e) => {
    if (e.key === 'Escape') {
      const sm = $('#savedModal', root), um = $('#unitModal', root);
      if (sm) sm.hidden = true;
      if (um) { pendingUnit = null; um.hidden = true; }
    }
  };
  window.addEventListener('keydown', onKey);

  if (window.__qatoolkit) {
    window.__qatoolkit.stackup = {
      getChain: () => structuredClone(chain),
      computeStackup: () => computeStackup(chain),
      buildCsv: () => buildCsv(chain, computeStackup(chain)),
    };
  }

  syncHeaderInputs();
  renderLinks();
  renderResults();

  return () => {
    window.removeEventListener('keydown', onKey);
    if (window.__qatoolkit) delete window.__qatoolkit.stackup;
  };
}
