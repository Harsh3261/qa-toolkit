// Module 03: Minitab-Class SPC & Statistics Pure Math Engine.
// Covers: Descriptive + Anderson-Darling Normality, Capability (Cp/Cpk/Pp/Ppk/Cpm),
// Control Charts (Xbar-R, I-MR, p, c), Hypothesis Tests (1-t, Welch 2-t, One-Way ANOVA, Chi-Square),
// Simple Linear Regression, 2^2 / 2^3 Full Factorial DOE, and Crossed ANOVA Gage R&R.
// Full IEEE-754 float64 precision, zero DOM dependencies.

import {
  normalCdf,
  studentTTwoTailedP,
  studentTInv,
  chiSquareUpperP,
  fDistUpperP,
  descriptiveStats,
  andersonDarlingTest,
  getSpcConstants,
  parseNumberList,
} from '../../js/stats-core.js?v=2.3.0';

export { parseNumberList };

// ---------- 1. DESCRIPTIVE & NORMALITY ----------
export function computeDescriptive(values) {
  const stats = descriptiveStats(values);
  if (!stats) return null;
  const ad = stats.n >= 3 && stats.sd > 0 ? andersonDarlingTest(values) : null;
  // Freedman-Diaconis / Sturges histogram bins
  const k = Math.max(5, Math.min(20, Math.ceil(Math.log2(stats.n) + 1)));
  const span = stats.range > 0 ? stats.range : 1;
  const width = span / k;
  const bins = Array.from({ length: k }, (_, i) => ({
    lo: stats.min + i * width,
    hi: stats.min + (i + 1) * width,
    mid: stats.min + (i + 0.5) * width,
    count: 0,
  }));
  for (const v of stats.sorted) {
    let idx = Math.floor((v - stats.min) / width);
    if (idx >= k) idx = k - 1;
    if (idx < 0) idx = 0;
    bins[idx].count++;
  }
  return { stats, ad, bins, binWidth: width };
}

// ---------- 2. PROCESS CAPABILITY (Cp, Cpk, Pp, Ppk, Cpm) ----------
export function computeCapability({ values, subgroupSize = 1, lsl = NaN, usl = NaN, target = NaN }) {
  const st = descriptiveStats(values);
  if (!st || st.n < 2) return null;

  const subN = Math.max(1, Math.min(10, Math.round(subgroupSize) || 1));
  let sigmaWithin = NaN;
  let withinMethod = '';
  let numSubgroups = 0;

  if (subN === 1) {
    // Individuals: MR-bar / d2(2)
    let sumMR = 0;
    for (let i = 1; i < values.length; i++) sumMR += Math.abs(values[i] - values[i - 1]);
    const mrBar = sumMR / (values.length - 1);
    sigmaWithin = mrBar / getSpcConstants(2).d2;
    withinMethod = 'MR̄ / d₂(2) (Individuals)';
    numSubgroups = values.length;
  } else {
    // Rational subgroups: R-bar / d2(n)
    const c = getSpcConstants(subN);
    const fullGroups = Math.floor(values.length / subN);
    if (fullGroups < 1) return null;
    let sumR = 0;
    for (let g = 0; g < fullGroups; g++) {
      let lo = Infinity, hi = -Infinity;
      for (let j = 0; j < subN; j++) {
        const v = values[g * subN + j];
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      sumR += (hi - lo);
    }
    const rBar = sumR / fullGroups;
    sigmaWithin = rBar / c.d2;
    withinMethod = `R̄ / d₂(${subN}) (${fullGroups} subgroups of ${subN})`;
    numSubgroups = fullGroups;
  }

  const sigmaOverall = st.sd;
  const hasLsl = Number.isFinite(lsl);
  const hasUsl = Number.isFinite(usl);
  const hasBoth = hasLsl && hasUsl && usl > lsl;
  const tgt = Number.isFinite(target) ? target : (hasBoth ? 0.5 * (lsl + usl) : NaN);

  const calcIndices = (sig) => {
    if (!(sig > 0)) return { cp: NaN, cpl: NaN, cpu: NaN, cpk: NaN, ppmBelow: NaN, ppmAbove: NaN, ppmTotal: NaN };
    const cp = hasBoth ? (usl - lsl) / (6 * sig) : NaN;
    const cpl = hasLsl ? (st.mean - lsl) / (3 * sig) : NaN;
    const cpu = hasUsl ? (usl - st.mean) / (3 * sig) : NaN;
    const cpk = hasBoth ? Math.min(cpl, cpu) : (hasLsl ? cpl : (hasUsl ? cpu : NaN));
    const ppmBelow = hasLsl ? normalCdf((lsl - st.mean) / sig) * 1e6 : 0;
    const ppmAbove = hasUsl ? (1 - normalCdf((usl - st.mean) / sig)) * 1e6 : 0;
    return { cp, cpl, cpu, cpk, ppmBelow, ppmAbove, ppmTotal: ppmBelow + ppmAbove };
  };

  const within = calcIndices(sigmaWithin);
  const overall = calcIndices(sigmaOverall);

  // Taguchi Cpm
  let cpm = NaN;
  if (hasBoth && Number.isFinite(tgt)) {
    const tau = Math.sqrt(sigmaOverall * sigmaOverall + (st.mean - tgt) ** 2);
    if (tau > 0) cpm = (usl - lsl) / (6 * tau);
  }

  // Observed out-of-spec PPM
  let obsBelow = 0, obsAbove = 0;
  for (const v of values) {
    if (hasLsl && v < lsl) obsBelow++;
    if (hasUsl && v > usl) obsAbove++;
  }
  const obsPpm = ((obsBelow + obsAbove) / values.length) * 1e6;

  return {
    stats: st,
    subgroupSize: subN,
    numSubgroups,
    withinMethod,
    lsl: hasLsl ? lsl : null,
    usl: hasUsl ? usl : null,
    target: Number.isFinite(tgt) ? tgt : null,
    sigmaWithin,
    sigmaOverall,
    cp: within.cp, cpl: within.cpl, cpu: within.cpu, cpk: within.cpk,
    pp: overall.cp, ppl: overall.cpl, ppu: overall.cpu, ppk: overall.cpk,
    cpm,
    expWithinPpm: within.ppmTotal,
    expOverallPpm: overall.ppmTotal,
    obsPpm,
    obsOutCount: obsBelow + obsAbove,
    sigmaLevelWithin: Number.isFinite(within.cpk) ? within.cpk * 3 : NaN,
  };
}

// ---------- 3. CONTROL CHARTS (Xbar-R, I-MR, p, c) ----------
function flagWesternElectric(points, cl, ucl, lcl) {
  const flags = points.map(() => []);
  let runAbove = 0, runBelow = 0;
  for (let i = 0; i < points.length; i++) {
    const v = points[i];
    const u = Array.isArray(ucl) ? ucl[i] : ucl;
    const l = Array.isArray(lcl) ? lcl[i] : lcl;
    if (v > u || v < l) flags[i].push('Rule 1: Beyond 3σ');
    if (v > cl) { runAbove++; runBelow = 0; }
    else if (v < cl) { runBelow++; runAbove = 0; }
    else { runAbove = 0; runBelow = 0; }
    if (runAbove >= 9) flags[i].push('Rule 2: 9+ above CL');
    if (runBelow >= 9) flags[i].push('Rule 2: 9+ below CL');
  }
  return flags;
}

export function computeXbarR(subgroups) {
  const valid = subgroups.filter(g => Array.isArray(g) && g.length >= 2);
  if (valid.length < 2) return null;
  const n = valid[0].length;
  const c = getSpcConstants(n);
  if (!c || !valid.every(g => g.length === n)) return null;

  const xbars = [];
  const ranges = [];
  for (const g of valid) {
    let s = 0, lo = Infinity, hi = -Infinity;
    for (const v of g) { s += v; if (v < lo) lo = v; if (v > hi) hi = v; }
    xbars.push(s / n);
    ranges.push(hi - lo);
  }
  const xDoubleBar = xbars.reduce((a, b) => a + b, 0) / xbars.length;
  const rBar = ranges.reduce((a, b) => a + b, 0) / ranges.length;
  const xUcl = xDoubleBar + c.A2 * rBar;
  const xLcl = xDoubleBar - c.A2 * rBar;
  const rUcl = c.D4 * rBar;
  const rLcl = c.D3 * rBar;
  const sigmaHat = rBar / c.d2;

  const xFlags = flagWesternElectric(xbars, xDoubleBar, xUcl, xLcl);
  const rFlags = flagWesternElectric(ranges, rBar, rUcl, rLcl);

  return {
    type: 'xbarr', n, k: valid.length, constants: c, sigmaHat,
    top: { title: 'X̄ Chart (Subgroup Means)', values: xbars, cl: xDoubleBar, ucl: xUcl, lcl: xLcl, flags: xFlags },
    bot: { title: 'R Chart (Subgroup Ranges)', values: ranges, cl: rBar, ucl: rUcl, lcl: rLcl, flags: rFlags },
  };
}

export function computeIMR(values) {
  const vals = values.filter(Number.isFinite);
  if (vals.length < 3) return null;
  const c = getSpcConstants(2);
  const mrs = [];
  for (let i = 1; i < vals.length; i++) mrs.push(Math.abs(vals[i] - vals[i - 1]));
  const xBar = vals.reduce((a, b) => a + b, 0) / vals.length;
  const mrBar = mrs.reduce((a, b) => a + b, 0) / mrs.length;
  const xUcl = xBar + c.E2 * mrBar;
  const xLcl = xBar - c.E2 * mrBar;
  const mrUcl = c.D4 * mrBar;
  const mrLcl = 0;
  const sigmaHat = mrBar / c.d2;

  return {
    type: 'imr', n: 1, k: vals.length, constants: c, sigmaHat,
    top: { title: 'Individuals (I) Chart', values: vals, cl: xBar, ucl: xUcl, lcl: xLcl, flags: flagWesternElectric(vals, xBar, xUcl, xLcl) },
    bot: { title: 'Moving Range (MR) Chart', values: mrs, cl: mrBar, ucl: mrUcl, lcl: mrLcl, flags: flagWesternElectric(mrs, mrBar, mrUcl, mrLcl) },
  };
}

export function computePChart(pairs) {
  // pairs: [{ n, d }]
  const valid = pairs.filter(p => p.n > 0 && p.d >= 0 && p.d <= p.n);
  if (valid.length < 2) return null;
  const sumN = valid.reduce((a, b) => a + b.n, 0);
  const sumD = valid.reduce((a, b) => a + b.d, 0);
  const pBar = sumD / sumN;
  const ps = valid.map(p => p.d / p.n);
  const ucls = valid.map(p => Math.min(1, pBar + 3 * Math.sqrt((pBar * (1 - pBar)) / p.n)));
  const lcls = valid.map(p => Math.max(0, pBar - 3 * Math.sqrt((pBar * (1 - pBar)) / p.n)));
  return {
    type: 'p', k: valid.length, pBar, sumN, sumD,
    top: { title: 'p-Chart (Proportion Defective)', values: ps, cl: pBar, ucl: ucls, lcl: lcls, flags: flagWesternElectric(ps, pBar, ucls, lcls) },
  };
}

export function computeCChart(counts) {
  const vals = counts.filter(v => Number.isFinite(v) && v >= 0);
  if (vals.length < 2) return null;
  const cBar = vals.reduce((a, b) => a + b, 0) / vals.length;
  const ucl = cBar + 3 * Math.sqrt(cBar);
  const lcl = Math.max(0, cBar - 3 * Math.sqrt(cBar));
  return {
    type: 'c', k: vals.length, cBar,
    top: { title: 'c-Chart (Defects per Unit)', values: vals, cl: cBar, ucl, lcl, flags: flagWesternElectric(vals, cBar, ucl, lcl) },
  };
}

// ---------- 4. HYPOTHESIS TESTS ----------
export function oneSampleTTest(values, mu0 = 0, alpha = 0.05) {
  const st = descriptiveStats(values);
  if (!st || st.n < 2 || !(st.sd > 0)) return null;
  const df = st.n - 1;
  const t = (st.mean - mu0) / st.seMean;
  const p = studentTTwoTailedP(t, df);
  const tCrit = studentTInv(1 - alpha, df);
  return {
    n: st.n, mean: st.mean, sd: st.sd, se: st.seMean, mu0, diff: st.mean - mu0,
    t, df, p, alpha, reject: p < alpha,
    ciLo: st.mean - tCrit * st.seMean,
    ciHi: st.mean + tCrit * st.seMean,
  };
}

export function twoSampleWelchT(vals1, vals2, alpha = 0.05) {
  const s1 = descriptiveStats(vals1);
  const s2 = descriptiveStats(vals2);
  if (!s1 || !s2 || s1.n < 2 || s2.n < 2) return null;
  const v1 = s1.variance / s1.n;
  const v2 = s2.variance / s2.n;
  const se = Math.sqrt(v1 + v2);
  if (!(se > 0)) return null;
  const diff = s1.mean - s2.mean;
  const t = diff / se;
  const df = ((v1 + v2) ** 2) / ((v1 * v1) / (s1.n - 1) + (v2 * v2) / (s2.n - 1));
  const p = studentTTwoTailedP(t, df);
  const tCrit = studentTInv(1 - alpha, df);
  return {
    s1, s2, diff, se, t, df, p, alpha, reject: p < alpha,
    ciLo: diff - tCrit * se,
    ciHi: diff + tCrit * se,
  };
}

export function oneWayAnova(groups, alpha = 0.05) {
  const valid = groups.map((g, i) => ({ name: g.name || `Group ${i + 1}`, st: descriptiveStats(g.values) }))
    .filter(g => g.st && g.st.n >= 2);
  if (valid.length < 2) return null;
  const k = valid.length;
  const N = valid.reduce((a, g) => a + g.st.n, 0);
  const grandMean = valid.reduce((a, g) => a + g.st.sum, 0) / N;

  let ssBetween = 0;
  let ssWithin = 0;
  for (const g of valid) {
    ssBetween += g.st.n * ((g.st.mean - grandMean) ** 2);
    ssWithin += g.st.variance * (g.st.n - 1);
  }
  const ssTotal = ssBetween + ssWithin;
  const dfBetween = k - 1;
  const dfWithin = N - k;
  const msBetween = ssBetween / dfBetween;
  const msWithin = ssWithin / dfWithin;
  const F = msWithin > 0 ? msBetween / msWithin : Infinity;
  const p = msWithin > 0 ? fDistUpperP(F, dfBetween, dfWithin) : 0;
  const rSq = ssTotal > 0 ? ssBetween / ssTotal : 0;

  return {
    k, N, grandMean, groups: valid,
    ssBetween, ssWithin, ssTotal,
    dfBetween, dfWithin, dfTotal: N - 1,
    msBetween, msWithin, F, p, rSq, alpha, reject: p < alpha,
  };
}

export function chiSquareContingency(matrix, alpha = 0.05) {
  const R = matrix.length;
  if (R < 2) return null;
  const C = matrix[0].length;
  if (C < 2 || !matrix.every(r => r.length === C)) return null;
  const rowSums = matrix.map(r => r.reduce((a, b) => a + b, 0));
  const colSums = Array.from({ length: C }, (_, j) => matrix.reduce((a, r) => a + r[j], 0));
  const N = rowSums.reduce((a, b) => a + b, 0);
  if (!(N > 0)) return null;

  let chi2 = 0;
  const expected = [];
  let minExpected = Infinity;
  for (let i = 0; i < R; i++) {
    const eRow = [];
    for (let j = 0; j < C; j++) {
      const e = (rowSums[i] * colSums[j]) / N;
      eRow.push(e);
      if (e < minExpected) minExpected = e;
      if (e > 0) chi2 += ((matrix[i][j] - e) ** 2) / e;
    }
    expected.push(eRow);
  }
  const df = (R - 1) * (C - 1);
  const p = chiSquareUpperP(chi2, df);
  const cramersV = Math.sqrt(chi2 / (N * Math.min(R - 1, C - 1)));
  return { R, C, N, rowSums, colSums, expected, minExpected, chi2, df, p, cramersV, alpha, reject: p < alpha };
}

// ---------- 5. LINEAR REGRESSION & 2^k FACTORIAL DOE ----------
export function simpleLinearRegression(pairs) {
  const valid = pairs.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
  const n = valid.length;
  if (n < 3) return null;
  const meanX = valid.reduce((a, p) => a + p.x, 0) / n;
  const meanY = valid.reduce((a, p) => a + p.y, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (const p of valid) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  if (!(sxx > 0)) return null;
  const b1 = sxy / sxx;
  const b0 = meanY - b1 * meanX;
  const r = syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  const rSq = r * r;
  const adjRSq = 1 - ((1 - rSq) * (n - 1)) / (n - 2);

  let ssRes = 0;
  const fitted = valid.map(p => {
    const yHat = b0 + b1 * p.x;
    const resid = p.y - yHat;
    ssRes += resid * resid;
    return { x: p.x, y: p.y, yHat, resid };
  });
  const ssReg = syy - ssRes;
  const dfRes = n - 2;
  const msRes = ssRes / dfRes;
  const seEst = Math.sqrt(msRes);
  const seB1 = Math.sqrt(msRes / sxx);
  const tSlope = seB1 > 0 ? b1 / seB1 : Infinity;
  const F = msRes > 0 ? ssReg / msRes : Infinity;
  const pValue = msRes > 0 ? fDistUpperP(F, 1, dfRes) : 0;

  return { n, meanX, meanY, b0, b1, r, rSq, adjRSq, seEst, seB1, tSlope, F, pValue, ssReg, ssRes, ssTot: syy, dfRes, fitted };
}

/**
 * Full Factorial 2^2 (4 runs) or 2^3 (8 runs) DOE with optional replicates per run.
 * runs: [{ A: -1|1, B: -1|1, C?: -1|1, y: number[] }]
 */
export function factorialDoe(runs, k = 3) {
  const reqRuns = k === 2 ? 4 : 8;
  if (!Array.isArray(runs) || runs.length !== reqRuns) return null;
  const cleanRuns = runs.map(r => ({
    ...r,
    ys: (Array.isArray(r.y) ? r.y : [r.y]).filter(Number.isFinite),
  }));
  if (!cleanRuns.every(r => r.ys.length >= 1)) return null;
  const reps = cleanRuns[0].ys.length;
  const balanced = cleanRuns.every(r => r.ys.length === reps);
  const N = cleanRuns.reduce((a, r) => a + r.ys.length, 0);
  const runMeans = cleanRuns.map(r => r.ys.reduce((a, b) => a + b, 0) / r.ys.length);
  const grandMean = runMeans.reduce((a, b) => a + b, 0) / reqRuns;

  const termDefs = k === 2
    ? [
      { id: 'A', sign: r => r.A },
      { id: 'B', sign: r => r.B },
      { id: 'AB', sign: r => r.A * r.B },
    ]
    : [
      { id: 'A', sign: r => r.A },
      { id: 'B', sign: r => r.B },
      { id: 'C', sign: r => r.C },
      { id: 'AB', sign: r => r.A * r.B },
      { id: 'AC', sign: r => r.A * r.C },
      { id: 'BC', sign: r => r.B * r.C },
      { id: 'ABC', sign: r => r.A * r.B * r.C },
    ];

  // Pure Error SS (when replicated)
  let ssError = 0;
  let dfError = 0;
  cleanRuns.forEach((r, idx) => {
    const m = runMeans[idx];
    for (const v of r.ys) ssError += (v - m) ** 2;
    dfError += (r.ys.length - 1);
  });
  const msError = dfError > 0 ? ssError / dfError : NaN;

  let ssModel = 0;
  const terms = termDefs.map(def => {
    let posSum = 0, negSum = 0, posCnt = 0, negCnt = 0;
    cleanRuns.forEach((r, idx) => {
      if (def.sign(r) > 0) { posSum += runMeans[idx]; posCnt++; }
      else { negSum += runMeans[idx]; negCnt++; }
    });
    const effect = (posSum / posCnt) - (negSum / negCnt);
    const coef = effect / 2;
    const ss = balanced ? (N / 4) * effect * effect : (reqRuns / 4) * effect * effect;
    ssModel += ss;
    const F = (dfError > 0 && msError > 0) ? ss / msError : NaN;
    const p = Number.isFinite(F) ? fDistUpperP(F, 1, dfError) : NaN;
    return { id: def.id, effect, coef, ss, F, p, absEffect: Math.abs(effect) };
  });

  const ssTotal = ssModel + ssError;
  terms.forEach(t => { t.pctContrib = ssTotal > 0 ? (t.ss / ssTotal) * 100 : 0; });
  const ranked = [...terms].sort((a, b) => b.absEffect - a.absEffect);

  return { k, reqRuns, reps, balanced, N, grandMean, runMeans, terms, ranked, ssModel, ssError, ssTotal, dfError, msError };
}

// ---------- 6. GAGE R&R (Crossed ANOVA, AIAG MSA 4th Ed. / Minitab) ----------
/**
 * data: array of { part: string, operator: string, value: number }
 * tolerance: USL - LSL (optional)
 */
export function computeGageRR(data, tolerance = NaN) {
  const parts = [...new Set(data.map(d => d.part))];
  const opers = [...new Set(data.map(d => d.operator))];
  const p = parts.length;
  const o = opers.length;
  if (p < 2 || o < 2) return null;

  // Group into cell[part][oper] = values[]
  const cells = new Map();
  for (const pt of parts) {
    for (const op of opers) cells.set(`${pt}\0${op}`, []);
  }
  for (const row of data) {
    if (Number.isFinite(row.value)) {
      const k = `${row.part}\0${row.operator}`;
      if (cells.has(k)) cells.get(k).push(row.value);
    }
  }
  const repCounts = [...cells.values()].map(a => a.length);
  const r = repCounts[0];
  if (r < 2 || !repCounts.every(c => c === r)) return null; // Requires balanced crossed design

  const N = p * o * r;
  const allVals = [...cells.values()].flat();
  const grandMean = allVals.reduce((a, b) => a + b, 0) / N;

  const partMeans = new Map();
  for (const pt of parts) {
    let s = 0;
    for (const op of opers) for (const v of cells.get(`${pt}\0${op}`)) s += v;
    partMeans.set(pt, s / (o * r));
  }
  const operMeans = new Map();
  for (const op of opers) {
    let s = 0;
    for (const pt of parts) for (const v of cells.get(`${pt}\0${op}`)) s += v;
    operMeans.set(op, s / (p * r));
  }

  let ssPart = 0;
  for (const pt of parts) ssPart += o * r * ((partMeans.get(pt) - grandMean) ** 2);

  let ssOper = 0;
  for (const op of opers) ssOper += p * r * ((operMeans.get(op) - grandMean) ** 2);

  let ssInter = 0;
  let ssEquip = 0;
  for (const pt of parts) {
    for (const op of opers) {
      const vals = cells.get(`${pt}\0${op}`);
      const cellMean = vals.reduce((a, b) => a + b, 0) / r;
      ssInter += r * ((cellMean - partMeans.get(pt) - operMeans.get(op) + grandMean) ** 2);
      for (const v of vals) ssEquip += (v - cellMean) ** 2;
    }
  }
  const ssTotal = ssPart + ssOper + ssInter + ssEquip;

  const dfPart = p - 1;
  const dfOper = o - 1;
  const dfInter = (p - 1) * (o - 1);
  const dfEquip = p * o * (r - 1);

  const msPart = ssPart / dfPart;
  const msOper = ssOper / dfOper;
  const msInter = ssInter / dfInter;
  const msEquip = ssEquip / dfEquip;

  const fInter = msEquip > 0 ? msInter / msEquip : Infinity;
  const pInter = msEquip > 0 ? fDistUpperP(fInter, dfInter, dfEquip) : 0;

  // AIAG MSA / Minitab convention: pool P*O interaction if pInter > 0.25
  const pooled = pInter > 0.25;
  let varRepeat, varOper, varInter, varPart, msRepeatUsed, dfRepeatUsed;
  if (pooled) {
    dfRepeatUsed = dfEquip + dfInter;
    msRepeatUsed = (ssEquip + ssInter) / dfRepeatUsed;
    varRepeat = msRepeatUsed;
    varInter = 0;
    varOper = Math.max(0, (msOper - msRepeatUsed) / (p * r));
    varPart = Math.max(0, (msPart - msRepeatUsed) / (o * r));
  } else {
    dfRepeatUsed = dfEquip;
    msRepeatUsed = msEquip;
    varRepeat = msEquip;
    varInter = Math.max(0, (msInter - msEquip) / r);
    varOper = Math.max(0, (msOper - msInter) / (p * r));
    varPart = Math.max(0, (msPart - msInter) / (o * r));
  }

  const varReprod = varOper + varInter;
  const varGRR = varRepeat + varReprod;
  const varTotal = varGRR + varPart;

  const sdRepeat = Math.sqrt(varRepeat);
  const sdOper = Math.sqrt(varOper);
  const sdInter = Math.sqrt(varInter);
  const sdReprod = Math.sqrt(varReprod);
  const sdGRR = Math.sqrt(varGRR);
  const sdPart = Math.sqrt(varPart);
  const sdTotal = Math.sqrt(varTotal);

  const pctSV = (sd) => (sdTotal > 0 ? (sd / sdTotal) * 100 : 0);
  const pctVar = (v) => (varTotal > 0 ? (v / varTotal) * 100 : 0);
  const hasTol = Number.isFinite(tolerance) && tolerance > 0;
  const pctTol = (sd) => (hasTol ? ((6 * sd) / tolerance) * 100 : null);

  const grrPctSV = pctSV(sdGRR);
  const grrPctTol = pctTol(sdGRR);
  const ndc = sdGRR > 0 ? Math.max(1, Math.floor(1.41 * (sdPart / sdGRR))) : 99;

  // AIAG verdict based on %Tol if tolerance given, else %StudyVar
  const keyMetric = hasTol ? grrPctTol : grrPctSV;
  const verdict = keyMetric < 10 ? 'pass' : keyMetric <= 30 ? 'warn' : 'fail';

  return {
    p, o, r, N, pooled, pInter, fInter,
    anova: { ssPart, ssOper, ssInter, ssEquip, ssTotal, dfPart, dfOper, dfInter, dfEquip, msPart, msOper, msInter, msEquip, msRepeatUsed, dfRepeatUsed },
    varComp: { varRepeat, varOper, varInter, varReprod, varGRR, varPart, varTotal },
    sd: { sdRepeat, sdOper, sdInter, sdReprod, sdGRR, sdPart, sdTotal },
    pctVar: { repeat: pctVar(varRepeat), oper: pctVar(varOper), inter: pctVar(varInter), reprod: pctVar(varReprod), grr: pctVar(varGRR), part: pctVar(varPart) },
    pctSV: { repeat: pctSV(sdRepeat), oper: pctSV(sdOper), inter: pctSV(sdInter), reprod: pctSV(sdReprod), grr: grrPctSV, part: pctSV(sdPart) },
    pctTol: hasTol ? { repeat: pctTol(sdRepeat), reprod: pctTol(sdReprod), grr: grrPctTol, part: pctTol(sdPart), total: pctTol(sdTotal) } : null,
    hasTol, tolerance: hasTol ? tolerance : null, ndc, verdict,
  };
}

// ---------- BUILT-IN WORKED EXAMPLES ----------
export const STAT_EXAMPLES = {
  descriptive: {
    label: 'Shaft Diameter Inspection (n=30, mm)',
    data: '25.002, 24.998, 25.005, 25.001, 24.996, 25.004, 24.999, 25.003, 25.000, 24.997, 25.006, 25.001, 24.998, 25.002, 25.000, 24.995, 25.003, 25.001, 24.999, 25.004, 25.002, 24.997, 25.001, 25.000, 25.005, 24.999, 25.002, 24.998, 25.003, 25.001',
  },
  capability: {
    label: 'CNC Bore Ø25.00 ± 0.020 mm (10 subgroups × 5)',
    lsl: '24.980', usl: '25.020', target: '25.000', subgroupSize: 5,
    data: '25.001 25.004 24.998 25.002 25.000\n24.999 25.003 25.001 24.997 25.002\n25.005 25.001 25.002 24.999 25.003\n24.998 25.000 25.004 25.001 24.999\n25.002 25.006 25.001 25.003 25.000\n24.997 25.002 25.000 25.004 24.998\n25.003 25.001 25.005 25.000 25.002\n24.999 25.002 24.998 25.001 25.003\n25.004 25.000 25.002 24.999 25.001\n25.001 25.003 24.999 25.002 25.000',
  },
  xbarr: {
    label: 'Machined Pin Length — 12 Subgroups of n=4 (mm)',
    data: '10.01, 10.03, 9.99, 10.02\n10.00, 10.02, 10.01, 9.98\n10.02, 10.04, 10.01, 10.00\n9.99, 10.01, 10.00, 10.02\n10.01, 10.00, 10.03, 9.99\n10.03, 10.02, 10.04, 10.01\n10.00, 9.98, 10.01, 10.02\n10.02, 10.01, 9.99, 10.00\n10.04, 10.05, 10.02, 10.03\n10.01, 10.00, 10.02, 9.99\n9.98, 10.01, 10.00, 10.02\n10.02, 10.03, 10.01, 10.00',
  },
  imr: {
    label: 'Batch Viscosity Readings (n=15)',
    data: '45.2, 46.1, 44.8, 45.5, 45.9, 44.6, 46.3, 45.1, 45.7, 46.0, 44.9, 45.4, 49.8, 45.2, 45.8',
  },
  pchart: {
    label: 'Incoming Lot Defectives (n, defectives per line)',
    data: '100, 3\n100, 2\n100, 4\n100, 1\n100, 5\n120, 3\n120, 4\n100, 2\n100, 6\n100, 3',
  },
  cchart: {
    label: 'Surface Blemishes per Panel (12 panels)',
    data: '4, 6, 3, 5, 7, 4, 2, 6, 5, 8, 4, 5',
  },
  ttest1: {
    mu0: '25.000',
    data: '25.004, 25.008, 25.002, 25.011, 25.005, 25.009, 25.003, 25.007, 25.006, 25.005',
  },
  ttest2: {
    g1: '25.012, 25.018, 25.015, 25.021, 25.014, 25.019, 25.016, 25.013',
    g2: '25.002, 25.006, 25.001, 25.008, 25.004, 25.005, 25.003, 25.007',
  },
  anova: {
    text: 'Spindle A: 10.12, 10.15, 10.11, 10.14, 10.13\nSpindle B: 10.22, 10.25, 10.19, 10.24, 10.21\nSpindle C: 10.15, 10.18, 10.16, 10.14, 10.17',
  },
  chisq: {
    text: '42, 8\n31, 19\n45, 5',
  },
  regression: {
    text: '100, 42.1\n120, 46.5\n140, 51.2\n160, 55.8\n180, 61.0\n200, 64.9\n220, 70.1\n240, 74.6',
  },
  doe: {
    // 2^3 Temperature (A), Pressure (B), Cure Time (C), 2 replicates each
    k: 3,
    runs: [
      { A: -1, B: -1, C: -1, y: '59, 61' },
      { A:  1, B: -1, C: -1, y: '74, 70' },
      { A: -1, B:  1, C: -1, y: '50, 58' },
      { A:  1, B:  1, C: -1, y: '69, 67' },
      { A: -1, B: -1, C:  1, y: '50, 54' },
      { A:  1, B: -1, C:  1, y: '81, 85' },
      { A: -1, B:  1, C:  1, y: '46, 44' },
      { A:  1, B:  1, C:  1, y: '79, 81' },
    ],
  },
  gagerr: {
    // Classic 5 parts x 3 operators x 2 trials (mm), tolerance = 0.500 mm
    tolerance: '0.500',
    text: [
      'P1, OpA, 10.012', 'P1, OpA, 10.015', 'P1, OpB, 10.014', 'P1, OpB, 10.011', 'P1, OpC, 10.013', 'P1, OpC, 10.016',
      'P2, OpA, 10.085', 'P2, OpA, 10.082', 'P2, OpB, 10.088', 'P2, OpB, 10.084', 'P2, OpC, 10.086', 'P2, OpC, 10.083',
      'P3, OpA, 10.152', 'P3, OpA, 10.156', 'P3, OpB, 10.154', 'P3, OpB, 10.151', 'P3, OpC, 10.155', 'P3, OpC, 10.153',
      'P4, OpA, 10.220', 'P4, OpA, 10.224', 'P4, OpB, 10.222', 'P4, OpB, 10.219', 'P4, OpC, 10.223', 'P4, OpC, 10.221',
      'P5, OpA, 10.295', 'P5, OpA, 10.291', 'P5, OpB, 10.296', 'P5, OpB, 10.293', 'P5, OpC, 10.294', 'P5, OpC, 10.292',
    ].join('\n'),
  },
};
