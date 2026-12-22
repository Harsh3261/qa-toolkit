// Module 06: Bolt Torque & Preload UI (ISO 898-1 Metric & SAE J429 Imperial).
import {
  METRIC_BOLTS,
  INCH_BOLTS,
  METRIC_CLASSES,
  SAE_GRADES,
  K_PRESETS,
  computeBoltTorque,
} from './math.js?v=2.0.0';
import { getGlobalUnit, onUnitChange } from '../../js/units.js?v=2.0.0';
import { $, esc } from '../../js/ui.js?v=2.0.0';

const KEY = 'qatoolkit.torque.v1';

export function mount(root, { actionsRoot, toast }) {
  const initSys = getGlobalUnit() === 'in' ? 'imperial' : 'metric';
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; }
  })() || {
    system: initSys,
    d: initSys === 'metric' ? '12' : '0.5000',
    pitchOrTpi: initSys === 'metric' ? '1.75' : '13',
    gradeId: initSys === 'metric' ? '8.8' : 'G5',
    kFactor: '0.20',
    preloadPct: '75',
  };
  let lastRes = null;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `
    <button type="button" class="btn sm" id="btnTorqCsv">CSV</button>
    <button type="button" class="btn sm primary" id="btnTorqPrint">Print / PDF</button>
  `;

  root.innerHTML = `
    <div class="shell">
      <section class="col-left">
        <div class="card">
          <div class="card-h">
            <h2>Fastener Specification</h2>
            <div class="unit-seg" role="group" aria-label="Fastener system">
              <button type="button" class="u-btn" data-sys="metric">Metric (ISO)</button>
              <button type="button" class="u-btn" data-sys="imperial">Inch (SAE)</button>
            </div>
          </div>
          <label class="field-box">
            <span>Standard Size Preset</span>
            <select id="tPreset" class="select-in"></select>
          </label>
          <div class="form-grid-2">
            <label class="field-box">
              <span id="tDiaLbl">Nominal Diameter d (mm)</span>
              <input type="text" inputmode="decimal" id="tDia" value="${esc(state.d)}">
            </label>
            <label class="field-box">
              <span id="tPitchLbl">Thread Pitch P (mm)</span>
              <input type="text" inputmode="decimal" id="tPitch" value="${esc(state.pitchOrTpi)}">
            </label>
          </div>
          <label class="field-box">
            <span>Property Class / Grade</span>
            <select id="tGrade" class="select-in"></select>
          </label>
          <div class="form-grid-2">
            <label class="field-box">
              <span>Nut Factor K (Lubrication)</span>
              <input type="text" inputmode="decimal" id="tK" value="${esc(state.kFactor)}">
            </label>
            <label class="field-box">
              <span>Target Preload (% of Proof Load)</span>
              <input type="text" inputmode="decimal" id="tPct" value="${esc(state.preloadPct)}">
            </label>
          </div>
          <label class="field-box">
            <span>Nut Factor K Reference Preset</span>
            <select id="tKPreset" class="select-in">
              <option value="">Custom K</option>
              ${K_PRESETS.map(p => `<option value="${p.k}">${esc(p.label)}</option>`).join('')}
            </select>
          </label>
        </div>
      </section>
      <section class="col-right" id="tOut"></section>
    </div>
  `;

  function populateDropdowns() {
    const isM = state.system === 'metric';
    root.querySelectorAll('[data-sys]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sys === state.system)));
    $('#tDiaLbl', root).textContent = isM ? 'Nominal Diameter d (mm)' : 'Nominal Diameter D (in)';
    $('#tPitchLbl', root).textContent = isM ? 'Thread Pitch P (mm)' : 'Threads per Inch (TPI)';

    const presetEl = $('#tPreset', root);
    const list = isM ? METRIC_BOLTS : INCH_BOLTS;
    presetEl.innerHTML = `<option value="">Custom Size</option>` + list.map(b => `<option value="${b.id}">${esc(b.id)}</option>`).join('');

    const gradeEl = $('#tGrade', root);
    const grades = isM ? METRIC_CLASSES : SAE_GRADES;
    gradeEl.innerHTML = grades.map(g => `<option value="${g.id}" ${g.id === state.gradeId ? 'selected' : ''}>${esc(g.label)}</option>`).join('');
    if (!grades.some(g => g.id === state.gradeId)) {
      state.gradeId = grades[1].id;
      gradeEl.value = state.gradeId;
    }
    $('#tDia', root).value = state.d;
    $('#tPitch', root).value = state.pitchOrTpi;
    $('#tK', root).value = state.kFactor;
    $('#tPct', root).value = state.preloadPct;
  }

  function render() {
    const r = computeBoltTorque({
      system: state.system,
      d: Number(state.d),
      pitchOrTpi: Number(state.pitchOrTpi),
      gradeId: state.gradeId,
      kFactor: Number(state.kFactor),
      preloadPct: Number(state.preloadPct),
    });
    const out = $('#tOut', root);
    if (r.error) { lastRes = null; out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`; return; }
    lastRes = r;
    const lbl = r.status === 'pass' ? 'STANDARD PRELOAD (≤75%)' : r.status === 'warn' ? 'HIGH PRELOAD (75–90%)' : 'OVER-STRESSED (>90%)';

    out.innerHTML = `
      <div class="card">
        <div class="card-h">
          <h2>Recommended Tightening Torque</h2>
          <span class="pill ${r.status}">${lbl}</span>
        </div>
        <div class="kpi-grid">
          <div class="metric"><div class="m-label">Torque (N·m)</div><div class="m-val">${r.torqueNm.toFixed(2)} N·m</div><div class="m-sub">K = ${r.kFactor.toFixed(2)}</div></div>
          <div class="metric"><div class="m-label">Torque (ft·lb)</div><div class="m-val">${r.torqueFtLb.toFixed(2)} ft·lb</div><div class="m-sub">${r.torqueInLb.toFixed(1)} in·lb</div></div>
          <div class="metric"><div class="m-label">Clamp Preload (F)</div><div class="m-val">${r.preloadKn.toFixed(2)} kN</div><div class="m-sub">${Math.round(r.preloadLbf).toLocaleString()} lbf</div></div>
        </div>
        <div class="table-wrap"><table class="data-tbl">
          <tbody>
            <tr><td>Tensile Stress Area A<sub>s</sub></td><td class="num">${r.areaMm2.toFixed(2)} mm² (${r.areaIn2.toFixed(4)} in²)</td></tr>
            <tr><td>Proof Stress / Load</td><td class="num">${r.proofMpa.toFixed(1)} MPa · ${r.proofLoadKn.toFixed(2)} kN (${Math.round(r.proofLoadLbf).toLocaleString()} lbf)</td></tr>
            <tr><td>Preload Utilization</td><td class="num">${r.preloadPct.toFixed(1)}% Proof · ${r.preloadPctYield.toFixed(1)}% Yield</td></tr>
            <tr><td>Tensile Stress at Preload</td><td class="num">${r.tensileStressMpa.toFixed(1)} MPa (${r.tensileStressKsi.toFixed(1)} ksi)</td></tr>
          </tbody>
        </table></div>
      </div>
      <div class="card">
        <div class="card-h"><h2>Hand-Checkable Formulas</h2></div>
        <div class="formulas-body">${r.system === 'metric'
          ? `A_s = (π/4)·(d − 0.9382·P)² = (π/4)·(${r.dMm} − 0.9382×${r.pitchOrTpi})² = ${r.areaMm2.toFixed(3)} mm²`
          : `A_t = (π/4)·(D − 0.9743/n)² = (π/4)·(${r.dIn} − 0.9743/${r.pitchOrTpi})² = ${r.areaIn2.toFixed(5)} in² (${r.areaMm2.toFixed(2)} mm²)`}
Proof Load = S_p · A_s = ${r.proofMpa.toFixed(1)} MPa × ${r.areaMm2.toFixed(2)} mm² = ${r.proofLoadKn.toFixed(3)} kN
Preload F  = ${r.preloadPct}% × Proof Load = ${r.preloadKn.toFixed(3)} kN (${r.preloadLbf.toFixed(1)} lbf)
Torque  T  = K · F · d = ${r.kFactor} × ${r.preloadN.toFixed(1)} N × ${(r.dMm / 1000).toFixed(5)} m = ${r.torqueNm.toFixed(3)} N·m (${r.torqueFtLb.toFixed(2)} ft·lb)</div>
      </div>
    `;
  }

  const switchSystem = (sys) => {
    if (sys === state.system) return;
    state.system = sys;
    if (sys === 'metric') { state.d = '12'; state.pitchOrTpi = '1.75'; state.gradeId = '8.8'; }
    else { state.d = '0.5000'; state.pitchOrTpi = '13'; state.gradeId = 'G5'; }
    persist(); populateDropdowns(); render();
  };

  root.querySelectorAll('[data-sys]').forEach(b => b.addEventListener('click', () => switchSystem(b.dataset.sys)));
  $('#tPreset', root).addEventListener('change', (e) => {
    const list = state.system === 'metric' ? METRIC_BOLTS : INCH_BOLTS;
    const hit = list.find(b => b.id === e.target.value);
    if (!hit) return;
    state.d = String(hit.d);
    state.pitchOrTpi = String(state.system === 'metric' ? hit.p : hit.tpi);
    $('#tDia', root).value = state.d;
    $('#tPitch', root).value = state.pitchOrTpi;
    persist(); render();
  });
  $('#tKPreset', root).addEventListener('change', (e) => {
    if (!e.target.value) return;
    state.kFactor = e.target.value;
    $('#tK', root).value = state.kFactor;
    persist(); render();
  });
  ['tDia', 'tPitch', 'tK', 'tPct'].forEach(id => {
    $(`#${id}`, root).addEventListener('input', e => {
      const map = { tDia: 'd', tPitch: 'pitchOrTpi', tK: 'kFactor', tPct: 'preloadPct' };
      state[map[id]] = e.target.value; persist(); render();
    });
  });
  $('#tGrade', root).addEventListener('change', e => { state.gradeId = e.target.value; persist(); render(); });

  const offUnit = onUnitChange((u) => switchSystem(u === 'in' ? 'imperial' : 'metric'));
  const onAction = (e) => {
    if (e.target.closest('#btnTorqPrint')) window.print();
    else if (e.target.closest('#btnTorqCsv') && lastRes) {
      const r = lastRes;
      const csv = [
        'Parameter,Metric,Imperial',
        `Nominal Dia,${r.dMm.toFixed(3)} mm,${r.dIn.toFixed(4)} in`,
        `Stress Area,${r.areaMm2.toFixed(2)} mm2,${r.areaIn2.toFixed(4)} in2`,
        `Proof Load,${r.proofLoadKn.toFixed(2)} kN,${r.proofLoadLbf.toFixed(1)} lbf`,
        `Target Preload (${r.preloadPct}%),${r.preloadKn.toFixed(2)} kN,${r.preloadLbf.toFixed(1)} lbf`,
        `Torque (K=${r.kFactor}),${r.torqueNm.toFixed(2)} N-m,${r.torqueFtLb.toFixed(2)} ft-lb (${r.torqueInLb.toFixed(1)} in-lb)`,
      ].join('\r\n') + '\r\n';
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'bolt-torque-preload.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Exported bolt-torque-preload.csv');
    }
  };
  actionsRoot.addEventListener('click', onAction);
  populateDropdowns();
  render();
  return () => { actionsRoot.removeEventListener('click', onAction); offUnit(); };
}
