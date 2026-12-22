// Module 06: Bolt Torque & Preload Pure Math Engine (ISO 898-1 / ISO 3506 Metric & SAE J429 / ASTM A193 Imperial).
// Supports Coarse + Fine (UNC/UNF), Forward (Preload% -> Torque) & Reverse (Torque -> Preload%), and ±15% K-scatter band.

import { MM_PER_INCH } from '../../js/units.js?v=2.3.0';

export const N_TO_LBF = 0.2248089431;
export const NM_TO_FTLB = 0.7375621493;
export const NM_TO_INLB = 8.8507457916;
export const PSI_TO_MPA = 0.006894757293;

export const METRIC_BOLTS = [
  { id: 'M4 × 0.7 (Coarse)',    d: 4,  p: 0.7 },
  { id: 'M5 × 0.8 (Coarse)',    d: 5,  p: 0.8 },
  { id: 'M6 × 1.0 (Coarse)',    d: 6,  p: 1.0 },
  { id: 'M8 × 1.25 (Coarse)',   d: 8,  p: 1.25 },
  { id: 'M8 × 1.0 (Fine)',      d: 8,  p: 1.0 },
  { id: 'M10 × 1.5 (Coarse)',   d: 10, p: 1.5 },
  { id: 'M10 × 1.25 (Fine)',    d: 10, p: 1.25 },
  { id: 'M12 × 1.75 (Coarse)',  d: 12, p: 1.75 },
  { id: 'M12 × 1.5 (Fine)',     d: 12, p: 1.5 },
  { id: 'M12 × 1.25 (Extra Fine)', d: 12, p: 1.25 },
  { id: 'M14 × 2.0 (Coarse)',   d: 14, p: 2.0 },
  { id: 'M14 × 1.5 (Fine)',     d: 14, p: 1.5 },
  { id: 'M16 × 2.0 (Coarse)',   d: 16, p: 2.0 },
  { id: 'M16 × 1.5 (Fine)',     d: 16, p: 1.5 },
  { id: 'M20 × 2.5 (Coarse)',   d: 20, p: 2.5 },
  { id: 'M20 × 1.5 (Fine)',     d: 20, p: 1.5 },
  { id: 'M24 × 3.0 (Coarse)',   d: 24, p: 3.0 },
  { id: 'M24 × 2.0 (Fine)',     d: 24, p: 2.0 },
  { id: 'M30 × 3.5 (Coarse)',   d: 30, p: 3.5 },
];

export const INCH_BOLTS = [
  { id: '1/4-20 UNC',   d: 0.2500, tpi: 20 },
  { id: '1/4-28 UNF',   d: 0.2500, tpi: 28 },
  { id: '5/16-18 UNC',  d: 0.3125, tpi: 18 },
  { id: '5/16-24 UNF',  d: 0.3125, tpi: 24 },
  { id: '3/8-16 UNC',   d: 0.3750, tpi: 16 },
  { id: '3/8-24 UNF',   d: 0.3750, tpi: 24 },
  { id: '7/16-14 UNC',  d: 0.4375, tpi: 14 },
  { id: '7/16-20 UNF',  d: 0.4375, tpi: 20 },
  { id: '1/2-13 UNC',   d: 0.5000, tpi: 13 },
  { id: '1/2-20 UNF',   d: 0.5000, tpi: 20 },
  { id: '5/8-11 UNC',   d: 0.6250, tpi: 11 },
  { id: '5/8-18 UNF',   d: 0.6250, tpi: 18 },
  { id: '3/4-10 UNC',   d: 0.7500, tpi: 10 },
  { id: '3/4-16 UNF',   d: 0.7500, tpi: 16 },
  { id: '7/8-9 UNC',    d: 0.8750, tpi: 9 },
  { id: '1-8 UNC',      d: 1.0000, tpi: 8 },
  { id: '1-1/4-7 UNC',  d: 1.2500, tpi: 7 },
];

// Verified ISO 898-1 & ISO 3506 proof / yield / tensile stresses (MPa)
export const METRIC_CLASSES = [
  { id: '4.6',   label: 'ISO 898-1 Class 4.6 (Low Carbon)',       proof: () => 225, yield: () => 240, uts: () => 400 },
  { id: '5.8',   label: 'ISO 898-1 Class 5.8 (Low/Med Carbon)',   proof: () => 380, yield: () => 420, uts: () => 520 },
  { id: '8.8',   label: 'ISO 898-1 Class 8.8 (Q&T Steel)',        proof: (d) => (d <= 16 ? 580 : 600), yield: (d) => (d <= 16 ? 640 : 660), uts: (d) => (d <= 16 ? 800 : 830) },
  { id: '9.8',   label: 'ISO 898-1 Class 9.8 (≤ M16 Q&T)',        proof: () => 650, yield: () => 720, uts: () => 900 },
  { id: '10.9',  label: 'ISO 898-1 Class 10.9 (Alloy Q&T)',       proof: () => 830, yield: () => 940, uts: () => 1040 },
  { id: '12.9',  label: 'ISO 898-1 Class 12.9 (Socket Cap Q&T)',  proof: () => 970, yield: () => 1100, uts: () => 1220 },
  { id: 'A2-70', label: 'ISO 3506 A2-70 (304 Stainless)',         proof: () => 405, yield: () => 450, uts: () => 700 },
  { id: 'A4-80', label: 'ISO 3506 A4-80 (316 High-Strength SS)',  proof: () => 540, yield: () => 600, uts: () => 800 },
];

// Verified SAE J429 & ASTM A193 / F593 proof / yield / tensile stresses (psi)
export const SAE_GRADES = [
  { id: 'G2',   label: 'SAE J429 Grade 2 (Low Carbon)',          proofPsi: (d) => (d <= 0.75 ? 55000 : 33000), yieldPsi: (d) => (d <= 0.75 ? 57000 : 36000), utsPsi: (d) => (d <= 0.75 ? 74000 : 60000) },
  { id: 'G5',   label: 'SAE J429 Grade 5 (Medium Q&T)',          proofPsi: (d) => (d <= 1.00 ? 85000 : 74000), yieldPsi: (d) => (d <= 1.00 ? 92000 : 81000), utsPsi: (d) => (d <= 1.00 ? 120000 : 105000) },
  { id: 'G8',   label: 'SAE J429 Grade 8 (Alloy Q&T)',           proofPsi: () => 120000, yieldPsi: () => 130000, utsPsi: () => 150000 },
  { id: 'B7',   label: 'ASTM A193 Grade B7 (Cr-Mo ≤ 2.5")',      proofPsi: () => 90000,  yieldPsi: () => 105000, utsPsi: () => 125000 },
  { id: 'F593', label: 'ASTM F593 316 Stainless (CW ≤ 5/8")',    proofPsi: () => 58500,  yieldPsi: () => 65000,  utsPsi: () => 100000 },
];

export const K_PRESETS = [
  { k: 0.20, label: '0.20 — Dry / Plain Steel (as-received)' },
  { k: 0.18, label: '0.18 — Zinc Plated (dry)' },
  { k: 0.15, label: '0.15 — Lightly Oiled / Machine Oil' },
  { k: 0.12, label: '0.12 — Anti-Seize / MoS₂ Lubricated' },
  { k: 0.10, label: '0.10 — PTFE / Wax Coated' },
  { k: 0.22, label: '0.22 — Stainless Steel (dry, galling risk)' },
];

export function computeBoltTorque({
  system = 'metric',
  mode = 'forward',      // 'forward' (preloadPct -> torque) | 'reverse' (appliedTorque -> preload)
  d,
  pitchOrTpi,
  gradeId,
  kFactor = 0.20,
  preloadPct = 75,
  appliedTorque = NaN,
  torqueUnit = 'nm',     // 'nm' | 'ftlb' | 'inlb'
  kScatterPct = 15,
}) {
  if (!(d > 0) || !(pitchOrTpi > 0) || !(kFactor > 0)) {
    return { error: 'Enter positive diameter, pitch/TPI, and nut factor K.' };
  }

  let dMm, dIn, areaMm2, areaIn2, proofMpa, yieldMpa, utsMpa, gradeLabel;

  if (system === 'metric') {
    dMm = d;
    dIn = d / MM_PER_INCH;
    const P = pitchOrTpi;
    areaMm2 = (Math.PI / 4) * ((dMm - 0.9382 * P) ** 2);
    areaIn2 = areaMm2 / (MM_PER_INCH * MM_PER_INCH);
    const cls = METRIC_CLASSES.find(c => c.id === gradeId) || METRIC_CLASSES[2];
    proofMpa = cls.proof(dMm);
    yieldMpa = cls.yield(dMm);
    utsMpa = cls.uts(dMm);
    gradeLabel = cls.label;
  } else {
    dIn = d;
    dMm = d * MM_PER_INCH;
    const tpi = pitchOrTpi;
    areaIn2 = (Math.PI / 4) * ((dIn - 0.9743 / tpi) ** 2);
    areaMm2 = areaIn2 * MM_PER_INCH * MM_PER_INCH;
    const gr = SAE_GRADES.find(g => g.id === gradeId) || SAE_GRADES[1];
    proofMpa = gr.proofPsi(dIn) * PSI_TO_MPA;
    yieldMpa = gr.yieldPsi(dIn) * PSI_TO_MPA;
    utsMpa = gr.utsPsi(dIn) * PSI_TO_MPA;
    gradeLabel = gr.label;
  }

  if (!(areaMm2 > 0)) return { error: 'Pitch is too large for the specified nominal diameter.' };

  const proofLoadN = proofMpa * areaMm2;
  const yieldLoadN = yieldMpa * areaMm2;
  const dMeters = dMm / 1000;

  let preloadN, torqueNm, actualPreloadPct;
  if (mode === 'reverse') {
    if (!(appliedTorque > 0)) return { error: 'Enter a positive applied wrench torque.' };
    torqueNm = torqueUnit === 'ftlb'
      ? appliedTorque / NM_TO_FTLB
      : torqueUnit === 'inlb'
        ? appliedTorque / NM_TO_INLB
        : appliedTorque;
    preloadN = torqueNm / (kFactor * dMeters);
    actualPreloadPct = (preloadN / proofLoadN) * 100;
  } else {
    if (!(preloadPct > 0 && preloadPct <= 110)) return { error: 'Enter target preload % between 1 and 110.' };
    actualPreloadPct = preloadPct;
    preloadN = proofLoadN * (preloadPct / 100);
    torqueNm = kFactor * preloadN * dMeters;
  }

  const preloadPctYield = (preloadN / yieldLoadN) * 100;
  const tensileStressMpa = preloadN / areaMm2;
  const torqueFtLb = torqueNm * NM_TO_FTLB;
  const torqueInLb = torqueNm * NM_TO_INLB;

  // ±K scatter band: at fixed wrench torque T, F_min = T / (K_hi * d), F_max = T / (K_lo * d)
  const sc = Math.max(0, Math.min(40, Number(kScatterPct) || 15)) / 100;
  const kLo = Math.max(0.05, kFactor * (1 - sc));
  const kHi = kFactor * (1 + sc);
  const preloadMinN = torqueNm / (kHi * dMeters);
  const preloadMaxN = torqueNm / (kLo * dMeters);
  const maxPctYieldAtLowK = (preloadMaxN / yieldLoadN) * 100;

  const status = actualPreloadPct <= 78 && preloadPctYield <= 85
    ? 'pass'
    : actualPreloadPct <= 95 && preloadPctYield < 100
      ? 'warn'
      : 'fail';

  return {
    system, mode, gradeLabel, dMm, dIn, pitchOrTpi, kFactor,
    preloadPct: actualPreloadPct,
    areaMm2, areaIn2, proofMpa, yieldMpa, utsMpa,
    proofLoadN, proofLoadKn: proofLoadN / 1000, proofLoadLbf: proofLoadN * N_TO_LBF,
    preloadN, preloadKn: preloadN / 1000, preloadLbf: preloadN * N_TO_LBF,
    preloadMinKn: preloadMinN / 1000, preloadMaxKn: preloadMaxN / 1000,
    preloadMinLbf: preloadMinN * N_TO_LBF, preloadMaxLbf: preloadMaxN * N_TO_LBF,
    kScatterPct: sc * 100, kLo, kHi, maxPctYieldAtLowK,
    preloadPctYield, tensileStressMpa, tensileStressKsi: tensileStressMpa * 0.14503773773,
    torqueNm, torqueFtLb, torqueInLb, status,
  };
}
