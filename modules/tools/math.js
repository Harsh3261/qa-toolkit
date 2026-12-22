// Module 09: QA Tool Advisor, GD&T True Position (ASME Y14.5), Sample Size / Binomial OC, & Engineering Converters.
// Pure IEEE-754 float64, zero DOM dependencies.

import { normalInv, logGamma } from '../../js/stats-core.js?v=2.0.0';
import { MM_PER_INCH } from '../../js/units.js?v=2.0.0';

// ---------- 1. GD&T TRUE POSITION & MMC/LMC BONUS (ASME Y14.5) ----------
export function computeTruePosition({
  unit = 'mm',
  featureType = 'hole', // 'hole' (internal) or 'pin' (external)
  modifier = 'MMC',     // 'RFS', 'MMC', 'LMC'
  nomX = 0, nomY = 0,
  measX = 0, measY = 0,
  calloutTol = 0.20,
  sizeMin = 10.00,
  sizeMax = 10.20,
  measSize = 10.10,
}) {
  if (!(calloutTol >= 0) || !(sizeMax >= sizeMin)) {
    return { error: 'Enter non-negative position tolerance and valid feature size limits (Max ≥ Min).' };
  }
  const dx = measX - nomX;
  const dy = measY - nomY;
  const radialDev = Math.hypot(dx, dy);
  const actualTruePos = 2 * radialDev;

  // MMC & LMC definitions per ASME Y14.5
  const mmc = featureType === 'hole' ? sizeMin : sizeMax;
  const lmc = featureType === 'hole' ? sizeMax : sizeMin;

  // Size conformance
  const sizeInSpec = measSize >= sizeMin - 1e-12 && measSize <= sizeMax + 1e-12;

  let bonus = 0;
  if (modifier === 'MMC') {
    bonus = featureType === 'hole' ? Math.max(0, measSize - mmc) : Math.max(0, mmc - measSize);
  } else if (modifier === 'LMC') {
    bonus = featureType === 'hole' ? Math.max(0, lmc - measSize) : Math.max(0, measSize - lmc);
  }
  // Cap bonus at max size range if feature is in-spec
  const maxBonus = Math.abs(sizeMax - sizeMin);
  if (sizeInSpec) bonus = Math.min(bonus, maxBonus);

  const totalAllowed = calloutTol + bonus;
  const posPass = actualTruePos <= totalAllowed + 1e-12;
  const overallPass = posPass && sizeInSpec;
  const margin = totalAllowed - actualTruePos;

  // Virtual Condition (at MMC)
  const virtualCondition = featureType === 'hole' ? mmc - calloutTol : mmc + calloutTol;

  return {
    unit, featureType, modifier, dx, dy, radialDev, actualTruePos,
    calloutTol, mmc, lmc, measSize, sizeMin, sizeMax, sizeInSpec,
    bonus, totalAllowed, posPass, overallPass, margin, virtualCondition,
  };
}

// ---------- 2. SAMPLE SIZE & EXACT BINOMIAL OC CURVE ----------
export function computeSampleSizeMean({ confidence = 0.95, sigma, marginError }) {
  if (!(sigma > 0) || !(marginError > 0) || !(confidence > 0 && confidence < 1)) return null;
  const z = normalInv(0.5 + confidence / 2);
  const nExact = ((z * sigma) / marginError) ** 2;
  return { z, nExact, n: Math.ceil(nExact) };
}

export function computeSampleSizeProp({ confidence = 0.95, p = 0.5, marginError }) {
  if (!(p > 0 && p < 1) || !(marginError > 0) || !(confidence > 0 && confidence < 1)) return null;
  const z = normalInv(0.5 + confidence / 2);
  const nExact = (z * z * p * (1 - p)) / (marginError * marginError);
  return { z, nExact, n: Math.ceil(nExact) };
}

// Exact binomial CDF P(X <= Ac | n, p) using logGamma to avoid factorial overflow
export function binomialAcceptProb(n, ac, p) {
  if (p <= 0) return 1;
  if (p >= 1) return ac >= n ? 1 : 0;
  let sum = 0;
  const logN = logGamma(n + 1);
  for (let k = 0; k <= Math.min(n, ac); k++) {
    const logC = logN - logGamma(k + 1) - logGamma(n - k + 1);
    sum += Math.exp(logC + k * Math.log(p) + (n - k) * Math.log(1 - p));
  }
  return Math.max(0, Math.min(1, sum));
}

// Verified ANSI/ASQ Z1.4 / ISO 2859-1 Table I (General Inspection Level II) -> Code Letter & Normal Sample Size
export const Z14_LEVEL2 = [
  { min: 2,      max: 8,        code: 'A', n: 2 },
  { min: 9,      max: 15,       code: 'B', n: 3 },
  { min: 16,     max: 25,       code: 'C', n: 5 },
  { min: 26,     max: 50,       code: 'D', n: 8 },
  { min: 51,     max: 90,       code: 'E', n: 13 },
  { min: 91,     max: 150,      code: 'F', n: 20 },
  { min: 151,    max: 280,      code: 'G', n: 32 },
  { min: 281,    max: 500,      code: 'H', n: 50 },
  { min: 501,    max: 1200,     code: 'J', n: 80 },
  { min: 1201,   max: 3200,     code: 'K', n: 125 },
  { min: 3201,   max: 10000,    code: 'L', n: 200 },
  { min: 10001,  max: 35000,    code: 'M', n: 315 },
  { min: 35001,  max: 150000,   code: 'N', n: 500 },
  { min: 150001, max: 500000,   code: 'P', n: 800 },
  { min: 500001, max: Infinity, code: 'Q', n: 1250 },
];

export function lookupZ14Level2(lotSize) {
  const N = Math.floor(lotSize);
  if (!(N >= 2)) return null;
  return Z14_LEVEL2.find(r => N >= r.min && N <= r.max) || null;
}

// ---------- 3. QUICK METROLOGY & ENGINEERING UNIT CONVERTERS ----------
export const CONVERTER_GROUPS = {
  length: {
    label: 'Length / Dimension',
    base: 'mm',
    units: [
      { id: 'mm',   label: 'mm (Millimetres)',     toBase: v => v,              fromBase: v => v },
      { id: 'in',   label: 'in (Inches)',          toBase: v => v * MM_PER_INCH, fromBase: v => v / MM_PER_INCH },
      { id: 'um',   label: 'µm (Micrometres)',     toBase: v => v / 1000,       fromBase: v => v * 1000 },
      { id: 'mil',  label: 'mil / thou (0.001")',  toBase: v => v * 0.0254,     fromBase: v => v / 0.0254 },
      { id: 'uin',  label: 'µin (Microinches)',    toBase: v => v * 0.0000254,  fromBase: v => v / 0.0000254 },
    ],
  },
  roughness: {
    label: 'Surface Finish (Ra / RMS)',
    base: 'ra_um',
    units: [
      { id: 'ra_um',  label: 'Ra (µm)',          toBase: v => v,              fromBase: v => v },
      { id: 'ra_uin', label: 'Ra (µin)',         toBase: v => v * 0.0254,     fromBase: v => v / 0.0254 },
      { id: 'rms_uin',label: 'RMS / Rq (µin ≈ 1.11·Ra)', toBase: v => (v / 1.11) * 0.0254, fromBase: v => (v / 0.0254) * 1.11 },
    ],
  },
  torque: {
    label: 'Torque',
    base: 'nm',
    units: [
      { id: 'nm',   label: 'N·m',   toBase: v => v,                fromBase: v => v },
      { id: 'ftlb', label: 'ft·lb', toBase: v => v / 0.7375621493, fromBase: v => v * 0.7375621493 },
      { id: 'inlb', label: 'in·lb', toBase: v => v / 8.8507457916, fromBase: v => v * 8.8507457916 },
    ],
  },
  stress: {
    label: 'Stress / Pressure',
    base: 'mpa',
    units: [
      { id: 'mpa', label: 'MPa (N/mm²)', toBase: v => v,                 fromBase: v => v },
      { id: 'ksi', label: 'ksi',         toBase: v => v * 6.894757293,   fromBase: v => v / 6.894757293 },
      { id: 'psi', label: 'psi',         toBase: v => v * 0.006894757293,fromBase: v => v / 0.006894757293 },
      { id: 'bar', label: 'bar',         toBase: v => v * 0.1,           fromBase: v => v * 10 },
    ],
  },
  force: {
    label: 'Force',
    base: 'n',
    units: [
      { id: 'n',   label: 'N (Newtons)',     toBase: v => v,              fromBase: v => v },
      { id: 'kn',  label: 'kN',              toBase: v => v * 1000,       fromBase: v => v / 1000 },
      { id: 'lbf', label: 'lbf (Pound-force)',toBase: v => v * 4.448221615,fromBase: v => v / 4.448221615 },
      { id: 'kgf', label: 'kgf',             toBase: v => v * 9.80665,    fromBase: v => v / 9.80665 },
    ],
  },
  temp: {
    label: 'Temperature (Metrology 20 °C = 68 °F)',
    base: 'c',
    units: [
      { id: 'c', label: '°C (Celsius)',    toBase: v => v,                  fromBase: v => v },
      { id: 'f', label: '°F (Fahrenheit)', toBase: v => (v - 32) * (5 / 9), fromBase: v => v * (9 / 5) + 32 },
      { id: 'k', label: 'K (Kelvin)',      toBase: v => v - 273.15,         fromBase: v => v + 273.15 },
    ],
  },
};

export function convertUnitGroup(groupId, fromId, value) {
  const g = CONVERTER_GROUPS[groupId];
  if (!g || !Number.isFinite(value)) return null;
  const fromU = g.units.find(u => u.id === fromId) || g.units[0];
  const baseVal = fromU.toBase(value);
  return g.units.map(u => ({ id: u.id, label: u.label, value: u.fromBase(baseVal) }));
}

// ---------- 4. QA TOOL ADVISOR MATRIX ----------
export const TOOL_ADVISOR_ITEMS = [
  {
    category: 'Dimensional',
    question: 'Will my assembly parts fit across tolerance limits?',
    answer: 'Use Tolerance Stack-Up for Worst-Case (100% guarantee) and RSS (3σ statistical) gap limits, plus sensitivity ranking to see which part tolerance to tighten.',
    route: 'stackup',
    cta: 'Open Tolerance Stack-Up →',
  },
  {
    category: 'Metrology',
    question: 'How big is my lab/gage uncertainty vs. part tolerance (TUR)?',
    answer: 'Use Uncertainty Budget (GUM / ISO 17025) to combine Type A repeatability with Type B resolution, cert, and thermal sources using Welch–Satterthwaite ν_eff.',
    route: 'uncertainty',
    cta: 'Open Uncertainty Budget →',
  },
  {
    category: 'GD&T',
    question: 'Does a CMM X/Y hole location pass True Position with MMC bonus?',
    answer: 'Use the GD&T True Position tab right here to calculate 2·√(ΔX²+ΔY²), MMC/LMC bonus tolerance, and Virtual Condition in mm or inches.',
    actionTab: 'gdt',
    cta: 'Open GD&T True Position →',
  },
  {
    category: 'SPC',
    question: 'Is my production process stable & capable (Cp/Cpk/Pp/Ppk)?',
    answer: 'Check stability FIRST with Control Charts (X̄–R for subgroups n=2..10, I–MR for single parts, p/c for defects), verify Normality (Anderson-Darling), then evaluate Cp/Cpk.',
    route: 'statistics',
    cta: 'Open SPC & Statistics Suite →',
  },
  {
    category: 'MSA',
    question: 'Can I trust my gage and operators before running capability?',
    answer: 'Run a Crossed ANOVA Gage R&R study (target %GRR < 10% and ndc ≥ 5 per AIAG MSA 4th Ed.) inside the Statistics Suite.',
    route: 'statistics',
    cta: 'Open Gage R&R Study →',
  },
  {
    category: 'Hypothesis',
    question: 'Did Machine A vs. Machine B (or 3+ spindles) really change the mean?',
    answer: 'Use 2-Sample Welch t-Test for 2 groups, One-Way ANOVA for 3+ groups, or Chi-Square for pass/fail defect count tables.',
    route: 'statistics',
    cta: 'Open Hypothesis & ANOVA →',
  },
  {
    category: 'Design',
    question: 'What hole/shaft limits should I specify for a sliding or press fit?',
    answer: 'Use ISO 286 Fits (e.g. H7/g6 sliding, H7/k6 transition, H7/p6 press fit) with verified ISO 286-1/2 deviations in mm and inches.',
    route: 'isofits',
    cta: 'Open ISO 286 Fits →',
  },
  {
    category: 'Materials & Fasteners',
    question: 'Need ASTM E140 steel hardness, bolt torque, O-ring gland, or 3-wire pitch dia?',
    answer: 'All four engineering calculators live in the sidebar with verified standard equations and instant mm ↔ inch switching.',
    route: 'torque',
    cta: 'Open Bolt Torque →',
  },
];
