// Module 04: ISO 286 Fits UI (Hole & Shaft Limits, SVG Clearance Zone Diagram, mm/in toggle).
import {
  HOLE_DEVIATIONS_UM,
  SHAFT_DEVIATIONS_UM,
  PREFERRED_FITS,
  computeIsoFit,
} from './math.js?v=2.2.0';
import { getGlobalUnit, onUnitChange, MM_PER_INCH } from '../../js/units.js?v=2.2.0';
import { $, esc } from '../../js/ui.js?v=2.2.0';

const KEY = 'qatoolkit.isofits.v1';

function svgFitZone(r) {
  const W = 520, H = 148, padL = 70, padR = 24, padT = 18, padB = 26;
  const vals = [0, r.hole.EI, r.hole.ES, r.shaft.ei, r.shaft.es];
  let lo = Math.min(...vals), hi = Math.max(...vals);
  const span = (hi - lo) || 20;
  lo -= span * 0.2; hi += span * 0.2;
  const sy = (um) => padT + (H - padT - padB) * (1 - (um - lo) / (hi - lo));
  const y0 = sy(0);
  const hTop = sy(r.hole.ES), hBot = sy(r.hole.EI);
  const sTop = sy(r.shaft.es), sBot = sy(r.shaft.ei);

  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="ISO 286 tolerance zone diagram">
    <line x1="${padL}" y1="${y0.toFixed(1)}" x2="${W - padR}" y2="${y0.toFixed(1)}" stroke="#676f7e" stroke-dasharray="4 3"/>
    <text x="${padL - 8}" y="${y0.toFixed(1)}" dy="3" text-anchor="end" fill="#949ba8" font-size="10" font-family="monospace">0 µm</text>
    <rect x="120" y="${hTop.toFixed(1)}" width="120" height="${Math.max(4, hBot - hTop).toFixed(1)}" fill="rgba(201,166,107,0.28)" stroke="#c9a66b" stroke-width="1.5"/>
    <text x="180" y="${(hTop - 4).toFixed(1)}" text-anchor="middle" fill="#dfc28e" font-size="10.5" font-family="monospace">${esc(r.holeClass)} (${r.hole.EI >= 0 ? '+' : ''}${r.hole.EI}..${r.hole.ES >= 0 ? '+' : ''}${r.hole.ES} µm)</text>
    <rect x="290" y="${sTop.toFixed(1)}" width="120" height="${Math.max(4, sBot - sTop).toFixed(1)}" fill="rgba(217,119,6,0.28)" stroke="#d97706" stroke-width="1.5"/>
    <text x="350" y="${(sTop - 4).toFixed(1)}" text-anchor="middle" fill="#fbbf24" font-size="10.5" font-family="monospace">${esc(r.shaftClass)} (${r.shaft.ei >= 0 ? '+' : ''}${r.shaft.ei}..${r.shaft.es >= 0 ? '+' : ''}${r.shaft.es} µm)</text>
    <text x="180" y="${H - 7}" text-anchor="middle" fill="#949ba8" font-size="10">HOLE ZONE</text>
    <text x="350" y="${H - 7}" text-anchor="middle" fill="#949ba8" font-size="10">SHAFT ZONE</text>
  </svg>`;
}

export function mount(root, { actionsRoot, toast }) {
  let state = (() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && typeof s === 'object') return s;
    } catch { }
    return { nominal: '25', holeClass: 'H7', shaftClass: 'g6', isExample: true };
  })();
  let lastRes = null;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `
    <button type="button" class="btn sm" id="btnIsoCsv">CSV</button>
    <button type="button" class="btn sm primary" id="btnIsoPrint">Print / PDF</button>
  `;

  root.innerHTML = `
    <div class="shell">
      <section class="col-left">
        <div class="card">
          <div class="card-h">
            <h2><span class="ex-badge" id="isoExBadge" hidden>EXAMPLE</span> ISO 286-1 / 286-2 Fit</h2>
            <button type="button" class="btn sm" id="btnIsoExample">Load Example</button>
          </div>
          <label class="field-box">
            <span>Preferred Fit Preset (Hole Basis)</span>
            <select id="isoPreset" class="select-in">
              <option value="">Custom Hole / Shaft Combination</option>
              ${PREFERRED_FITS.map(p => `<option value="${p.id}">${esc(p.label)}</option>`).join('')}
            </select>
          </label>
          <div class="form-grid-3">
            <label class="field-box">
              <span>Nominal Size (<em id="isoUnitLbl">mm</em>)</span>
              <input type="text" inputmode="decimal" id="isoNom" value="${esc(state.nominal)}">
            </label>
            <label class="field-box">
              <span>Hole Class</span>
              <select id="isoHole" class="select-in">
                ${Object.keys(HOLE_DEVIATIONS_UM).map(k => `<option value="${k}" ${k === state.holeClass ? 'selected' : ''}>${k}</option>`).join('')}
              </select>
            </label>
            <label class="field-box">
              <span>Shaft Class</span>
              <select id="isoShaft" class="select-in">
                ${Object.keys(SHAFT_DEVIATIONS_UM).map(k => `<option value="${k}" ${k === state.shaftClass ? 'selected' : ''}>${k}</option>`).join('')}
              </select>
            </label>
          </div>
          <p class="hint">Switch <strong>mm | in</strong> in the top bar at any time to enter or inspect dimensions in inches (exact 25.4 mm/in).</p>
        </div>
        <div class="card">
          <div class="card-h">
            <h2>Part Inspection Check (Optional)</h2>
            <span class="hint">Verify measured hole &amp; shaft</span>
          </div>
          <div class="form-grid-2">
            <label class="field-box">
              <span>Measured Hole (<em id="isoUnitLbl2">mm</em>)</span>
              <input type="text" inputmode="decimal" id="isoMeasH" value="${esc(state.measH || '')}" placeholder="e.g. 25.012">
            </label>
            <label class="field-box">
              <span>Measured Shaft (<em id="isoUnitLbl3">mm</em>)</span>
              <input type="text" inputmode="decimal" id="isoMeasS" value="${esc(state.measS || '')}" placeholder="e.g. 24.988">
            </label>
          </div>
        </div>
      </section>
      <section class="col-right" id="isoOut"></section>
    </div>
  `;

  let prevUnit = getGlobalUnit();

  function render() {
    const unit = getGlobalUnit();
    $('#isoUnitLbl', root).textContent = unit;
    $('#isoUnitLbl2', root).textContent = unit;
    $('#isoUnitLbl3', root).textContent = unit;
    $('#isoExBadge', root).hidden = !state.isExample;
    const presetVal = `${state.holeClass}/${state.shaftClass}`;
    $('#isoPreset', root).value = PREFERRED_FITS.some(p => p.id === presetVal) ? presetVal : '';

    const nomVal = Number(state.nominal);
    const r = computeIsoFit({ nominalValue: nomVal, inputUnit: unit, holeClass: state.holeClass, shaftClass: state.shaftClass });
    const out = $('#isoOut', root);
    if (r.error) {
      lastRes = null;
      out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`;
      return;
    }
    lastRes = r;
    const dec = unit === 'in' ? 4 : 3;
    const fmtMain = (mm) => unit === 'in' ? `${(mm / MM_PER_INCH).toFixed(4)} in` : `${mm.toFixed(3)} mm`;
    const fmtAlt = (mm) => unit === 'in' ? `${mm.toFixed(3)} mm` : `${(mm / MM_PER_INCH).toFixed(4)} in`;
    const fmtSign = (mm) => {
      const v = unit === 'in' ? mm / MM_PER_INCH : mm;
      return `${v >= 0 ? '+' : ''}${v.toFixed(dec)} ${unit}`;
    };

    // Optional measured part inspection check
    let inspectHtml = '';
    const mHVal = state.measH !== undefined && state.measH !== '' ? Number(state.measH) : NaN;
    const mSVal = state.measS !== undefined && state.measS !== '' ? Number(state.measS) : NaN;
    if (Number.isFinite(mHVal) || Number.isFinite(mSVal)) {
      const hMm = unit === 'in' ? mHVal * MM_PER_INCH : mHVal;
      const sMm = unit === 'in' ? mSVal * MM_PER_INCH : mSVal;
      const hOk = !Number.isFinite(hMm) || (hMm >= r.hole.minMm - 1e-9 && hMm <= r.hole.maxMm + 1e-9);
      const sOk = !Number.isFinite(sMm) || (sMm >= r.shaft.minMm - 1e-9 && sMm <= r.shaft.maxMm + 1e-9);
      const bothOk = hOk && sOk;
      const clrLine = Number.isFinite(hMm) && Number.isFinite(sMm)
        ? `Actual Clearance = ${fmtSign(hMm - sMm)} (${((hMm - sMm) * 1000).toFixed(1)} µm)`
        : '';
      inspectHtml = `
        <div class="eval-card ${bothOk ? 'pass' : 'fail'}">
          <div class="eval-head">
            <div><div class="eval-title">Measured Part Inspection</div><div class="eval-sub">AGAINST ${esc(r.holeClass)} / ${esc(r.shaftClass)} LIMITS</div></div>
            <span class="pill ${bothOk ? 'pass' : 'fail'}">${bothOk ? 'IN SPEC' : 'OUT OF SPEC'}</span>
          </div>
          <div class="eval-msg mono">${Number.isFinite(hMm) ? `Hole: ${hOk ? 'PASS' : 'FAIL'} (${fmtMain(hMm)})` : ''}${Number.isFinite(hMm) && Number.isFinite(sMm) ? ' · ' : ''}${Number.isFinite(sMm) ? `Shaft: ${sOk ? 'PASS' : 'FAIL'} (${fmtMain(sMm)})` : ''}${clrLine ? `<br>${clrLine}` : ''}</div>
        </div>`;
    }

    out.innerHTML = `
      <div class="card">
        <div class="card-h">
          <h2>Ø${r.nominalMm.toFixed(2)} mm (${r.nominalIn.toFixed(4)} in) · ${esc(r.holeClass)}/${esc(r.shaftClass)}</h2>
          <span class="pill ${r.fitStatus}">${esc(r.fitType.toUpperCase())}</span>
        </div>
        ${inspectHtml}
        <div class="kpi-grid">
          <div class="metric">
            <div class="m-label">Min Clearance</div>
            <div class="m-val">${fmtSign(r.minClearanceMm)}</div>
            <div class="m-sub">${r.minClearanceUm >= 0 ? '+' : ''}${r.minClearanceUm.toFixed(1)} µm ${r.minClearanceUm < 0 ? '(interference)' : ''}</div>
          </div>
          <div class="metric">
            <div class="m-label">Max Clearance</div>
            <div class="m-val">${fmtSign(r.maxClearanceMm)}</div>
            <div class="m-sub">${r.maxClearanceUm >= 0 ? '+' : ''}${r.maxClearanceUm.toFixed(1)} µm</div>
          </div>
          <div class="metric">
            <div class="m-label">ISO Size Band</div>
            <div class="m-val" style="font-size:14px">&gt; ${r.bandLo} to ${r.bandHi} mm</div>
            <div class="m-sub">ISO 286-1 Table 1</div>
          </div>
        </div>
        <div class="table-wrap"><table class="data-tbl">
          <thead><tr><th>Feature</th><th class="num">Deviations (µm)</th><th class="num">Min Limit (${unit})</th><th class="num">Max Limit (${unit})</th><th class="num">Tolerance</th></tr></thead>
          <tbody>
            <tr>
              <td><strong>Hole (${esc(r.holeClass)})</strong></td>
              <td class="num">${r.hole.EI >= 0 ? '+' : ''}${r.hole.EI} / ${r.hole.ES >= 0 ? '+' : ''}${r.hole.ES}</td>
              <td class="num">${fmtMain(r.hole.minMm)}<div class="m-sub">${fmtAlt(r.hole.minMm)}</div></td>
              <td class="num">${fmtMain(r.hole.maxMm)}<div class="m-sub">${fmtAlt(r.hole.maxMm)}</div></td>
              <td class="num">${r.hole.tolUm} µm</td>
            </tr>
            <tr>
              <td><strong>Shaft (${esc(r.shaftClass)})</strong></td>
              <td class="num">${r.shaft.ei >= 0 ? '+' : ''}${r.shaft.ei} / ${r.shaft.es >= 0 ? '+' : ''}${r.shaft.es}</td>
              <td class="num">${fmtMain(r.shaft.minMm)}<div class="m-sub">${fmtAlt(r.shaft.minMm)}</div></td>
              <td class="num">${fmtMain(r.shaft.maxMm)}<div class="m-sub">${fmtAlt(r.shaft.maxMm)}</div></td>
              <td class="num">${r.shaft.tolUm} µm</td>
            </tr>
          </tbody>
        </table></div>
        <div class="chart-box">${svgFitZone(r)}</div>
      </div>
      <details class="formula-fold">
        <summary>Hand-Checkable Formulas</summary>
        <div class="formulas-body">Band: (${r.bandLo} mm, ${r.bandHi} mm] per ISO 286-1
Hole ${r.holeClass}:  Min = D + EI = ${r.hole.minMm.toFixed(4)} mm (${r.hole.minIn.toFixed(5)} in),  Max = D + ES = ${r.hole.maxMm.toFixed(4)} mm (${r.hole.maxIn.toFixed(5)} in)
Shaft ${r.shaftClass}: Min = D + ei = ${r.shaft.minMm.toFixed(4)} mm (${r.shaft.minIn.toFixed(5)} in),  Max = D + es = ${r.shaft.maxMm.toFixed(4)} mm (${r.shaft.maxIn.toFixed(5)} in)
Min Clearance = EI − es = ${r.hole.EI} − (${r.shaft.es}) = ${r.minClearanceUm} µm (${r.minClearanceIn.toFixed(5)} in)
Max Clearance = ES − ei = ${r.hole.ES} − (${r.shaft.ei}) = ${r.maxClearanceUm} µm (${r.maxClearanceIn.toFixed(5)} in)</div>
      </details>
    `;
  }

  $('#isoPreset', root).addEventListener('change', (e) => {
    const found = PREFERRED_FITS.find(p => p.id === e.target.value);
    if (!found) return;
    state.holeClass = found.hole;
    state.shaftClass = found.shaft;
    $('#isoHole', root).value = found.hole;
    $('#isoShaft', root).value = found.shaft;
    state.isExample = false; persist(); render();
  });
  $('#isoNom', root).addEventListener('input', e => { state.nominal = e.target.value; state.isExample = false; persist(); render(); });
  $('#isoMeasH', root).addEventListener('input', e => { state.measH = e.target.value; persist(); render(); });
  $('#isoMeasS', root).addEventListener('input', e => { state.measS = e.target.value; persist(); render(); });
  $('#isoHole', root).addEventListener('change', e => { state.holeClass = e.target.value; state.isExample = false; persist(); render(); });
  $('#isoShaft', root).addEventListener('change', e => { state.shaftClass = e.target.value; state.isExample = false; persist(); render(); });
  $('#btnIsoExample', root).addEventListener('click', () => {
    const u = getGlobalUnit();
    state = { nominal: u === 'in' ? String(Number((25 / MM_PER_INCH).toFixed(6))) : '25', holeClass: 'H7', shaftClass: 'g6', measH: '', measS: '', isExample: true };
    $('#isoNom', root).value = state.nominal;
    $('#isoMeasH', root).value = '';
    $('#isoMeasS', root).value = '';
    $('#isoHole', root).value = 'H7';
    $('#isoShaft', root).value = 'g6';
    persist(); render(); toast('Loaded Ø25 mm H7/g6 EXAMPLE');
  });

  const offUnit = onUnitChange((nextUnit) => {
    const val = Number(state.nominal);
    if (Number.isFinite(val) && val > 0 && nextUnit !== prevUnit) {
      state.nominal = nextUnit === 'in'
        ? String(Number((val / MM_PER_INCH).toFixed(6)))
        : String(Number((val * MM_PER_INCH).toFixed(4)));
      $('#isoNom', root).value = state.nominal;
    }
    prevUnit = nextUnit;
    persist(); render();
  });

  const onAction = (e) => {
    if (e.target.closest('#btnIsoPrint')) window.print();
    else if (e.target.closest('#btnIsoCsv') && lastRes) {
      const r = lastRes;
      const csv = [
        'Parameter,Value (mm),Value (in),Deviations (um)',
        `Nominal,${r.nominalMm.toFixed(4)},${r.nominalIn.toFixed(5)},`,
        `Hole ${r.holeClass} Min,${r.hole.minMm.toFixed(4)},${r.hole.minIn.toFixed(5)},${r.hole.EI}`,
        `Hole ${r.holeClass} Max,${r.hole.maxMm.toFixed(4)},${r.hole.maxIn.toFixed(5)},${r.hole.ES}`,
        `Shaft ${r.shaftClass} Min,${r.shaft.minMm.toFixed(4)},${r.shaft.minIn.toFixed(5)},${r.shaft.ei}`,
        `Shaft ${r.shaftClass} Max,${r.shaft.maxMm.toFixed(4)},${r.shaft.maxIn.toFixed(5)},${r.shaft.es}`,
        `Min Clearance,${r.minClearanceMm.toFixed(4)},${r.minClearanceIn.toFixed(5)},${r.minClearanceUm}`,
        `Max Clearance,${r.maxClearanceMm.toFixed(4)},${r.maxClearanceIn.toFixed(5)},${r.maxClearanceUm}`,
        `Fit Type,${r.fitType},,`,
      ].join('\r\n') + '\r\n';
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `iso286-${r.holeClass}-${r.shaftClass}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(`Exported iso286-${r.holeClass}-${r.shaftClass}.csv`);
    }
  };
  actionsRoot.addEventListener('click', onAction);
  render();

  return () => { actionsRoot.removeEventListener('click', onAction); offUnit(); };
}
