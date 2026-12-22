// Module 03: Minitab-Class SPC & Statistics Workbench UI.
import {
  parseNumberList,
  computeDescriptive,
  computeCapability,
  computeXbarR,
  computeIMR,
  computePChart,
  computeCChart,
  oneSampleTTest,
  twoSampleWelchT,
  oneWayAnova,
  chiSquareContingency,
  simpleLinearRegression,
  factorialDoe,
  computeGageRR,
  STAT_EXAMPLES,
} from './math.js?v=2.3.1';
import { normalPdf } from '../../js/stats-core.js?v=2.3.1';
import { getGlobalUnit, onUnitChange } from '../../js/units.js?v=2.3.1';
import { $, esc } from '../../js/ui.js?v=2.3.1';

const STATE_KEY = 'qatoolkit.stats.state.v1';
const SAVED_KEY = 'qatoolkit.stats.saved.v1';

const TABS = [
  { id: 'desc', label: 'Descriptive & Normality' },
  { id: 'cap',  label: 'Capability (Cp/Cpk)' },
  { id: 'spc',  label: 'Control Charts' },
  { id: 'hyp',  label: 'Hypothesis & ANOVA' },
  { id: 'reg',  label: 'Regression & DOE' },
  { id: 'msa',  label: 'Gage R&R' },
];

function f(v, dec = 4) {
  if (!Number.isFinite(v)) return '—';
  const c = Math.abs(v) < 1e-13 ? 0 : v;
  return c.toFixed(dec);
}

function fP(p) {
  if (!Number.isFinite(p)) return '—';
  if (p < 0.0001) return '< 0.0001';
  return p.toFixed(4);
}

function defaultState() {
  return {
    tab: 'desc',
    name: 'EXAMPLE: Shaft Diameter Inspection',
    isExample: true,
    descData: STAT_EXAMPLES.descriptive.data,
    capData: STAT_EXAMPLES.capability.data,
    capLsl: STAT_EXAMPLES.capability.lsl,
    capUsl: STAT_EXAMPLES.capability.usl,
    capTarget: STAT_EXAMPLES.capability.target,
    capSubN: STAT_EXAMPLES.capability.subgroupSize,
    spcType: 'xbarr',
    spcData: STAT_EXAMPLES.xbarr.data,
    hypType: 'ttest2',
    hypAlpha: '0.05',
    hypMu0: STAT_EXAMPLES.ttest1.mu0,
    hypData1: STAT_EXAMPLES.ttest2.g1,
    hypData2: STAT_EXAMPLES.ttest2.g2,
    hypAnova: STAT_EXAMPLES.anova.text,
    hypChisq: STAT_EXAMPLES.chisq.text,
    regMode: 'linear',
    regData: STAT_EXAMPLES.regression.text,
    doeK: 3,
    doeRuns: JSON.parse(JSON.stringify(STAT_EXAMPLES.doe.runs)),
    msaTol: STAT_EXAMPLES.gagerr.tolerance,
    msaData: STAT_EXAMPLES.gagerr.text,
  };
}

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
    if (raw && typeof raw === 'object') return { ...defaultState(), ...raw };
  } catch { }
  return defaultState();
}

function loadSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

// ---------- SVG CHART GENERATORS ----------
function svgHistogram(desc, lsl = null, usl = null) {
  const { stats, bins, binWidth } = desc;
  const W = 560, H = 200, padL = 38, padR = 16, padT = 18, padB = 30;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  let xMin = stats.min - binWidth * 0.4;
  let xMax = stats.max + binWidth * 0.4;
  if (Number.isFinite(lsl)) xMin = Math.min(xMin, lsl - binWidth * 0.3);
  if (Number.isFinite(usl)) xMax = Math.max(xMax, usl + binWidth * 0.3);
  if (!(xMax > xMin)) { xMin -= 1; xMax += 1; }
  const sx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;

  const maxBin = Math.max(...bins.map(b => b.count), 1);
  const peakCurve = stats.sd > 0 ? stats.n * binWidth * normalPdf(0) / stats.sd : 0;
  const yMax = Math.max(maxBin, peakCurve) * 1.15;
  const sy = (y) => padT + plotH - (y / yMax) * plotH;

  const bars = bins.map(b => {
    const x1 = sx(b.lo), x2 = sx(b.hi), y = sy(b.count);
    return `<rect x="${(x1 + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2, x2 - x1 - 2).toFixed(1)}" height="${(padT + plotH - y).toFixed(1)}" fill="rgba(201,166,107,0.34)" stroke="#c9a66b" stroke-width="1"/>`;
  }).join('');

  let curve = '';
  if (stats.sd > 0) {
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const xv = xMin + (i / 60) * (xMax - xMin);
      const yv = stats.n * binWidth * (normalPdf((xv - stats.mean) / stats.sd) / stats.sd);
      pts.push(`${sx(xv).toFixed(1)},${sy(yv).toFixed(1)}`);
    }
    curve = `<polyline points="${pts.join(' ')}" fill="none" stroke="#f0d9ae" stroke-width="1.8"/>`;
  }

  let specLines = '';
  if (Number.isFinite(lsl)) {
    const lx = sx(lsl).toFixed(1);
    specLines += `<line x1="${lx}" y1="${padT}" x2="${lx}" y2="${padT + plotH}" stroke="#ef4444" stroke-width="1.5" stroke-dasharray="4 3"/>
      <text x="${lx}" y="${padT - 4}" text-anchor="middle" fill="#f87171" font-size="10" font-family="monospace">LSL</text>`;
  }
  if (Number.isFinite(usl)) {
    const ux = sx(usl).toFixed(1);
    specLines += `<line x1="${ux}" y1="${padT}" x2="${ux}" y2="${padT + plotH}" stroke="#ef4444" stroke-width="1.5" stroke-dasharray="4 3"/>
      <text x="${ux}" y="${padT - 4}" text-anchor="middle" fill="#f87171" font-size="10" font-family="monospace">USL</text>`;
  }
  const mx = sx(stats.mean).toFixed(1);
  specLines += `<line x1="${mx}" y1="${padT}" x2="${mx}" y2="${padT + plotH}" stroke="#10b981" stroke-width="1.2" stroke-dasharray="2 2"/>`;

  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Histogram with Normal fit">
    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#343b4a"/>
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#343b4a"/>
    ${bars}${curve}${specLines}
    <text x="${padL}" y="${H - 8}" fill="#949ba8" font-size="10" font-family="monospace">${f(xMin, 3)}</text>
    <text x="${(padL + plotW / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#949ba8" font-size="10" font-family="monospace">Mean ${f(stats.mean, 4)}</text>
    <text x="${W - padR}" y="${H - 8}" text-anchor="end" fill="#949ba8" font-size="10" font-family="monospace">${f(xMax, 3)}</text>
  </svg>`;
}

function svgControlChart(chart) {
  const { title, values, cl, ucl, lcl, flags } = chart;
  const W = 560, H = 178, padL = 52, padR = 54, padT = 22, padB = 24;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const allU = Array.isArray(ucl) ? ucl : [ucl];
  const allL = Array.isArray(lcl) ? lcl : [lcl];
  let yMin = Math.min(...values, ...allL, cl);
  let yMax = Math.max(...values, ...allU, cl);
  const span = yMax - yMin || 1;
  yMin -= span * 0.14;
  yMax += span * 0.14;

  const sx = (i) => padL + (values.length > 1 ? (i / (values.length - 1)) * plotW : plotW / 2);
  const sy = (y) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

  const limitPath = (arr, color) => {
    if (Array.isArray(arr)) {
      const pts = arr.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
      return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.2" stroke-dasharray="4 3"/>`;
    }
    const y = sy(arr).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${color}" stroke-width="1.2" stroke-dasharray="4 3"/>`;
  };

  const poly = values.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
  const dots = values.map((v, i) => {
    const ooc = flags[i] && flags[i].length > 0;
    return `<circle cx="${sx(i).toFixed(1)}" cy="${sy(v).toFixed(1)}" r="${ooc ? 4.2 : 3}" fill="${ooc ? '#ef4444' : '#c9a66b'}" stroke="#0c0d10" stroke-width="1"/>`;
  }).join('');

  const lastU = Array.isArray(ucl) ? ucl[ucl.length - 1] : ucl;
  const lastL = Array.isArray(lcl) ? lcl[lcl.length - 1] : lcl;

  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
    <text x="${padL}" y="13" fill="#eceef2" font-size="11" font-weight="600">${esc(title)}</text>
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#343b4a"/>
    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#343b4a"/>
    ${limitPath(ucl, '#ef4444')}
    ${limitPath(lcl, '#ef4444')}
    <line x1="${padL}" y1="${sy(cl).toFixed(1)}" x2="${W - padR}" y2="${sy(cl).toFixed(1)}" stroke="#10b981" stroke-width="1.3"/>
    <polyline points="${poly}" fill="none" stroke="#dfc28e" stroke-width="1.6"/>
    ${dots}
    <text x="${W - padR + 4}" y="${sy(lastU).toFixed(1)}" dy="3" fill="#f87171" font-size="9.5" font-family="monospace">UCL ${f(lastU, 3)}</text>
    <text x="${W - padR + 4}" y="${sy(cl).toFixed(1)}" dy="3" fill="#34d399" font-size="9.5" font-family="monospace">CL ${f(cl, 3)}</text>
    <text x="${W - padR + 4}" y="${sy(lastL).toFixed(1)}" dy="3" fill="#f87171" font-size="9.5" font-family="monospace">LCL ${f(lastL, 3)}</text>
    <text x="${padL}" y="${H - 6}" fill="#949ba8" font-size="9.5" font-family="monospace">1</text>
    <text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#949ba8" font-size="9.5" font-family="monospace">${values.length}</text>
  </svg>`;
}

function svgRegression(reg) {
  const W = 560, H = 200, padL = 46, padR = 18, padT = 18, padB = 28;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const xs = reg.fitted.map(p => p.x), ys = reg.fitted.map(p => p.y);
  let xMin = Math.min(...xs), xMax = Math.max(...xs);
  let yMin = Math.min(...ys, ...reg.fitted.map(p => p.yHat));
  let yMax = Math.max(...ys, ...reg.fitted.map(p => p.yHat));
  const dx = (xMax - xMin) || 1, dy = (yMax - yMin) || 1;
  xMin -= dx * 0.08; xMax += dx * 0.08; yMin -= dy * 0.1; yMax += dy * 0.1;
  const sx = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const sy = (y) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

  const x1 = xMin, x2 = xMax;
  const dots = reg.fitted.map(p => `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="3.6" fill="#c9a66b" stroke="#0c0d10" stroke-width="1"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Linear Regression Scatter Plot">
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#343b4a"/>
    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#343b4a"/>
    <line x1="${sx(x1).toFixed(1)}" y1="${sy(reg.b0 + reg.b1 * x1).toFixed(1)}" x2="${sx(x2).toFixed(1)}" y2="${sy(reg.b0 + reg.b1 * x2).toFixed(1)}" stroke="#10b981" stroke-width="1.8"/>
    ${dots}
    <text x="${padL}" y="${H - 7}" fill="#949ba8" font-size="9.5" font-family="monospace">X: ${f(xMin, 2)}</text>
    <text x="${W - padR}" y="${H - 7}" text-anchor="end" fill="#949ba8" font-size="9.5" font-family="monospace">${f(xMax, 2)}</text>
    <text x="${padL - 4}" y="${padT + 6}" text-anchor="end" fill="#949ba8" font-size="9.5" font-family="monospace">${f(yMax, 2)}</text>
    <text x="${padL - 4}" y="${padT + plotH}" text-anchor="end" fill="#949ba8" font-size="9.5" font-family="monospace">${f(yMin, 2)}</text>
  </svg>`;
}

export function mount(root, { actionsRoot, toast }) {
  let state = loadState();
  let lastCsvRows = [];
  const persist = () => { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `
    <button type="button" class="btn sm" id="btnStatSaved">Saved <span class="badge" id="statSavedCnt">0</span></button>
    <button type="button" class="btn sm" id="btnStatCsv">CSV</button>
    <button type="button" class="btn sm primary" id="btnStatPrint">Print / PDF</button>
  `;

  root.innerHTML = `
    <div class="shell-single">
      <div class="card">
        <div class="chain-title-row">
          <span class="ex-badge" id="statExBadge" hidden>EXAMPLE</span>
          <input type="text" id="statStudyName" class="title-in" aria-label="Study name" placeholder="Study name (e.g. Bore Capability Run #4)">
          <button type="button" class="btn sm primary" id="btnStatSave">Save</button>
          <button type="button" class="btn sm" id="btnStatExample">Load Example</button>
        </div>
        <div class="subtabs" id="statTabs" role="tablist">
          ${TABS.map(t => `<button type="button" class="subtab" role="tab" data-tab="${t.id}">${esc(t.label)}</button>`).join('')}
        </div>
      </div>
      <div id="statBody"></div>
    </div>

    <input type="file" id="statCsvInput" accept=".csv,.txt,text/csv,text/plain" hidden>

    <div class="modal-backdrop" id="statSavedModal" hidden>
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-h">
          <h3>Saved Statistical Studies</h3>
          <button type="button" class="icon-btn" id="btnCloseStatSaved" aria-label="Close">✕</button>
        </div>
        <div class="modal-body" id="statSavedList"></div>
      </div>
    </div>
  `;

  let pendingCsvTarget = null;

  function updateSavedCnt() {
    const el = $('#statSavedCnt', actionsRoot);
    if (el) el.textContent = String(loadSaved().length);
  }

  function renderTabs() {
    $('#statStudyName', root).value = state.name || '';
    $('#statExBadge', root).hidden = !state.isExample;
    root.querySelectorAll('#statTabs .subtab').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === state.tab);
      b.setAttribute('aria-selected', String(b.dataset.tab === state.tab));
    });
  }

  function renderTabBody() {
    const body = $('#statBody', root);
    const unit = getGlobalUnit();
    lastCsvRows = [];

    if (state.tab === 'desc') {
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h">
                <h2>Sample Data <span class="unit-tag">${esc(unit)}</span></h2>
                <button type="button" class="btn sm" data-import="descData">Import CSV</button>
              </div>
              <p class="hint">Paste numbers separated by commas, spaces, tabs, or newlines (min 3 values for Anderson-Darling normality).</p>
              <textarea id="descData" class="notes-in mono" rows="8">${esc(state.descData)}</textarea>
            </div>
          </div>
          <div class="col-right" id="descOut"></div>
        </div>
      `;
      const computeAndShow = () => {
        const vals = parseNumberList(state.descData);
        const res = computeDescriptive(vals);
        const out = $('#descOut', body);
        if (!res) { out.innerHTML = '<div class="card"><p class="hint">Enter numeric observations to calculate statistics.</p></div>'; return; }
        const { stats: s, ad } = res;
        lastCsvRows = [
          ['Metric', 'Value'],
          ['N', s.n], ['Mean', f(s.mean, 6)], ['Std Dev (Sample)', f(s.sd, 6)], ['Std Dev (Pop)', f(s.popSd, 6)],
          ['Variance', f(s.variance, 6)], ['SE Mean', f(s.seMean, 6)], ['95% CI Low', f(s.ci95Lo, 6)], ['95% CI High', f(s.ci95Hi, 6)],
          ['Min', f(s.min, 6)], ['Q1', f(s.q1, 6)], ['Median', f(s.median, 6)], ['Q3', f(s.q3, 6)], ['Max', f(s.max, 6)], ['IQR', f(s.iqr, 6)],
          ['Skewness (G1)', f(s.skewness, 4)], ['Excess Kurtosis (G2)', f(s.kurtosis, 4)],
          ...(ad ? [['Anderson-Darling A²', f(ad.A2, 4)], ['Adjusted A²*', f(ad.A2star, 4)], ['Normality p-value', fP(ad.pValue)]] : []),
        ];
        out.innerHTML = `
          <div class="card">
            <div class="card-h"><h2>Summary Statistics</h2><span class="count-pill">n = ${s.n}</span></div>
            <div class="kpi-grid-4">
              <div class="metric"><div class="m-label">Mean</div><div class="m-val">${f(s.mean, 4)}</div><div class="m-sub">SE ${f(s.seMean, 4)}</div></div>
              <div class="metric"><div class="m-label">Std Dev (s)</div><div class="m-val">${f(s.sd, 4)}</div><div class="m-sub">Var ${f(s.variance, 5)}</div></div>
              <div class="metric"><div class="m-label">Median</div><div class="m-val">${f(s.median, 4)}</div><div class="m-sub">IQR ${f(s.iqr, 4)}</div></div>
              <div class="metric"><div class="m-label">Range</div><div class="m-val">${f(s.range, 4)}</div><div class="m-sub">${f(s.min, 3)} .. ${f(s.max, 3)}</div></div>
            </div>
            <div class="table-wrap"><table class="data-tbl">
              <tbody>
                <tr><td>95% CI for Mean</td><td class="num">[${f(s.ci95Lo, 5)}, ${f(s.ci95Hi, 5)}]</td><td>Quartiles (Q1 / Q3)</td><td class="num">${f(s.q1, 4)} / ${f(s.q3, 4)}</td></tr>
                <tr><td>Skewness (G₁)</td><td class="num">${f(s.skewness, 4)}</td><td>Excess Kurtosis (G₂)</td><td class="num">${f(s.kurtosis, 4)}</td></tr>
              </tbody>
            </table></div>
            ${ad ? `
              <div class="eval-card ${ad.isNormal05 ? 'pass' : 'fail'}">
                <div class="eval-head">
                  <div><div class="eval-title">Anderson–Darling Normality Test</div><div class="eval-sub">D'AGOSTINO &amp; STEPHENS (1986)</div></div>
                  <span class="pill ${ad.isNormal05 ? 'pass' : 'fail'}">${ad.isNormal05 ? 'NORMAL (p ≥ 0.05)' : 'NON-NORMAL (p < 0.05)'}</span>
                </div>
                <div class="eval-range mono">A² = ${f(ad.A2, 4)} · A²* = ${f(ad.A2star, 4)} · p = ${fP(ad.pValue)}</div>
              </div>` : ''}
          </div>
          <div class="card">
            <div class="card-h"><h2>Histogram &amp; Fitted Normal Curve</h2></div>
            <div class="chart-box">${svgHistogram(res)}</div>
          </div>
          <details class="formula-fold">
            <summary>Hand-Checkable Formulas</summary>
            <div class="formulas-body">x̄ = (Σxᵢ) / n = ${f(s.mean, 6)}
s = √[ Σ(xᵢ − x̄)² / (n − 1) ] = ${f(s.sd, 6)}
95% CI = x̄ ± t_{0.975, ${s.n - 1}} · (s / √n)
A²* = A² · (1 + 0.75/n + 2.25/n²) ${ad ? `= ${f(ad.A2, 4)} × ${(1 + 0.75 / s.n + 2.25 / (s.n * s.n)).toFixed(4)} = ${f(ad.A2star, 4)}` : ''}</div>
          </details>
        `;
      };
      $('#descData', body).addEventListener('input', (e) => { state.descData = e.target.value; state.isExample = false; renderTabs(); persist(); computeAndShow(); });
      computeAndShow();
    }

    else if (state.tab === 'cap') {
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Specification Limits</h2><span class="unit-tag">${esc(unit)}</span></div>
              <div class="form-grid-3">
                <label class="field-box"><span>LSL</span><input type="text" id="capLsl" value="${esc(state.capLsl)}"></label>
                <label class="field-box"><span>USL</span><input type="text" id="capUsl" value="${esc(state.capUsl)}"></label>
                <label class="field-box"><span>Target (optional)</span><input type="text" id="capTarget" value="${esc(state.capTarget)}"></label>
              </div>
              <label class="field-box">
                <span>Subgroup Size (1 = I-MR within σ; 2–10 = R̄/d₂ within σ)</span>
                <input type="number" id="capSubN" min="1" max="10" value="${esc(state.capSubN)}">
              </label>
            </div>
            <div class="card">
              <div class="card-h">
                <h2>Process Measurements</h2>
                <button type="button" class="btn sm" data-import="capData">Import CSV</button>
              </div>
              <textarea id="capData" class="notes-in mono" rows="9">${esc(state.capData)}</textarea>
            </div>
          </div>
          <div class="col-right" id="capOut"></div>
        </div>
      `;
      const run = () => {
        const vals = parseNumberList(state.capData);
        const res = computeCapability({
          values: vals,
          subgroupSize: Number(state.capSubN) || 1,
          lsl: state.capLsl === '' ? NaN : Number(state.capLsl),
          usl: state.capUsl === '' ? NaN : Number(state.capUsl),
          target: state.capTarget === '' ? NaN : Number(state.capTarget),
        });
        const out = $('#capOut', body);
        if (!res) { out.innerHTML = '<div class="card"><p class="hint">Enter measurements and specification limits to compute capability.</p></div>'; return; }
        const cpkCls = !Number.isFinite(res.cpk) ? '' : res.cpk >= 1.33 ? 'pass' : res.cpk >= 1.0 ? 'warn' : 'fail';
        const cpkLbl = !Number.isFinite(res.cpk) ? 'NO SPEC' : res.cpk >= 1.33 ? 'CAPABLE (≥ 1.33)' : res.cpk >= 1.0 ? 'MARGINAL (1.0–1.33)' : 'INCAPABLE (< 1.0)';
        lastCsvRows = [
          ['Index', 'Within (Short-Term)', 'Overall (Long-Term)'],
          ['Sigma', f(res.sigmaWithin, 6), f(res.sigmaOverall, 6)],
          ['Cp / Pp', f(res.cp, 4), f(res.pp, 4)],
          ['Cpl / Ppl', f(res.cpl, 4), f(res.ppl, 4)],
          ['Cpu / Ppu', f(res.cpu, 4), f(res.ppu, 4)],
          ['Cpk / Ppk', f(res.cpk, 4), f(res.ppk, 4)],
          ['Cpm (Taguchi)', '', f(res.cpm, 4)],
          ['Expected PPM', f(res.expWithinPpm, 1), f(res.expOverallPpm, 1)],
          ['Observed PPM', f(res.obsPpm, 1), `${res.obsOutCount} / ${res.stats.n}`],
        ];
        const desc = computeDescriptive(vals);
        out.innerHTML = `
          <div class="card">
            <div class="card-h"><h2>Process Capability</h2><span class="pill ${cpkCls}">${cpkLbl}</span></div>
            <div class="kpi-grid-4">
              <div class="metric"><div class="m-label">Cp</div><div class="m-val">${f(res.cp, 3)}</div><div class="m-sub">Potential</div></div>
              <div class="metric"><div class="m-label">Cpk</div><div class="m-val">${f(res.cpk, 3)}</div><div class="m-sub">σ_w = ${f(res.sigmaWithin, 5)}</div></div>
              <div class="metric"><div class="m-label">Pp</div><div class="m-val">${f(res.pp, 3)}</div><div class="m-sub">Overall Pot.</div></div>
              <div class="metric"><div class="m-label">Ppk</div><div class="m-val">${f(res.ppk, 3)}</div><div class="m-sub">σ_o = ${f(res.sigmaOverall, 5)}</div></div>
            </div>
            <div class="table-wrap"><table class="data-tbl">
              <thead><tr><th>Metric</th><th class="num">Within (Short-Term)</th><th class="num">Overall (Long-Term)</th></tr></thead>
              <tbody>
                <tr><td>Lower (Cpl / Ppl)</td><td class="num">${f(res.cpl, 4)}</td><td class="num">${f(res.ppl, 4)}</td></tr>
                <tr><td>Upper (Cpu / Ppu)</td><td class="num">${f(res.cpu, 4)}</td><td class="num">${f(res.ppu, 4)}</td></tr>
                <tr><td>Taguchi Cpm</td><td class="num">—</td><td class="num">${f(res.cpm, 4)}</td></tr>
                <tr><td>Expected Out-of-Spec (PPM)</td><td class="num">${f(res.expWithinPpm, 1)}</td><td class="num">${f(res.expOverallPpm, 1)}</td></tr>
                <tr><td>Observed Out-of-Spec</td><td class="num" colspan="2">${res.obsOutCount} / ${res.stats.n} (${f(res.obsPpm, 1)} PPM)</td></tr>
              </tbody>
            </table></div>
          </div>
          <div class="card">
            <div class="card-h"><h2>Capability Histogram</h2><span class="hint">${esc(res.withinMethod)}</span></div>
            <div class="chart-box">${svgHistogram(desc, res.lsl, res.usl)}</div>
          </div>
          <details class="formula-fold">
            <summary>Hand-Checkable Formulas</summary>
            <div class="formulas-body">σ_within  = ${esc(res.withinMethod)} = ${f(res.sigmaWithin, 6)}
σ_overall = s = ${f(res.sigmaOverall, 6)}
Cp  = (USL − LSL) / (6·σ_within)  = ${f(res.cp, 4)}
Cpk = min[(USL − x̄)/(3·σ_within), (x̄ − LSL)/(3·σ_within)] = ${f(res.cpk, 4)}
Pp  = (USL − LSL) / (6·σ_overall) = ${f(res.pp, 4)}
Ppk = min[(USL − x̄)/(3·σ_overall), (x̄ − LSL)/(3·σ_overall)] = ${f(res.ppk, 4)}</div>
          </details>
        `;
      };
      ['capLsl', 'capUsl', 'capTarget', 'capSubN', 'capData'].forEach(id => {
        $(`#${id}`, body).addEventListener('input', (e) => {
          state[id] = id === 'capSubN' ? Number(e.target.value) : e.target.value;
          state.isExample = false; renderTabs(); persist(); run();
        });
      });
      run();
    }

    else if (state.tab === 'spc') {
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Control Chart Setup</h2><button type="button" class="btn sm" data-import="spcData">Import CSV</button></div>
              <label class="field-box">
                <span>Chart Type</span>
                <select id="spcType" class="select-in">
                  <option value="xbarr" ${state.spcType === 'xbarr' ? 'selected' : ''}>X̄–R Chart (Subgroups n = 2..10, 1 subgroup per row)</option>
                  <option value="imr" ${state.spcType === 'imr' ? 'selected' : ''}>I–MR Chart (Individual measurements)</option>
                  <option value="p" ${state.spcType === 'p' ? 'selected' : ''}>p-Chart (Attribute proportion: "n, defectives" per row)</option>
                  <option value="c" ${state.spcType === 'c' ? 'selected' : ''}>c-Chart (Attribute defect counts per unit)</option>
                </select>
              </label>
              <p class="hint" id="spcHint"></p>
              <textarea id="spcData" class="notes-in mono" rows="11">${esc(state.spcData)}</textarea>
            </div>
          </div>
          <div class="col-right" id="spcOut"></div>
        </div>
      `;
      const run = () => {
        const hintEl = $('#spcHint', body);
        const out = $('#spcOut', body);
        let res = null;
        if (state.spcType === 'xbarr') {
          hintEl.textContent = 'Enter one subgroup per line (e.g. 4 or 5 comma/space-separated numbers per row).';
          const rows = state.spcData.trim().split(/\r?\n/).map(parseNumberList).filter(r => r.length >= 2);
          res = computeXbarR(rows);
        } else if (state.spcType === 'imr') {
          hintEl.textContent = 'Enter individual measurements separated by commas, spaces, or newlines.';
          res = computeIMR(parseNumberList(state.spcData));
        } else if (state.spcType === 'p') {
          hintEl.textContent = 'Enter "sample_size, defectives" on each line (supports variable subgroup size n).';
          const pairs = state.spcData.trim().split(/\r?\n/).map(line => {
            const nums = parseNumberList(line);
            return nums.length >= 2 ? { n: nums[0], d: nums[1] } : null;
          }).filter(Boolean);
          res = computePChart(pairs);
        } else {
          hintEl.textContent = 'Enter non-negative defect counts per constant inspection unit.';
          res = computeCChart(parseNumberList(state.spcData));
        }

        if (!res) { out.innerHTML = '<div class="card"><p class="hint">Check input format (for X̄–R, all rows must have identical subgroup size n = 2..10).</p></div>'; return; }

        const topOoc = res.top.flags.filter(fl => fl.length > 0).length;
        const botOoc = res.bot ? res.bot.flags.filter(fl => fl.length > 0).length : 0;
        const totalOoc = topOoc + botOoc;

        lastCsvRows = [
          ['Point', res.top.title, 'CL', 'UCL', 'LCL', 'Flags'],
          ...res.top.values.map((v, i) => [
            i + 1, f(v, 5), f(res.top.cl, 5),
            f(Array.isArray(res.top.ucl) ? res.top.ucl[i] : res.top.ucl, 5),
            f(Array.isArray(res.top.lcl) ? res.top.lcl[i] : res.top.lcl, 5),
            res.top.flags[i].join('; '),
          ]),
        ];

        const sigItems = [];
        res.top.flags.forEach((fl, i) => { if (fl.length) sigItems.push(`${res.top.title} — Point #${i + 1}: ${fl.join(', ')}`); });
        if (res.bot) res.bot.flags.forEach((fl, i) => { if (fl.length) sigItems.push(`${res.bot.title} — Point #${i + 1}: ${fl.join(', ')}`); });

        out.innerHTML = `
          <div class="card">
            <div class="card-h">
              <h2>Statistical Control Status</h2>
              <span class="pill ${totalOoc === 0 ? 'pass' : 'fail'}">${totalOoc === 0 ? 'IN CONTROL' : `${totalOoc} SIGNAL${totalOoc > 1 ? 'S' : ''}`}</span>
            </div>
            <div class="chart-box">${svgControlChart(res.top)}</div>
            ${res.bot ? `<div class="chart-box">${svgControlChart(res.bot)}</div>` : ''}
            ${sigItems.length ? `<div class="eval-card fail"><div class="eval-title">Out-of-Control Signal Log</div><div class="eval-msg mono">${sigItems.map(esc).join('<br>')}</div></div>` : ''}
          </div>
          <details class="formula-fold">
            <summary>Control Limits &amp; Formulas (AIAG)</summary>
            <div class="formulas-body">${
              res.type === 'xbarr'
                ? `Subgroup size n = ${res.n} (k = ${res.k} subgroups) · A₂ = ${f(res.constants.A2, 4)}, d₂ = ${f(res.constants.d2, 4)}, D₃ = ${f(res.constants.D3, 4)}, D₄ = ${f(res.constants.D4, 4)}\nX̄ Chart: CL = ${f(res.top.cl, 5)}, UCL = ${f(res.top.ucl, 5)}, LCL = ${f(res.top.lcl, 5)}\nR Chart: CL = ${f(res.bot.cl, 5)}, UCL = ${f(res.bot.ucl, 5)}, LCL = ${f(res.bot.lcl, 5)}\nEstimated σ̂ = R̄ / d₂ = ${f(res.sigmaHat, 5)}`
                : res.type === 'imr'
                  ? `k = ${res.k} individuals · E₂ = 3/d₂(2) = ${f(res.constants.E2, 4)}, D₄ = ${f(res.constants.D4, 4)}\nI Chart:  CL = ${f(res.top.cl, 5)}, UCL = ${f(res.top.ucl, 5)}, LCL = ${f(res.top.lcl, 5)}\nMR Chart: CL = ${f(res.bot.cl, 5)}, UCL = ${f(res.bot.ucl, 5)}, LCL = 0\nEstimated σ̂ = MR̄ / 1.128 = ${f(res.sigmaHat, 5)}`
                  : res.type === 'p'
                    ? `p̄ = Σd / Σn = ${res.sumD} / ${res.sumN} = ${f(res.pBar, 5)}\nUCLᵢ / LCLᵢ = p̄ ± 3·√[p̄(1 − p̄) / nᵢ] (clamped to [0, 1])`
                    : `c̄ = ${f(res.cBar, 4)} · UCL = c̄ + 3√c̄ = ${f(res.top.ucl, 4)} · LCL = max(0, c̄ − 3√c̄) = ${f(res.top.lcl, 4)}`
            }</div>
          </details>
        `;
      };
      $('#spcType', body).addEventListener('change', (e) => {
        state.spcType = e.target.value;
        if (state.spcType === 'xbarr') state.spcData = STAT_EXAMPLES.xbarr.data;
        else if (state.spcType === 'imr') state.spcData = STAT_EXAMPLES.imr.data;
        else if (state.spcType === 'p') state.spcData = STAT_EXAMPLES.pchart.data;
        else state.spcData = STAT_EXAMPLES.cchart.data;
        $('#spcData', body).value = state.spcData;
        persist(); run();
      });
      $('#spcData', body).addEventListener('input', (e) => { state.spcData = e.target.value; state.isExample = false; renderTabs(); persist(); run(); });
      run();
    }

    else if (state.tab === 'hyp') {
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Hypothesis Test Setup</h2></div>
              <div class="form-grid-2">
                <label class="field-box">
                  <span>Test Type</span>
                  <select id="hypType" class="select-in">
                    <option value="ttest1" ${state.hypType === 'ttest1' ? 'selected' : ''}>1-Sample t-Test (Mean vs Target μ₀)</option>
                    <option value="ttest2" ${state.hypType === 'ttest2' ? 'selected' : ''}>2-Sample Welch t-Test (Compare 2 Groups)</option>
                    <option value="anova" ${state.hypType === 'anova' ? 'selected' : ''}>One-Way ANOVA (Compare 3+ Groups)</option>
                    <option value="chisq" ${state.hypType === 'chisq' ? 'selected' : ''}>Chi-Square Test of Independence (r × c)</option>
                  </select>
                </label>
                <label class="field-box">
                  <span>Significance α</span>
                  <input type="text" id="hypAlpha" value="${esc(state.hypAlpha)}">
                </label>
              </div>
              <div id="hypInputs"></div>
            </div>
          </div>
          <div class="col-right" id="hypOut"></div>
        </div>
      `;
      const renderHypInputs = () => {
        const box = $('#hypInputs', body);
        if (state.hypType === 'ttest1') {
          box.innerHTML = `
            <label class="field-box"><span>Hypothesized Mean μ₀</span><input type="text" id="hypMu0" value="${esc(state.hypMu0)}"></label>
            <label class="field-box"><span>Sample Data</span><textarea id="hypData1" class="notes-in mono" rows="5">${esc(state.hypData1)}</textarea></label>
          `;
          $('#hypMu0', box).addEventListener('input', e => { state.hypMu0 = e.target.value; persist(); runHyp(); });
          $('#hypData1', box).addEventListener('input', e => { state.hypData1 = e.target.value; persist(); runHyp(); });
        } else if (state.hypType === 'ttest2') {
          box.innerHTML = `
            <label class="field-box"><span>Sample 1</span><textarea id="hypData1" class="notes-in mono" rows="4">${esc(state.hypData1)}</textarea></label>
            <label class="field-box"><span>Sample 2</span><textarea id="hypData2" class="notes-in mono" rows="4">${esc(state.hypData2)}</textarea></label>
          `;
          $('#hypData1', box).addEventListener('input', e => { state.hypData1 = e.target.value; persist(); runHyp(); });
          $('#hypData2', box).addEventListener('input', e => { state.hypData2 = e.target.value; persist(); runHyp(); });
        } else if (state.hypType === 'anova') {
          box.innerHTML = `
            <p class="hint">One group per line: <code>Label: v1, v2, v3...</code></p>
            <textarea id="hypAnova" class="notes-in mono" rows="7">${esc(state.hypAnova)}</textarea>
          `;
          $('#hypAnova', box).addEventListener('input', e => { state.hypAnova = e.target.value; persist(); runHyp(); });
        } else {
          box.innerHTML = `
            <p class="hint">Contingency table of observed counts (one row per line, comma/space separated):</p>
            <textarea id="hypChisq" class="notes-in mono" rows="5">${esc(state.hypChisq)}</textarea>
          `;
          $('#hypChisq', box).addEventListener('input', e => { state.hypChisq = e.target.value; persist(); runHyp(); });
        }
      };

      const runHyp = () => {
        const out = $('#hypOut', body);
        const alpha = Math.max(0.001, Math.min(0.25, Number(state.hypAlpha) || 0.05));
        if (state.hypType === 'ttest1') {
          const r = oneSampleTTest(parseNumberList(state.hypData1), Number(state.hypMu0) || 0, alpha);
          if (!r) { out.innerHTML = '<div class="card"><p class="hint">Need ≥ 2 distinct observations.</p></div>'; return; }
          lastCsvRows = [['Test', 'n', 'Mean', 'SD', 'mu0', 't', 'df', 'p-value', 'Decision'], ['1-Sample t', r.n, f(r.mean, 6), f(r.sd, 6), f(r.mu0, 6), f(r.t, 4), r.df, fP(r.p), r.reject ? 'Reject H0' : 'Fail to Reject']];
          out.innerHTML = `
            <div class="card">
              <div class="card-h"><h2>1-Sample t-Test Result</h2><span class="pill ${r.reject ? 'fail' : 'pass'}">${r.reject ? 'REJECT H₀' : 'FAIL TO REJECT H₀'}</span></div>
              <div class="kpi-grid-4">
                <div class="metric"><div class="m-label">t-Statistic</div><div class="m-val">${f(r.t, 4)}</div><div class="m-sub">df = ${r.df}</div></div>
                <div class="metric"><div class="m-label">p-Value (2-tail)</div><div class="m-val">${fP(r.p)}</div><div class="m-sub">α = ${alpha}</div></div>
                <div class="metric"><div class="m-label">Sample Mean</div><div class="m-val">${f(r.mean, 4)}</div><div class="m-sub">μ₀ = ${f(r.mu0, 4)}</div></div>
                <div class="metric"><div class="m-label">${Math.round((1 - alpha) * 100)}% CI</div><div class="m-val" style="font-size:13px">[${f(r.ciLo, 4)}, ${f(r.ciHi, 4)}]</div></div>
              </div>
              <div class="formulas-body">t = (x̄ − μ₀) / (s / √n) = (${f(r.mean, 5)} − ${f(r.mu0, 5)}) / ${f(r.se, 5)} = ${f(r.t, 4)}  (df = ${r.df}, p = ${fP(r.p)})</div>
            </div>`;
        } else if (state.hypType === 'ttest2') {
          const r = twoSampleWelchT(parseNumberList(state.hypData1), parseNumberList(state.hypData2), alpha);
          if (!r) { out.innerHTML = '<div class="card"><p class="hint">Need ≥ 2 values in each sample.</p></div>'; return; }
          lastCsvRows = [['Test', 'Mean1', 'Mean2', 'Diff', 't', 'Welch df', 'p-value'], ['Welch 2-Sample t', f(r.s1.mean, 6), f(r.s2.mean, 6), f(r.diff, 6), f(r.t, 4), f(r.df, 2), fP(r.p)]];
          out.innerHTML = `
            <div class="card">
              <div class="card-h"><h2>2-Sample Welch t-Test</h2><span class="pill ${r.reject ? 'fail' : 'pass'}">${r.reject ? 'SIGNIFICANT DIFF' : 'NO SIG. DIFF'}</span></div>
              <div class="kpi-grid-4">
                <div class="metric"><div class="m-label">Difference (x̄₁−x̄₂)</div><div class="m-val">${f(r.diff, 4)}</div><div class="m-sub">SE ${f(r.se, 4)}</div></div>
                <div class="metric"><div class="m-label">t-Statistic</div><div class="m-val">${f(r.t, 4)}</div><div class="m-sub">Welch df = ${f(r.df, 2)}</div></div>
                <div class="metric"><div class="m-label">p-Value (2-tail)</div><div class="m-val">${fP(r.p)}</div><div class="m-sub">α = ${alpha}</div></div>
                <div class="metric"><div class="m-label">CI for Diff</div><div class="m-val" style="font-size:13px">[${f(r.ciLo, 4)}, ${f(r.ciHi, 4)}]</div></div>
              </div>
              <div class="formulas-body">x̄₁ = ${f(r.s1.mean, 5)} (s₁=${f(r.s1.sd, 5)}, n₁=${r.s1.n}) · x̄₂ = ${f(r.s2.mean, 5)} (s₂=${f(r.s2.sd, 5)}, n₂=${r.s2.n})
t = (x̄₁ − x̄₂) / √(s₁²/n₁ + s₂²/n₂) = ${f(r.t, 4)} · Welch–Satterthwaite df = ${f(r.df, 2)} · p = ${fP(r.p)}</div>
            </div>`;
        } else if (state.hypType === 'anova') {
          const groups = state.hypAnova.trim().split(/\r?\n/).map((line, i) => {
            const parts = line.split(':');
            const name = parts.length > 1 ? parts[0].trim() : `Group ${i + 1}`;
            const values = parseNumberList(parts.length > 1 ? parts.slice(1).join(':') : line);
            return { name, values };
          });
          const r = oneWayAnova(groups, alpha);
          if (!r) { out.innerHTML = '<div class="card"><p class="hint">Provide at least 2 groups with ≥ 2 values each.</p></div>'; return; }
          lastCsvRows = [
            ['Source', 'DF', 'SS', 'MS', 'F', 'p-value'],
            ['Between Groups', r.dfBetween, f(r.ssBetween, 6), f(r.msBetween, 6), f(r.F, 4), fP(r.p)],
            ['Within (Error)', r.dfWithin, f(r.ssWithin, 6), f(r.msWithin, 6), '', ''],
            ['Total', r.dfTotal, f(r.ssTotal, 6), '', '', ''],
          ];
          out.innerHTML = `
            <div class="card">
              <div class="card-h"><h2>One-Way ANOVA</h2><span class="pill ${r.reject ? 'fail' : 'pass'}">${r.reject ? 'MEANS DIFFER (p < α)' : 'NO SIG. DIFF'}</span></div>
              <div class="kpi-grid">
                <div class="metric"><div class="m-label">F-Statistic</div><div class="m-val">${f(r.F, 4)}</div><div class="m-sub">df = (${r.dfBetween}, ${r.dfWithin})</div></div>
                <div class="metric"><div class="m-label">p-Value</div><div class="m-val">${fP(r.p)}</div><div class="m-sub">α = ${alpha}</div></div>
                <div class="metric"><div class="m-label">R²</div><div class="m-val">${(r.rSq * 100).toFixed(2)}%</div><div class="m-sub">N = ${r.N}</div></div>
              </div>
              <div class="table-wrap"><table class="data-tbl">
                <thead><tr><th>Source</th><th class="num">DF</th><th class="num">SS</th><th class="num">MS</th><th class="num">F</th><th class="num">p</th></tr></thead>
                <tbody>
                  <tr><td>Factor (Between)</td><td class="num">${r.dfBetween}</td><td class="num">${f(r.ssBetween, 5)}</td><td class="num">${f(r.msBetween, 5)}</td><td class="num">${f(r.F, 4)}</td><td class="num">${fP(r.p)}</td></tr>
                  <tr><td>Error (Within)</td><td class="num">${r.dfWithin}</td><td class="num">${f(r.ssWithin, 5)}</td><td class="num">${f(r.msWithin, 5)}</td><td class="num">—</td><td class="num">—</td></tr>
                  <tr><td><strong>Total</strong></td><td class="num">${r.dfTotal}</td><td class="num">${f(r.ssTotal, 5)}</td><td class="num">—</td><td class="num">—</td><td class="num">—</td></tr>
                </tbody>
              </table></div>
            </div>`;
        } else {
          const mat = state.hypChisq.trim().split(/\r?\n/).map(parseNumberList).filter(r => r.length >= 2);
          const r = chiSquareContingency(mat, alpha);
          if (!r) { out.innerHTML = '<div class="card"><p class="hint">Enter an r × c matrix of observed counts (equal columns per row).</p></div>'; return; }
          lastCsvRows = [['Chi-Square', 'df', 'p-value', 'Cramers V', 'N'], [f(r.chi2, 4), r.df, fP(r.p), f(r.cramersV, 4), r.N]];
          out.innerHTML = `
            <div class="card">
              <div class="card-h"><h2>Chi-Square Independence Test</h2><span class="pill ${r.reject ? 'fail' : 'pass'}">${r.reject ? 'DEPENDENT (p < α)' : 'INDEPENDENT'}</span></div>
              <div class="kpi-grid-4">
                <div class="metric"><div class="m-label">χ² Statistic</div><div class="m-val">${f(r.chi2, 4)}</div><div class="m-sub">df = ${r.df}</div></div>
                <div class="metric"><div class="m-label">p-Value</div><div class="m-val">${fP(r.p)}</div><div class="m-sub">α = ${alpha}</div></div>
                <div class="metric"><div class="m-label">Cramér's V</div><div class="m-val">${f(r.cramersV, 4)}</div><div class="m-sub">Effect size</div></div>
                <div class="metric"><div class="m-label">Total N</div><div class="m-val">${r.N}</div><div class="m-sub">Min E = ${f(r.minExpected, 2)}</div></div>
              </div>
              <div class="formulas-body">χ² = Σ (Oᵢⱼ − Eᵢⱼ)² / Eᵢⱼ = ${f(r.chi2, 4)} · df = (${r.R}−1)(${r.C}−1) = ${r.df} · p = ${fP(r.p)}</div>
            </div>`;
        }
      };
      $('#hypType', body).addEventListener('change', (e) => {
        state.hypType = e.target.value;
        if (state.hypType === 'ttest1') state.hypData1 = STAT_EXAMPLES.ttest1.data;
        else if (state.hypType === 'ttest2') { state.hypData1 = STAT_EXAMPLES.ttest2.g1; state.hypData2 = STAT_EXAMPLES.ttest2.g2; }
        persist(); renderHypInputs(); runHyp();
      });
      $('#hypAlpha', body).addEventListener('input', e => { state.hypAlpha = e.target.value; persist(); runHyp(); });
      renderHypInputs();
      runHyp();
    }

    else if (state.tab === 'reg') {
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Regression / DOE Mode</h2></div>
              <select id="regMode" class="select-in">
                <option value="linear" ${state.regMode === 'linear' ? 'selected' : ''}>Simple Linear Regression (OLS Y = b₀ + b₁X)</option>
                <option value="doe" ${state.regMode === 'doe' ? 'selected' : ''}>Full Factorial DOE (2³ — Main Effects &amp; Interactions)</option>
              </select>
              <div id="regInputs"></div>
            </div>
          </div>
          <div class="col-right" id="regOut"></div>
        </div>
      `;
      const renderRegInputs = () => {
        const box = $('#regInputs', body);
        if (state.regMode === 'linear') {
          box.innerHTML = `
            <p class="hint">Enter one <code>X, Y</code> pair per line (min 3 pairs):</p>
            <textarea id="regData" class="notes-in mono" rows="10">${esc(state.regData)}</textarea>
          `;
          $('#regData', box).addEventListener('input', e => { state.regData = e.target.value; persist(); runReg(); });
        } else {
          box.innerHTML = `
            <p class="hint">2³ Full Factorial Design (8 runs). Enter one or more replicate response values (comma-separated) per run:</p>
            <div class="table-wrap"><table class="data-tbl">
              <thead><tr><th>Run</th><th class="num">A</th><th class="num">B</th><th class="num">C</th><th>Response Y (replicates)</th></tr></thead>
              <tbody>
                ${state.doeRuns.map((r, idx) => `
                  <tr>
                    <td class="mono">${idx + 1}</td>
                    <td class="num">${r.A > 0 ? '+1' : '−1'}</td>
                    <td class="num">${r.B > 0 ? '+1' : '−1'}</td>
                    <td class="num">${r.C > 0 ? '+1' : '−1'}</td>
                    <td><input type="text" class="link-name mono" data-doe-idx="${idx}" value="${esc(r.y)}"></td>
                  </tr>
                `).join('')}
              </tbody>
            </table></div>
          `;
          box.querySelectorAll('[data-doe-idx]').forEach(inp => {
            inp.addEventListener('input', e => {
              state.doeRuns[Number(e.target.dataset.doeIdx)].y = e.target.value;
              persist(); runReg();
            });
          });
        }
      };
      const runReg = () => {
        const out = $('#regOut', body);
        if (state.regMode === 'linear') {
          const pairs = state.regData.trim().split(/\r?\n/).map(line => {
            const n = parseNumberList(line);
            return n.length >= 2 ? { x: n[0], y: n[1] } : null;
          }).filter(Boolean);
          const r = simpleLinearRegression(pairs);
          if (!r) { out.innerHTML = '<div class="card"><p class="hint">Enter at least 3 valid X, Y pairs.</p></div>'; return; }
          lastCsvRows = [['Metric', 'Value'], ['Intercept b0', f(r.b0, 6)], ['Slope b1', f(r.b1, 6)], ['R^2', f(r.rSq, 6)], ['Adj R^2', f(r.adjRSq, 6)], ['Pearson r', f(r.r, 6)], ['SE Estimate', f(r.seEst, 6)], ['F', f(r.F, 4)], ['p-value', fP(r.pValue)]];
          out.innerHTML = `
            <div class="card">
              <div class="card-h"><h2>OLS Regression Model</h2><span class="pill ${r.pValue < 0.05 ? 'pass' : 'warn'}">p = ${fP(r.pValue)}</span></div>
              <div class="driver-box"><div class="driver-kicker">FITTED EQUATION</div><div class="driver-main mono">Ŷ = ${f(r.b0, 4)} ${r.b1 >= 0 ? '+' : '−'} ${f(Math.abs(r.b1), 4)}·X</div></div>
              <div class="kpi-grid-4">
                <div class="metric"><div class="m-label">R²</div><div class="m-val">${(r.rSq * 100).toFixed(2)}%</div><div class="m-sub">Adj ${(r.adjRSq * 100).toFixed(2)}%</div></div>
                <div class="metric"><div class="m-label">Pearson r</div><div class="m-val">${f(r.r, 4)}</div><div class="m-sub">n = ${r.n}</div></div>
                <div class="metric"><div class="m-label">S (SE Est)</div><div class="m-val">${f(r.seEst, 4)}</div><div class="m-sub">df = ${r.dfRes}</div></div>
                <div class="metric"><div class="m-label">F-Statistic</div><div class="m-val">${f(r.F, 2)}</div><div class="m-sub">t = ${f(r.tSlope, 3)}</div></div>
              </div>
              <div class="chart-box">${svgRegression(r)}</div>
            </div>`;
        } else {
          const parsedRuns = state.doeRuns.map(r => ({ A: r.A, B: r.B, C: r.C, y: parseNumberList(r.y) }));
          const r = factorialDoe(parsedRuns, 3);
          if (!r) { out.innerHTML = '<div class="card"><p class="hint">Enter numeric response values for all 8 runs.</p></div>'; return; }
          lastCsvRows = [['Term', 'Effect', 'Coef', 'SS', 'Contrib %', 'F', 'p-value'], ...r.ranked.map(t => [t.id, f(t.effect, 4), f(t.coef, 4), f(t.ss, 4), f(t.pctContrib, 2) + '%', f(t.F, 3), fP(t.p)])];
          const maxEff = Math.max(...r.ranked.map(t => t.absEffect), 1e-9);
          out.innerHTML = `
            <div class="card">
              <div class="card-h"><h2>2³ Factorial Effects &amp; Pareto</h2><span class="count-pill">N = ${r.N} · Grand Mean ${f(r.grandMean, 3)}</span></div>
              <div class="contrib-list">
                ${r.ranked.map(t => `
                  <div class="contrib-row">
                    <div class="contrib-top">
                      <span class="contrib-name mono">${t.id}${Number.isFinite(t.p) && t.p < 0.05 ? ' <span class="pill pass" style="margin-left:6px">SIG p=' + fP(t.p) + '</span>' : ''}</span>
                      <span class="contrib-nums mono">Effect ${t.effect >= 0 ? '+' : ''}${f(t.effect, 3)} · <strong>${t.pctContrib.toFixed(1)}% SS</strong></span>
                    </div>
                    <div class="bar-wrap"><div class="bar-fill" style="width:${((t.absEffect / maxEff) * 100).toFixed(1)}%"></div></div>
                  </div>
                `).join('')}
              </div>
              <div class="table-wrap"><table class="data-tbl">
                <thead><tr><th>Term</th><th class="num">Effect</th><th class="num">Coef</th><th class="num">SS</th><th class="num">F</th><th class="num">p</th></tr></thead>
                <tbody>
                  ${r.terms.map(t => `<tr><td class="mono">${t.id}</td><td class="num">${f(t.effect, 4)}</td><td class="num">${f(t.coef, 4)}</td><td class="num">${f(t.ss, 3)}</td><td class="num">${f(t.F, 2)}</td><td class="num">${fP(t.p)}</td></tr>`).join('')}
                </tbody>
              </table></div>
            </div>`;
        }
      };
      $('#regMode', body).addEventListener('change', e => { state.regMode = e.target.value; persist(); renderRegInputs(); runReg(); });
      renderRegInputs();
      runReg();
    }

    else if (state.tab === 'msa') {
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Gage R&amp;R (Crossed ANOVA)</h2><button type="button" class="btn sm" data-import="msaData">Import CSV</button></div>
              <label class="field-box">
                <span>Specification Tolerance Width (USL − LSL, ${esc(unit)})</span>
                <input type="text" id="msaTol" value="${esc(state.msaTol)}" placeholder="Optional for %Tolerance">
              </label>
              <p class="hint">Format: <code>Part, Operator, Measurement</code> (1 row per trial; balanced design required).</p>
              <textarea id="msaData" class="notes-in mono" rows="12">${esc(state.msaData)}</textarea>
            </div>
          </div>
          <div class="col-right" id="msaOut"></div>
        </div>
      `;
      const run = () => {
        const rows = state.msaData.trim().split(/\r?\n/).map(line => {
          const cols = line.split(/[,\t;]+/).map(s => s.trim());
          if (cols.length < 3) return null;
          const value = Number(cols[2]);
          return Number.isFinite(value) ? { part: cols[0], operator: cols[1], value } : null;
        }).filter(Boolean);
        const tol = state.msaTol === '' ? NaN : Number(state.msaTol);
        const r = computeGageRR(rows, tol);
        const out = $('#msaOut', body);
        if (!r) { out.innerHTML = '<div class="card"><p class="hint">Requires a balanced crossed study (≥ 2 parts, ≥ 2 operators, ≥ 2 replicates per cell).</p></div>'; return; }
        lastCsvRows = [
          ['Component', 'VarComp', '%Contrib', 'StdDev (SD)', 'StudyVar (6*SD)', '%StudyVar', '%Tolerance'],
          ['Total Gage R&R', f(r.varComp.varGRR, 7), f(r.pctVar.grr, 2) + '%', f(r.sd.sdGRR, 5), f(6 * r.sd.sdGRR, 5), f(r.pctSV.grr, 2) + '%', r.hasTol ? f(r.pctTol.grr, 2) + '%' : ''],
          ['  Repeatability', f(r.varComp.varRepeat, 7), f(r.pctVar.repeat, 2) + '%', f(r.sd.sdRepeat, 5), f(6 * r.sd.sdRepeat, 5), f(r.pctSV.repeat, 2) + '%', r.hasTol ? f(r.pctTol.repeat, 2) + '%' : ''],
          ['  Reproducibility', f(r.varComp.varReprod, 7), f(r.pctVar.reprod, 2) + '%', f(r.sd.sdReprod, 5), f(6 * r.sd.sdReprod, 5), f(r.pctSV.reprod, 2) + '%', r.hasTol ? f(r.pctTol.reprod, 2) + '%' : ''],
          ['Part-to-Part', f(r.varComp.varPart, 7), f(r.pctVar.part, 2) + '%', f(r.sd.sdPart, 5), f(6 * r.sd.sdPart, 5), f(r.pctSV.part, 2) + '%', r.hasTol ? f(r.pctTol.part, 2) + '%' : ''],
          ['Total Variation', f(r.varComp.varTotal, 7), '100.00%', f(r.sd.sdTotal, 5), f(6 * r.sd.sdTotal, 5), '100.00%', r.hasTol ? f(r.pctTol.total, 2) + '%' : ''],
        ];
        const vLbl = r.verdict === 'pass' ? 'ACCEPTABLE (< 10%)' : r.verdict === 'warn' ? 'MARGINAL (10–30%)' : 'UNACCEPTABLE (> 30%)';
        out.innerHTML = `
          <div class="card">
            <div class="card-h"><h2>AIAG MSA 4th Ed. Verdict</h2><span class="pill ${r.verdict}">${vLbl}</span></div>
            <div class="kpi-grid-4">
              <div class="metric"><div class="m-label">%StudyVar GRR</div><div class="m-val">${r.pctSV.grr.toFixed(2)}%</div><div class="m-sub">6σ = ${f(6 * r.sd.sdGRR, 4)}</div></div>
              <div class="metric"><div class="m-label">%Tolerance GRR</div><div class="m-val">${r.hasTol ? r.pctTol.grr.toFixed(2) + '%' : '—'}</div><div class="m-sub">${r.hasTol ? 'Tol ' + f(r.tolerance, 4) : 'No tol'}</div></div>
              <div class="metric"><div class="m-label">ndc</div><div class="m-val">${r.ndc}</div><div class="m-sub">Target ≥ 5</div></div>
              <div class="metric"><div class="m-label">Design</div><div class="m-val" style="font-size:14px">${r.p}P × ${r.o}O × ${r.r}R</div><div class="m-sub">${r.pooled ? 'P×O pooled (p>' + '0.25)' : 'P×O kept'}</div></div>
            </div>
            <div class="table-wrap"><table class="data-tbl">
              <thead><tr><th>Source</th><th class="num">VarComp</th><th class="num">%Contrib</th><th class="num">SD</th><th class="num">%StudyVar</th>${r.hasTol ? '<th class="num">%Tol</th>' : ''}</tr></thead>
              <tbody>
                <tr><td><strong>Total Gage R&amp;R</strong></td><td class="num">${f(r.varComp.varGRR, 6)}</td><td class="num">${r.pctVar.grr.toFixed(2)}%</td><td class="num">${f(r.sd.sdGRR, 5)}</td><td class="num"><strong>${r.pctSV.grr.toFixed(2)}%</strong></td>${r.hasTol ? `<td class="num"><strong>${r.pctTol.grr.toFixed(2)}%</strong></td>` : ''}</tr>
                <tr><td>&nbsp;&nbsp;Repeatability (EV)</td><td class="num">${f(r.varComp.varRepeat, 6)}</td><td class="num">${r.pctVar.repeat.toFixed(2)}%</td><td class="num">${f(r.sd.sdRepeat, 5)}</td><td class="num">${r.pctSV.repeat.toFixed(2)}%</td>${r.hasTol ? `<td class="num">${r.pctTol.repeat.toFixed(2)}%</td>` : ''}</tr>
                <tr><td>&nbsp;&nbsp;Reproducibility (AV)</td><td class="num">${f(r.varComp.varReprod, 6)}</td><td class="num">${r.pctVar.reprod.toFixed(2)}%</td><td class="num">${f(r.sd.sdReprod, 5)}</td><td class="num">${r.pctSV.reprod.toFixed(2)}%</td>${r.hasTol ? `<td class="num">${r.pctTol.reprod.toFixed(2)}%</td>` : ''}</tr>
                <tr><td>Part-to-Part (PV)</td><td class="num">${f(r.varComp.varPart, 6)}</td><td class="num">${r.pctVar.part.toFixed(2)}%</td><td class="num">${f(r.sd.sdPart, 5)}</td><td class="num">${r.pctSV.part.toFixed(2)}%</td>${r.hasTol ? `<td class="num">${r.pctTol.part.toFixed(2)}%</td>` : ''}</tr>
                <tr><td><strong>Total Variation</strong></td><td class="num">${f(r.varComp.varTotal, 6)}</td><td class="num">100.00%</td><td class="num">${f(r.sd.sdTotal, 5)}</td><td class="num">100.00%</td>${r.hasTol ? `<td class="num">${r.pctTol.total.toFixed(2)}%</td>` : ''}</tr>
              </tbody>
            </table></div>
          </div>`;
      };
      $('#msaTol', body).addEventListener('input', e => { state.msaTol = e.target.value; persist(); run(); });
      $('#msaData', body).addEventListener('input', e => { state.msaData = e.target.value; state.isExample = false; renderTabs(); persist(); run(); });
      run();
    }

    // Wire CSV import buttons inside tab body
    body.querySelectorAll('[data-import]').forEach(btn => {
      btn.addEventListener('click', () => {
        pendingCsvTarget = btn.dataset.import;
        $('#statCsvInput', root).click();
      });
    });
  }

  // CSV file import handler
  $('#statCsvInput', root).addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file || !pendingCsvTarget) return;
    const reader = new FileReader();
    reader.onload = () => {
      state[pendingCsvTarget] = String(reader.result || '').trim();
      state.isExample = false;
      persist();
      renderTabs();
      renderTabBody();
      toast(`Imported ${file.name}`);
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  $('#statTabs', root).addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (!btn) return;
    state.tab = btn.dataset.tab;
    persist();
    renderTabs();
    renderTabBody();
  });

  $('#statStudyName', root).addEventListener('input', (e) => {
    state.name = e.target.value;
    state.isExample = false;
    $('#statExBadge', root).hidden = true;
    persist();
  });

  $('#btnStatExample', root).addEventListener('click', () => {
    const curTab = state.tab;
    state = { ...defaultState(), tab: curTab };
    persist();
    renderTabs();
    renderTabBody();
    toast('Loaded worked EXAMPLE dataset');
  });

  $('#btnStatSave', root).addEventListener('click', () => {
    const saved = loadSaved();
    const copy = { ...JSON.parse(JSON.stringify(state)), id: 'stat-' + Date.now(), isExample: false, savedAt: Date.now() };
    saved.unshift(copy);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch { }
    updateSavedCnt();
    toast(`Saved "${copy.name || 'Study'}" on device`);
  });

  const renderSavedList = () => {
    const saved = loadSaved();
    const el = $('#statSavedList', root);
    if (!saved.length) { el.innerHTML = '<p class="hint">No saved studies on this device yet.</p>'; return; }
    el.innerHTML = saved.map(s => `
      <div class="saved-item">
        <div class="saved-meta">
          <div class="saved-name">${esc(s.name || 'Untitled')}</div>
          <div class="saved-sub">${esc(s.tab.toUpperCase())} · ${new Date(s.savedAt).toLocaleString()}</div>
        </div>
        <div class="saved-btns">
          <button type="button" class="btn sm primary" data-load-s="${esc(s.id)}">Load</button>
          <button type="button" class="btn sm danger" data-del-s="${esc(s.id)}">Delete</button>
        </div>
      </div>
    `).join('');
  };

  $('#btnCloseStatSaved', root).addEventListener('click', () => { $('#statSavedModal', root).hidden = true; });
  $('#statSavedList', root).addEventListener('click', (e) => {
    const lb = e.target.closest('[data-load-s]');
    if (lb) {
      const found = loadSaved().find(x => x.id === lb.dataset.loadS);
      if (found) {
        state = { ...defaultState(), ...found };
        persist(); renderTabs(); renderTabBody();
        $('#statSavedModal', root).hidden = true;
        toast(`Loaded "${state.name}"`);
      }
      return;
    }
    const db = e.target.closest('[data-del-s]');
    if (db) {
      const next = loadSaved().filter(x => x.id !== db.dataset.delS);
      try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { }
      updateSavedCnt(); renderSavedList();
    }
  });

  const onAction = (e) => {
    if (e.target.closest('#btnStatSaved')) { renderSavedList(); $('#statSavedModal', root).hidden = false; }
    else if (e.target.closest('#btnStatPrint')) window.print();
    else if (e.target.closest('#btnStatCsv')) {
      const csv = lastCsvRows.map(r => r.map(v => /[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v)).join(',')).join('\r\n') + '\r\n';
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `qa-stats-${state.tab}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`Exported qa-stats-${state.tab}.csv`);
    }
  };
  actionsRoot.addEventListener('click', onAction);
  const offUnit = onUnitChange(() => renderTabBody());

  renderTabs();
  renderTabBody();
  updateSavedCnt();

  return () => {
    actionsRoot.removeEventListener('click', onAction);
    offUnit();
  };
}
