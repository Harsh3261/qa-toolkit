// Module 07: O-Ring Seal Groove UI (AS568 / ISO 3601 Geometry, Parker ORD 5700 rules, mm/in toggle).
import { AS568_SECTIONS, SERVICE_RULES, computeSealGroove } from './math.js?v=2.0.0';
import { getGlobalUnit, onUnitChange, MM_PER_INCH } from '../../js/units.js?v=2.0.0';
import { $, esc } from '../../js/ui.js?v=2.0.0';

const KEY = 'qatoolkit.sealgroove.v1';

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
  };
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
            <div class="m-sub">Max ≤ ${r.rule.fillMax}% (allows swell)</div>
          </div>
          <div class="metric">
            <div class="kpi-top"><span class="m-label">ID Stretch</span><span class="verdict ${r.stretchStatus}">${r.stretchPct === null ? 'N/A' : r.stretchStatus.toUpperCase()}</span></div>
            <div class="m-val">${r.stretchPct !== null ? r.stretchPct.toFixed(2) + '%' : '—'}</div>
            <div class="m-sub">Target 0–${r.rule.stretchMax}%</div>
          </div>
        </div>
        <div class="driver-box">
          <div class="driver-kicker">PARKER ORD 5700 MIDPOINT TARGET FOR W = ${r.oringCs.toFixed(dec)} ${r.unit}</div>
          <div class="driver-main mono">Recommended Depth L ≈ ${r.recDepth.toFixed(dec)} ${r.unit} · Min Width G ≈ ${r.recWidth.toFixed(dec)} ${r.unit}</div>
        </div>
      </div>
      <div class="card">
        <div class="card-h"><h2>Hand-Checkable Geometry Formulas</h2></div>
        <div class="formulas-body">Squeeze %    = (W − L) / W × 100 = (${r.oringCs.toFixed(dec)} − ${r.glandDepth.toFixed(dec)}) / ${r.oringCs.toFixed(dec)} × 100 = ${r.squeezeNomPct.toFixed(2)}%
O-Ring Area  = π·(W/2)² = ${r.oringArea.toFixed(5)} ${r.unit}²
Groove Area  = L·G − (2 − π/2)·r² = ${r.grooveArea.toFixed(5)} ${r.unit}²
Gland Fill % = A_oring / A_groove × 100 = ${r.glandFillPct.toFixed(2)}%${r.stretchPct !== null ? `\nID Stretch % = (D_groove − ID) / ID × 100 = ${r.stretchPct.toFixed(2)}%` : ''}</div>
      </div>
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
  const bind = { sCs: 'oringCs', sDepth: 'glandDepth', sWidth: 'grooveWidth', sRad: 'cornerRadius', sId: 'oringId', sGdia: 'grooveDia' };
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
