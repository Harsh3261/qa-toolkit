// Module 06: Bolt Torque & Preload UI (Forward & Reverse Mode, Coarse+Fine/UNF, ±15% K-Scatter Band).
import {
  METRIC_BOLTS,
  INCH_BOLTS,
  METRIC_CLASSES,
  SAE_GRADES,
  K_PRESETS,
  computeBoltTorque,
} from './math.js?v=2.1.0';
import { getGlobalUnit, onUnitChange } from '../../js/units.js?v=2.1.0';
import { $, esc } from '../../js/ui.js?v=2.1.0';

const KEY = 'qatoolkit.torque.v2';

export function mount(root, { actionsRoot, toast }) {
  const initSys = getGlobalUnit() === 'in' ? 'imperial' : 'metric';
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; }
  })() || {
    system: initSys,
    mode: 'forward',
    d: initSys === 'metric' ? '12' : '0.5000',
    pitchOrTpi: initSys === 'metric' ? '1.75' : '13',
    gradeId: initSys === 'metric' ? '8.8' : 'G5',
    kFactor: '0.20',
    preloadPct: '75',
    appliedTorque: initSys === 'metric' ? '85' : '75',
    torqueUnit: initSys === 'metric' ? 'nm' : 'ftlb',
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
              <button type="button" class="u-btn" data-sys="imperial">Inch (SAE/ASTM)</button>
            </div>
          </div>

          <div class="subtabs" id="tModeTabs" role="tablist">
            <button type="button" class="subtab" data-tmode="forward">Forward: Preload % → Torque</button>
            <button type="button" class="subtab" data-tmode="reverse">Reverse: Torque → Preload %</button>
          </div>

          <label class="field-box">
            <span>Standard Size Preset (Coarse &amp; Fine)</span>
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

          <div class="form-grid-2" id="tForwardBox">
            <label class="field-box">
              <span>Nut Factor K (Friction)</span>
              <input type="text" inputmode="decimal" id="tK" value="${esc(state.kFactor)}">
            </label>
            <label class="field-box">
              <span>Target Preload (% of Proof)</span>
              <input type="text" inputmode="decimal" id="tPct" value="${esc(state.preloadPct)}">
            </label>
          </div>

          <div class="form-grid-3" id="tReverseBox" hidden>
            <label class="field-box">
              <span>Applied Torque</span>
              <input type="text" inputmode="decimal" id="tAppTorq" value="${esc(state.appliedTorque)}">
            </label>
            <label class="field-box">
              <span>Torque Unit</span>
              <select id="tTorqUnit" class="select-in">
                <option value="nm">N·m</option>
                <option value="ftlb">ft·lb</option>
                <option value="inlb">in·lb</option>
              </select>
            </label>
            <label class="field-box">
              <span>Nut Factor K</span>
              <input type="text" inputmode="decimal" id="tKRev" value="${esc(state.kFactor)}">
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

  function syncModeUI() {
    const isRev = state.mode === 'reverse';
    root.querySelectorAll('#tModeTabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.tmode === state.mode));
    $('#tForwardBox', root).hidden = isRev;
    $('#tReverseBox', root).hidden = !isRev;
    $('#tK', root).value = state.kFactor;
    $('#tKRev', root).value = state.kFactor;
    $('#tAppTorq', root).value = state.appliedTorque;
    $('#tTorqUnit', root).value = state.torqueUnit;
  }

  function populateDropdowns() {
    const isM = state.system === 'metric';
    root.querySelectorAll('[data-sys]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sys === state.system)));
    $('#tDiaLbl', root).textContent = isM ? 'Nominal Diameter d (mm)' : 'Nominal Diameter D (in)';
    $('#tPitchLbl', root).textContent = isM ? 'Thread Pitch P (mm)' : 'Threads per Inch (TPI)';

    const list = isM ? METRIC_BOLTS : INCH_BOLTS;
    $('#tPreset', root).innerHTML = `<option value="">Custom Size</option>` + list.map(b => `<option value="${esc(b.id)}">${esc(b.id)}</option>`).join('');

    const grades = isM ? METRIC_CLASSES : SAE_GRADES;
    $('#tGrade', root).innerHTML = grades.map(g => `<option value="${g.id}" ${g.id === state.gradeId ? 'selected' : ''}>${esc(g.label)}</option>`).join('');
    if (!grades.some(g => g.id === state.gradeId)) {
      state.gradeId = isM ? '8.8' : 'G5';
      $('#tGrade', root).value = state.gradeId;
    }
    $('#tDia', root).value = state.d;
    $('#tPitch', root).value = state.pitchOrTpi;
    $('#tPct', root).value = state.preloadPct;
    syncModeUI();
  }

  function render() {
    const r = computeBoltTorque({
      system: state.system,
      mode: state.mode,
      d: Number(state.d),
      pitchOrTpi: Number(state.pitchOrTpi),
      gradeId: state.gradeId,
      kFactor: Number(state.kFactor),
      preloadPct: Number(state.preloadPct),
      appliedTorque: Number(state.appliedTorque),
      torqueUnit: state.torqueUnit,
    });
    const out = $('#tOut', root);
    if (r.error) { lastRes = null; out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`; return; }
    lastRes = r;
    const lbl = r.status === 'pass'
      ? `SAFE PRELOAD (${r.preloadPct.toFixed(1)}% PROOF)`
      : r.status === 'warn'
        ? `HIGH PRELOAD (${r.preloadPct.toFixed(1)}% PROOF)`
        : `YIELD RISK (${r.preloadPctYield.toFixed(1)}% YIELD)`;

    out.innerHTML = `
      <div class="card">
        <div class="card-h">
          <h2>${r.mode === 'reverse' ? 'Resulting Clamp Preload' : 'Recommended Tightening Torque'}</h2>
          <span class="pill ${r.status}">${lbl}</span>
        </div>
        <div class="kpi-grid">
          <div class="metric"><div class="m-label">Torque (N·m)</div><div class="m-val">${r.torqueNm.toFixed(2)} N·m</div><div class="m-sub">K = ${r.kFactor.toFixed(2)}</div></div>
          <div class="metric"><div class="m-label">Torque (ft·lb)</div><div class="m-val">${r.torqueFtLb.toFixed(2)} ft·lb</div><div class="m-sub">${r.torqueInLb.toFixed(1)} in·lb</div></div>
          <div class="metric"><div class="m-label">Clamp Preload (F)</div><div class="m-val">${r.preloadKn.toFixed(2)} kN</div><div class="m-sub">${Math.round(r.preloadLbf).toLocaleString()} lbf</div></div>
        </div>
        <div class="driver-box">
          <div class="driver-kicker">TORQUE-TURN FRICTION SCATTER BAND (K ± 15%: ${r.kLo.toFixed(3)} .. ${r.kHi.toFixed(3)})</div>
          <div class="driver-main mono">Achieved Clamp Load: ${r.preloadMinKn.toFixed(2)} – ${r.preloadMaxKn.toFixed(2)} kN (${Math.round(r.preloadMinLbf).toLocaleString()} – ${Math.round(r.preloadMaxLbf).toLocaleString()} lbf)</div>
          <div class="driver-sub">Peak yield utilization if friction drops −15%: <strong>${r.maxPctYieldAtLowK.toFixed(1)}% Yield</strong>${r.maxPctYieldAtLowK > 95 ? ' — consider reducing target preload or controlling lubrication.' : ' (safe margin).'}</div>
        </div>
        <div class="table-wrap"><table class="data-tbl">
          <tbody>
            <tr><td>Grade / Property Class</td><td class="num">${esc(r.gradeLabel)}</td></tr>
            <tr><td>Tensile Stress Area A<sub>s</sub></td><td class="num">${r.areaMm2.toFixed(2)} mm² (${r.areaIn2.toFixed(4)} in²)</td></tr>
            <tr><td>Proof Stress / Proof Load</td><td class="num">${r.proofMpa.toFixed(1)} MPa · ${r.proofLoadKn.toFixed(2)} kN (${Math.round(r.proofLoadLbf).toLocaleString()} lbf)</td></tr>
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
${r.mode === 'reverse'
          ? `Preload F = T / (K · d) = ${r.torqueNm.toFixed(3)} / (${r.kFactor} × ${(r.dMm / 1000).toFixed(5)}) = ${r.preloadKn.toFixed(3)} kN (${r.preloadPct.toFixed(1)}% Proof)`
          : `Preload F = ${r.preloadPct.toFixed(1)}% × Proof Load = ${r.preloadKn.toFixed(3)} kN (${r.preloadLbf.toFixed(1)} lbf)\nTorque  T = K · F · d = ${r.kFactor} × ${r.preloadN.toFixed(1)} N × ${(r.dMm / 1000).toFixed(5)} m = ${r.torqueNm.toFixed(3)} N·m (${r.torqueFtLb.toFixed(2)} ft·lb)`}</div>
      </div>
    `;
  }

  const switchSystem = (sys) => {
    if (sys === state.system) return;
    state.system = sys;
    if (sys === 'metric') { state.d = '12'; state.pitchOrTpi = '1.75'; state.gradeId = '8.8'; state.torqueUnit = 'nm'; }
    else { state.d = '0.5000'; state.pitchOrTpi = '13'; state.gradeId = 'G5'; state.torqueUnit = 'ftlb'; }
    persist(); populateDropdowns(); render();
  };

  root.querySelectorAll('[data-sys]').forEach(b => b.addEventListener('click', () => switchSystem(b.dataset.sys)));
  $('#tModeTabs', root).addEventListener('click', (e) => {
    const b = e.target.closest('[data-tmode]');
    if (!b) return;
    state.mode = b.dataset.tmode;
    persist(); syncModeUI(); render();
  });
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
    $('#tKRev', root).value = state.kFactor;
    persist(); render();
  });
  ['tDia', 'tPitch', 'tK', 'tKRev', 'tPct', 'tAppTorq'].forEach(id => {
    $(`#${id}`, root).addEventListener('input', e => {
      const map = { tDia: 'd', tPitch: 'pitchOrTpi', tK: 'kFactor', tKRev: 'kFactor', tPct: 'preloadPct', tAppTorq: 'appliedTorque' };
      state[map[id]] = e.target.value;
      if (id === 'tK') $('#tKRev', root).value = state.kFactor;
      if (id === 'tKRev') $('#tK', root).value = state.kFactor;
      persist(); render();
    });
  });
  $('#tTorqUnit', root).addEventListener('change', e => { state.torqueUnit = e.target.value; persist(); render(); });
  $('#tGrade', root).addEventListener('change', e => { state.gradeId = e.target.value; persist(); render(); });

  const offUnit = onUnitChange((u) => switchSystem(u === 'in' ? 'imperial' : 'metric'));
  const onAction = (e) => {
    if (e.target.closest('#btnTorqPrint')) window.print();
    else if (e.target.closest('#btnTorqCsv') && lastRes) {
      const r = lastRes;
      const csv = [
        'Parameter,Metric,Imperial',
        `Mode,${r.mode},`,
        `Grade,${r.gradeLabel},`,
        `Nominal Dia,${r.dMm.toFixed(3)} mm,${r.dIn.toFixed(4)} in`,
        `Stress Area,${r.areaMm2.toFixed(2)} mm2,${r.areaIn2.toFixed(4)} in2`,
        `Proof Load,${r.proofLoadKn.toFixed(2)} kN,${r.proofLoadLbf.toFixed(1)} lbf`,
        `Clamp Preload (${r.preloadPct.toFixed(1)}%),${r.preloadKn.toFixed(2)} kN,${r.preloadLbf.toFixed(1)} lbf`,
        `K-Scatter Band (±15%),${r.preloadMinKn.toFixed(2)} - ${r.preloadMaxKn.toFixed(2)} kN,${Math.round(r.preloadMinLbf)} - ${Math.round(r.preloadMaxLbf)} lbf`,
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
