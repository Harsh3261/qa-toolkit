// Module 05: ASTM E140 Hardness Conversion UI (Non-Austenitic Steels).
import { convertHardness, E140_TABLE1 } from './math.js?v=2.1.0';
import { $, esc } from '../../js/ui.js?v=2.1.0';

const KEY = 'qatoolkit.hardness.v1';

export function mount(root, { actionsRoot, toast }) {
  let state = (() => {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null') || { scale: 'hrc', value: '40' }; }
    catch { return { scale: 'hrc', value: '40' }; }
  })();
  let lastRes = null;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { } };

  actionsRoot.innerHTML = `
    <button type="button" class="btn sm" id="btnHardCsv">CSV</button>
    <button type="button" class="btn sm primary" id="btnHardPrint">Print / PDF</button>
  `;

  root.innerHTML = `
    <div class="shell">
      <section class="col-left">
        <div class="card">
          <div class="card-h">
            <h2>ASTM E140 Steel Hardness Converter</h2>
            <span class="unit-tag">Table 1 &amp; 2</span>
          </div>
          <div class="form-grid-2">
            <label class="field-box">
              <span>Measured Scale</span>
              <select id="hScale" class="select-in">
                <option value="hrc">Rockwell C (HRC · 20–68)</option>
                <option value="hv">Vickers (HV · 107–940)</option>
                <option value="hbw">Brinell 10/3000 (HBW · 107–654)</option>
                <option value="hrb">Rockwell B (HRB · 60–100)</option>
                <option value="hra">Rockwell A (HRA · 60.5–85.6)</option>
                <option value="hr15n">Superficial HR15N (69.4–93.2)</option>
                <option value="hr30n">Superficial HR30N (41.5–84.4)</option>
                <option value="hr45n">Superficial HR45N (19.6–75.4)</option>
              </select>
            </label>
            <label class="field-box">
              <span>Measured Value</span>
              <input type="text" inputmode="decimal" id="hVal" value="${esc(state.value)}">
            </label>
          </div>
          <div class="warn-banner">
            <strong>ASTM E140 Scope Notice:</strong> Valid for non-austenitic carbon, alloy, and tool steels only (NOT austenitic 304/316 stainless, aluminum, or brass). Converted values are approximate — always report the original measured scale.
          </div>
        </div>

        <div class="card">
          <div class="card-h"><h2>Quick Reference Milestones (ASTM E140 Table 1)</h2></div>
          <div class="table-wrap"><table class="data-tbl">
            <thead><tr><th class="num">HRC</th><th class="num">HV</th><th class="num">HBW</th><th class="num">HRA</th><th class="num">Approx. UTS</th></tr></thead>
            <tbody>
              ${E140_TABLE1.filter(r => [65, 60, 55, 50, 45, 40, 35, 30, 25, 20].includes(r.hrc)).map(r => `
                <tr>
                  <td class="num"><strong>${r.hrc}</strong></td>
                  <td class="num">${r.hv}</td>
                  <td class="num">${r.hbw ?? '—'}</td>
                  <td class="num">${r.hra.toFixed(1)}</td>
                  <td class="num">${r.mpa ? `${r.mpa} MPa (${Math.round(r.mpa * 0.1450377)} ksi)` : '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table></div>
        </div>
      </section>

      <section class="col-right" id="hOut"></section>
    </div>
  `;

  $('#hScale', root).value = state.scale;

  function render() {
    const r = convertHardness(state.scale, Number(state.value));
    const out = $('#hOut', root);
    if (r.error) {
      lastRes = null;
      out.innerHTML = `<div class="card"><div class="warn-banner">${esc(r.error)}</div></div>`;
      return;
    }
    lastRes = r;
    const fmt = (v, d = 1) => v === null || !Number.isFinite(v) ? '—' : v.toFixed(d);
    out.innerHTML = `
      <div class="card">
        <div class="card-h">
          <h2>Converted Equivalents</h2>
          <span class="unit-tag">${esc(r.tableUsed)}</span>
        </div>
        <div class="kpi-grid-4">
          <div class="metric"><div class="m-label">Rockwell C (HRC)</div><div class="m-val">${fmt(r.hrc, 1)}</div><div class="m-sub">150 kgf cone</div></div>
          <div class="metric"><div class="m-label">Vickers (HV)</div><div class="m-val">${fmt(r.hv, 0)}</div><div class="m-sub">136° pyramid</div></div>
          <div class="metric"><div class="m-label">Brinell (HBW)</div><div class="m-val">${fmt(r.hbw, 0)}</div><div class="m-sub">10mm / 3000 kgf</div></div>
          <div class="metric"><div class="m-label">Rockwell B (HRB)</div><div class="m-val">${fmt(r.hrb, 1)}</div><div class="m-sub">100 kgf 1/16" ball</div></div>
        </div>
        <div class="kpi-grid">
          <div class="metric"><div class="m-label">Approx. Tensile (MPa)</div><div class="m-val">${r.mpa !== null ? Math.round(r.mpa) + ' MPa' : '—'}</div><div class="m-sub">${r.mpa === null ? 'Outside UTS range' : 'Carbon/alloy steel'}</div></div>
          <div class="metric"><div class="m-label">Approx. Tensile (ksi)</div><div class="m-val">${r.ksi !== null ? Math.round(r.ksi) + ' ksi' : '—'}</div><div class="m-sub">1 MPa = 0.14504 ksi</div></div>
          <div class="metric"><div class="m-label">Rockwell A (HRA)</div><div class="m-val">${fmt(r.hra, 1)}</div><div class="m-sub">60 kgf cone</div></div>
        </div>
        <div class="table-wrap"><table class="data-tbl">
          <thead><tr><th>Superficial Scale</th><th class="num">Converted Value</th><th>Load</th></tr></thead>
          <tbody>
            <tr><td>HR15N</td><td class="num">${fmt(r.hr15n, 1)}</td><td>15 kgf</td></tr>
            <tr><td>HR30N</td><td class="num">${fmt(r.hr30n, 1)}</td><td>30 kgf</td></tr>
            <tr><td>HR45N</td><td class="num">${fmt(r.hr45n, 1)}</td><td>45 kgf</td></tr>
          </tbody>
        </table></div>
      </div>
      <div class="card">
        <div class="card-h"><h2>Audit-Ready Report Statement</h2></div>
        <div class="formulas-body">Measured: ${r.sourceValue} ${r.sourceScale}
Converted per ${r.tableUsed} (linear interpolation between verified table rows):
  HRC ≈ ${fmt(r.hrc, 1)} · HV ≈ ${fmt(r.hv, 0)} · HBW ≈ ${fmt(r.hbw, 0)} · HRB ≈ ${fmt(r.hrb, 1)}
  Approx. Tensile ≈ ${r.mpa !== null ? `${Math.round(r.mpa)} MPa (${Math.round(r.ksi)} ksi)` : 'Not tabulated at this hardness'}</div>
      </div>
    `;
  }

  $('#hScale', root).addEventListener('change', e => { state.scale = e.target.value; persist(); render(); });
  $('#hVal', root).addEventListener('input', e => { state.value = e.target.value; persist(); render(); });

  const onAction = (e) => {
    if (e.target.closest('#btnHardPrint')) window.print();
    else if (e.target.closest('#btnHardCsv') && lastRes) {
      const r = lastRes;
      const csv = [
        'Scale,Value',
        `Source (${r.sourceScale}),${r.sourceValue}`,
        `HRC,${r.hrc !== null ? r.hrc.toFixed(1) : ''}`,
        `HV,${r.hv !== null ? Math.round(r.hv) : ''}`,
        `HBW 10/3000,${r.hbw !== null ? Math.round(r.hbw) : ''}`,
        `HRB,${r.hrb !== null ? r.hrb.toFixed(1) : ''}`,
        `HRA,${r.hra !== null ? r.hra.toFixed(1) : ''}`,
        `Approx Tensile (MPa),${r.mpa !== null ? Math.round(r.mpa) : ''}`,
        `Approx Tensile (ksi),${r.ksi !== null ? Math.round(r.ksi) : ''}`,
      ].join('\r\n') + '\r\n';
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `hardness-e140-${r.sourceScale.toLowerCase()}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('Exported ASTM E140 conversion CSV');
    }
  };
  actionsRoot.addEventListener('click', onAction);
  render();
  return () => actionsRoot.removeEventListener('click', onAction);
}
