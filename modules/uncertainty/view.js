// Module 02: GUM / ISO 17025 Measurement Uncertainty Budget (self-contained mount/unmount view).
import {
  DISTRIBUTIONS,
  COVERAGE_MODES,
  fmtU,
  fmtPct,
  computeUncertaintyBudget,
  makeExampleBudget,
  makeBlankBudget,
} from './math.js?v=2.1.0';
import { $, esc } from '../../js/ui.js?v=2.1.0';
import { onUnitChange } from '../../js/units.js?v=2.1.0';

const ACTIVE_KEY = 'qatoolkit.uncertainty.active.v1';
const SAVED_KEY = 'qatoolkit.uncertainty.budgets.v1';

function loadSavedBudgets() {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function writeSavedBudgets(list) {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch { }
}
function loadActiveBudget() {
  try {
    const raw = JSON.parse(localStorage.getItem(ACTIVE_KEY) || 'null');
    if (raw && Array.isArray(raw.sources) && raw.sources.length) return raw;
  } catch { }
  return makeExampleBudget();
}

export function buildUncertaintyCsv(b, res) {
  const cell = (v) => {
    const s = String(v ?? '');
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const row = (arr) => arr.map(cell).join(',');
  const u = res.unit;
  const lines = [
    row(['QA Toolkit — GUM Measurement Uncertainty Budget', b.name || 'Untitled Uncertainty Budget']),
    row(['Unit', u]),
    row(['Coverage Mode', res.confidenceLabel]),
    row(['Tolerance Half-Width (±T)', res.hasTolerance ? fmtU(res.tolHalf, 4) : '']),
    row(['Notes', b.notes || '']),
    '',
    row(['#', 'Source', 'Type', 'Distribution', 'Input Value', 'Divisor', `Std Unc u_i (${u})`, 'Sensitivity c_i', `Contrib |c_i*u_i| (${u})`, 'DoF (ν_i)', 'Variance %']),
  ];
  res.rows.forEach((r, idx) => {
    lines.push(row([
      idx + 1,
      r.name,
      `Type ${r.type}`,
      r.formulaNote || r.dist,
      Number.isFinite(r.value) ? fmtU(r.value, 5) : '',
      Number.isFinite(r.divisor) ? fmtU(r.divisor, 5) : '',
      Number.isFinite(r.u) ? fmtU(r.u, 6) : '',
      Number.isFinite(r.c) ? fmtU(r.c, 5) : '',
      Number.isFinite(r.uc) ? fmtU(r.uc, 6) : '',
      Number.isFinite(r.df) ? String(r.df) : '∞',
      r.valid ? r.pct.toFixed(2) + '%' : '',
    ]));
  });
  lines.push('');
  lines.push(row(['Result Metric', `Value (${u})`, 'Notes']));
  lines.push(row(['Combined Standard Uncertainty (u_c)', fmtU(res.ucCombined, 6), 'Uncorrelated RSS per JCGM 100:2008 Eq. 10']));
  lines.push(row(['Effective Degrees of Freedom (ν_eff)', Number.isFinite(res.nuEffExact) ? `${res.nuEffExact.toFixed(2)} (floor ${res.nuEffTrunc})` : '∞', 'Welch-Satterthwaite (GUM Eq. G.2b)']));
  lines.push(row(['Coverage Factor (k)', fmtU(res.k, 4), res.confidenceLabel]));
  lines.push(row(['Expanded Uncertainty (±U)', fmtU(res.expandedU, 6), `U = k * u_c`]));
  if (res.primaryDriver) {
    lines.push(row(['Dominant Contributor', res.primaryDriver.name, `${fmtPct(res.primaryDriver.pct)} of total variance`]));
  }
  if (res.tur !== null) {
    lines.push(row(['Test Uncertainty Ratio (TUR)', `${res.tur.toFixed(2)}:1`, res.turStatus.toUpperCase()]));
    lines.push(row(['Guard-Banded Acceptance Limit (±A)', fmtU(res.guardBandLimit, 6), 'Simple guard band A = T - U (ILAC-G8)']));
  }
  return lines.join('\r\n') + '\r\n';
}

export function mount(root, { actionsRoot, toast }) {
  let budget = loadActiveBudget();
  const persistActive = () => { try { localStorage.setItem(ACTIVE_KEY, JSON.stringify(budget)); } catch { } };

  actionsRoot.innerHTML = `
    <button type="button" class="btn sm" id="btnSavedU" aria-haspopup="dialog">Saved <span class="badge" id="savedCountU">0</span></button>
    <button type="button" class="btn sm" id="btnCsvU">CSV</button>
    <button type="button" class="btn sm primary" id="btnPrintU">Print / PDF</button>
  `;

  root.innerHTML = `
    <div class="shell">
      <section class="col-left">
        <div class="card chain-head">
          <div class="chain-title-row">
            <span class="ex-badge" id="exampleBadgeU" hidden>EXAMPLE</span>
            <input type="text" id="budgetName" class="title-in" aria-label="Budget title" placeholder="Budget title (e.g. 25 mm Micrometer Calibration)">
          </div>
          <div class="chain-actions">
            <button type="button" class="btn sm primary" id="btnSaveBudget">Save Budget</button>
            <button type="button" class="btn sm" id="btnNewBudget">New Blank</button>
            <button type="button" class="btn sm" id="btnLoadExampleU">Load Example</button>
          </div>
          <textarea id="budgetNotes" class="notes-in" rows="2" aria-label="Notes" placeholder="Optional procedure, standard reference, temperature conditions, or instrument ID…"></textarea>
        </div>

        <div class="card">
          <div class="card-h">
            <h2>Budget Parameters</h2>
            <span class="unit-tag" id="unitBadgeU">µm</span>
          </div>
          <div class="u-params-grid">
            <label class="field-box">
              <span>Output Unit (or pick quick preset)</span>
              <input type="text" id="budgetUnit" maxlength="16" placeholder="µm, mm, in, mil, µin…">
            </label>
            <label class="field-box">
              <span>Tolerance Half-Width (±T)</span>
              <input type="text" inputmode="decimal" id="budgetTol" placeholder="Optional (for TUR)">
            </label>
          </div>
          <div class="chain-actions" id="uUnitPresets">
            <button type="button" class="btn sm" data-upreset="µm">µm</button>
            <button type="button" class="btn sm" data-upreset="mm">mm</button>
            <button type="button" class="btn sm" data-upreset="in">in</button>
            <button type="button" class="btn sm" data-upreset="mil">mil (0.001")</button>
            <button type="button" class="btn sm" data-upreset="µin">µin</button>
          </div>
          <label class="field-box">
            <span>Coverage Factor Method (k)</span>
            <select id="budgetCov" class="select-in">
              ${COVERAGE_MODES.map(m => `<option value="${m.id}">${esc(m.label)}</option>`).join('')}
            </select>
          </label>
        </div>

        <div class="card">
          <div class="card-h">
            <h2>Uncertainty Sources <span class="count-pill" id="sourceCount">0</span></h2>
            <button type="button" class="btn sm primary" id="btnAddSource">+ Add Source</button>
          </div>
          <p class="hint">Type A evaluates repeatability from repeated readings (s / √n). Type B converts certificate, resolution, or tolerance limits to 1σ standard uncertainty.</p>
          <div id="sourcesList" class="links-list"></div>
          <button type="button" class="btn wide" id="btnAddSourceBottom">+ Add Uncertainty Source</button>
        </div>
      </section>

      <section class="col-right">
        <div class="card results-card" id="resultsCardU">
          <div class="card-h">
            <h2>GUM Uncertainty Summary</h2>
            <span class="unit-tag" id="resUnitTagU">µm</span>
          </div>
          <div id="invalidBannerU" class="warn-banner" hidden>One or more sources need valid numeric inputs (Type A requires ≥ 2 readings).</div>

          <div class="metric-grid">
            <div class="metric">
              <div class="m-label">Combined Std Unc (u<sub>c</sub>)</div>
              <div class="m-val mono" id="resUc">—</div>
              <div class="m-sub" id="resUcSub">1σ uncorrelated RSS</div>
            </div>
            <div class="metric">
              <div class="m-label">Expanded Uncertainty (±U)</div>
              <div class="m-val mono" id="resU">—</div>
              <div class="m-sub" id="resUSub">k = 2.000</div>
            </div>
          </div>

          <div class="metric-grid">
            <div class="metric">
              <div class="m-label">Effective DoF (ν<sub>eff</sub>)</div>
              <div class="m-val mono" id="resNu">—</div>
              <div class="m-sub" id="resNuSub">Welch–Satterthwaite</div>
            </div>
            <div class="metric">
              <div class="m-label">Coverage Factor (k)</div>
              <div class="m-val mono" id="resK">—</div>
              <div class="m-sub" id="resKSub">95.45% confidence</div>
            </div>
          </div>

          <div class="eval-card" id="turCard">
            <div class="eval-head">
              <div>
                <div class="eval-title">Test Uncertainty Ratio (TUR)</div>
                <div class="eval-sub">TOLERANCE / EXPANDED U (4:1 TARGET)</div>
              </div>
              <span class="pill" id="turPill">—</span>
            </div>
            <div class="eval-range mono" id="turVal">—</div>
            <div class="eval-msg" id="turMsg"></div>
          </div>

          <div class="driver-box" id="driverBoxU" hidden>
            <div class="driver-kicker">DOMINANT UNCERTAINTY SOURCE</div>
            <div class="driver-main" id="driverMainU"></div>
            <div class="driver-sub" id="driverSubU"></div>
          </div>
        </div>

        <div class="card">
          <div class="card-h">
            <h2>Variance Contribution Breakdown</h2>
            <span class="hint">% of u<sub>c</sub><sup>2</sup> (sums to 100%)</span>
          </div>
          <div id="contribListU" class="contrib-list"></div>
        </div>

        <div class="card formulas-card">
          <div class="card-h">
            <h2>Hand-Checkable GUM Formulas</h2>
            <span class="hint">JCGM 100:2008 · float64</span>
          </div>
          <div id="formulasBodyU" class="formulas-body mono"></div>
        </div>
      </section>
    </div>

    <div class="modal-backdrop" id="savedModalU" hidden>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="savedModalTitleU">
        <div class="modal-h">
          <h3 id="savedModalTitleU">Saved Uncertainty Budgets</h3>
          <button type="button" class="icon-btn" id="btnCloseSavedU" aria-label="Close">✕</button>
        </div>
        <div class="modal-body" id="savedListU"></div>
      </div>
    </div>
  `;

  function updateSavedCount() {
    const el = $('#savedCountU', actionsRoot);
    if (el) el.textContent = String(loadSavedBudgets().length);
  }

  function renderHeaderInputs() {
    $('#budgetName', root).value = budget.name || '';
    $('#budgetNotes', root).value = budget.notes || '';
    $('#budgetUnit', root).value = budget.unit || 'µm';
    $('#budgetTol', root).value = budget.toleranceHalf ?? '';
    $('#budgetCov', root).value = budget.coverageMode || 't9545';
    $('#exampleBadgeU', root).hidden = !budget.isExample;
  }

  function renderSources() {
    const list = $('#sourcesList', root);
    $('#sourceCount', root).textContent = String(budget.sources.length);
    list.innerHTML = budget.sources.map((src, idx) => {
      const dist = src.dist || 'rect';
      const distMeta = DISTRIBUTIONS.find(d => d.id === dist) || DISTRIBUTIONS[2];
      const isTypeA = dist.startsWith('typeA');
      let inputsHtml = '';

      if (dist === 'typeA_raw') {
        inputsHtml = `
          <div class="u-raw-wrap">
            <label class="num-field">
              <span>Repeated Readings (comma, space, or newline separated)</span>
              <textarea class="notes-in mono" rows="2" data-field="readings" placeholder="e.g. 1.0, 2.0, 0.0, 1.0, 2.0">${esc(src.readings ?? '')}</textarea>
            </label>
            <div class="u-raw-stats mono" data-raw-stats></div>
          </div>
        `;
      } else if (dist === 'typeA_sn') {
        inputsHtml = `
          <div class="link-grid">
            <label class="num-field">
              <span>Sample Std Dev s</span>
              <input type="text" inputmode="decimal" data-field="value" value="${esc(src.value ?? '')}" placeholder="0.000">
            </label>
            <label class="num-field">
              <span>Count n (≥ 2)</span>
              <input type="text" inputmode="numeric" data-field="count" value="${esc(src.count ?? '')}" placeholder="10">
            </label>
            <label class="num-field">
              <span>Sensitivity c<sub>i</sub></span>
              <input type="text" inputmode="decimal" data-field="sensitivity" value="${esc(src.sensitivity ?? '1')}" placeholder="1">
            </label>
          </div>
        `;
      } else if (dist === 'normal_k') {
        inputsHtml = `
          <div class="link-grid">
            <label class="num-field">
              <span>${esc(distMeta.inputLabel)}</span>
              <input type="text" inputmode="decimal" data-field="value" value="${esc(src.value ?? '')}" placeholder="0.000">
            </label>
            <label class="num-field">
              <span>Cert k</span>
              <input type="text" inputmode="decimal" data-field="kDivisor" value="${esc(src.kDivisor ?? '2')}" placeholder="2">
            </label>
            <label class="num-field">
              <span>Sensitivity c<sub>i</sub></span>
              <input type="text" inputmode="decimal" data-field="sensitivity" value="${esc(src.sensitivity ?? '1')}" placeholder="1">
            </label>
          </div>
        `;
      } else {
        inputsHtml = `
          <div class="link-grid">
            <label class="num-field">
              <span>${esc(distMeta.inputLabel)}</span>
              <input type="text" inputmode="decimal" data-field="value" value="${esc(src.value ?? '')}" placeholder="0.000">
            </label>
            <label class="num-field">
              <span>Sensitivity c<sub>i</sub></span>
              <input type="text" inputmode="decimal" data-field="sensitivity" value="${esc(src.sensitivity ?? '1')}" placeholder="1">
            </label>
            <label class="num-field">
              <span>DoF ν<sub>i</sub> (∞)</span>
              <input type="text" data-field="df" value="${esc(src.df ?? '∞')}" placeholder="∞">
            </label>
          </div>
        `;
      }

      const extraSensRow = dist === 'typeA_raw' ? `
        <div class="u-params-grid">
          <label class="num-field">
            <span>Sensitivity c<sub>i</sub></span>
            <input type="text" inputmode="decimal" data-field="sensitivity" value="${esc(src.sensitivity ?? '1')}" placeholder="1">
          </label>
          <div class="num-field">
            <span>DoF ν<sub>i</sub></span>
            <div class="u-static-val mono" data-auto-df>n − 1</div>
          </div>
        </div>
      ` : '';

      return `
        <div class="link-card ${isTypeA ? 'dir-pos' : 'dir-neg'}" data-idx="${idx}">
          <div class="link-top">
            <span class="type-chip ${isTypeA ? 'type-a' : 'type-b'}">${isTypeA ? 'A' : 'B'}</span>
            <input type="text" class="link-name" data-field="name" value="${esc(src.name)}" aria-label="Source name" placeholder="Source ${idx + 1}">
            <div class="link-tools">
              <button type="button" class="mini-btn" data-act="up" title="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="mini-btn" data-act="down" title="Move down" ${idx === budget.sources.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="mini-btn" data-act="dup" title="Duplicate">⧉</button>
              <button type="button" class="mini-btn del" data-act="del" title="Remove" ${budget.sources.length <= 1 ? 'disabled' : ''}>✕</button>
            </div>
          </div>
          <label class="num-field">
            <span>Distribution / Evaluation Method</span>
            <select class="select-in" data-field="dist">
              ${DISTRIBUTIONS.map(d => `<option value="${d.id}" ${d.id === dist ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}
            </select>
          </label>
          ${inputsHtml}
          ${extraSensRow}
          <div class="link-foot mono" data-foot="${idx}"></div>
        </div>
      `;
    }).join('');
  }

  function renderResults() {
    const res = computeUncertaintyBudget(budget);
    const u = res.unit;

    $('#unitBadgeU', root).textContent = u;
    $('#resUnitTagU', root).textContent = u;
    $('#invalidBannerU', root).hidden = !res.hasInvalid;

    // Update per-source footers & Type A raw stats
    res.rows.forEach((r, idx) => {
      const card = root.querySelector(`.link-card[data-idx="${idx}"]`);
      if (!card) return;
      const rawStatsEl = card.querySelector('[data-raw-stats]');
      if (rawStatsEl && r.stats) {
        if (r.stats.n >= 2) {
          rawStatsEl.textContent = `n = ${r.stats.n} · x̄ = ${fmtU(r.stats.mean, 4)} · s = ${fmtU(r.stats.s, 5)}`;
        } else {
          rawStatsEl.textContent = `Enter at least 2 numeric readings (currently ${r.stats.n})`;
        }
      }
      const autoDfEl = card.querySelector('[data-auto-df]');
      if (autoDfEl) {
        autoDfEl.textContent = r.valid ? String(r.df) : '—';
      }
      const foot = card.querySelector(`[data-foot="${idx}"]`);
      if (foot) {
        foot.textContent = r.valid
          ? `uᵢ = ${fmtU(r.u, 5)} · |cᵢ·uᵢ| = ${fmtU(r.uc, 5)} ${u} · νᵢ = ${Number.isFinite(r.df) ? r.df : '∞'} · ${fmtPct(r.pct)}`
          : 'Enter valid numbers to include this source';
      }
    });

    $('#resUc', root).textContent = `${fmtU(res.ucCombined, 5)} ${u}`;
    $('#resUcSub', root).textContent = `${res.validCount} valid source${res.validCount === 1 ? '' : 's'} · Σ(cᵢuᵢ)² = ${fmtU(res.sumVar, 6)}`;
    $('#resU', root).textContent = `±${fmtU(res.expandedU, 5)} ${u}`;
    $('#resUSub', root).textContent = `U = ${fmtU(res.k, 4)} × ${fmtU(res.ucCombined, 5)}`;

    if (Number.isFinite(res.nuEffExact)) {
      $('#resNu', root).textContent = `${res.nuEffExact.toFixed(1)}`;
      $('#resNuSub', root).textContent = `Truncated ⌊ν_eff⌋ = ${res.nuEffTrunc} (GUM G.4.1)`;
    } else {
      $('#resNu', root).textContent = '∞';
      $('#resNuSub', root).textContent = 'All sources νᵢ = ∞ (Normal limit)';
    }

    $('#resK', root).textContent = fmtU(res.k, 4);
    $('#resKSub', root).textContent = res.confidenceLabel;

    // TUR Card
    const turCard = $('#turCard', root);
    const turPill = $('#turPill', root);
    turCard.classList.remove('pass', 'fail', 'warn');
    turPill.classList.remove('pass', 'fail', 'warn');
    if (res.tur !== null) {
      turCard.classList.add(res.turStatus);
      turPill.classList.add(res.turStatus);
      turPill.textContent = res.turStatus === 'pass' ? 'PASS' : res.turStatus === 'warn' ? 'MARGINAL' : 'FAIL';
      $('#turVal', root).textContent = `${res.tur.toFixed(2)} : 1  (±T = ${fmtU(res.tolHalf, 4)} ${u} · Guard-Band ±A = ${fmtU(res.guardBandLimit, 4)} ${u})`;
    } else {
      turPill.textContent = 'NO TOL';
      $('#turVal', root).textContent = '—';
    }
    $('#turMsg', root).textContent = res.turMessage;

    // Dominant contributor
    const drvBox = $('#driverBoxU', root);
    if (res.primaryDriver && res.ucCombined > 0) {
      drvBox.hidden = false;
      $('#driverMainU', root).textContent = `${res.primaryDriver.name} — ${fmtPct(res.primaryDriver.pct)} of total variance`;
      $('#driverSubU', root).textContent = `|cᵢ·uᵢ| = ${fmtU(res.primaryDriver.uc, 5)} ${u} (Type ${res.primaryDriver.type}, ${res.primaryDriver.formulaNote}). Reducing this source has the largest impact on U.`;
    } else {
      drvBox.hidden = true;
    }

    // Variance Contribution Breakdown
    const contribEl = $('#contribListU', root);
    const validRows = res.rows.filter(r => r.valid);
    const sorted = [...validRows].sort((a, b) => b.variance - a.variance);
    contribEl.innerHTML = sorted.map(r => {
      const w = Math.max(0, Math.min(100, r.pct)).toFixed(2);
      return `
        <div class="contrib-row">
          <div class="contrib-top">
            <span class="contrib-name"><span class="type-chip sm ${r.type === 'A' ? 'type-a' : 'type-b'}">${r.type}</span> ${esc(r.name)}</span>
            <span class="contrib-nums mono">|cᵢuᵢ| = ${fmtU(r.uc, 5)} ${esc(u)} · <strong>${fmtPct(r.pct)}</strong></span>
          </div>
          <div class="bar-wrap"><div class="bar-fill rss" style="width:${w}%"></div></div>
        </div>
      `;
    }).join('') || '<p class="hint">Add valid uncertainty sources to see variance contribution breakdown.</p>';

    // Hand-Checkable GUM Formulas
    const fLines = [];
    fLines.push('1. Standard Uncertainty per source (JCGM 100:2008 §4.2–4.3):');
    validRows.forEach((r, idx) => {
      fLines.push(`   u_${idx + 1} = ${fmtU(r.value, 5)} / ${fmtU(r.divisor, 5)} = ${fmtU(r.u, 6)}  [${r.formulaNote}, c=${fmtU(r.c, 4)}, ν=${Number.isFinite(r.df) ? r.df : '∞'}]`);
    });
    fLines.push('');
    fLines.push('2. Combined Standard Uncertainty (GUM Eq. 10, uncorrelated):');
    const sqTerms = validRows.map(r => `(${fmtU(r.uc, 5)})²`).join(' + ') || '0';
    fLines.push(`   u_c = √( Σ (cᵢ · uᵢ)² ) = √( ${sqTerms} )`);
    fLines.push(`       = √( ${fmtU(res.sumVar, 8)} ) = ${fmtU(res.ucCombined, 6)} ${u}`);
    fLines.push('');
    fLines.push('3. Effective Degrees of Freedom (Welch–Satterthwaite, GUM Eq. G.2b):');
    if (Number.isFinite(res.nuEffExact)) {
      const denomTerms = validRows
        .filter(r => Number.isFinite(r.df) && r.uc > 0)
        .map(r => `(${fmtU(r.uc, 5)})⁴/${r.df}`)
        .join(' + ');
      fLines.push(`   ν_eff = u_c⁴ / Σ[(cᵢuᵢ)⁴ / νᵢ] = (${fmtU(res.ucCombined, 5)})⁴ / (${denomTerms})`);
      fLines.push(`         = ${res.nuEffExact.toFixed(3)} → ⌊ν_eff⌋ = ${res.nuEffTrunc}`);
    } else {
      fLines.push('   ν_eff = ∞  (all finite-variance sources have νᵢ = ∞)');
    }
    fLines.push('');
    fLines.push(`4. Expanded Uncertainty (${res.confidenceLabel}):`);
    fLines.push(`   U = k · u_c = ${fmtU(res.k, 4)} × ${fmtU(res.ucCombined, 6)} = ±${fmtU(res.expandedU, 6)} ${u}`);
    if (res.tur !== null) {
      fLines.push('');
      fLines.push('5. Test Uncertainty Ratio & Simple Guard Band (ILAC-G8):');
      fLines.push(`   TUR = T / U = ${fmtU(res.tolHalf, 4)} / ${fmtU(res.expandedU, 6)} = ${res.tur.toFixed(3)} : 1`);
      fLines.push(`   A   = T − U = ${fmtU(res.tolHalf, 4)} − ${fmtU(res.expandedU, 6)} = ±${fmtU(res.guardBandLimit, 6)} ${u}`);
    }
    $('#formulasBodyU', root).textContent = fLines.join('\n');

    persistActive();
  }

  function renderSavedModal() {
    const saved = loadSavedBudgets();
    const listEl = $('#savedListU', root);
    if (!saved.length) {
      listEl.innerHTML = '<p class="hint">No saved uncertainty budgets on this device yet. Click <strong>Save Budget</strong> to store your current budget locally.</p>';
      return;
    }
    listEl.innerHTML = saved.map(item => `
      <div class="saved-item">
        <div class="saved-meta">
          <div class="saved-name">${esc(item.name || 'Untitled')}</div>
          <div class="saved-sub mono">${item.sources.length} sources · ${esc(item.unit || 'µm')} · saved ${new Date(item.savedAt).toLocaleString()}</div>
        </div>
        <div class="saved-btns">
          <button type="button" class="btn sm primary" data-load-u="${esc(item.id)}">Load</button>
          <button type="button" class="btn sm danger" data-del-u="${esc(item.id)}">Delete</button>
        </div>
      </div>
    `).join('');
  }

  function openSavedModal() {
    renderSavedModal();
    $('#savedModalU', root).hidden = false;
  }
  function closeSavedModal() {
    $('#savedModalU', root).hidden = true;
  }

  function saveCurrentBudget() {
    const list = loadSavedBudgets();
    const id = budget.isExample ? ('budget-' + Date.now()) : (budget.id || 'budget-' + Date.now());
    const copy = JSON.parse(JSON.stringify(budget));
    copy.id = id;
    copy.isExample = false;
    copy.savedAt = Date.now();
    budget.id = id;
    budget.isExample = false;
    $('#exampleBadgeU', root).hidden = true;
    const idx = list.findIndex(x => x.id === id);
    if (idx >= 0) list[idx] = copy;
    else list.unshift(copy);
    writeSavedBudgets(list);
    updateSavedCount();
    persistActive();
    toast(`Saved "${copy.name || 'Untitled'}" on device`);
  }

  function exportCsv() {
    const res = computeUncertaintyBudget(budget);
    const csv = buildUncertaintyCsv(budget, res);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (budget.name || 'uncertainty-budget').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'uncertainty-budget';
    a.href = url;
    a.download = `${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Exported ${slug}.csv`);
  }

  // Event wiring
  const onActionClick = (e) => {
    if (e.target.closest('#btnSavedU')) openSavedModal();
    else if (e.target.closest('#btnCsvU')) exportCsv();
    else if (e.target.closest('#btnPrintU')) window.print();
  };
  actionsRoot.addEventListener('click', onActionClick);

  $('#budgetName', root).addEventListener('input', (e) => {
    budget.name = e.target.value;
    if (budget.isExample) { budget.isExample = false; $('#exampleBadgeU', root).hidden = true; }
    persistActive();
  });
  $('#budgetNotes', root).addEventListener('input', (e) => { budget.notes = e.target.value; persistActive(); });
  $('#budgetUnit', root).addEventListener('input', (e) => { budget.unit = e.target.value; renderResults(); });
  $('#budgetTol', root).addEventListener('input', (e) => { budget.toleranceHalf = e.target.value; renderResults(); });
  $('#budgetCov', root).addEventListener('change', (e) => { budget.coverageMode = e.target.value; renderResults(); });

  $('#btnSaveBudget', root).addEventListener('click', saveCurrentBudget);
  $('#btnNewBudget', root).addEventListener('click', () => {
    budget = makeBlankBudget();
    renderHeaderInputs();
    renderSources();
    renderResults();
    toast('Started new blank uncertainty budget');
  });
  $('#btnLoadExampleU', root).addEventListener('click', () => {
    budget = makeExampleBudget();
    renderHeaderInputs();
    renderSources();
    renderResults();
    toast('Loaded worked EXAMPLE budget');
  });

  const addSource = () => {
    const n = budget.sources.length + 1;
    budget.sources.push({
      id: 's' + Date.now() + Math.random().toString(36).slice(2, 5),
      name: `Source ${n}`,
      dist: 'rect',
      readings: '',
      value: '0.10',
      count: '10',
      kDivisor: '2',
      sensitivity: '1',
      df: '∞',
    });
    if (budget.isExample) { budget.isExample = false; $('#exampleBadgeU', root).hidden = true; }
    renderSources();
    renderResults();
  };
  $('#btnAddSource', root).addEventListener('click', addSource);
  $('#btnAddSourceBottom', root).addEventListener('click', addSource);

  $('#sourcesList', root).addEventListener('input', (e) => {
    const card = e.target.closest('.link-card');
    if (!card) return;
    const idx = Number(card.dataset.idx);
    const field = e.target.dataset.field;
    if (!field || !budget.sources[idx]) return;
    budget.sources[idx][field] = e.target.value;
    if (budget.isExample) { budget.isExample = false; $('#exampleBadgeU', root).hidden = true; }
    renderResults();
  });

  $('#sourcesList', root).addEventListener('change', (e) => {
    const card = e.target.closest('.link-card');
    if (!card) return;
    const idx = Number(card.dataset.idx);
    if (e.target.dataset.field === 'dist' && budget.sources[idx]) {
      budget.sources[idx].dist = e.target.value;
      if (budget.isExample) { budget.isExample = false; $('#exampleBadgeU', root).hidden = true; }
      renderSources();
      renderResults();
    }
  });

  $('#sourcesList', root).addEventListener('click', (e) => {
    const card = e.target.closest('.link-card');
    if (!card) return;
    const idx = Number(card.dataset.idx);
    const actBtn = e.target.closest('[data-act]');
    if (!actBtn) return;
    const act = actBtn.dataset.act;
    if (act === 'up' && idx > 0) {
      [budget.sources[idx - 1], budget.sources[idx]] = [budget.sources[idx], budget.sources[idx - 1]];
    } else if (act === 'down' && idx < budget.sources.length - 1) {
      [budget.sources[idx + 1], budget.sources[idx]] = [budget.sources[idx], budget.sources[idx + 1]];
    } else if (act === 'dup') {
      const copy = { ...budget.sources[idx], id: 's' + Date.now(), name: budget.sources[idx].name + ' (copy)' };
      budget.sources.splice(idx + 1, 0, copy);
    } else if (act === 'del' && budget.sources.length > 1) {
      budget.sources.splice(idx, 1);
    }
    if (budget.isExample) { budget.isExample = false; $('#exampleBadgeU', root).hidden = true; }
    renderSources();
    renderResults();
  });

  $('#btnCloseSavedU', root).addEventListener('click', closeSavedModal);
  $('#savedModalU', root).addEventListener('click', (e) => { if (e.target === $('#savedModalU', root)) closeSavedModal(); });
  $('#savedListU', root).addEventListener('click', (e) => {
    const loadBtn = e.target.closest('[data-load-u]');
    if (loadBtn) {
      const found = loadSavedBudgets().find(x => x.id === loadBtn.dataset.loadU);
      if (found) {
        budget = JSON.parse(JSON.stringify(found));
        renderHeaderInputs();
        renderSources();
        renderResults();
        closeSavedModal();
        toast(`Loaded "${budget.name || 'Untitled'}"`);
      }
      return;
    }
    const delBtn = e.target.closest('[data-del-u]');
    if (delBtn) {
      const next = loadSavedBudgets().filter(x => x.id !== delBtn.dataset.delU);
      writeSavedBudgets(next);
      updateSavedCount();
      renderSavedModal();
      toast('Deleted saved budget');
    }
  });

  $('#uUnitPresets', root).addEventListener('click', (e) => {
    const b = e.target.closest('[data-upreset]');
    if (!b) return;
    budget.unit = b.dataset.upreset;
    $('#budgetUnit', root).value = budget.unit;
    renderResults();
    toast(`Output unit set to ${budget.unit}`);
  });
  const offUnit = onUnitChange((u) => {
    if (u === 'in' && (budget.unit === 'µm' || budget.unit === 'mm')) {
      budget.unit = budget.unit === 'µm' ? 'µin' : 'in';
      $('#budgetUnit', root).value = budget.unit;
      renderResults();
    } else if (u === 'mm' && (budget.unit === 'µin' || budget.unit === 'in' || budget.unit === 'mil')) {
      budget.unit = budget.unit === 'µin' ? 'µm' : 'mm';
      $('#budgetUnit', root).value = budget.unit;
      renderResults();
    }
  });

  const onKeyDown = (e) => { if (e.key === 'Escape') closeSavedModal(); };
  document.addEventListener('keydown', onKeyDown);

  renderHeaderInputs();
  renderSources();
  renderResults();
  updateSavedCount();

  return () => {
    actionsRoot.removeEventListener('click', onActionClick);
    document.removeEventListener('keydown', onKeyDown);
    offUnit();
  };
}
