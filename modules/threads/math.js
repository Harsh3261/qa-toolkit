// Module 08: Threads & 3-Wire Measurement Pure Math Engine (ISO 68-1 Metric & ASME B1.1 Unified 60°).
// Exact analytical 60-degree thread profile, 3-wire MOW, best wire size, lead-angle correction, and tap drill size.

import { MM_PER_INCH } from '../../js/units.js?v=2.2.0';

const SQRT3 = Math.sqrt(3);
const H_COEF = SQRT3 / 2;            // 0.8660254037844386
const PD_COEF = (3 * SQRT3) / 8;     // 0.6495190528383290  (3/4 * H)
const MINOR_COEF = (5 * SQRT3) / 8;  // 1.0825317547305482  (5/4 * H, internal minor D1)
const BEST_WIRE_COEF = 1 / SQRT3;    // 0.5773502691896257  (P / (2 cos 30°))

export const METRIC_THREADS = [
  { id: 'M3×0.5 (Coarse)',   d: 3,  p: 0.5 },
  { id: 'M4×0.7 (Coarse)',   d: 4,  p: 0.7 },
  { id: 'M5×0.8 (Coarse)',   d: 5,  p: 0.8 },
  { id: 'M6×1.0 (Coarse)',   d: 6,  p: 1.0 },
  { id: 'M8×1.25 (Coarse)',  d: 8,  p: 1.25 },
  { id: 'M8×1.0 (Fine)',     d: 8,  p: 1.0 },
  { id: 'M10×1.5 (Coarse)',  d: 10, p: 1.5 },
  { id: 'M10×1.25 (Fine)',   d: 10, p: 1.25 },
  { id: 'M12×1.75 (Coarse)', d: 12, p: 1.75 },
  { id: 'M12×1.5 (Fine)',    d: 12, p: 1.5 },
  { id: 'M12×1.25 (Fine)',   d: 12, p: 1.25 },
  { id: 'M16×2.0 (Coarse)',  d: 16, p: 2.0 },
  { id: 'M16×1.5 (Fine)',    d: 16, p: 1.5 },
  { id: 'M20×2.5 (Coarse)',  d: 20, p: 2.5 },
  { id: 'M20×1.5 (Fine)',    d: 20, p: 1.5 },
  { id: 'M24×3.0 (Coarse)',  d: 24, p: 3.0 },
];

export const UNIFIED_THREADS = [
  { id: '#10-24 UNC',  d: 0.1900, tpi: 24 },
  { id: '#10-32 UNF',  d: 0.1900, tpi: 32 },
  { id: '1/4-20 UNC',  d: 0.2500, tpi: 20 },
  { id: '1/4-28 UNF',  d: 0.2500, tpi: 28 },
  { id: '5/16-18 UNC', d: 0.3125, tpi: 18 },
  { id: '3/8-16 UNC',  d: 0.3750, tpi: 16 },
  { id: '3/8-24 UNF',  d: 0.3750, tpi: 24 },
  { id: '1/2-13 UNC',  d: 0.5000, tpi: 13 },
  { id: '1/2-20 UNF',  d: 0.5000, tpi: 20 },
  { id: '5/8-11 UNC',  d: 0.6250, tpi: 11 },
  { id: '3/4-10 UNC',  d: 0.7500, tpi: 10 },
  { id: '1-8 UNC',     d: 1.0000, tpi: 8 },
];

export function computeThread({
  system = 'metric',
  majorDia,
  pitchOrTpi,
  wireDia = NaN,
  measuredM = NaN,
  tapEngagementPct = 75,
  applyLeadCorrection = false,
}) {
  if (!(majorDia > 0) || !(pitchOrTpi > 0)) {
    return { error: 'Enter positive major diameter and pitch / TPI.' };
  }
  const unit = system === 'metric' ? 'mm' : 'in';
  const P = system === 'metric' ? pitchOrTpi : (1 / pitchOrTpi);
  const H = H_COEF * P;
  const basicPitchDia = majorDia - PD_COEF * P;
  const basicMinorInt = majorDia - MINOR_COEF * P;
  const basicMinorExt = majorDia - (17 / 12) * H; // exact external flat root (1.226869 * P)

  if (!(basicPitchDia > 0 && basicMinorInt > 0)) {
    return { error: 'Pitch is too coarse for the specified major diameter.' };
  }

  // Wire limits for 60° threads: best wire = P/sqrt(3); min ≈ 0.505*P, max ≈ 1.010*P
  const bestWire = BEST_WIRE_COEF * P;
  const minWire = 0.505 * P;
  const maxWire = 1.010 * P;
  const W = Number.isFinite(wireDia) && wireDia > 0 ? wireDia : bestWire;
  const wireOk = W >= minWire && W <= maxWire;

  // Lead angle λ at basic pitch diameter: tan(λ) = P / (pi * E)
  const tanLambda = P / (Math.PI * basicPitchDia);
  const leadAngleDeg = (Math.atan(tanLambda) * 180) / Math.PI;
  const leadCorr = 0.75 * W * tanLambda * tanLambda;

  // Measurement Over Wires (MOW) at basic pitch diameter
  const mowBasicNoLead = basicPitchDia + 3 * W - H_COEF * P;
  const mowBasic = applyLeadCorrection ? mowBasicNoLead + leadCorr : mowBasicNoLead;

  // Inverse: actual pitch diameter E from micrometer reading M
  let measuredPitchDia = null;
  let pitchDiff = null;
  if (Number.isFinite(measuredM) && measuredM > 0) {
    measuredPitchDia = measuredM - 3 * W + H_COEF * P - (applyLeadCorrection ? leadCorr : 0);
    pitchDiff = measuredPitchDia - basicPitchDia;
  }

  // Exact 60° Tap Drill Diameter for target % thread engagement:
  // 100% engagement removes 2*(3/8*H) = 0.75*H? Actually 100% full basic thread height = 1.299038*P = (3*sqrt(3)/4)*P
  // So %Thread = ((D - D_drill) / (1.2990381 * P)) * 100  =>  D_drill = D - (% / 100) * 1.2990381 * P  (76.98% divisor in Machinery's Handbook!)
  const pct = Math.max(50, Math.min(100, Number(tapEngagementPct) || 75));
  const tapDrill = majorDia - (pct / 100) * (1.299038105676658 * P);

  const toAlt = (v) => (unit === 'mm' ? v / MM_PER_INCH : v * MM_PER_INCH);

  return {
    system,
    unit,
    altUnit: unit === 'mm' ? 'in' : 'mm',
    majorDia,
    majorDiaAlt: toAlt(majorDia),
    pitch: P,
    pitchAlt: toAlt(P),
    tpi: system === 'metric' ? MM_PER_INCH / P : pitchOrTpi,
    H,
    basicPitchDia,
    basicPitchDiaAlt: toAlt(basicPitchDia),
    basicMinorInt,
    basicMinorIntAlt: toAlt(basicMinorInt),
    basicMinorExt,
    bestWire,
    minWire,
    maxWire,
    wireUsed: W,
    wireOk,
    leadAngleDeg,
    leadCorr,
    applyLeadCorrection,
    mowBasic,
    mowBasicAlt: toAlt(mowBasic),
    measuredM: Number.isFinite(measuredM) && measuredM > 0 ? measuredM : null,
    measuredPitchDia,
    measuredPitchDiaAlt: measuredPitchDia !== null ? toAlt(measuredPitchDia) : null,
    pitchDiff,
    tapEngagementPct: pct,
    tapDrill,
    tapDrillAlt: toAlt(tapDrill),
  };
}
