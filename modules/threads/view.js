// Module 08: Threads & 3-Wire Measurement UI (ISO 68-1 Metric & ASME B1.1 Unified 60°).
import { METRIC_THREADS, UNIFIED_THREADS, computeThread } from './math.js?v=2.3.1';
import { getGlobalUnit, onUnitChange } from '../../js/units.js?v=2.3.1';
import { $, esc } from '../../js/ui.js?v=2.3.1';

const KEY = 'qatoolkit.threads.v1';

export function mount(root, { actionsRoot, toast }) {
  const initSys = getGlobalUnit() === 'in' ? 'unified' : 'metric';
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; }
  })() || {
    system: initSys,
    majorDia: initSys === 'metric' ? '10' : '0.5000',
    pitchOrTpi: initSys === 'metric' ? '1.5' : '13',
    wireDia: '',
    measuredM: '',
    pdMin: '',
    pdMax: '',
    tapPct: '75',
    leadCorr: false,
  };
  let lastRes = null;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `
    <button type="button" class="btn sm" id="btnThrCsv">CSV</button>
    <button type="button" class="btn sm primary" id="btnThrPrint">Print / PDF</button>
  `;

  root.innerHTML = `
    <div class="shell">
      <section class="col-left">
        <div class="card">
          <div class="card-h">
            <h2>60° Thread &amp; 3-Wire Setup</h2>
            <div class="unit-seg" role="group" aria-label="Thread standard">
              <button type="button" class="u-btn" data-tsys="metric">ISO Metric (mm)</button>
              <button type="button" class="u-btn" data-tsys="unified">Unified (in)</button>
            </div>
          </div>
          <label class="field-box">
            <span>Standard Thread Preset (Coarse &amp; Fine)</span>
            <select id="thPreset" class="select-in"></select>
          </label>
          <div class="form-grid-2">
            <label class="field-box"><span id="thDLbl">Major Diameter D (mm)</span><input type="text" inputmode="decimal" id="thD" value="${esc(state.majorDia)}"></label>
            <label class="field-box"><span id="thPLbl">Pitch P (mm)</span><input type="text" inputmode="decimal" id="thP" value="${esc(state.pitchOrTpi)}"></label>
          </div>
          <div class="form-grid-2">
            <label class="field-box"><span>Certified Wire Size W (blank = best wire)</span><input type="text" inputmode="decimal" id="thW" value="${esc(state.wireDia)}" placeholder="Auto best wire"></label>
            <label class="field-box"><span>Measured Over Wires M (optional)</span><input type="text" inputmode="decimal" id="thM" value="${esc(state.measuredM)}" placeholder="Micrometer reading"></label>
          </div>
          <div class="form-grid-2">
            <label class="field-box"><span>Drawing Pitch Dia Min (optional)</span><input type="text" inputmode="decimal" id="thPdMin" value="${esc(state.pdMin || '')}" placeholder="Print PD min"></label>
            <label class="field-box"><span>Drawing Pitch Dia Max (optional)</span><input type="text" inputmode="decimal" id="thPdMax" value="${esc(state.pdMax || '')}" placeholder="Print PD max"></label>
          </div>
          <div class="form-grid-2">
            <label class="field-box"><span>Tap Drill % Engagement (50–100%)</span><input type="text" inputmode="decimal" id="thTap" value="${esc(state.tapPct)}"></label>
            <label class="sym-lbl" style="align-self:end; padding-bottom:8px">
              <input type="checkbox" id="thLead" ${state.leadCorr ? 'checked' : ''}> Apply lead-angle correction (+0.75·W·tan²λ)
            </label>
          </div>
        </div>
      </section>
      <section class="col-right" id="thOut"></section>
    </div>
  `;

  function populate() {
    const isM = state.system === 'metric';
    root.querySelectorAll('[data-tsys]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tsys === state.system)));
    $('#thDLbl', root).textContent = isM ? 'Major Diameter D (mm)' : 'Major Diameter D (in)';
    $('#thPLbl', root).textContent = isM ? 'Pitch P (mm)' : 'Threads per Inch (TPI)';
    const list = isM ? METRIC_THREADS : UNIFIED_THREADS;
    $('#thPreset', root).innerHTML = `<option value="">Custom Thread</option>` + list.map(t => `<option value="${esc(t.id)}">${esc(t.id)}</option>`).join('');
    $('#thD', root).value = state.majorDia;
    $('#thP', root).value = state.pitchOrTpi;
    $('#thW', root).value = state.wireDia;
    $('#thM', root).value = state.measuredM;
    $('#thPdMin', root).value = state.pdMin || '';
    $('#thPdMax', root).value = state.pdMax || '';
    $('#thTap', root).value = state.tapPct;
    $('#thLead', root).checked = !!state.leadCorr;
  }

  function render() {
    const r = computeThread({
      system: state.system,
      majorDia: Number(state.majorDia),
      pitchOrTpi: Number(state.pitchOrTpi),
      wireDia: state.wireDia === '' ? NaN : Number(state.wireDia),
      measuredM: state.measuredM === '' ? NaN : Number(state.measuredM),
      tapEngagementPct: Number(state.tapPct) || 75,
      applyLeadCorrection: !!state.leadCorr,
    });
    const out = $('#thOut', root);
    if (r.error) { lastRes = null; out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`; return; }
    lastRes = r;
    const dec = r.unit === 'in' ? 4 : 3;
    const altDec = r.altUnit === 'in' ? 4 : 3;

    const pMin = state.pdMin !== '' && state.pdMin !== undefined ? Number(state.pdMin) : NaN;
    const pMax = state.pdMax !== '' && state.pdMax !== undefined ? Number(state.pdMax) : NaN;
    let pdCheckHtml = '';
    if (r.measuredPitchDia !== null && (Number.isFinite(pMin) || Number.isFinite(pMax))) {
      const okMin = !Number.isFinite(pMin) || r.measuredPitchDia >= pMin - 1e-9;
      const okMax = !Number.isFinite(pMax) || r.measuredPitchDia <= pMax + 1e-9;
      const ok = okMin && okMax;
      pdCheckHtml = `<div class="eval-msg" style="margin-top:4px"><span class="pill ${ok ? 'pass' : 'fail'}">${ok ? 'PITCH DIA PASS' : 'PITCH DIA OUT OF SPEC'}</span></div>`;
    }

    out.innerHTML = `
      <div class="card">
        <div class="card-h">
          <h2>Basic 60° Thread Geometry</h2>
          <span class="unit-tag">${r.unit} (${r.tpi.toFixed(1)} TPI)</span>
        </div>
        <div class="kpi-grid-4">
          <div class="metric"><div class="m-label">Basic Pitch Dia (E)</div><div class="m-val">${r.basicPitchDia.toFixed(dec)}</div><div class="m-sub">${r.basicPitchDiaAlt.toFixed(altDec)} ${r.altUnit}</div></div>
          <div class="metric"><div class="m-label">Minor Dia (Int D₁)</div><div class="m-val">${r.basicMinorInt.toFixed(dec)}</div><div class="m-sub">${r.basicMinorIntAlt.toFixed(altDec)} ${r.altUnit}</div></div>
          <div class="metric"><div class="m-label">Best Wire (W)</div><div class="m-val">${r.bestWire.toFixed(dec + 1)}</div><div class="m-sub">${r.minWire.toFixed(dec)}..${r.maxWire.toFixed(dec)}</div></div>
          <div class="metric"><div class="m-label">Tap Drill (${r.tapEngagementPct}%)</div><div class="m-val">${r.tapDrill.toFixed(dec)}</div><div class="m-sub">${r.tapDrillAlt.toFixed(altDec)} ${r.altUnit}</div></div>
        </div>
        <div class="eval-card ${r.wireOk ? 'pass' : 'fail'}">
          <div class="eval-head">
            <div><div class="eval-title">3-Wire Measurement Over Wires (MOW)</div><div class="eval-sub">WIRE W = ${r.wireUsed.toFixed(dec + 1)} ${r.unit} · LEAD ANGLE λ = ${r.leadAngleDeg.toFixed(2)}°</div></div>
            <span class="pill ${r.wireOk ? 'pass' : 'fail'}">${r.wireOk ? 'WIRE IN RANGE' : 'WIRE OUT OF RANGE'}</span>
          </div>
          <div class="eval-range mono">Nominal MOW = ${r.mowBasic.toFixed(dec + 1)} ${r.unit} (${r.mowBasicAlt.toFixed(altDec + 1)} ${r.altUnit})</div>
          ${r.measuredPitchDia !== null
            ? `<div class="eval-msg mono">From M = ${r.measuredM.toFixed(dec + 1)} → <strong>Actual Pitch Dia E = ${r.measuredPitchDia.toFixed(dec + 1)} ${r.unit}</strong> (Δ = ${r.pitchDiff >= 0 ? '+' : ''}${r.pitchDiff.toFixed(dec + 1)} vs basic)</div>${pdCheckHtml}`
            : `<div class="eval-msg">Enter a micrometer reading over wires (M) on the left to back-calculate actual Pitch Diameter E.</div>`}
        </div>
      </div>
      <details class="formula-fold">
        <summary>Hand-Checkable 60° Formulas</summary>
        <div class="formulas-body">H = (√3/2)·P = ${r.H.toFixed(dec + 2)} ${r.unit}
Basic Pitch Dia E  = D − 0.64951905·P = ${r.basicPitchDia.toFixed(dec + 2)} ${r.unit}
Basic Minor Dia D₁ = D − 1.08253175·P = ${r.basicMinorInt.toFixed(dec + 2)} ${r.unit}
Best Wire W_best   = P / √3 = 0.57735027·P = ${r.bestWire.toFixed(dec + 2)} ${r.unit}
MOW (60° basic)    = E + 3·W − 0.86602540·P${r.applyLeadCorrection ? ` + ${r.leadCorr.toFixed(dec + 2)} (lead)` : ''} = ${r.mowBasic.toFixed(dec + 2)} ${r.unit}
Tap Drill (${r.tapEngagementPct}%)    = D − (${r.tapEngagementPct}/100)·1.299038·P = ${r.tapDrill.toFixed(dec + 1)} ${r.unit}</div>
      </details>
    `;
  }

  const switchSys = (sys) => {
    if (sys === state.system) return;
    state.system = sys;
    if (sys === 'metric') { state.majorDia = '10'; state.pitchOrTpi = '1.5'; }
    else { state.majorDia = '0.5000'; state.pitchOrTpi = '13'; }
    state.wireDia = ''; state.measuredM = '';
    persist(); populate(); render();
  };

  root.querySelectorAll('[data-tsys]').forEach(b => b.addEventListener('click', () => switchSys(b.dataset.tsys)));
  $('#thPreset', root).addEventListener('change', (e) => {
    const list = state.system === 'metric' ? METRIC_THREADS : UNIFIED_THREADS;
    const hit = list.find(t => t.id === e.target.value);
    if (!hit) return;
    state.majorDia = String(hit.d);
    state.pitchOrTpi = String(state.system === 'metric' ? hit.p : hit.tpi);
    state.wireDia = ''; state.measuredM = '';
    persist(); populate(); render();
  });
  const bind = { thD: 'majorDia', thP: 'pitchOrTpi', thW: 'wireDia', thM: 'measuredM', thPdMin: 'pdMin', thPdMax: 'pdMax', thTap: 'tapPct' };
  Object.entries(bind).forEach(([id, key]) => {
    $(`#${id}`, root).addEventListener('input', e => { state[key] = e.target.value; persist(); render(); });
  });
  $('#thLead', root).addEventListener('change', e => { state.leadCorr = e.target.checked; persist(); render(); });

  const offUnit = onUnitChange((u) => switchSys(u === 'in' ? 'unified' : 'metric'));
  const onAction = (e) => {
    if (e.target.closest('#btnThrPrint')) window.print();
    else if (e.target.closest('#btnThrCsv') && lastRes) {
      const r = lastRes;
      const csv = [
        `Parameter,Value (${r.unit}),Value (${r.altUnit})`,
        `Major Diameter D,${r.majorDia.toFixed(5)},${r.majorDiaAlt.toFixed(5)}`,
        `Pitch P,${r.pitch.toFixed(5)},${r.pitchAlt.toFixed(5)}`,
        `Basic Pitch Dia E,${r.basicPitchDia.toFixed(5)},${r.basicPitchDiaAlt.toFixed(5)}`,
        `Basic Minor Dia D1,${r.basicMinorInt.toFixed(5)},${r.basicMinorIntAlt.toFixed(5)}`,
        `Best Wire W,${r.bestWire.toFixed(5)},`,
        `Nominal MOW,${r.mowBasic.toFixed(5)},${r.mowBasicAlt.toFixed(5)}`,
        `Tap Drill (${r.tapEngagementPct}%),${r.tapDrill.toFixed(5)},${r.tapDrillAlt.toFixed(5)}`,
      ].join('\r\n') + '\r\n';
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'thread-3wire-summary.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Exported thread-3wire-summary.csv');
    }
  };
  actionsRoot.addEventListener('click', onAction);
  populate();
  render();
  return () => { actionsRoot.removeEventListener('click', onAction); offUnit(); };
}
