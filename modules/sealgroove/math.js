// Module 07: O-Ring Seal Groove Pure Math Engine (AS568 & Custom Metric/Inch).
// Exact geometry formulas for squeeze %, gland fill % (with corner radius), and ID stretch %.
// Guidelines from Parker O-Ring Handbook (ORD 5700).

import { MM_PER_INCH } from '../../js/units.js?v=2.0.0';

// Two-source verified AS568 standard cross-sections (inches & mm)
export const AS568_SECTIONS = [
  { id: '000', label: 'AS568 000 Series — 0.070 in (1.78 mm)', csIn: 0.070, csMm: 1.78, tolIn: 0.003 },
  { id: '100', label: 'AS568 100 Series — 0.103 in (2.62 mm)', csIn: 0.103, csMm: 2.62, tolIn: 0.003 },
  { id: '200', label: 'AS568 200 Series — 0.139 in (3.53 mm)', csIn: 0.139, csMm: 3.53, tolIn: 0.004 },
  { id: '300', label: 'AS568 300 Series — 0.210 in (5.33 mm)', csIn: 0.210, csMm: 5.33, tolIn: 0.005 },
  { id: '400', label: 'AS568 400 Series — 0.275 in (6.99 mm)', csIn: 0.275, csMm: 6.99, tolIn: 0.006 },
];

export const SERVICE_RULES = {
  static_radial: { label: 'Static Radial (Piston / Bore)', squeezeMin: 15, squeezeMax: 25, fillMax: 85, stretchMax: 5 },
  static_face:   { label: 'Static Face Seal (Axial)',      squeezeMin: 20, squeezeMax: 30, fillMax: 85, stretchMax: 5 },
  dynamic_recip: { label: 'Dynamic Reciprocating',         squeezeMin: 8,  squeezeMax: 16, fillMax: 80, stretchMax: 5 },
};

export function computeSealGroove({
  unit = 'mm',
  service = 'static_radial',
  oringCs,
  oringId,
  glandDepth,
  grooveWidth,
  grooveDia,
  cornerRadius = 0,
}) {
  if (!(oringCs > 0) || !(glandDepth > 0) || !(grooveWidth > 0)) {
    return { error: 'Enter positive O-ring cross-section (W), gland depth (L), and groove width (G).' };
  }
  const rule = SERVICE_RULES[service] || SERVICE_RULES.static_radial;
  const r = Number.isFinite(cornerRadius) && cornerRadius >= 0 ? cornerRadius : 0;

  // ID Stretch % (optional if both ID and grooveDia provided)
  let stretchPct = null;
  let csEffective = oringCs;
  if (Number.isFinite(oringId) && oringId > 0 && Number.isFinite(grooveDia) && grooveDia > 0) {
    stretchPct = ((grooveDia - oringId) / oringId) * 100;
    // Volume-preserving Poisson cross-section thinning for positive stretch (approx 1 / sqrt(1 + stretch))
    if (stretchPct > 0) {
      csEffective = oringCs / Math.sqrt(1 + stretchPct / 100);
    }
  }

  // Squeeze (Compression) % — nominal and stretch-adjusted
  const squeezeNomPct = ((oringCs - glandDepth) / oringCs) * 100;
  const squeezeEffPct = ((csEffective - glandDepth) / csEffective) * 100;

  // Gland Fill % = O-ring cross-sectional area / Groove cross-sectional area (accounting for 2 bottom corner radii r)
  const oringArea = Math.PI * ((oringCs / 2) ** 2);
  // Two 90-degree bottom fillets remove 2 * (r^2 - pi*r^2/4) = (2 - pi/2) * r^2
  const filletLoss = (2 - Math.PI / 2) * r * r;
  const grooveArea = Math.max(1e-9, glandDepth * grooveWidth - filletLoss);
  const glandFillPct = (oringArea / grooveArea) * 100;

  const squeezeStatus = (squeezeNomPct >= rule.squeezeMin && squeezeNomPct <= rule.squeezeMax)
    ? 'pass'
    : (squeezeNomPct >= rule.squeezeMin - 3 && squeezeNomPct <= rule.squeezeMax + 3) ? 'warn' : 'fail';

  const fillStatus = (glandFillPct >= 55 && glandFillPct <= rule.fillMax)
    ? 'pass'
    : (glandFillPct <= 90 && glandFillPct >= 45) ? 'warn' : 'fail';

  const stretchStatus = stretchPct === null
    ? 'none'
    : (stretchPct >= 0 && stretchPct <= rule.stretchMax) ? 'pass' : (stretchPct > rule.stretchMax && stretchPct <= 8) ? 'warn' : 'fail';

  const overallStatus = [squeezeStatus, fillStatus, stretchStatus].includes('fail')
    ? 'fail'
    : [squeezeStatus, fillStatus, stretchStatus].includes('warn') ? 'warn' : 'pass';

  // Recommended midpoint gland depth & width for this CS & service
  const targetSqueeze = 0.5 * (rule.squeezeMin + rule.squeezeMax) / 100;
  const recDepth = oringCs * (1 - targetSqueeze);
  const recWidth = (oringArea / (recDepth * 0.75)); // target ~75% fill

  return {
    unit,
    serviceLabel: rule.label,
    rule,
    oringCs,
    csEffective,
    glandDepth,
    grooveWidth,
    cornerRadius: r,
    oringArea,
    grooveArea,
    squeezeNomPct,
    squeezeEffPct,
    glandFillPct,
    stretchPct,
    squeezeStatus,
    fillStatus,
    stretchStatus,
    overallStatus,
    recDepth,
    recWidth,
    convFactor: unit === 'in' ? MM_PER_INCH : 1 / MM_PER_INCH,
    altUnit: unit === 'in' ? 'mm' : 'in',
  };
}
