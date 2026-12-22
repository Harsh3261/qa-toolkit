// Module 09: Complete ASME Y14.5 GD&T Suite, Tool Advisor, Sample Size/Z1.4, & Quick Converters UI.
import {
  computeTruePosition,
  convertCoordTruePos,
  computeFastenerPosition,
  GDT_SYMBOLS,
  computeSampleSizeMean,
  computeSampleSizeProp,
  binomialAcceptProb,
  lookupZ14Level2,
  CONVERTER_GROUPS,
  convertUnitGroup,
  TOOL_ADVISOR_ITEMS,
} from './math.js?v=2.2.0';
import { getGlobalUnit, onUnitChange, MM_PER_INCH } from '../../js/units.js?v=2.2.0';
import { $, esc } from '../../js/ui.js?v=2.2.0';

const KEY = 'qatoolkit.tools.v2';

function svgTruePos(r) {
  const W = 260, H = 216, cx = 130, cy = 104;
  const maxR = Math.max(r.totalAllowed / 2, r.radialDev, 0.05) * 1.3;
  const scale = 80 / maxR;
  const tolR = (r.totalAllowed / 2) * scale;
  const callR = (r.calloutTol / 2) * scale;
  const px = cx + r.dx * scale;
  const py = cy - r.dy * scale;

  return `<svg viewBox="0 0 ${W} ${H}" style="max-width:270px;margin:0 auto" role="img" aria-label="GD&T True Position Target Zone">
    <line x1="20" y1="${cy}" x2="${W - 20}" y2="${cy}" stroke="#23252d"/>
    <line x1="${cx}" y1="14" x2="${cx}" y2="${H - 20}" stroke="#23252d"/>
    <circle cx="${cx}" cy="${cy}" r="${tolR.toFixed(1)}" fill="rgba(201,166,107,0.12)" stroke="#c9a66b" stroke-width="1.5"/>
    ${r.bonus > 0 ? `<circle cx="${cx}" cy="${cy}" r="${callR.toFixed(1)}" fill="none" stroke="#6a665f" stroke-width="1" stroke-dasharray="3 3"/>` : ''}
    <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${r.posPass ? '#10b981' : '#ef4444'}" stroke-width="1.5"/>
    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="${r.posPass ? '#10b981' : '#ef4444'}" stroke="#0a0a0c" stroke-width="1.2"/>
    <text x="${cx}" y="${H - 4}" text-anchor="middle" fill="#9b978f" font-size="10" font-family="monospace">Allowed Ø${r.totalAllowed.toFixed(r.unit === 'in' ? 4 : 3)} · Actual Ø${r.actualTruePos.toFixed(r.unit === 'in' ? 4 : 3)}</text>
  </svg>`;
}

export function mount(root, { actionsRoot, navigate }) {
  let prevUnit = getGlobalUnit();
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; }
  })() || {
    tab: 'gdt',
    gdtSub: 'pos', // 'pos' | 'fastener' | 'symbols'
    gdtCat: 'All',
    gdt: {
      unit: prevUnit, featureType: 'hole', modifier: 'MMC',
      nomX: '25.000', nomY: '15.000', measX: '25.080', measY: '15.060',
      calloutTol: '0.200', sizeMin: '10.000', sizeMax: '10.200', measSize: '10.120',
    },
    coordConv: { mode: 'coordToDia', val: '0.100' },
    fastener: { type: 'floating', holeMmc: '10.500', fastenerMmc: '10.000' },
    samp: { conf: '0.95', sigma: '0.015', errMean: '0.005', pEst: '0.5', errProp: '0.05', lotSize: '4000', planN: '200', planAc: '10', defectPct: '2.5' },
    conv: { group: 'length', from: 'mm', value: '25.4' },
  };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `<button type="button" class="btn sm primary" id="btnToolsPrint">Print / PDF</button>`;

  root.innerHTML = `
    <div class="shell-single">
      <div class="card">
        <div class="subtabs" id="toolsTabs">
          <button type="button" class="subtab" data-ttab="gdt">GD&amp;T Suite (ASME Y14.5)</button>
          <button type="button" class="subtab" data-ttab="advisor">Tool Advisor</button>
          <button type="button" class="subtab" data-ttab="sampling">Sample Size &amp; AQL</button>
          <button type="button" class="subtab" data-ttab="conv">Unit Converters</button>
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
    ['holeMmc', 'fastenerMmc'].forEach(k => {
      const v = Number(state.fastener[k]);
      if (Number.isFinite(v)) state.fastener[k] = String(Number((v * fac).toFixed(dec)));
    });
    const cv = Number(state.coordConv.val);
    if (Number.isFinite(cv)) state.coordConv.val = String(Number((cv * fac).toFixed(dec)));
    state.gdt.unit = nextUnit;
    persist();
  }

  function renderTabs() {
    root.querySelectorAll('#toolsTabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.ttab === state.tab));
  }

  function renderBody() {
    const body = $('#toolsBody', root);

    if (state.tab === 'gdt') {
      const g = state.gdt;
      const u = g.unit;
      body.innerHTML = `
        <div class="card" style="padding:10px 14px">
          <div class="subtabs" id="gdtSubTabs">
            <button type="button" class="subtab ${state.gdtSub === 'pos' ? 'active' : ''}" data-gsub="pos">True Position &amp; Bonus</button>
            <button type="button" class="subtab ${state.gdtSub === 'fastener' ? 'active' : ''}" data-gsub="fastener">±X/Y Conv &amp; Fastener Holes</button>
            <button type="button" class="subtab ${state.gdtSub === 'symbols' ? 'active' : ''}" data-gsub="symbols">All 14 GD&amp;T Symbols</button>
          </div>
        </div>
        <div id="gdtSubBody"></div>
      `;
      const subBody = $('#gdtSubBody', body);

      if (state.gdtSub === 'pos') {
        subBody.innerHTML = `
          <div class="shell" style="padding:0">
            <div class="col-left">
              <div class="card">
                <div class="card-h"><h2>True Position &amp; Material Condition</h2><span class="unit-tag">${esc(u)}</span></div>
                <div class="form-grid-2">
                  <label class="field-box">
                    <span>Feature Type</span>
                    <select id="gFeat" class="select-in">
                      <option value="hole" ${g.featureType === 'hole' ? 'selected' : ''}>Internal (Hole / Slot)</option>
                      <option value="pin" ${g.featureType === 'pin' ? 'selected' : ''}>External (Pin / Boss)</option>
                    </select>
                  </label>
                  <label class="field-box">
                    <span>Modifier</span>
                    <select id="gMod" class="select-in">
                      <option value="MMC" ${g.modifier === 'MMC' ? 'selected' : ''}>Ⓜ MMC (Bonus)</option>
                      <option value="RFS" ${g.modifier === 'RFS' ? 'selected' : ''}>RFS (No Bonus)</option>
                      <option value="LMC" ${g.modifier === 'LMC' ? 'selected' : ''}>Ⓛ LMC (Bonus)</option>
                    </select>
                  </label>
                </div>
                <div class="form-grid-2">
                  <label class="field-box"><span>Basic X</span><input type="text" id="gNx" value="${esc(g.nomX)}"></label>
                  <label class="field-box"><span>Basic Y</span><input type="text" id="gNy" value="${esc(g.nomY)}"></label>
                  <label class="field-box"><span>Actual X</span><input type="text" id="gMx" value="${esc(g.measX)}"></label>
                  <label class="field-box"><span>Actual Y</span><input type="text" id="gMy" value="${esc(g.measY)}"></label>
                </div>
                <div class="form-grid-2">
                  <label class="field-box"><span>Position Ø Callout</span><input type="text" id="gTol" value="${esc(g.calloutTol)}"></label>
                  <label class="field-box"><span>Actual Feature Size</span><input type="text" id="gMs" value="${esc(g.measSize)}"></label>
                  <label class="field-box"><span>Size Min</span><input type="text" id="gSmin" value="${esc(g.sizeMin)}"></label>
                  <label class="field-box"><span>Size Max</span><input type="text" id="gSmax" value="${esc(g.sizeMax)}"></label>
                </div>
              </div>
            </div>
            <div class="col-right" id="gOut"></div>
          </div>
        `;
        const runGdt = () => {
          const r = computeTruePosition({
            unit: u, featureType: g.featureType, modifier: g.modifier,
            nomX: Number(g.nomX), nomY: Number(g.nomY), measX: Number(g.measX), measY: Number(g.measY),
            calloutTol: Number(g.calloutTol), sizeMin: Number(g.sizeMin), sizeMax: Number(g.sizeMax), measSize: Number(g.measSize),
          });
          const out = $('#gOut', subBody);
          if (r.error) { out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`; return; }
          const dec = u === 'in' ? 4 : 3;
          const modGlyph = r.modifier === 'MMC' ? ' Ⓜ' : r.modifier === 'LMC' ? ' Ⓛ' : '';
          out.innerHTML = `
            <div class="card">
              <div class="card-h">
                <h2>Inspection Verdict</h2>
                <span class="pill ${r.overallPass ? 'pass' : 'fail'}">${r.overallPass ? 'PASS' : !r.sizeInSpec ? 'SIZE OUT OF SPEC' : 'POSITION FAIL'}</span>
              </div>
              <div class="fcf-frame" aria-label="Feature Control Frame">
                <span class="fcf-cell sym">⌖</span>
                <span class="fcf-cell">Ø${r.calloutTol.toFixed(dec)}${modGlyph}</span>
                <span class="fcf-cell">A</span>
                <span class="fcf-cell">B</span>
                <span class="fcf-cell">C</span>
              </div>
              <div class="kpi-grid-4">
                <div class="metric"><div class="m-label">Actual Pos</div><div class="m-val">Ø${r.actualTruePos.toFixed(dec)}</div><div class="m-sub">Δr = ${r.radialDev.toFixed(dec)}</div></div>
                <div class="metric"><div class="m-label">Bonus Tol</div><div class="m-val">+${r.bonus.toFixed(dec)}</div><div class="m-sub">Max +${r.maxBonus.toFixed(dec)}</div></div>
                <div class="metric"><div class="m-label">Allowed Ø</div><div class="m-val">Ø${r.totalAllowed.toFixed(dec)}</div><div class="m-sub">Margin ${r.margin >= 0 ? '+' : ''}${r.margin.toFixed(dec)}</div></div>
                <div class="metric"><div class="m-label">Virtual / Res.</div><div class="m-val">Ø${r.virtualCondition.toFixed(dec)}</div><div class="m-sub">RC Ø${r.resultantCondition.toFixed(dec)}</div></div>
              </div>
              <div class="chart-box">${svgTruePos(r)}</div>
            </div>
            <details class="formula-fold">
              <summary>Hand-Checkable ASME Y14.5 Formulas</summary>
              <div class="formulas-body">ΔX = ${r.dx.toFixed(dec + 1)},  ΔY = ${r.dy.toFixed(dec + 1)}
True Position = 2·√(ΔX² + ΔY²) = Ø${r.actualTruePos.toFixed(dec + 1)} ${u}
Allowed = Callout (${r.calloutTol.toFixed(dec)}) + Bonus (${r.bonus.toFixed(dec)}) = Ø${r.totalAllowed.toFixed(dec)} ${u}
Virtual Condition = Ø${r.virtualCondition.toFixed(dec)} ${u} · Resultant Condition = Ø${r.resultantCondition.toFixed(dec)} ${u}</div>
            </details>`;
        };
        const map = { gNx: 'nomX', gNy: 'nomY', gMx: 'measX', gMy: 'measY', gTol: 'calloutTol', gMs: 'measSize', gSmin: 'sizeMin', gSmax: 'sizeMax' };
        Object.entries(map).forEach(([id, k]) => $(`#${id}`, subBody).addEventListener('input', e => { g[k] = e.target.value; persist(); runGdt(); }));
        $('#gFeat', subBody).addEventListener('change', e => { g.featureType = e.target.value; persist(); runGdt(); });
        $('#gMod', subBody).addEventListener('change', e => { g.modifier = e.target.value; persist(); runGdt(); });
        runGdt();
      }

      else if (state.gdtSub === 'fastener') {
        const cc = state.coordConv;
        const fn = state.fastener;
        subBody.innerHTML = `
          <div class="shell" style="padding:0">
            <div class="col-left">
              <div class="card">
                <div class="card-h"><h2>Coordinate (±X / ±Y) ↔ True Position (Ø)</h2><span class="unit-tag">${esc(u)}</span></div>
                <div class="form-grid-2">
                  <label class="field-box">
                    <span>Conversion Direction</span>
                    <select id="ccMode" class="select-in">
                      <option value="coordToDia" ${cc.mode === 'coordToDia' ? 'selected' : ''}>±Bilateral X/Y → True Position Ø</option>
                      <option value="diaToCoord" ${cc.mode === 'diaToCoord' ? 'selected' : ''}>True Position Ø → ±Bilateral X/Y</option>
                    </select>
                  </label>
                  <label class="field-box"><span>Tolerance Value (${esc(u)})</span><input type="text" id="ccVal" value="${esc(cc.val)}"></label>
                </div>
                <div id="ccOut"></div>
              </div>
            </div>
            <div class="col-right">
              <div class="card">
                <div class="card-h"><h2>Floating &amp; Fixed Fastener Hole Position</h2><span class="unit-tag">Y14.5 App. B</span></div>
                <label class="field-box">
                  <span>Assembly Type</span>
                  <select id="fnType" class="select-in">
                    <option value="floating" ${fn.type === 'floating' ? 'selected' : ''}>Floating Fastener (Clearance holes both parts: T = H − F)</option>
                    <option value="fixed" ${fn.type === 'fixed' ? 'selected' : ''}>Fixed Fastener (Tapped hole / press stud: T = (H − F)/2)</option>
                  </select>
                </label>
                <div class="form-grid-2">
                  <label class="field-box"><span>Clearance Hole MMC (H, ${esc(u)})</span><input type="text" id="fnH" value="${esc(fn.holeMmc)}"></label>
                  <label class="field-box"><span>Fastener Max OD (F, ${esc(u)})</span><input type="text" id="fnF" value="${esc(fn.fastenerMmc)}"></label>
                </div>
                <div id="fnOut"></div>
              </div>
            </div>
          </div>
        `;
        const runFast = () => {
          const dec = u === 'in' ? 4 : 3;
          const cr = convertCoordTruePos(cc.mode, Number(cc.val));
          $('#ccOut', subBody).innerHTML = cr
            ? `<div class="metric-grid">
                <div class="metric"><div class="m-label">Bilateral ±X / ±Y</div><div class="m-val">±${cr.bilateral.toFixed(dec)} ${u}</div><div class="m-sub">Square zone</div></div>
                <div class="metric"><div class="m-label">True Position Ø</div><div class="m-val">Ø${cr.truePosDia.toFixed(dec)} ${u}</div><div class="m-sub">+${cr.areaGainPct.toFixed(1)}% usable zone</div></div>
              </div>`
            : '<p class="hint">Enter a positive tolerance.</p>';

          const fr = computeFastenerPosition({ type: fn.type, holeMmc: Number(fn.holeMmc), fastenerMmc: Number(fn.fastenerMmc) });
          $('#fnOut', subBody).innerHTML = fr.error
            ? `<div class="warn-banner">${esc(fr.error)}</div>`
            : `<div class="driver-box">
                <div class="driver-kicker">${fr.type === 'fixed' ? 'FIXED FASTENER — T = (H − F) / 2' : 'FLOATING FASTENER — T = H − F'}</div>
                <div class="driver-main mono">Allowed Position Callout (each part at Ⓜ): Ø${fr.tolEachPart.toFixed(dec)} ${u}</div>
                <div class="driver-sub">Total radial clearance (H − F) = ${fr.clearance.toFixed(dec)} ${u}.${fr.type === 'fixed' ? ' Add Ⓟ Projected Tolerance Zone for the tapped hole.' : ''}</div>
              </div>`;
        };
        $('#ccMode', subBody).addEventListener('change', e => { cc.mode = e.target.value; persist(); runFast(); });
        $('#ccVal', subBody).addEventListener('input', e => { cc.val = e.target.value; persist(); runFast(); });
        $('#fnType', subBody).addEventListener('change', e => { fn.type = e.target.value; persist(); runFast(); });
        $('#fnH', subBody).addEventListener('input', e => { fn.holeMmc = e.target.value; persist(); runFast(); });
        $('#fnF', subBody).addEventListener('input', e => { fn.fastenerMmc = e.target.value; persist(); runFast(); });
        runFast();
      }

      else {
        const cats = ['All', 'Form', 'Profile', 'Orientation', 'Location', 'Runout'];
        const list = state.gdtCat === 'All' ? GDT_SYMBOLS : GDT_SYMBOLS.filter(s => s.cat === state.gdtCat);
        subBody.innerHTML = `
          <div class="card">
            <div class="card-h">
              <h2>ASME Y14.5 Geometric Characteristic Symbols (${list.length})</h2>
              <div class="chain-actions" id="gdtCatPills">
                ${cats.map(c => `<button type="button" class="btn sm ${state.gdtCat === c ? 'primary' : ''}" data-gcat="${c}">${c}</button>`).join('')}
              </div>
            </div>
            <div class="gdt-sym-grid">
              ${list.map(s => `
                <div class="gdt-sym-card">
                  <div class="gdt-sym-top">
                    <span class="gdt-glyph">${s.glyph}</span>
                    <span class="mod-tag">${s.cat}</span>
                  </div>
                  <div class="gdt-name">${esc(s.name)}</div>
                  <div class="gdt-desc"><strong>Datum:</strong> ${esc(s.datum)} · <strong>Mod:</strong> ${esc(s.mod)}</div>
                  <div class="gdt-desc">${esc(s.inspect)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
        $('#gdtCatPills', subBody).addEventListener('click', e => {
          const b = e.target.closest('[data-gcat]');
          if (!b) return;
          state.gdtCat = b.dataset.gcat; persist(); renderBody();
        });
      }

      $('#gdtSubTabs', body).addEventListener('click', e => {
        const b = e.target.closest('[data-gsub]');
        if (!b) return;
        state.gdtSub = b.dataset.gsub; persist(); renderBody();
      });
    }

    else if (state.tab === 'advisor') {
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
