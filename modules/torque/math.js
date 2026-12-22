// Module 06: Bolt Torque & Preload Pure Math Engine (ISO 898-1 Metric & SAE J429 Imperial).
// Exact tensile stress area A_s, exact size-break proof stresses, and T = K * F * d.

import { MM_PER_INCH } from '../../js/units.js?v=2.0.0';

export const N_TO_LBF = 0.2248089431;
export const NM_TO_FTLB = 0.7375621493;
export const NM_TO_INLB = 8.8507457916;
export const PSI_TO_MPA = 0.006894757293;

export const METRIC_BOLTS = [
  { id: 'M4',  d: 4,  p: 0.7 },
  { id: 'M5',  d: 5,  p: 0.8 },
  { id: 'M6',  d: 6,  p: 1.0 },
  { id: 'M8',  d: 8,  p: 1.25 },
  { id: 'M10', d: 10, p: 1.5 },
  { id: 'M12', d: 12, p: 1.75 },
  { id: 'M14', d: 14, p: 2.0 },
  { id: 'M16', d: 16, p: 2.0 },
  { id: 'M20', d: 20, p: 2.5 },
  { id: 'M24', d: 24, p: 3.0 },
  { id: 'M30', d: 30, p: 3.5 },
];

export const INCH_BOLTS = [
  { id: '1/4-20 UNC',  d: 0.2500, tpi: 20 },
  { id: '5/16-18 UNC', d: 0.3125, tpi: 18 },
  { id: '3/8-16 UNC',  d: 0.3750, tpi: 16 },
  { id: '7/16-14 UNC', d: 0.4375, tpi: 14 },
  { id: '1/2-13 UNC',  d: 0.5000, tpi: 13 },
  { id: '5/8-11 UNC',  d: 0.6250, tpi: 11 },
  { id: '3/4-10 UNC',  d: 0.7500, tpi: 10 },
  { id: '7/8-9 UNC',   d: 0.8750, tpi: 9 },
  { id: '1-8 UNC',     d: 1.0000, tpi: 8 },
  { id: '1-1/4-7 UNC', d: 1.2500, tpi: 7 },
];

// Two-source verified ISO 898-1 & ISO 3506 proof / yield stresses (MPa) with exact diameter breaks
export const METRIC_CLASSES = [
  { id: '4.6',   label: 'ISO 898-1 Class 4.6 (Low Carbon)',       proof: () => 225, yield: () => 240, uts: () => 400 },
  { id: '8.8',   label: 'ISO 898-1 Class 8.8 (Q&T Steel)',        proof: (d) => (d <= 16 ? 580 : 600), yield: (d) => (d <= 16 ? 640 : 660), uts: (d) => (d <= 16 ? 800 : 830) },
  { id: '10.9',  label: 'ISO 898-1 Class 10.9 (Alloy Q&T)',       proof: () => 830, yield: () => 940, uts: () => 1040 },
  { id: '12.9',  label: 'ISO 898-1 Class 12.9 (Socket Cap Q&T)',  proof: () => 970, yield: () => 1100, uts: () => 1220 },
  { id: 'A2-70', label: 'ISO 3506 A2-70 (304 Stainless)',         proof: () => 405, yield: () => 450, uts: () => 700 },
];

// Two-source verified SAE J429 proof / yield stresses (psi) with exact diameter breaks
export const SAE_GRADES = [
  { id: 'G2', label: 'SAE J429 Grade 2 (Low Carbon)', proofPsi: (d) => (d <= 0.75 ? 55000 : 33000), yieldPsi: (d) => (d <= 0.75 ? 57000 : 36000), utsPsi: (d) => (d <= 0.75 ? 74000 : 60000) },
  { id: 'G5', label: 'SAE J429 Grade 5 (Medium Q&T)', proofPsi: (d) => (d <= 1.00 ? 85000 : 74000), yieldPsi: (d) => (d <= 1.00 ? 92000 : 81000), utsPsi: (d) => (d <= 1.00 ? 120000 : 105000) },
  { id: 'G8', label: 'SAE J429 Grade 8 (Alloy Q&T)',  proofPsi: () => 120000, yieldPsi: () => 130000, utsPsi: () => 150000 },
];

export const K_PRESETS = [
  { k: 0.20, label: '0.20 — Dry / Plain Steel (non-plated)' },
  { k: 0.18, label: '0.18 — Zinc Plated (dry)' },
  { k: 0.15, label: '0.15 — Lightly Oiled / Machine Oil' },
  { k: 0.12, label: '0.12 — Anti-Seize / MoS₂ Lubricated' },
  { k: 0.22, label: '0.22 — Stainless Steel (dry, galling risk)' },
];

export function computeBoltTorque({ system = 'metric', d, pitchOrTpi, gradeId, kFactor = 0.20, preloadPct = 75 }) {
  if (!(d > 0) || !(pitchOrTpi > 0) || !(kFactor > 0) || !(preloadPct > 0 && preloadPct <= 100)) {
    return { error: 'Enter positive diameter, pitch/TPI, nut factor K, and preload % (1–100).' };
  }

  let dMm, dIn, areaMm2, areaIn2, proofMpa, yieldMpa, utsMpa, gradeLabel;

  if (system === 'metric') {
    dMm = d;
    dIn = d / MM_PER_INCH;
    const P = pitchOrTpi;
    // ISO 898-1 exact tensile stress area: A_s = (pi/4) * (d - 0.9382 * P)^2
    areaMm2 = (Math.PI / 4) * ((dMm - 0.9382 * P) ** 2);
    areaIn2 = areaMm2 / (MM_PER_INCH * MM_PER_INCH);
    const cls = METRIC_CLASSES.find(c => c.id === gradeId) || METRIC_CLASSES[1];
    proofMpa = cls.proof(dMm);
    yieldMpa = cls.yield(dMm);
    utsMpa = cls.uts(dMm);
    gradeLabel = cls.label;
  } else {
    dIn = d;
    dMm = d * MM_PER_INCH;
    const tpi = pitchOrTpi;
    // ASME B1.1 exact tensile stress area: A_t = (pi/4) * (D - 0.9743 / n)^2
    areaIn2 = (Math.PI / 4) * ((dIn - 0.9743 / tpi) ** 2);
    areaMm2 = areaIn2 * MM_PER_INCH * MM_PER_INCH;
    const gr = SAE_GRADES.find(g => g.id === gradeId) || SAE_GRADES[1];
    proofMpa = gr.proofPsi(dIn) * PSI_TO_MPA;
    yieldMpa = gr.yieldPsi(dIn) * PSI_TO_MPA;
    utsMpa = gr.utsPsi(dIn) * PSI_TO_MPA;
    gradeLabel = gr.label;
  }

  if (!(areaMm2 > 0)) return { error: 'Pitch is too large for the specified nominal diameter.' };

  const proofLoadN = proofMpa * areaMm2; // MPa * mm^2 = N
  const yieldLoadN = yieldMpa * areaMm2;
  const preloadN = proofLoadN * (preloadPct / 100);
  const preloadPctYield = (preloadN / yieldLoadN) * 100;
  const tensileStressMpa = preloadN / areaMm2;

  // T = K * F * d (N * m)
  const torqueNm = kFactor * preloadN * (dMm / 1000);
  const torqueFtLb = torqueNm * NM_TO_FTLB;
  const torqueInLb = torqueNm * NM_TO_INLB;

  const status = preloadPct <= 75 ? 'pass' : preloadPct <= 90 ? 'warn' : 'fail';

  return {
    system, gradeLabel, dMm, dIn, pitchOrTpi, kFactor, preloadPct,
    areaMm2, areaIn2, proofMpa, yieldMpa, utsMpa,
    proofLoadN, proofLoadKn: proofLoadN / 1000, proofLoadLbf: proofLoadN * N_TO_LBF,
    preloadN, preloadKn: preloadN / 1000, preloadLbf: preloadN * N_TO_LBF,
    preloadPctYield, tensileStressMpa, tensileStressKsi: tensileStressMpa * 0.14503773773,
    torqueNm, torqueFtLb, torqueInLb, status,
  };
}
