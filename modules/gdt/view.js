// Module 09: Dedicated ASME Y14.5 GD&T Suite (True Position + MMC/LMC Bonus + Virtual/Resultant Condition,
// Coordinate ±X/Y ↔ True Position Ø, Floating & Fixed Fastener Holes, and All 14 Geometric Symbols).
import {
  computeTruePosition,
  convertCoordTruePos,
  computeFastenerPosition,
  GDT_SYMBOLS,
} from '../tools/math.js?v=2.3.1';
import { getGlobalUnit, onUnitChange, MM_PER_INCH } from '../../js/units.js?v=2.3.1';
import { $, esc } from '../../js/ui.js?v=2.3.1';

const KEY = 'qatoolkit.gdt.v1';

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

export function mount(root, { actionsRoot }) {
  let prevUnit = getGlobalUnit();
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || null; } catch { return null; }
  })() || {
    tab: 'pos', // 'pos' | 'fastener' | 'symbols'
    cat: 'All',
    gdt: {
      unit: prevUnit, featureType: 'hole', modifier: 'MMC',
      nomX: '25.000', nomY: '15.000', measX: '25.080', measY: '15.060',
      calloutTol: '0.200', sizeMin: '10.000', sizeMax: '10.200', measSize: '10.120',
    },
    coordConv: { mode: 'coordToDia', val: '0.100' },
    fastener: { type: 'floating', holeMmc: '10.500', fastenerMmc: '10.000' },
  };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `<button type="button" class="btn sm primary" id="btnGdtPrint">Print / PDF</button>`;

  root.innerHTML = `
    <div class="shell-single">
      <div class="card" style="padding:10px 14px">
        <div class="subtabs" id="gdtTabs">
          <button type="button" class="subtab" data-gtab="pos">True Position &amp; Bonus</button>
          <button type="button" class="subtab" data-gtab="fastener">±X/Y Conv &amp; Fastener Holes</button>
          <button type="button" class="subtab" data-gtab="symbols">All 14 GD&amp;T Symbols</button>
        </div>
      </div>
      <div id="gdtBody"></div>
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
    root.querySelectorAll('#gdtTabs .subtab').forEach(b => b.classList.toggle('active', b.dataset.gtab === state.tab));
  }

  function renderBody() {
    const body = $('#gdtBody', root);
    const g = state.gdt;
    const u = g.unit;

    if (state.tab === 'pos') {
      body.innerHTML = `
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
        const out = $('#gOut', body);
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
      Object.entries(map).forEach(([id, k]) => $(`#${id}`, body).addEventListener('input', e => { g[k] = e.target.value; persist(); runGdt(); }));
      $('#gFeat', body).addEventListener('change', e => { g.featureType = e.target.value; persist(); runGdt(); });
      $('#gMod', body).addEventListener('change', e => { g.modifier = e.target.value; persist(); runGdt(); });
      runGdt();
    }

    else if (state.tab === 'fastener') {
      const cc = state.coordConv;
      const fn = state.fastener;
      body.innerHTML = `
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
        $('#ccOut', body).innerHTML = cr
          ? `<div class="metric-grid">
              <div class="metric"><div class="m-label">Bilateral ±X / ±Y</div><div class="m-val">±${cr.bilateral.toFixed(dec)} ${u}</div><div class="m-sub">Square zone</div></div>
              <div class="metric"><div class="m-label">True Position Ø</div><div class="m-val">Ø${cr.truePosDia.toFixed(dec)} ${u}</div><div class="m-sub">+${cr.areaGainPct.toFixed(1)}% usable zone</div></div>
            </div>`
          : '<p class="hint">Enter a positive tolerance.</p>';

        const fr = computeFastenerPosition({ type: fn.type, holeMmc: Number(fn.holeMmc), fastenerMmc: Number(fn.fastenerMmc) });
        $('#fnOut', body).innerHTML = fr.error
          ? `<div class="warn-banner">${esc(fr.error)}</div>`
          : `<div class="driver-box">
              <div class="driver-kicker">${fr.type === 'fixed' ? 'FIXED FASTENER — T = (H − F) / 2' : 'FLOATING FASTENER — T = H − F'}</div>
              <div class="driver-main mono">Allowed Position Callout (each part at Ⓜ): Ø${fr.tolEachPart.toFixed(dec)} ${u}</div>
              <div class="driver-sub">Total radial clearance (H − F) = ${fr.clearance.toFixed(dec)} ${u}.${fr.type === 'fixed' ? ' Add Ⓟ Projected Tolerance Zone for the tapped hole.' : ''}</div>
            </div>`;
      };
      $('#ccMode', body).addEventListener('change', e => { cc.mode = e.target.value; persist(); runFast(); });
      $('#ccVal', body).addEventListener('input', e => { cc.val = e.target.value; persist(); runFast(); });
      $('#fnType', body).addEventListener('change', e => { fn.type = e.target.value; persist(); runFast(); });
      $('#fnH', body).addEventListener('input', e => { fn.holeMmc = e.target.value; persist(); runFast(); });
      $('#fnF', body).addEventListener('input', e => { fn.fastenerMmc = e.target.value; persist(); runFast(); });
      runFast();
    }

    else {
      const cats = ['All', 'Form', 'Profile', 'Orientation', 'Location', 'Runout'];
      const list = state.cat === 'All' ? GDT_SYMBOLS : GDT_SYMBOLS.filter(s => s.cat === state.cat);
      body.innerHTML = `
        <div class="card">
          <div class="card-h">
            <h2>ASME Y14.5 Geometric Characteristic Symbols (${list.length})</h2>
            <div class="chain-actions" id="gdtCatPills">
              ${cats.map(c => `<button type="button" class="btn sm ${state.cat === c ? 'primary' : ''}" data-gcat="${c}">${c}</button>`).join('')}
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
      $('#gdtCatPills', body).addEventListener('click', e => {
        const b = e.target.closest('[data-gcat]');
        if (!b) return;
        state.cat = b.dataset.gcat; persist(); renderBody();
      });
    }
  }

  $('#gdtTabs', root).addEventListener('click', e => {
    const b = e.target.closest('[data-gtab]');
    if (!b) return;
    state.tab = b.dataset.gtab; persist(); renderTabs(); renderBody();
  });
  const offUnit = onUnitChange(u => { convertGdtUnit(u); renderBody(); });
  const onAction = e => { if (e.target.closest('#btnGdtPrint')) window.print(); };
  actionsRoot.addEventListener('click', onAction);
  if (state.gdt.unit !== prevUnit) convertGdtUnit(prevUnit);

  renderTabs();
  renderBody();
  return () => { actionsRoot.removeEventListener('click', onAction); offUnit(); };
}
