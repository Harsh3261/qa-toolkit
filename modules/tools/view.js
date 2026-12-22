// Module 10: QA Helpers — Thermal Expansion (20 °C), Surface Finish (Ra/Rz/N-Grade),
// Sample Size & ANSI Z1.4 AQL, Unit Converters, and Tool Advisor (Clean single-level tab bar).
import {
  THERMAL_MATERIALS,
  computeThermalExpansion,
  ISO_N_GRADES,
  computeSurfaceFinish,
  computeSampleSizeMean,
  computeSampleSizeProp,
  binomialAcceptProb,
  lookupZ14Level2,
  CONVERTER_GROUPS,
  convertUnitGroup,
  TOOL_ADVISOR_ITEMS,
} from './math.js?v=2.3.0';
import { getGlobalUnit, onUnitChange, MM_PER_INCH } from '../../js/units.js?v=2.3.0';
import { $, esc } from '../../js/ui.js?v=2.3.0';

const KEY = 'qatoolkit.helpers.v1';

export function mount(root, { actionsRoot, navigate }) {
  let prevUnit = getGlobalUnit();
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; }
  })() || {
    tab: 'thermal', // 'thermal' | 'finish' | 'sampling' | 'conv' | 'advisor'
    thermal: {
      unit: prevUnit,
      length: prevUnit === 'in' ? '4.0000' : '100.000',
      temp: '24.0',
      tempUnit: 'c',
      partMat: 'al6061',
      partCte: '23.6',
      gageMat: 'steel',
      gageCte: '11.5',
    },
    finish: { scale: 'ra_um', value: '1.6' },
    samp: { conf: '0.95', sigma: '0.015', errMean: '0.005', pEst: '0.5', errProp: '0.05', lotSize: '4000', planN: '200', planAc: '10', defectPct: '2.5' },
    conv: { group: 'length', from: 'mm', value: '25.4' },
  };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `<button type="button" class="btn sm primary" id="btnToolsPrint">Print / PDF</button>`;

  root.innerHTML = `
    <div class="shell-single">
      <div class="card" style="padding:10px 14px">
        <div class="subtabs" id="toolsTabs">
          <button type="button" class="subtab" data-ttab="thermal">Thermal Expansion (20 °C)</button>
          <button type="button" class="subtab" data-ttab="finish">Surface Finish (Ra / N)</button>
          <button type="button" class="subtab" data-ttab="sampling">Sample Size &amp; AQL</button>
          <button type="button" class="subtab" data-ttab="conv">Unit Converters</button>
          <button type="button" class="subtab" data-ttab="advisor">Tool Advisor</button>
        </div>
      </div>
      <div id="toolsBody"></div>
    </div>
  `;

  function syncThermalUnit(nextUnit) {
    if (state.thermal.unit === nextUnit) return;
    const fac = nextUnit === 'in' ? 1 / MM_PER_INCH : MM_PER_INCH;
    const v = Number(state.thermal.length);
    if (Number.isFinite(v)) state.thermal.length = (v * fac).toFixed(nextUnit === 'in' ? 4 : 3);
    state.thermal.unit = nextUnit;
    persist();
  }

  function renderTabs() {
    root.querySelectorAll('#toolsTabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.ttab === state.tab));
  }

  function renderBody() {
    const body = $('#toolsBody', root);

    if (state.tab === 'thermal') {
      const t = state.thermal;
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Thermal Expansion Compensation</h2><span class="unit-tag">ISO 1 · 20 °C</span></div>
              <div class="form-grid-3">
                <label class="field-box">
                  <span>Measured Length (${esc(t.unit)})</span>
                  <input type="text" inputmode="decimal" id="thLen" value="${esc(t.length)}">
                </label>
                <label class="field-box">
                  <span>Shop Temp</span>
                  <input type="text" inputmode="decimal" id="thTemp" value="${esc(t.temp)}">
                </label>
                <label class="field-box">
                  <span>Temp Unit</span>
                  <select id="thTunit" class="select-in">
                    <option value="c" ${t.tempUnit === 'c' ? 'selected' : ''}>°C (Ref 20 °C)</option>
                    <option value="f" ${t.tempUnit === 'f' ? 'selected' : ''}>°F (Ref 68 °F)</option>
                  </select>
                </label>
              </div>
              <div class="form-grid-2">
                <label class="field-box">
                  <span>Part Material</span>
                  <select id="thPmat" class="select-in">
                    ${THERMAL_MATERIALS.map(m => `<option value="${m.id}" ${m.id === t.partMat ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
                  </select>
                </label>
                <label class="field-box">
                  <span>Part CTE α (µm/m·°C)</span>
                  <input type="text" inputmode="decimal" id="thPcte" value="${esc(t.partCte)}">
                </label>
              </div>
              <div class="form-grid-2">
                <label class="field-box">
                  <span>Gage / CMM Scale Material</span>
                  <select id="thGmat" class="select-in">
                    ${THERMAL_MATERIALS.map(m => `<option value="${m.id}" ${m.id === t.gageMat ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
                  </select>
                </label>
                <label class="field-box">
                  <span>Gage CTE α (µm/m·°C)</span>
                  <input type="text" inputmode="decimal" id="thGcte" value="${esc(t.gageCte)}">
                </label>
              </div>
            </div>
          </div>
          <div class="col-right" id="thOut"></div>
        </div>
      `;
      const runTh = () => {
        const r = computeThermalExpansion({
          length: Number(t.length), unit: t.unit,
          temp: Number(t.temp), tempUnit: t.tempUnit,
          partCte: Number(t.partCte), gageCte: Number(t.gageCte),
        });
        const out = $('#thOut', body);
        if (r.error) { out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`; return; }
        const dec = r.unit === 'in' ? 5 : 4;
        const sgn = (v, d) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`;
        const sev = Math.abs(r.diffErrorUm) >= 5 ? 'warn' : 'pass';
        out.innerHTML = `
          <div class="card">
            <div class="card-h">
              <h2>20 °C (68 °F) Compensated Size</h2>
              <span class="pill ${sev}">ΔT = ${sgn(r.deltaT, 1)} °C</span>
            </div>
            <div class="kpi-grid">
              <div class="metric">
                <div class="m-label">True Size at 20 °C</div>
                <div class="m-val">${r.trueAt20.toFixed(dec)} ${r.unit}</div>
                <div class="m-sub">Differential gage-compensated</div>
              </div>
              <div class="metric">
                <div class="m-label">Differential Error</div>
                <div class="m-val">${sgn(r.diffErrorUm, 2)} µm</div>
                <div class="m-sub">${sgn(r.diffErrorUnit, dec + 1)} ${r.unit}</div>
              </div>
              <div class="metric">
                <div class="m-label">Part Free Expansion</div>
                <div class="m-val">${sgn(r.partGrowthUm, 2)} µm</div>
                <div class="m-sub">Gage: ${sgn(r.gageGrowthUm, 2)} µm</div>
              </div>
            </div>
            <div class="driver-box">
              <div class="driver-kicker">SHOP-FLOOR INTERPRETATION</div>
              <div class="driver-main mono">${Math.abs(r.diffErrorUm) < 0.05
                ? 'Zero differential error — part and gage expand equally.'
                : `Reading is ${r.diffErrorUm > 0 ? 'OVERSIZE' : 'UNDERSIZE'} by ${Math.abs(r.diffErrorUm).toFixed(2)} µm (${Math.abs(r.diffErrorUnit).toFixed(dec + 1)} ${r.unit}) vs. 20 °C.`}</div>
              <div class="driver-sub">If your CMM already has zero-CTE / temp compensation enabled, set Gage CTE = 0.0 (True 20 °C size = ${r.absAt20.toFixed(dec)} ${r.unit}).</div>
            </div>
          </div>
          <details class="formula-fold">
            <summary>Hand-Checkable ISO 1 Thermal Formulas</summary>
            <div class="formulas-body">ΔT = T_shop − 20.0 °C = ${r.tempC.toFixed(2)} − 20.0 = ${sgn(r.deltaT, 2)} °C
ΔL_part = α_part · 10⁻⁶ · L · ΔT = ${r.partCte} × 10⁻⁶ × ${r.lengthMm.toFixed(3)} mm × ${r.deltaT.toFixed(2)} = ${sgn(r.partGrowthUm, 3)} µm
ΔL_diff = (α_part − α_gage) · 10⁻⁶ · L · ΔT = (${r.partCte} − ${r.gageCte}) × 10⁻⁶ × ${r.lengthMm.toFixed(3)} × ${r.deltaT.toFixed(2)} = ${sgn(r.diffErrorUm, 3)} µm
L_20°C  = L_meas − ΔL_diff = ${r.trueAt20.toFixed(dec + 1)} ${r.unit}</div>
          </details>`;
      };
      $('#thLen', body).addEventListener('input', e => { t.length = e.target.value; persist(); runTh(); });
      $('#thTemp', body).addEventListener('input', e => { t.temp = e.target.value; persist(); runTh(); });
      $('#thTunit', body).addEventListener('change', e => { t.tempUnit = e.target.value; persist(); runTh(); });
      $('#thPmat', body).addEventListener('change', e => {
        t.partMat = e.target.value;
        const m = THERMAL_MATERIALS.find(x => x.id === t.partMat);
        if (m) { t.partCte = String(m.cte); $('#thPcte', body).value = t.partCte; }
        persist(); runTh();
      });
      $('#thGmat', body).addEventListener('change', e => {
        t.gageMat = e.target.value;
        const m = THERMAL_MATERIALS.find(x => x.id === t.gageMat);
        if (m) { t.gageCte = String(m.cte); $('#thGcte', body).value = t.gageCte; }
        persist(); runTh();
      });
      $('#thPcte', body).addEventListener('input', e => { t.partCte = e.target.value; persist(); runTh(); });
      $('#thGcte', body).addEventListener('input', e => { t.gageCte = e.target.value; persist(); runTh(); });
      runTh();
    }

    else if (state.tab === 'finish') {
      const fn = state.finish;
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Surface Roughness Converter</h2><span class="unit-tag">ISO 1302 / B46.1</span></div>
              <div class="form-grid-2">
                <label class="field-box">
                  <span>Input Parameter</span>
                  <select id="sfScale" class="select-in">
                    <option value="ra_um" ${fn.scale === 'ra_um' ? 'selected' : ''}>Ra (µm)</option>
                    <option value="ra_uin" ${fn.scale === 'ra_uin' ? 'selected' : ''}>Ra (µin / microinch)</option>
                    <option value="rq_um" ${fn.scale === 'rq_um' ? 'selected' : ''}>Rq / RMS (µm)</option>
                    <option value="rq_uin" ${fn.scale === 'rq_uin' ? 'selected' : ''}>Rq / RMS (µin)</option>
                    <option value="rz_um" ${fn.scale === 'rz_um' ? 'selected' : ''}>Rz (µm — approx.)</option>
                  </select>
                </label>
                <label class="field-box">
                  <span>Value</span>
                  <input type="text" inputmode="decimal" id="sfVal" value="${esc(fn.value)}">
                </label>
              </div>
              <div class="table-wrap">
                <table class="data-tbl">
                  <thead><tr><th>ISO Grade</th><th class="num">Ra (µm)</th><th class="num">Ra (µin)</th><th>Typical Process</th></tr></thead>
                  <tbody>
                    ${ISO_N_GRADES.map(g => `<tr data-ng="${g.raUm}" style="cursor:pointer"><td><strong>${g.grade}</strong></td><td class="num">${g.raUm}</td><td class="num">${g.raUin}</td><td>${esc(g.process)}</td></tr>`).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <div class="col-right" id="sfOut"></div>
        </div>
      `;
      const runSf = () => {
        const r = computeSurfaceFinish({ inputScale: fn.scale, value: Number(fn.value) });
        const out = $('#sfOut', body);
        if (r.error) { out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`; return; }
        out.innerHTML = `
          <div class="card">
            <div class="card-h">
              <h2>Equivalent Roughness</h2>
              <span class="pill pass">ISO ${r.meetsGrade ? r.meetsGrade.grade : '>N12'}</span>
            </div>
            <div class="kpi-grid-4">
              <div class="metric"><div class="m-label">Ra (µm)</div><div class="m-val">${r.raUm.toFixed(3)}</div><div class="m-sub">Exact</div></div>
              <div class="metric"><div class="m-label">Ra (µin)</div><div class="m-val">${r.raUin.toFixed(1)}</div><div class="m-sub">× 39.3701</div></div>
              <div class="metric"><div class="m-label">Rq / RMS ≈</div><div class="m-val">${r.rqUm.toFixed(3)} µm</div><div class="m-sub">${r.rqUin.toFixed(1)} µin</div></div>
              <div class="metric"><div class="m-label">Rz (ISO) ≈</div><div class="m-val">${r.rzMidUm.toFixed(2)} µm</div><div class="m-sub">${r.rzLoUm.toFixed(1)}–${r.rzHiUm.toFixed(1)} µm</div></div>
            </div>
            <div class="driver-box">
              <div class="driver-kicker">NEAREST ISO 1302 GRADE · ${r.nearestGrade.grade} (${r.nearestGrade.raUm} µm / ${r.nearestGrade.raUin} µin)</div>
              <div class="driver-main">${esc(r.nearestGrade.process)}</div>
              <div class="driver-sub">Ra µm ↔ µin is exact (1 µm = 39.3701 µin). Rq ≈ 1.11·Ra and Rz ≈ 4.0–7.2·Ra are engineering approximations — always verify Rz directly on the profilometer when Rz is specified on the drawing.</div>
            </div>
          </div>
          <details class="formula-fold">
            <summary>Hand-Checkable Roughness Formulas</summary>
            <div class="formulas-body">Ra (µin) = Ra (µm) × (1000 / 25.4) = ${r.raUm.toFixed(4)} × 39.370079 = ${r.raUin.toFixed(2)} µin
Rq (RMS) ≈ (π / 2√2) · Ra = 1.1107 · ${r.raUm.toFixed(4)} = ${r.rqUm.toFixed(4)} µm  (pure sine-wave ratio)
Rz (ISO) ≈ (4.0 .. 7.2) · Ra = ${r.rzLoUm.toFixed(2)} .. ${r.rzHiUm.toFixed(2)} µm  (process-dependent)</div>
          </details>`;
      };
      $('#sfScale', body).addEventListener('change', e => { fn.scale = e.target.value; persist(); runSf(); });
      $('#sfVal', body).addEventListener('input', e => { fn.value = e.target.value; persist(); runSf(); });
      body.querySelectorAll('tr[data-ng]').forEach(tr => {
        tr.addEventListener('click', () => {
          fn.scale = 'ra_um'; fn.value = tr.dataset.ng;
          $('#sfScale', body).value = 'ra_um'; $('#sfVal', body).value = fn.value;
          persist(); runSf();
        });
      });
      runSf();
    }

    else if (state.tab === 'sampling') {
      const s = state.samp;
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Statistical Sample Size</h2></div>
              <div class="form-grid-3">
                <label class="field-box"><span>Confidence</span><input type="text" id="smConf" value="${esc(s.conf)}"></label>
                <label class="field-box"><span>Std Dev σ</span><input type="text" id="smSig" value="${esc(s.sigma)}"></label>
                <label class="field-box"><span>Margin E</span><input type="text" id="smErr" value="${esc(s.errMean)}"></label>
              </div>
              <div class="form-grid-2">
                <label class="field-box"><span>Est. Proportion p</span><input type="text" id="smP" value="${esc(s.pEst)}"></label>
                <label class="field-box"><span>Prop. Margin E</span><input type="text" id="smEp" value="${esc(s.errProp)}"></label>
              </div>
            </div>
            <div class="card">
              <div class="card-h"><h2>ANSI/ASQ Z1.4 Level II &amp; Binomial OC</h2></div>
              <div class="form-grid-2">
                <label class="field-box"><span>Lot Size N</span><input type="text" id="smLot" value="${esc(s.lotSize)}"></label>
                <label class="field-box"><span>Lot Defect Rate (%)</span><input type="text" id="smDef" value="${esc(s.defectPct)}"></label>
                <label class="field-box"><span>Plan Sample Size n</span><input type="text" id="smPn" value="${esc(s.planN)}"></label>
                <label class="field-box"><span>Accept Number Ac</span><input type="text" id="smAc" value="${esc(s.planAc)}"></label>
              </div>
            </div>
          </div>
          <div class="col-right" id="smOut"></div>
        </div>
      `;
      const runS = () => {
        const conf = Number(s.conf) || 0.95;
        const mRes = computeSampleSizeMean({ confidence: conf, sigma: Number(s.sigma), marginError: Number(s.errMean) });
        const pRes = computeSampleSizeProp({ confidence: conf, p: Number(s.pEst), marginError: Number(s.errProp) });
        const z14 = lookupZ14Level2(Number(s.lotSize));
        const pn = Math.max(1, Math.floor(Number(s.planN) || 1));
        const ac = Math.max(0, Math.floor(Number(s.planAc) || 0));
        const defP = Math.max(0, Math.min(100, Number(s.defectPct) || 0)) / 100;
        const pa = binomialAcceptProb(pn, ac, defP);

        $('#smOut', body).innerHTML = `
          <div class="card">
            <div class="card-h"><h2>Sample Size Results</h2></div>
            <div class="metric-grid">
              <div class="metric"><div class="m-label">Mean Sample Size</div><div class="m-val">${mRes ? mRes.n : '—'}</div><div class="m-sub">${mRes ? `n = (${mRes.z.toFixed(3)}·σ/E)²` : ''}</div></div>
              <div class="metric"><div class="m-label">Proportion Sample Size</div><div class="m-val">${pRes ? pRes.n : '—'}</div><div class="m-sub">${pRes ? `n = z²p(1−p)/E²` : ''}</div></div>
            </div>
          </div>
          <div class="card">
            <div class="card-h"><h2>ANSI/ASQ Z1.4 &amp; Binomial OC</h2></div>
            <div class="metric-grid">
              <div class="metric"><div class="m-label">Z1.4 Level II</div><div class="m-val">${z14 ? `Code ${z14.code} → n = ${z14.n}` : '—'}</div><div class="m-sub">Normal single sampling</div></div>
              <div class="metric"><div class="m-label">P(Accept) at ${(defP * 100).toFixed(2)}%</div><div class="m-val">${(pa * 100).toFixed(2)}%</div><div class="m-sub">n=${pn}, Ac=${ac}, Re=${ac + 1}</div></div>
            </div>
          </div>`;
      };
      const map = { smConf: 'conf', smSig: 'sigma', smErr: 'errMean', smP: 'pEst', smEp: 'errProp', smLot: 'lotSize', smDef: 'defectPct', smPn: 'planN', smAc: 'planAc' };
      Object.entries(map).forEach(([id, k]) => $(`#${id}`, body).addEventListener('input', e => { s[k] = e.target.value; persist(); runS(); }));
      runS();
    }

    else if (state.tab === 'conv') {
      const c = state.conv;
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Metrology &amp; Engineering Converter</h2></div>
              <label class="field-box">
                <span>Quantity Category</span>
                <select id="cvGroup" class="select-in">
                  ${Object.entries(CONVERTER_GROUPS).map(([k, g]) => `<option value="${k}" ${k === c.group ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
                </select>
              </label>
              <div class="form-grid-2">
                <label class="field-box"><span>From Unit</span><select id="cvFrom" class="select-in"></select></label>
                <label class="field-box"><span>Value</span><input type="text" inputmode="decimal" id="cvVal" value="${esc(c.value)}"></label>
              </div>
            </div>
          </div>
          <div class="col-right" id="cvOut"></div>
        </div>
      `;
      const fillUnits = () => {
        const grp = CONVERTER_GROUPS[c.group] || CONVERTER_GROUPS.length;
        $('#cvFrom', body).innerHTML = grp.units.map(u => `<option value="${u.id}" ${u.id === c.from ? 'selected' : ''}>${esc(u.label)}</option>`).join('');
        if (!grp.units.some(u => u.id === c.from)) { c.from = grp.units[0].id; $('#cvFrom', body).value = c.from; }
      };
      const runC = () => {
        const res = convertUnitGroup(c.group, c.from, Number(c.value));
        const out = $('#cvOut', body);
        if (!res) { out.innerHTML = '<div class="card"><p class="hint">Enter a numeric value.</p></div>'; return; }
        out.innerHTML = `
          <div class="card">
            <div class="card-h"><h2>Exact Equivalents</h2></div>
            <div class="table-wrap"><table class="data-tbl">
              <thead><tr><th>Unit</th><th class="num">Converted Value</th></tr></thead>
              <tbody>
                ${res.map(r => `<tr><td>${esc(r.label)}</td><td class="num"><strong>${Math.abs(r.value) >= 10000 || (Math.abs(r.value) > 0 && Math.abs(r.value) < 0.0001) ? r.value.toExponential(5) : Number(r.value.toFixed(6))}</strong></td></tr>`).join('')}
              </tbody>
            </table></div>
          </div>`;
      };
      $('#cvGroup', body).addEventListener('change', e => { c.group = e.target.value; persist(); fillUnits(); runC(); });
      $('#cvFrom', body).addEventListener('change', e => { c.from = e.target.value; persist(); runC(); });
      $('#cvVal', body).addEventListener('input', e => { c.value = e.target.value; persist(); runC(); });
      fillUnits();
      runC();
    }

    else {
      body.innerHTML = `
        <div class="card">
          <div class="card-h"><h2>QA &amp; Metrology Tool Selector</h2><span class="hint">Pick the problem to open the right calculator</span></div>
          <div class="advisor-grid">
            ${TOOL_ADVISOR_ITEMS.map((item, idx) => `
              <div class="advisor-card">
                <span class="mod-tag" style="width:fit-content">${esc(item.category)}</span>
                <div class="advisor-q">${esc(item.question)}</div>
                <div class="advisor-a">${esc(item.answer)}</div>
                <button type="button" class="btn sm primary" style="width:fit-content;margin-top:4px" data-adv-idx="${idx}">${esc(item.cta)}</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
      body.querySelectorAll('[data-adv-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          const it = TOOL_ADVISOR_ITEMS[Number(btn.dataset.advIdx)];
          if (it.route) navigate(it.route);
          else if (it.actionTab) { state.tab = it.actionTab; persist(); renderTabs(); renderBody(); }
        });
      });
    }
  }

  $('#toolsTabs', root).addEventListener('click', e => {
    const b = e.target.closest('[data-ttab]');
    if (!b) return;
    state.tab = b.dataset.ttab; persist(); renderTabs(); renderBody();
  });
  const offUnit = onUnitChange(u => { syncThermalUnit(u); if (state.tab === 'thermal') renderBody(); });
  const onAction = e => { if (e.target.closest('#btnToolsPrint')) window.print(); };
  actionsRoot.addEventListener('click', onAction);
  if (state.thermal.unit !== prevUnit) syncThermalUnit(prevUnit);

  renderTabs();
  renderBody();
  return () => { actionsRoot.removeEventListener('click', onAction); offUnit(); };
}
