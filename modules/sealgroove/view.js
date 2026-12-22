// Module 07: O-Ring Seal Groove UI (AS568 / ISO 3601 Geometry, Volume Swell %, SVG Gland Diagram, mm/in toggle).
import { AS568_SECTIONS, SERVICE_RULES, computeSealGroove } from './math.js?v=2.3.0';
import { getGlobalUnit, onUnitChange, MM_PER_INCH } from '../../js/units.js?v=2.3.0';
import { $, esc } from '../../js/ui.js?v=2.3.0';

const KEY = 'qatoolkit.sealgroove.v1';

function svgGlandCrossSection(r) {
  const W = 440, H = 144;
  const scale = Math.min(220 / Math.max(r.grooveWidth, r.oringCs), 74 / Math.max(r.glandDepth, r.oringCs));
  const gw = r.grooveWidth * scale;
  const gd = r.glandDepth * scale;
  const gx = (W - gw) / 2;
  const gy = 34;
  // Compressed O-ring rendered as flattened stadium/ellipse preserving area inside gland depth gd
  const rx = Math.min(gw * 0.48, (r.oringArea / (Math.PI * (r.glandDepth / 2))) * scale);
  const ry = gd / 2;
  const cx = W / 2, cy = gy + gd / 2;
  const color = r.overallStatus === 'pass' ? '#10b981' : r.overallStatus === 'warn' ? '#d97706' : '#ef4444';

  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="O-ring gland cross section">
    <line x1="36" y1="${gy}" x2="${W - 36}" y2="${gy}" stroke="#676f7e" stroke-width="1.5"/>
    <text x="${W - 38}" y="${gy - 6}" text-anchor="end" fill="#949ba8" font-size="9.5" font-family="monospace">MATING SURFACE</text>
    <path d="M 36 ${gy + 2} L ${gx.toFixed(1)} ${gy + 2} L ${gx.toFixed(1)} ${(gy + gd).toFixed(1)} L ${(gx + gw).toFixed(1)} ${(gy + gd).toFixed(1)} L ${(gx + gw).toFixed(1)} ${gy + 2} L ${W - 36} ${gy + 2}" fill="none" stroke="#949ba8" stroke-width="1.8"/>
    <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${Math.max(8, rx).toFixed(1)}" ry="${Math.max(6, ry).toFixed(1)}" fill="${color}" fill-opacity="0.24" stroke="${color}" stroke-width="1.6"/>
    <text x="${cx.toFixed(1)}" y="${(gy + gd + 18).toFixed(1)}" text-anchor="middle" fill="#949ba8" font-size="10" font-family="monospace">G = ${r.grooveWidth.toFixed(r.unit === 'in' ? 4 : 3)} ${r.unit} · L = ${r.glandDepth.toFixed(r.unit === 'in' ? 4 : 3)} ${r.unit} · Fill ${r.glandFillPct.toFixed(1)}%</text>
  </svg>`;
}

export function mount(root, { actionsRoot, toast }) {
  let prevUnit = getGlobalUnit();
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; }
  })() || {
    unit: prevUnit,
    service: 'static_radial',
    oringCs: prevUnit === 'in' ? '0.139' : '3.53',
    oringId: prevUnit === 'in' ? '0.984' : '25.00',
    glandDepth: prevUnit === 'in' ? '0.111' : '2.82',
    grooveWidth: prevUnit === 'in' ? '0.187' : '4.75',
    grooveDia: prevUnit === 'in' ? '1.010' : '25.65',
    cornerRadius: prevUnit === 'in' ? '0.015' : '0.38',
    swellPct: '0',
  };
  if (state.swellPct === undefined) state.swellPct = '0';
  let lastRes = null;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `
    <button type="button" class="btn sm" id="btnSealCsv">CSV</button>
    <button type="button" class="btn sm primary" id="btnSealPrint">Print / PDF</button>
  `;

  root.innerHTML = `
    <div class="shell">
      <section class="col-left">
        <div class="card">
          <div class="card-h">
            <h2>O-Ring &amp; Gland Geometry</h2>
            <span class="unit-tag" id="sealUnitTag">${esc(state.unit)}</span>
          </div>
          <div class="form-grid-2">
            <label class="field-box">
              <span>Sealing Service</span>
              <select id="sService" class="select-in">
                ${Object.entries(SERVICE_RULES).map(([k, v]) => `<option value="${k}" ${k === state.service ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}
              </select>
            </label>
            <label class="field-box">
              <span>AS568 Cross-Section Preset</span>
              <select id="sAs568" class="select-in">
                <option value="">Custom Cross-Section</option>
                ${AS568_SECTIONS.map(s => `<option value="${s.id}">${esc(s.label)}</option>`).join('')}
              </select>
            </label>
          </div>
          <div class="form-grid-2">
            <label class="field-box"><span>O-Ring Cross-Section W</span><input type="text" inputmode="decimal" id="sCs" value="${esc(state.oringCs)}"></label>
            <label class="field-box"><span>Gland Depth L</span><input type="text" inputmode="decimal" id="sDepth" value="${esc(state.glandDepth)}"></label>
            <label class="field-box"><span>Groove Width G</span><input type="text" inputmode="decimal" id="sWidth" value="${esc(state.grooveWidth)}"></label>
            <label class="field-box"><span>Bottom Corner Radius r</span><input type="text" inputmode="decimal" id="sRad" value="${esc(state.cornerRadius)}"></label>
            <label class="field-box"><span>O-Ring Free ID (optional)</span><input type="text" inputmode="decimal" id="sId" value="${esc(state.oringId)}"></label>
            <label class="field-box"><span>Groove Root Dia (optional)</span><input type="text" inputmode="decimal" id="sGdia" value="${esc(state.grooveDia)}"></label>
          </div>
          <label class="field-box">
            <span>Thermal / Fluid Volume Swell Allowance (%)</span>
            <input type="text" inputmode="decimal" id="sSwell" value="${esc(state.swellPct)}" placeholder="0 (e.g. 10 for hot oil)">
          </label>
          <p class="hint">Switch <strong>mm | in</strong> in the top bar to automatically convert all gland dimensions.</p>
        </div>
      </section>
      <section class="col-right" id="sOut"></section>
    </div>
  `;

  function convertStateUnit(nextUnit) {
    if (nextUnit === state.unit) return;
    const factor = nextUnit === 'in' ? (1 / MM_PER_INCH) : MM_PER_INCH;
    const dec = nextUnit === 'in' ? 6 : 4;
    ['oringCs', 'oringId', 'glandDepth', 'grooveWidth', 'grooveDia', 'cornerRadius'].forEach(k => {
      const v = Number(state[k]);
      if (Number.isFinite(v) && state[k] !== '') state[k] = String(Number((v * factor).toFixed(dec)));
    });
    state.unit = nextUnit;
    $('#sCs', root).value = state.oringCs;
    $('#sId', root).value = state.oringId;
    $('#sDepth', root).value = state.glandDepth;
    $('#sWidth', root).value = state.grooveWidth;
    $('#sGdia', root).value = state.grooveDia;
    $('#sRad', root).value = state.cornerRadius;
    persist();
  }

  function render() {
    $('#sealUnitTag', root).textContent = state.unit;
    const r = computeSealGroove({
      unit: state.unit,
      service: state.service,
      oringCs: Number(state.oringCs),
      oringId: state.oringId === '' ? NaN : Number(state.oringId),
      glandDepth: Number(state.glandDepth),
      grooveWidth: Number(state.grooveWidth),
      grooveDia: state.grooveDia === '' ? NaN : Number(state.grooveDia),
      cornerRadius: state.cornerRadius === '' ? 0 : Number(state.cornerRadius),
      swellPct: state.swellPct === '' ? 0 : Number(state.swellPct),
    });
    const out = $('#sOut', root);
    if (r.error) { lastRes = null; out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`; return; }
    lastRes = r;
    const dec = r.unit === 'in' ? 4 : 3;

    out.innerHTML = `
      <div class="card">
        <div class="card-h">
          <h2>Gland Evaluation (${esc(r.serviceLabel)})</h2>
          <span class="pill ${r.overallStatus}">${r.overallStatus.toUpperCase()}</span>
        </div>
        <div class="kpi-grid">
          <div class="metric">
            <div class="kpi-top"><span class="m-label">Squeeze</span><span class="verdict ${r.squeezeStatus}">${r.squeezeStatus.toUpperCase()}</span></div>
            <div class="m-val">${r.squeezeNomPct.toFixed(2)}%</div>
            <div class="m-sub">Target ${r.rule.squeezeMin}–${r.rule.squeezeMax}%${r.stretchPct > 0 ? ` · Eff ${r.squeezeEffPct.toFixed(1)}%` : ''}</div>
          </div>
          <div class="metric">
            <div class="kpi-top"><span class="m-label">Gland Fill</span><span class="verdict ${r.fillStatus}">${r.fillStatus.toUpperCase()}</span></div>
            <div class="m-val">${r.glandFillPct.toFixed(2)}%</div>
            <div class="m-sub">${r.swellPct > 0 ? `Swollen: ${r.swollenFillPct.toFixed(1)}% (≤95%)` : `Max ≤ ${r.rule.fillMax}%`}</div>
          </div>
          <div class="metric">
            <div class="kpi-top"><span class="m-label">ID Stretch</span><span class="verdict ${r.stretchStatus}">${r.stretchPct === null ? 'N/A' : r.stretchStatus.toUpperCase()}</span></div>
            <div class="m-val">${r.stretchPct !== null ? r.stretchPct.toFixed(2) + '%' : '—'}</div>
            <div class="m-sub">Target 0–${r.rule.stretchMax}%</div>
          </div>
        </div>
        <div class="chart-box">${svgGlandCrossSection(r)}</div>
        <div class="driver-box">
          <div class="driver-kicker">PARKER ORD 5700 MIDPOINT TARGET FOR W = ${r.oringCs.toFixed(dec)} ${r.unit}</div>
          <div class="driver-main mono">Recommended Depth L ≈ ${r.recDepth.toFixed(dec)} ${r.unit} · Min Width G ≈ ${r.recWidth.toFixed(dec)} ${r.unit}</div>
        </div>
      </div>
      <details class="formula-fold">
        <summary>Hand-Checkable Geometry Formulas</summary>
        <div class="formulas-body">Squeeze %    = (W − L) / W × 100 = (${r.oringCs.toFixed(dec)} − ${r.glandDepth.toFixed(dec)}) / ${r.oringCs.toFixed(dec)} × 100 = ${r.squeezeNomPct.toFixed(2)}%
O-Ring Area  = π·(W/2)² = ${r.oringArea.toFixed(5)} ${r.unit}²
Groove Area  = L·G − (2 − π/2)·r² = ${r.grooveArea.toFixed(5)} ${r.unit}²
Gland Fill % = A_oring / A_groove × 100 = ${r.glandFillPct.toFixed(2)}%${r.swellPct > 0 ? ` (Swollen +${r.swellPct}% = ${r.swollenFillPct.toFixed(2)}%)` : ''}${r.stretchPct !== null ? `\nID Stretch % = (D_groove − ID) / ID × 100 = ${r.stretchPct.toFixed(2)}%` : ''}</div>
      </details>
    `;
  }

  $('#sService', root).addEventListener('change', e => { state.service = e.target.value; persist(); render(); });
  $('#sAs568', root).addEventListener('change', e => {
    const hit = AS568_SECTIONS.find(s => s.id === e.target.value);
    if (!hit) return;
    state.oringCs = state.unit === 'in' ? hit.csIn.toFixed(3) : hit.csMm.toFixed(2);
    $('#sCs', root).value = state.oringCs;
    persist(); render();
  });
  const bind = { sCs: 'oringCs', sDepth: 'glandDepth', sWidth: 'grooveWidth', sRad: 'cornerRadius', sId: 'oringId', sGdia: 'grooveDia', sSwell: 'swellPct' };
  Object.entries(bind).forEach(([id, key]) => {
    $(`#${id}`, root).addEventListener('input', e => { state[key] = e.target.value; persist(); render(); });
  });

  const offUnit = onUnitChange((u) => { convertStateUnit(u); render(); });
  const onAction = (e) => {
    if (e.target.closest('#btnSealPrint')) window.print();
    else if (e.target.closest('#btnSealCsv') && lastRes) {
      const r = lastRes;
      const csv = [
        'Metric,Value,Status',
        `Service,${r.serviceLabel},`,
        `Unit,${r.unit},`,
        `Squeeze %,${r.squeezeNomPct.toFixed(2)}%,${r.squeezeStatus.toUpperCase()}`,
        `Gland Fill %,${r.glandFillPct.toFixed(2)}%,${r.fillStatus.toUpperCase()}`,
        `Swollen Fill (+${r.swellPct}%),${r.swollenFillPct.toFixed(2)}%,`,
        `ID Stretch %,${r.stretchPct !== null ? r.stretchPct.toFixed(2) + '%' : ''},${r.stretchStatus.toUpperCase()}`,
      ].join('\r\n') + '\r\n';
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'oring-seal-groove.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Exported oring-seal-groove.csv');
    }
  };
  actionsRoot.addEventListener('click', onAction);
  if (state.unit !== prevUnit) convertStateUnit(prevUnit);
  render();
  return () => { actionsRoot.removeEventListener('click', onAction); offUnit(); };
}
