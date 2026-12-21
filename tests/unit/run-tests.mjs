// Known-Answer Unit Test Suite for QA Toolkit (Wave 1 + Wave 2).
// Run with: node tests/unit/run-tests.mjs
import assert from 'node:assert/strict';
import {
  MM_PER_INCH,
  computeStackup,
  convertChainUnits,
  makeExampleChain,
} from '../../modules/stackup/math.js';
import {
  sampleStats,
  studentTCoverage,
  computeUncertaintyBudget,
  makeExampleBudget,
} from '../../modules/uncertainty/math.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  PASS  ${name}`);
}
function near(actual, expected, tol = 1e-9, msg = '') {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected} ± ${tol}, got ${actual}`
  );
}

console.log('=== Wave 1: Tolerance Stack-Up Known-Answer Tests ===');

test('Worked EXAMPLE asymmetric chain matches hand-checked values', () => {
  const c = makeExampleChain();
  const r = computeStackup(c);
  near(r.nominalGap, 0.3, 1e-12, 'nominalGap');
  near(r.meanGap, 0.39, 1e-12, 'meanGap');
  near(r.meanShift, 0.09, 1e-12, 'meanShift');
  near(r.wcHalf, 0.18, 1e-12, 'wcHalf');
  near(r.wcMin, 0.21, 1e-12, 'wcMin');
  near(r.wcMax, 0.57, 1e-12, 'wcMax');
  near(r.rssHalf, Math.sqrt(0.0086), 1e-12, 'rssHalf');
  near(r.rssMin, 0.39 - Math.sqrt(0.0086), 1e-12, 'rssMin');
  near(r.rssMax, 0.39 + Math.sqrt(0.0086), 1e-12, 'rssMax');
  const sumWc = r.rows.reduce((s, x) => s + x.wcPct, 0);
  const sumRss = r.rows.reduce((s, x) => s + x.rssPct, 0);
  near(sumWc, 100, 1e-9, 'sumWcPct');
  near(sumRss, 100, 1e-9, 'sumRssPct');
  assert.equal(r.primaryDriver.name, 'B · Bearing Outer Ring Width');
  near(r.primaryDriver.rssPct, (0.06 ** 2 / 0.0086) * 100, 1e-9, 'driver rssPct');
  assert.equal(r.wcEval.status, 'fail');
  assert.equal(r.rssEval.status, 'fail'); // 0.39 + 0.0927 = 0.4827 > 0.45
  const rWide = computeStackup({ ...c, targetMax: 0.50 });
  assert.equal(rWide.wcEval.status, 'fail');
  assert.equal(rWide.rssEval.status, 'pass');
});

test('Exact mm -> in -> mm round-trip has zero drift', () => {
  const c = makeExampleChain();
  const inChain = convertChainUnits(c, 'in');
  const backMm = convertChainUnits(inChain, 'mm');
  const rOrig = computeStackup(c);
  const rIn = computeStackup(inChain);
  const rBack = computeStackup(backMm);
  near(rIn.meanGap * MM_PER_INCH, rOrig.meanGap, 1e-5, 'in*25.4 == mm');
  near(rBack.wcMin, rOrig.wcMin, 1e-5, 'round-trip wcMin');
  near(rBack.rssMax, rOrig.rssMax, 1e-5, 'round-trip rssMax');
});

console.log('\n=== Wave 2: GUM Measurement Uncertainty Known-Answer Tests ===');

test('Student-t quantiles match JCGM 100:2008 Table G.2 (95.45% and 95.0%)', () => {
  // JCGM 100:2008 Table G.2 reference values for p = 95.45%
  const gum9545 = [
    [1, 13.97],
    [2, 4.53],
    [3, 3.31],
    [4, 2.87],
    [5, 2.65],
    [10, 2.28],
    [20, 2.13],
    [30, 2.09],
    [50, 2.05],
    [100, 2.025],
    [Infinity, 2.000],
  ];
  for (const [df, ref] of gum9545) {
    near(studentTCoverage(0.9545, df), ref, 0.005, `t_95.45(df=${df})`);
  }
  // Standard 95.0% two-tailed t-table values (NIST / ISO 17025)
  const t95 = [
    [1, 12.706205],
    [2, 4.302653],
    [5, 2.570582],
    [9, 2.262157],
    [10, 2.228139],
    [20, 2.085963],
    [30, 2.042272],
    [100, 1.983972],
    [Infinity, 1.959964],
  ];
  for (const [df, ref] of t95) {
    near(studentTCoverage(0.95, df), ref, 1e-5, `t_95(df=${df})`);
  }
});

test('Two-pass sampleStats exact on large-offset readings (no catastrophic cancellation)', () => {
  const vals = [1000000.1, 1000000.2, 1000000.3, 1000000.4, 1000000.5];
  const st = sampleStats(vals);
  assert.equal(st.n, 5);
  near(st.mean, 1000000.3, 1e-9, 'mean');
  near(st.s, Math.sqrt(0.025), 1e-9, 'std dev');
});

test('Worked EXAMPLE 25 mm Micrometer GUM budget matches hand calculation', () => {
  const b = makeExampleBudget();
  const r = computeUncertaintyBudget(b);

  // Source 1: readings [1,2,0,1,2,1,0,1,2,1] -> mean=1.1, sum((x-1.1)^2)=4.9, s=sqrt(4.9/9), u=s/sqrt(10)=sqrt(4.9/90)
  const u1 = Math.sqrt(4.9 / 90);
  const u2 = 0.12 / 2;
  const u3 = 1.0 / Math.sqrt(12);
  const u4 = (0.5 / Math.sqrt(3)) * 0.2875;
  const u5 = 0.05 / Math.sqrt(3);

  near(r.rows[0].uc, u1, 1e-12, 'u1');
  near(r.rows[1].uc, u2, 1e-12, 'u2');
  near(r.rows[2].uc, u3, 1e-12, 'u3');
  near(r.rows[3].uc, u4, 1e-12, 'u4');
  near(r.rows[4].uc, u5, 1e-12, 'u5');

  const expectedVar = u1 ** 2 + u2 ** 2 + u3 ** 2 + u4 ** 2 + u5 ** 2;
  const expectedUc = Math.sqrt(expectedVar);
  near(r.ucCombined, expectedUc, 1e-12, 'u_c');

  // Welch-Satterthwaite: only u1 has finite df=9
  const expectedNu = (expectedVar ** 2) / ((u1 ** 4) / 9);
  near(r.nuEffExact, expectedNu, 1e-9, 'nu_eff');
  assert.equal(r.nuEffTrunc, Math.floor(expectedNu));

  const expectedK = studentTCoverage(0.9545, Math.floor(expectedNu));
  near(r.k, expectedK, 1e-12, 'k');
  near(r.expandedU, expectedK * expectedUc, 1e-12, 'U');

  // Variance percentages sum to 100%
  const sumPct = r.rows.reduce((s, x) => s + x.pct, 0);
  near(sumPct, 100, 1e-9, 'sumPct');
  assert.equal(r.primaryDriver.id, 'u3'); // Digital resolution dominates at ~55.9%

  // TUR = 4.0 / U > 4.0 -> PASS
  near(r.tur, 4.0 / r.expandedU, 1e-12, 'TUR');
  assert.equal(r.turStatus, 'pass');
  near(r.guardBandLimit, 4.0 - r.expandedU, 1e-12, 'guardBandLimit');
});

test('All 8 Type B distributions & custom k & Welch-Satterthwaite finite Type B df', () => {
  const b = {
    name: 'All Distributions Check',
    unit: 'mm',
    coverageMode: 't95',
    toleranceHalf: '0.5',
    sources: [
      { id: '1', name: 'Type A s/n', dist: 'typeA_sn', value: '0.06', count: '9', sensitivity: '1' },
      { id: '2', name: 'Rect', dist: 'rect', value: '0.03', sensitivity: '2', df: '∞' },
      { id: '3', name: 'Tri', dist: 'tri', value: '0.06', sensitivity: '1', df: '50' },
      { id: '4', name: 'Norm k2', dist: 'normal_k2', value: '0.04', sensitivity: '1', df: '∞' },
      { id: '5', name: 'Norm k3', dist: 'normal_k3', value: '0.09', sensitivity: '1', df: '∞' },
      { id: '6', name: 'Norm 1s', dist: 'normal_1s', value: '0.01', sensitivity: '1', df: '∞' },
      { id: '7', name: 'Norm custom k', dist: 'normal_k', value: '0.05', kDivisor: '2.5', sensitivity: '1', df: '∞' },
      { id: '8', name: 'U-shaped', dist: 'ushaped', value: '0.02', sensitivity: '1', df: '∞' },
      { id: '9', name: 'Resolution', dist: 'resolution', value: '0.01', sensitivity: '1', df: '∞' },
    ],
  };
  const r = computeUncertaintyBudget(b);
  assert.equal(r.hasInvalid, false);
  near(r.rows[0].uc, 0.06 / 3, 1e-12);
  near(r.rows[1].uc, 2 * (0.03 / Math.sqrt(3)), 1e-12);
  near(r.rows[2].uc, 0.06 / Math.sqrt(6), 1e-12);
  near(r.rows[3].uc, 0.02, 1e-12);
  near(r.rows[4].uc, 0.03, 1e-12);
  near(r.rows[5].uc, 0.01, 1e-12);
  near(r.rows[6].uc, 0.02, 1e-12);
  near(r.rows[7].uc, 0.02 / Math.sqrt(2), 1e-12);
  near(r.rows[8].uc, 0.01 / Math.sqrt(12), 1e-12);
  near(r.rows.reduce((s, x) => s + x.pct, 0), 100, 1e-9);
});

console.log(`\nALL ${passed} KNOWN-ANSWER UNIT TESTS PASSED.`);
