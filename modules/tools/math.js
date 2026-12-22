// Module 09: Complete ASME Y14.5 GD&T Suite, Tool Advisor, Sample Size / Z1.4 / Binomial OC, & Converters.
// Pure IEEE-754 float64, zero DOM dependencies.

import { normalInv, logGamma } from '../../js/stats-core.js?v=2.2.0';
import { MM_PER_INCH } from '../../js/units.js?v=2.2.0';

// ---------- 1. GD&T TRUE POSITION, MMC/LMC BONUS, VIRTUAL & RESULTANT CONDITION ----------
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

  const mmc = featureType === 'hole' ? sizeMin : sizeMax;
  const lmc = featureType === 'hole' ? sizeMax : sizeMin;
  const sizeInSpec = measSize >= sizeMin - 1e-12 && measSize <= sizeMax + 1e-12;

  let bonus = 0;
  if (modifier === 'MMC') {
    bonus = featureType === 'hole' ? Math.max(0, measSize - mmc) : Math.max(0, mmc - measSize);
  } else if (modifier === 'LMC') {
    bonus = featureType === 'hole' ? Math.max(0, lmc - measSize) : Math.max(0, measSize - lmc);
  }
  const maxBonus = Math.abs(sizeMax - sizeMin);
  if (sizeInSpec) bonus = Math.min(bonus, maxBonus);

  const totalAllowed = calloutTol + bonus;
  const posPass = actualTruePos <= totalAllowed + 1e-12;
  const overallPass = posPass && sizeInSpec;
  const margin = totalAllowed - actualTruePos;

  // Virtual Condition (worst-case mating boundary) & Resultant Condition (opposite worst-case boundary)
  let virtualCondition, resultantCondition;
  if (modifier === 'LMC') {
    virtualCondition = featureType === 'hole' ? lmc + calloutTol : lmc - calloutTol;
    resultantCondition = featureType === 'hole' ? mmc - (calloutTol + maxBonus) : mmc + (calloutTol + maxBonus);
  } else {
    virtualCondition = featureType === 'hole' ? mmc - calloutTol : mmc + calloutTol;
    const bonusForRc = modifier === 'MMC' ? maxBonus : 0;
    resultantCondition = featureType === 'hole' ? lmc + calloutTol + bonusForRc : lmc - calloutTol - bonusForRc;
  }

  return {
    unit, featureType, modifier, dx, dy, radialDev, actualTruePos,
    calloutTol, mmc, lmc, measSize, sizeMin, sizeMax, sizeInSpec,
    bonus, maxBonus, totalAllowed, posPass, overallPass, margin,
    virtualCondition, resultantCondition,
  };
}

// ---------- 1B. COORDINATE ±X/±Y <-> TRUE POSITION Ø CONVERTER ----------
export function convertCoordTruePos(mode, val) {
  if (!(val > 0)) return null;
  const SQRT2 = Math.SQRT2;
  if (mode === 'coordToDia') {
    // Square zone ±t inscribed inside circular zone Ø = 2 * sqrt(2) * t
    const dia = 2 * SQRT2 * val;
    const sqArea = (2 * val) ** 2;
    const circArea = Math.PI * ((dia / 2) ** 2);
    return { bilateral: val, truePosDia: dia, areaGainPct: ((circArea - sqArea) / sqArea) * 100 };
  }
  // Circular zone Ø -> largest inscribed square ±t = Ø / (2 * sqrt(2))
  const t = val / (2 * SQRT2);
  const sqArea = (2 * t) ** 2;
  const circArea = Math.PI * ((val / 2) ** 2);
  return { bilateral: t, truePosDia: val, areaGainPct: ((circArea - sqArea) / sqArea) * 100 };
}

// ---------- 1C. FASTENER FLOATING & FIXED HOLE POSITION (ASME Y14.5 APPENDIX B) ----------
export function computeFastenerPosition({ type = 'floating', holeMmc, fastenerMmc }) {
  if (!(holeMmc > 0) || !(fastenerMmc > 0)) return { error: 'Enter positive Hole MMC and Fastener Max OD.' };
  const clearance = holeMmc - fastenerMmc;
  if (clearance < 0) return { error: 'Hole MMC must be larger than Fastener Max OD (interference!).' };
  const tolEachPart = type === 'fixed' ? clearance / 2 : clearance;
  return { type, holeMmc, fastenerMmc, clearance, tolEachPart };
}

// ---------- 1D. ALL 14 ASME Y14.5 GEOMETRIC CHARACTERISTIC SYMBOLS ----------
export const GDT_SYMBOLS = [
  { glyph: '⏥', name: 'Flatness',         cat: 'Form',        datum: 'Never',    mod: 'None',        inspect: 'Surface plate + dial indicator / CMM plane scan' },
  { glyph: '⎯', name: 'Straightness',     cat: 'Form',        datum: 'Never',    mod: 'Ⓜ (axis)',   inspect: 'Straightedge, optical flat, or CMM line profile' },
  { glyph: '○', name: 'Circularity',      cat: 'Form',        datum: 'Never',    mod: 'None',        inspect: 'Roundness tester (Talyrond) or CMM cross-section' },
  { glyph: '⌭', name: 'Cylindricity',     cat: 'Form',        datum: 'Never',    mod: 'None',        inspect: 'Roundness + straightness helical scan / CMM' },
  { glyph: '⌒', name: 'Profile of Line',  cat: 'Profile',     datum: 'Optional', mod: 'Ⓤ unequal',  inspect: 'Optical comparator, CMM 2D cross-section' },
  { glyph: '⌓', name: 'Profile of Surface',cat: 'Profile',    datum: 'Optional', mod: 'Ⓤ unequal',  inspect: 'CMM 3D CAD surface scan or laser scanner' },
  { glyph: '⊥', name: 'Perpendicularity', cat: 'Orientation', datum: 'Required', mod: 'Ⓜ / Ⓛ (FOS)',inspect: 'CMM datum plane, square + indicator, pin gage' },
  { glyph: '∥', name: 'Parallelism',      cat: 'Orientation', datum: 'Required', mod: 'Ⓜ / Ⓛ (FOS)',inspect: 'Surface plate + height gage sweep across datum' },
  { glyph: '∠', name: 'Angularity',       cat: 'Orientation', datum: 'Required', mod: 'Ⓜ / Ⓛ (FOS)',inspect: 'Sine bar + indicator or CMM angled datum' },
  { glyph: '⌖', name: 'Position',         cat: 'Location',    datum: 'Required', mod: 'Ⓜ / Ⓛ / Ⓟ', inspect: 'CMM X/Y/Z basic coords or functional GO gage' },
  { glyph: '◎', name: 'Concentricity',    cat: 'Location',    datum: 'Required', mod: 'RFS only',    inspect: 'Removed in Y14.5-2018; prefer Runout or Position' },
  { glyph: '⌯', name: 'Symmetry',         cat: 'Location',    datum: 'Required', mod: 'RFS only',    inspect: 'Removed in Y14.5-2018; prefer Position or Profile' },
  { glyph: '↗', name: 'Circular Runout',  cat: 'Runout',      datum: 'Required', mod: 'RFS only',    inspect: 'V-block / centers + dial indicator (1 rev per slice)' },
  { glyph: '⌰', name: 'Total Runout',     cat: 'Runout',      datum: 'Required', mod: 'RFS only',    inspect: 'Rotate 360° while sweeping indicator full length' },
];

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
    question: 'Will assembly parts fit across tolerance limits?',
    answer: 'Worst-Case & RSS (3σ) gap limits with asymmetric tolerances and sensitivity ranking.',
    route: 'stackup',
    cta: 'Tolerance Stack-Up →',
  },
  {
    category: 'Metrology',
    question: 'Is lab/gage uncertainty adequate vs. part tolerance (TUR)?',
    answer: 'GUM / ISO 17025 Type A & B budget, Welch–Satterthwaite ν_eff, and ILAC-G8 guard-band.',
    route: 'uncertainty',
    cta: 'Uncertainty Budget →',
  },
  {
    category: 'GD&T',
    question: 'Check True Position, MMC bonus, ±X/Y, or Fixed/Floating holes?',
    answer: 'Complete ASME Y14.5 GD&T Suite with live Feature Control Frame and all 14 symbols.',
    actionTab: 'gdt',
    cta: 'Open GD&T Suite →',
  },
  {
    category: 'SPC & Capability',
    question: 'Is my process stable (X̄–R / I–MR) and capable (Cp / Cpk)?',
    answer: 'Control charts, Anderson-Darling normality, Cp/Cpk/Pp/Ppk, ANOVA, DOE & Gage R&R.',
    route: 'statistics',
    cta: 'SPC & Statistics →',
  },
  {
    category: 'Fits & Fasteners',
    question: 'ISO 286 limits, ASTM E140 hardness, bolt torque, O-rings, or 3-wire?',
    answer: 'Verified ISO 286, ASTM E140, ISO 898-1/SAE J429, AS568, and 60° 3-wire tools.',
    route: 'torque',
    cta: 'Bolt Torque →',
  },
];
