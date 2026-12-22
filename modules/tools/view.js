// Module 09: Tool Advisor, GD&T True Position, Sample Size/AQL, & Quick Metrology Converters UI.
import {
  computeTruePosition,
  computeSampleSizeMean,
  computeSampleSizeProp,
  binomialAcceptProb,
  lookupZ14Level2,
  CONVERTER_GROUPS,
  convertUnitGroup,
  TOOL_ADVISOR_ITEMS,
} from './math.js?v=2.1.0';
import { getGlobalUnit, onUnitChange, MM_PER_INCH } from '../../js/units.js?v=2.1.0';
import { $, esc } from '../../js/ui.js?v=2.1.0';

const KEY = 'qatoolkit.tools.v1';

function svgTruePos(r) {
  const W = 260, H = 220, cx = 130, cy = 110;
  const maxR = Math.max(r.totalAllowed / 2, r.radialDev, 0.05) * 1.3;
  const scale = 82 / maxR;
  const tolR = (r.totalAllowed / 2) * scale;
  const callR = (r.calloutTol / 2) * scale;
  const px = cx + r.dx * scale;
  const py = cy - r.dy * scale;

  return `<svg viewBox="0 0 ${W} ${H}" style="max-width:280px;margin:0 auto" role="img" aria-label="GD&T True Position Target Zone">
    <line x1="20" y1="${cy}" x2="${W - 20}" y2="${cy}" stroke="#252a35"/>
    <line x1="${cx}" y1="16" x2="${cx}" y2="${H - 16}" stroke="#252a35"/>
    <circle cx="${cx}" cy="${cy}" r="${tolR.toFixed(1)}" fill="rgba(59,130,246,0.10)" stroke="#3b82f6" stroke-width="1.5"/>
    ${r.bonus > 0 ? `<circle cx="${cx}" cy="${cy}" r="${callR.toFixed(1)}" fill="none" stroke="#676f7e" stroke-width="1" stroke-dasharray="3 3"/>` : ''}
    <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${r.posPass ? '#10b981' : '#ef4444'}" stroke-width="1.5"/>
    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="${r.posPass ? '#10b981' : '#ef4444'}" stroke="#0c0d10" stroke-width="1.2"/>
    <text x="${cx}" y="${H - 4}" text-anchor="middle" fill="#949ba8" font-size="10" font-family="monospace">Allowed Ø${r.totalAllowed.toFixed(r.unit === 'in' ? 4 : 3)} · Actual Ø${r.actualTruePos.toFixed(r.unit === 'in' ? 4 : 3)}</text>
  </svg>`;
}

export function mount(root, { actionsRoot, navigate }) {
  let prevUnit = getGlobalUnit();
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; }
  })() || {
    tab: 'advisor',
    gdt: {
      unit: prevUnit, featureType: 'hole', modifier: 'MMC',
      nomX: '25.000', nomY: '15.000', measX: '25.080', measY: '15.060',
      calloutTol: '0.200', sizeMin: '10.000', sizeMax: '10.200', measSize: '10.120',
    },
    samp: { conf: '0.95', sigma: '0.015', errMean: '0.005', pEst: '0.5', errProp: '0.05', lotSize: '4000', planN: '200', planAc: '10', defectPct: '2.5' },
    conv: { group: 'length', from: 'mm', value: '25.4' },
  };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `<button type="button" class="btn sm primary" id="btnToolsPrint">Print / PDF</button>`;

  root.innerHTML = `
    <div class="shell-single">
      <div class="card">
        <div class="subtabs" id="toolsTabs">
          <button type="button" class="subtab" data-ttab="advisor">Tool Advisor (Which Tool?)</button>
          <button type="button" class="subtab" data-ttab="gdt">GD&amp;T True Position</button>
          <button type="button" class="subtab" data-ttab="sampling">Sample Size &amp; AQL</button>
          <button type="button" class="subtab" data-ttab="conv">Quick Converters</button>
        </div>
      </div>
      <div id="toolsBody"></div>
    </div>
  `;

  function convertGdtUnit(nextUnit) {
    if (state.gdt.unit === nextUnit) return;
    const fac = nextUnit === 'in' ? 1 / MM_PER_INCH : MM_PER_INCH;
    const dec = nextUnit === 'in' ? 6 : 4;
    ['nomX', 'nomY', 'measX', 'measY', 'calloutTol', 'sizeMin', 'sizeMax', 'measSize'].forEach(k => {
      const v = Number(state.gdt[k]);
      if (Number.isFinite(v)) state.gdt[k] = String(Number((v * fac).toFixed(dec)));
    });
    state.gdt.unit = nextUnit;
    persist();
  }

  function renderTabs() {
    root.querySelectorAll('#toolsTabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.ttab === state.tab));
  }

  function renderBody() {
    const body = $('#toolsBody', root);
    if (state.tab === 'advisor') {
      body.innerHTML = `
        <div class="card">
          <div class="card-h"><h2>QA &amp; Metrology Tool Selector</h2><span class="hint">Pick the problem you are solving to open the exact right tool</span></div>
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

    else if (state.tab === 'gdt') {
      const g = state.gdt;
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>ASME Y14.5 True Position</h2><span class="unit-tag">${esc(g.unit)}</span></div>
              <div class="form-grid-2">
                <label class="field-box">
                  <span>Feature Type</span>
                  <select id="gFeat" class="select-in">
                    <option value="hole" ${g.featureType === 'hole' ? 'selected' : ''}>Internal Feature (Hole / Slot)</option>
                    <option value="pin" ${g.featureType === 'pin' ? 'selected' : ''}>External Feature (Pin / Boss)</option>
                  </select>
                </label>
                <label class="field-box">
                  <span>Material Condition Modifier</span>
                  <select id="gMod" class="select-in">
                    <option value="MMC" ${g.modifier === 'MMC' ? 'selected' : ''}>Ⓜ MMC (Bonus Tolerance)</option>
                    <option value="RFS" ${g.modifier === 'RFS' ? 'selected' : ''}>RFS (No Bonus)</option>
                    <option value="LMC" ${g.modifier === 'LMC' ? 'selected' : ''}>Ⓛ LMC (Bonus Tolerance)</option>
                  </select>
                </label>
              </div>
              <div class="form-grid-2">
                <label class="field-box"><span>Nominal Basic X</span><input type="text" id="gNx" value="${esc(g.nomX)}"></label>
                <label class="field-box"><span>Nominal Basic Y</span><input type="text" id="gNy" value="${esc(g.nomY)}"></label>
                <label class="field-box"><span>Measured Actual X</span><input type="text" id="gMx" value="${esc(g.measX)}"></label>
                <label class="field-box"><span>Measured Actual Y</span><input type="text" id="gMy" value="${esc(g.measY)}"></label>
              </div>
              <div class="form-grid-2">
                <label class="field-box"><span>Position Callout Ø Tol</span><input type="text" id="gTol" value="${esc(g.calloutTol)}"></label>
                <label class="field-box"><span>Measured Feature Size</span><input type="text" id="gMs" value="${esc(g.measSize)}"></label>
                <label class="field-box"><span>Feature Size Min</span><input type="text" id="gSmin" value="${esc(g.sizeMin)}"></label>
                <label class="field-box"><span>Feature Size Max</span><input type="text" id="gSmax" value="${esc(g.sizeMax)}"></label>
              </div>
            </div>
          </div>
          <div class="col-right" id="gOut"></div>
        </div>
      `;
      const runGdt = () => {
        const r = computeTruePosition({
          unit: g.unit, featureType: g.featureType, modifier: g.modifier,
          nomX: Number(g.nomX), nomY: Number(g.nomY), measX: Number(g.measX), measY: Number(g.measY),
          calloutTol: Number(g.calloutTol), sizeMin: Number(g.sizeMin), sizeMax: Number(g.sizeMax), measSize: Number(g.measSize),
        });
        const out = $('#gOut', body);
        if (r.error) { out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`; return; }
        const dec = r.unit === 'in' ? 4 : 3;
        out.innerHTML = `
          <div class="card">
            <div class="card-h">
              <h2>Position Inspection Result</h2>
              <span class="pill ${r.overallPass ? 'pass' : 'fail'}">${r.overallPass ? 'PASS' : !r.sizeInSpec ? 'SIZE OUT OF SPEC' : 'POSITION FAIL'}</span>
            </div>
            <div class="kpi-grid-4">
              <div class="metric"><div class="m-label">Actual True Pos</div><div class="m-val">Ø${r.actualTruePos.toFixed(dec)}</div><div class="m-sub">Δr = ${r.radialDev.toFixed(dec)}</div></div>
              <div class="metric"><div class="m-label">Bonus Tol</div><div class="m-val">+${r.bonus.toFixed(dec)}</div><div class="m-sub">${r.modifier} · MMC ${r.mmc.toFixed(dec)}</div></div>
              <div class="metric"><div class="m-label">Total Allowed</div><div class="m-val">Ø${r.totalAllowed.toFixed(dec)}</div><div class="m-sub">Margin ${r.margin >= 0 ? '+' : ''}${r.margin.toFixed(dec)}</div></div>
              <div class="metric"><div class="m-label">Virtual Cond.</div><div class="m-val">Ø${r.virtualCondition.toFixed(dec)}</div><div class="m-sub">At MMC</div></div>
            </div>
            <div class="chart-box">${svgTruePos(r)}</div>
            <div class="formulas-body">ΔX = ${r.dx.toFixed(dec + 1)},  ΔY = ${r.dy.toFixed(dec + 1)}
True Position = 2·√(ΔX² + ΔY²) = Ø${r.actualTruePos.toFixed(dec + 1)} ${r.unit}
Allowed = Callout (${r.calloutTol.toFixed(dec)}) + Bonus (${r.bonus.toFixed(dec)}) = Ø${r.totalAllowed.toFixed(dec)} ${r.unit}</div>
          </div>`;
      };
      const map = { gNx: 'nomX', gNy: 'nomY', gMx: 'measX', gMy: 'measY', gTol: 'calloutTol', gMs: 'measSize', gSmin: 'sizeMin', gSmax: 'sizeMax' };
      Object.entries(map).forEach(([id, k]) => $(`#${id}`, body).addEventListener('input', e => { g[k] = e.target.value; persist(); runGdt(); }));
      $('#gFeat', body).addEventListener('change', e => { g.featureType = e.target.value; persist(); runGdt(); });
      $('#gMod', body).addEventListener('change', e => { g.modifier = e.target.value; persist(); runGdt(); });
      runGdt();
    }

    else if (state.tab === 'sampling') {
      const s = state.samp;
      body.innerHTML = `
        <div class="shell" style="padding:0">
          <div class="col-left">
            <div class="card">
              <div class="card-h"><h2>Statistical Sample Size (Confidence Interval)</h2></div>
              <div class="form-grid-3">
                <label class="field-box"><span>Confidence (e.g. 0.95)</span><input type="text" id="smConf" value="${esc(s.conf)}"></label>
                <label class="field-box"><span>Est. Std Dev σ</span><input type="text" id="smSig" value="${esc(s.sigma)}"></label>
                <label class="field-box"><span>Margin of Error E</span><input type="text" id="smErr" value="${esc(s.errMean)}"></label>
              </div>
              <div class="form-grid-2">
                <label class="field-box"><span>Expected Proportion p (0.5 worst-case)</span><input type="text" id="smP" value="${esc(s.pEst)}"></label>
                <label class="field-box"><span>Proportion Margin E (e.g. 0.05)</span><input type="text" id="smEp" value="${esc(s.errProp)}"></label>
              </div>
            </div>
            <div class="card">
              <div class="card-h"><h2>ANSI/ASQ Z1.4 Level II &amp; Binomial OC</h2></div>
              <div class="form-grid-2">
                <label class="field-box"><span>Lot Size N (Z1.4 Level II)</span><input type="text" id="smLot" value="${esc(s.lotSize)}"></label>
                <label class="field-box"><span>True Lot Defect Rate (%)</span><input type="text" id="smDef" value="${esc(s.defectPct)}"></label>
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
            <div class="kpi-grid-2 metric-grid">
              <div class="metric"><div class="m-label">Mean Sample Size</div><div class="m-val">${mRes ? mRes.n : '—'}</div><div class="m-sub">${mRes ? `n = (${mRes.z.toFixed(3)}·σ/E)² = ${mRes.nExact.toFixed(1)}` : ''}</div></div>
              <div class="metric"><div class="m-label">Proportion Sample Size</div><div class="m-val">${pRes ? pRes.n : '—'}</div><div class="m-sub">${pRes ? `n = z²p(1−p)/E² = ${pRes.nExact.toFixed(1)}` : ''}</div></div>
            </div>
          </div>
          <div class="card">
            <div class="card-h"><h2>ANSI/ASQ Z1.4 Level II &amp; Exact Binomial Acceptance</h2></div>
            <div class="metric-grid">
              <div class="metric"><div class="m-label">Z1.4 Code / Sample</div><div class="m-val">${z14 ? `Code ${z14.code} → n = ${z14.n}` : '—'}</div><div class="m-sub">General Inspection Level II (Normal)</div></div>
              <div class="metric"><div class="m-label">P(Accept) at ${(defP * 100).toFixed(2)}% def.</div><div class="m-val">${(pa * 100).toFixed(2)}%</div><div class="m-sub">Plan n=${pn}, Ac=${ac}, Re=${ac + 1}</div></div>
            </div>
            <div class="formulas-body">Exact Binomial OC: P_a(p) = Σ_{k=0}^{${ac}} C(${pn}, k)·p^k·(1−p)^(${pn}−k) = ${(pa * 100).toFixed(3)}%</div>
          </div>`;
      };
      const map = { smConf: 'conf', smSig: 'sigma', smErr: 'errMean', smP: 'pEst', smEp: 'errProp', smLot: 'lotSize', smDef: 'defectPct', smPn: 'planN', smAc: 'planAc' };
      Object.entries(map).forEach(([id, k]) => $(`#${id}`, body).addEventListener('input', e => { s[k] = e.target.value; persist(); runS(); }));
      runS();
    }

    else {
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
  }

  $('#toolsTabs', root).addEventListener('click', e => {
    const b = e.target.closest('[data-ttab]');
    if (!b) return;
    state.tab = b.dataset.ttab; persist(); renderTabs(); renderBody();
  });
  const offUnit = onUnitChange(u => { convertGdtUnit(u); if (state.tab === 'gdt') renderBody(); });
  const onAction = e => { if (e.target.closest('#btnToolsPrint')) window.print(); };
  actionsRoot.addEventListener('click', onAction);
  if (state.gdt.unit !== prevUnit) convertGdtUnit(prevUnit);

  renderTabs();
  renderBody();
  return () => { actionsRoot.removeEventListener('click', onAction); offUnit(); };
}
