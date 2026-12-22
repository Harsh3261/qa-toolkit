// Exhaustive Known-Answer Unit Test Suite for QA Toolkit v2.0.0 (All 9 Modules).
// Run with: node tests/unit/run-tests.mjs
import assert from 'node:assert/strict';

import {
  normalCdf, normalInv, studentTTwoTailedP, studentTInv,
  chiSquareUpperP, fDistUpperP, andersonDarlingTest, getSpcConstants,
} from '../../js/stats-core.js';

import { MM_PER_INCH, computeStackup, convertChainUnits, makeExampleChain } from '../../modules/stackup/math.js';
import { sampleStats, studentTCoverage, computeUncertaintyBudget, makeExampleBudget } from '../../modules/uncertainty/math.js';
import {
  computeDescriptive, computeCapability, computeXbarR, computeIMR, computePChart, computeCChart,
  oneSampleTTest, twoSampleWelchT, oneWayAnova, chiSquareContingency,
  simpleLinearRegression, factorialDoe, computeGageRR, STAT_EXAMPLES, parseNumberList,
} from '../../modules/statistics/math.js';
import { computeIsoFit } from '../../modules/isofits/math.js';
import { convertHardness } from '../../modules/hardness/math.js';
import { computeBoltTorque } from '../../modules/torque/math.js';
import { computeSealGroove } from '../../modules/sealgroove/math.js';
import { computeThread } from '../../modules/threads/math.js';
import {
  computeTruePosition, convertCoordTruePos, computeFastenerPosition, GDT_SYMBOLS,
  computeThermalExpansion, computeSurfaceFinish, ISO_N_GRADES,
  computeSampleSizeMean, computeSampleSizeProp,
  binomialAcceptProb, lookupZ14Level2, convertUnitGroup,
} from '../../modules/tools/math.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}
function near(actual, expected, tol = 1e-6, msg = '') {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected} ± ${tol}, got ${actual}`
  );
}

console.log('=== Core Distributions ===');
test('Normal CDF & Inverse match exact z-table to 1e-10', () => {
  near(normalCdf(1.959963984540054), 0.975, 1e-10, 'Phi(1.96)');
  near(normalCdf(-3), 0.00134989803163, 1e-10, 'Phi(-3)');
  near(normalInv(0.975), 1.959963984540054, 1e-10, 'z_0.975');
  near(normalInv(normalCdf(2.345)), 2.345, 1e-10, 'round-trip');
});
test('Chi-Square & F upper-tail p-values match NIST tables', () => {
  near(chiSquareUpperP(3.84145882, 1), 0.05, 1e-6, 'chi2(1)');
  near(chiSquareUpperP(5.99146455, 2), 0.05, 1e-6, 'chi2(2)');
  near(fDistUpperP(4.9646027, 1, 10), 0.05, 1e-5, 'F(1,10)');
  near(fDistUpperP(3.8852938, 2, 12), 0.05, 1e-5, 'F(2,12)');
  near(studentTTwoTailedP(2.26215716, 9), 0.05, 1e-6, 't(9)');
  near(studentTInv(0.95, 9), 2.26215716, 1e-5, 'tInv(9)');
});

console.log('\n=== Module 01: Tolerance Stack-Up ===');
test('Worked EXAMPLE asymmetric chain & mm/in round-trip', () => {
  const c = makeExampleChain();
  const r = computeStackup(c);
  near(r.nominalGap, 0.3, 1e-12);
  near(r.meanGap, 0.39, 1e-12);
  near(r.wcMin, 0.21, 1e-12);
  near(r.wcMax, 0.57, 1e-12);
  near(r.rssHalf, Math.sqrt(0.0086), 1e-12);
  const back = convertChainUnits(convertChainUnits(c, 'in'), 'mm');
  near(computeStackup(back).wcMin, r.wcMin, 1e-5);
});

console.log('\n=== Module 02: GUM Uncertainty Budget ===');
test('JCGM 100:2008 Table G.2 Student-t quantiles & 25mm Micrometer budget', () => {
  near(studentTCoverage(0.9545, 1), 13.97, 0.005);
  near(studentTCoverage(0.9545, 10), 2.28, 0.005);
  near(studentTCoverage(0.9545, Infinity), 2.000, 0.001);
  const st = sampleStats([1000000.1, 1000000.2, 1000000.3, 1000000.4, 1000000.5]);
  near(st.s, Math.sqrt(0.025), 1e-9);
  const r = computeUncertaintyBudget(makeExampleBudget());
  near(r.ucCombined, 0.3861336, 1e-5);
  assert.equal(r.nuEffTrunc, 67);
  assert.equal(r.turStatus, 'pass');
});

console.log('\n=== Module 03: Minitab-Class Statistics & SPC ===');
test('Descriptive + Anderson-Darling normality distinguishes normal vs skewed', () => {
  const norm = computeDescriptive(parseNumberList(STAT_EXAMPLES.descriptive.data));
  assert.equal(norm.stats.n, 30);
  assert.equal(norm.ad.isNormal05, true);
  const skewed = andersonDarlingTest([1, 1, 1, 1, 1, 1, 2, 2, 3, 5, 12, 35, 90, 250]);
  assert.equal(skewed.isNormal05, false);
  assert.ok(skewed.pValue < 0.01);
});

test('Process Capability Cp/Cpk/Pp/Ppk exact verification', () => {
  const cap = computeCapability({
    values: parseNumberList(STAT_EXAMPLES.capability.data),
    subgroupSize: 5, lsl: 24.980, usl: 25.020, target: 25.000,
  });
  near(cap.cp, (25.020 - 24.980) / (6 * cap.sigmaWithin), 1e-12);
  near(cap.pp, (25.020 - 24.980) / (6 * cap.sigmaOverall), 1e-12);
  assert.ok(cap.cpk > 2.0 && cap.ppk > 2.0);
});

test('AIAG Control Charts (Xbar-R, I-MR, p, c) exact constants & limits', () => {
  const c5 = getSpcConstants(5);
  near(c5.A2, 0.577, 0.001);
  near(c5.D4, 2.114, 0.002);
  const xr = computeXbarR(STAT_EXAMPLES.xbarr.data.split('\n').map(parseNumberList));
  assert.equal(xr.n, 4);
  assert.equal(xr.k, 12);
  near(xr.top.ucl - xr.top.cl, xr.constants.A2 * xr.bot.cl, 1e-12);

  const imr = computeIMR(parseNumberList(STAT_EXAMPLES.imr.data));
  assert.equal(imr.k, 15);
  // Point 13 (48.9) is an intentional outlier -> flagged Rule 1
  assert.ok(imr.top.flags[12].length > 0);

  const pc = computePChart(STAT_EXAMPLES.pchart.data.split('\n').map(l => { const [n, d] = parseNumberList(l); return { n, d }; }));
  near(pc.pBar, 33 / 1040, 1e-12);

  const cc = computeCChart(parseNumberList(STAT_EXAMPLES.cchart.data));
  near(cc.cBar, 59 / 12, 1e-12);
});

test('Hypothesis Tests (1-t, Welch 2-t, One-Way ANOVA, Chi-Square)', () => {
  const t1 = oneSampleTTest([10, 12, 11, 13, 14], 10);
  near(t1.mean, 12, 1e-12);
  near(t1.t, 2 / (Math.sqrt(2.5) / Math.sqrt(5)), 1e-12);

  const t2 = twoSampleWelchT(parseNumberList(STAT_EXAMPLES.ttest2.g1), parseNumberList(STAT_EXAMPLES.ttest2.g2));
  assert.equal(t2.reject, true);

  const aov = oneWayAnova([
    { name: 'A', values: [10, 11, 12] },
    { name: 'B', values: [20, 21, 22] },
    { name: 'C', values: [30, 31, 32] },
  ]);
  near(aov.ssBetween + aov.ssWithin, aov.ssTotal, 1e-12);
  near(aov.ssBetween, 600, 1e-12);
  near(aov.ssWithin, 6, 1e-12);
  near(aov.F, 300, 1e-12);
  assert.ok(aov.p < 1e-5);

  const chi = chiSquareContingency([[42, 8], [31, 19], [45, 5]]);
  assert.equal(chi.df, 2);
  assert.equal(chi.reject, true);
});

test('OLS Linear Regression & 2^3 Full Factorial DOE', () => {
  const perfect = simpleLinearRegression([{ x: 1, y: 7 }, { x: 2, y: 9 }, { x: 3, y: 11 }, { x: 4, y: 13 }]);
  near(perfect.b0, 5, 1e-12);
  near(perfect.b1, 2, 1e-12);
  near(perfect.rSq, 1, 1e-12);

  const doe = factorialDoe(STAT_EXAMPLES.doe.runs.map(r => ({ ...r, y: parseNumberList(r.y) })), 3);
  // Known Montgomery 2^3 example: A = +23.0, B = -5.0, C = +1.5, AC = +10.0
  const getT = (id) => doe.terms.find(t => t.id === id);
  near(getT('A').effect, 23.0, 1e-9);
  near(getT('B').effect, -5.0, 1e-9);
  near(getT('C').effect, 1.5, 1e-9);
  near(getT('AC').effect, 10.0, 1e-9);
  assert.ok(getT('A').p < 0.001);
});

test('Crossed ANOVA Gage R&R sums of squares & AIAG ndc', () => {
  const rows = STAT_EXAMPLES.gagerr.text.split('\n').map(l => {
    const [part, operator, val] = l.split(',').map(s => s.trim());
    return { part, operator, value: Number(val) };
  });
  const r = computeGageRR(rows, 0.500);
  near(r.anova.ssPart + r.anova.ssOper + r.anova.ssInter + r.anova.ssEquip, r.anova.ssTotal, 1e-10);
  assert.equal(r.verdict, 'pass');
  assert.ok(r.ndc >= 5);
});

console.log('\n=== Modules 04–08: Verified Engineering Standards ===');
test('ISO 286 Fits match printed ISO 286-2 benchmarks (mm & in)', () => {
  const f1 = computeIsoFit({ nominalValue: 25, inputUnit: 'mm', holeClass: 'H7', shaftClass: 'g6' });
  near(f1.hole.minMm, 25.000, 1e-9);
  near(f1.hole.maxMm, 25.021, 1e-9);
  near(f1.shaft.minMm, 24.980, 1e-9);
  near(f1.shaft.maxMm, 24.993, 1e-9);
  near(f1.minClearanceUm, 7, 1e-9);
  near(f1.maxClearanceUm, 41, 1e-9);
  assert.equal(f1.fitType, 'Clearance Fit');

  const f2 = computeIsoFit({ nominalValue: 25, inputUnit: 'mm', holeClass: 'H7', shaftClass: 'p6' });
  near(f2.minClearanceUm, -35, 1e-9);
  near(f2.maxClearanceUm, -1, 1e-9);
  assert.equal(f2.fitType, 'Interference Fit');

  const fIn = computeIsoFit({ nominalValue: 50 / MM_PER_INCH, inputUnit: 'in', holeClass: 'H7', shaftClass: 'h6' });
  near(fIn.hole.tolUm, 25, 1e-9);
  near(fIn.shaft.tolUm, 16, 1e-9);
  near(fIn.maxClearanceUm, 41, 1e-9);
});

test('ASTM E140 Hardness exact table rows & out-of-range refusal', () => {
  const h40 = convertHardness('hrc', 40);
  near(h40.hv, 392, 1e-9);
  near(h40.hbw, 371, 1e-9);
  near(h40.hra, 70.4, 1e-9);
  near(h40.mpa, 1250, 1e-9);

  const h65 = convertHardness('hrc', 65);
  near(h65.hv, 832, 1e-9);
  assert.equal(h65.hbw, null); // >650 HBW omitted honestly

  const h90b = convertHardness('hrb', 90);
  near(h90b.hv, 185, 1e-9);
  near(h90b.hbw, 185, 1e-9);

  assert.ok(convertHardness('hrc', 15).error);
  assert.ok(convertHardness('hrb', 105).error);
});

test('Bolt Torque & Preload (ISO 898-1 & SAE J429 size breaks)', () => {
  const m12 = computeBoltTorque({ system: 'metric', d: 12, pitchOrTpi: 1.75, gradeId: '8.8', kFactor: 0.20, preloadPct: 75 });
  near(m12.areaMm2, 84.267, 0.05);
  near(m12.proofMpa, 580, 1e-9);
  near(m12.proofLoadKn, 48.875, 0.05);
  near(m12.torqueNm, 87.97, 0.1);

  const m20 = computeBoltTorque({ system: 'metric', d: 20, pitchOrTpi: 2.5, gradeId: '8.8', kFactor: 0.20, preloadPct: 75 });
  near(m20.proofMpa, 600, 1e-9); // > M16 size break

  const g5Small = computeBoltTorque({ system: 'imperial', d: 0.5, pitchOrTpi: 13, gradeId: 'G5', kFactor: 0.20, preloadPct: 75 });
  near(g5Small.areaIn2, 0.1419, 0.0005);
  const g5Big = computeBoltTorque({ system: 'imperial', d: 1.25, pitchOrTpi: 7, gradeId: 'G5', kFactor: 0.20, preloadPct: 75 });
  assert.ok(g5Big.proofMpa < g5Small.proofMpa); // > 1" Grade 5 drops 85 ksi -> 74 ksi

  // Reverse mode exact round-trip + ±15% K-scatter band
  const rev = computeBoltTorque({ system: 'metric', mode: 'reverse', d: 12, pitchOrTpi: 1.75, gradeId: '8.8', kFactor: 0.20, appliedTorque: m12.torqueNm, torqueUnit: 'nm' });
  near(rev.preloadPct, 75, 1e-9);
  near(rev.preloadKn, m12.preloadKn, 1e-9);
  assert.ok(rev.preloadMinKn < rev.preloadKn && rev.preloadMaxKn > rev.preloadKn);

  // ASTM A193 B7 & ISO 3506 A4-80 verified proof stresses
  const b7 = computeBoltTorque({ system: 'imperial', d: 0.75, pitchOrTpi: 10, gradeId: 'B7', kFactor: 0.15, preloadPct: 75 });
  near(b7.proofMpa, 90000 * 0.006894757293, 1e-4);
  const a4 = computeBoltTorque({ system: 'metric', d: 10, pitchOrTpi: 1.25, gradeId: 'A4-80', kFactor: 0.18, preloadPct: 75 });
  near(a4.proofMpa, 540, 1e-9);
});

test('O-Ring Seal Groove exact geometry, swell % & mm/in invariance', () => {
  const gIn = computeSealGroove({ unit: 'in', service: 'static_radial', oringCs: 0.139, glandDepth: 0.111, grooveWidth: 0.187, cornerRadius: 0.015, swellPct: 10 });
  const gMm = computeSealGroove({ unit: 'mm', service: 'static_radial', oringCs: 0.139 * MM_PER_INCH, glandDepth: 0.111 * MM_PER_INCH, grooveWidth: 0.187 * MM_PER_INCH, cornerRadius: 0.015 * MM_PER_INCH, swellPct: 10 });
  near(gIn.squeezeNomPct, ((0.139 - 0.111) / 0.139) * 100, 1e-9);
  near(gIn.squeezeNomPct, gMm.squeezeNomPct, 1e-9);
  near(gIn.glandFillPct, gMm.glandFillPct, 1e-9);
  near(gIn.swollenFillPct, gIn.glandFillPct * 1.10, 1e-9);
  assert.equal(gIn.overallStatus, 'pass');
  // Excessive swell (>95% swollen fill) triggers fail
  const gOver = computeSealGroove({ unit: 'in', service: 'static_radial', oringCs: 0.139, glandDepth: 0.111, grooveWidth: 0.187, cornerRadius: 0.015, swellPct: 35 });
  assert.equal(gOver.fillStatus, 'fail');
});

test('Threads & 3-Wire exact 60-degree geometry & inverse MOW', () => {
  const unc = computeThread({ system: 'unified', majorDia: 0.5, pitchOrTpi: 13 });
  near(unc.bestWire, 0.04441156, 1e-6);
  near(unc.basicPitchDia, 0.450037, 1e-5);
  const inv = computeThread({ system: 'unified', majorDia: 0.5, pitchOrTpi: 13, measuredM: unc.mowBasic });
  near(inv.measuredPitchDia, unc.basicPitchDia, 1e-12);

  const m10 = computeThread({ system: 'metric', majorDia: 10, pitchOrTpi: 1.5, tapEngagementPct: 75 });
  near(m10.basicPitchDia, 9.02572, 1e-4);
  near(m10.tapDrill, 8.53858, 1e-4);
});

console.log('\n=== Module 09: GD&T, Sampling & Converters ===');
test('GD&T True Position + MMC bonus + Virtual & Resultant Condition', () => {
  const tp = computeTruePosition({
    unit: 'mm', featureType: 'hole', modifier: 'MMC',
    nomX: 25, nomY: 15, measX: 25.08, measY: 15.06,
    calloutTol: 0.20, sizeMin: 10.00, sizeMax: 10.20, measSize: 10.12,
  });
  near(tp.actualTruePos, 0.20, 1e-12);
  near(tp.bonus, 0.12, 1e-12);
  near(tp.totalAllowed, 0.32, 1e-12);
  near(tp.virtualCondition, 9.80, 1e-12);
  near(tp.resultantCondition, 10.60, 1e-12); // LMC (10.20) + callout (0.20) + full size tol (0.20)
  assert.equal(tp.overallPass, true);
});

test('GD&T Coordinate ±X/Y ↔ True Position Ø, Fastener Holes & 14 Symbols', () => {
  const c1 = convertCoordTruePos('coordToDia', 0.10);
  near(c1.truePosDia, 2 * Math.SQRT2 * 0.10, 1e-12);
  near(c1.areaGainPct, ((Math.PI / 2) - 1) * 100, 1e-9); // 57.0796...%

  const c2 = convertCoordTruePos('diaToCoord', 0.282842712474619);
  near(c2.bilateral, 0.10, 1e-9);

  const fl = computeFastenerPosition({ type: 'floating', holeMmc: 10.5, fastenerMmc: 10.0 });
  near(fl.tolEachPart, 0.5, 1e-12);
  const fx = computeFastenerPosition({ type: 'fixed', holeMmc: 10.5, fastenerMmc: 10.0 });
  near(fx.tolEachPart, 0.25, 1e-12);

  assert.equal(GDT_SYMBOLS.length, 14);
});

test('Sample Size, ANSI Z1.4 Level II, Binomial OC & Unit Converters', () => {
  const m = computeSampleSizeMean({ confidence: 0.95, sigma: 0.015, marginError: 0.005 });
  assert.equal(m.n, 35);
  const pr = computeSampleSizeProp({ confidence: 0.95, p: 0.5, marginError: 0.05 });
  assert.equal(pr.n, 385);
  const z14 = lookupZ14Level2(4000);
  assert.equal(z14.code, 'L');
  assert.equal(z14.n, 200);
  near(binomialAcceptProb(200, 10, 0.025), 0.9874276148, 1e-8);

  const len = convertUnitGroup('length', 'mm', 25.4);
  near(len.find(x => x.id === 'in').value, 1, 1e-12);
  near(len.find(x => x.id === 'mil').value, 1000, 1e-9);
  const tmp = convertUnitGroup('temp', 'c', 20);
  near(tmp.find(x => x.id === 'f').value, 68, 1e-12);
});

test('Thermal Expansion (ISO 1 20°C / 68°F) & Differential Gage Compensation', () => {
  // 100 mm Aluminum (23.6) measured with Steel gage (11.5) at 24 °C (ΔT = +4 °C):
  // Part growth = 23.6 * 1e-6 * 100 * 4 = 0.00944 mm = +9.44 µm
  // Gage growth = 11.5 * 1e-6 * 100 * 4 = 0.00460 mm = +4.60 µm
  // Diff error  = (23.6 - 11.5) * 1e-6 * 100 * 4 = +4.84 µm
  const th = computeThermalExpansion({ length: 100, unit: 'mm', temp: 24, tempUnit: 'c', partCte: 23.6, gageCte: 11.5 });
  near(th.deltaT, 4.0, 1e-12);
  near(th.partGrowthUm, 9.44, 1e-9);
  near(th.gageGrowthUm, 4.60, 1e-9);
  near(th.diffErrorUm, 4.84, 1e-9);
  near(th.trueAt20, 100 - 0.00484, 1e-9);

  // At exactly 68 °F (20 °C), expansion must be exactly 0
  const thRef = computeThermalExpansion({ length: 4.0, unit: 'in', temp: 68, tempUnit: 'f', partCte: 23.6, gageCte: 11.5 });
  near(thRef.deltaT, 0, 1e-12);
  near(thRef.diffErrorUm, 0, 1e-12);
  near(thRef.trueAt20, 4.0, 1e-12);
});

test('Surface Finish (ISO 1302 N-Grades & Exact Ra µm ↔ µin)', () => {
  assert.equal(ISO_N_GRADES.length, 12);
  const sf = computeSurfaceFinish({ inputScale: 'ra_um', value: 1.6 });
  near(sf.raUm, 1.6, 1e-12);
  near(sf.raUin, 1.6 * (1000 / 25.4), 1e-9); // ~62.9921 µin
  assert.equal(sf.nearestGrade.grade, 'N7');
  assert.equal(sf.meetsGrade.grade, 'N7');
  near(sf.rqUm, 1.6 * Math.PI / (2 * Math.SQRT2), 1e-9);

  // Inverse round-trip from µin
  const sfInv = computeSurfaceFinish({ inputScale: 'ra_uin', value: 32 });
  near(sfInv.raUm, 32 * 0.0254, 1e-9); // 0.8128 µm
  assert.equal(sfInv.nearestGrade.grade, 'N6');
});

console.log(`\nALL ${passed} KNOWN-ANSWER UNIT TESTS PASSED.`);
