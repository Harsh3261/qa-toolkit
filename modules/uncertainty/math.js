// Pure JCGM 100:2008 (GUM) & ISO/IEC 17025 Measurement Uncertainty Math Engine.
// Zero DOM dependencies. Full IEEE-754 float64 precision; no intermediate rounding.

export const DISTRIBUTIONS = [
  { id: 'typeA_raw',   type: 'A', label: 'Type A — Raw Readings (s / √n)',       inputLabel: 'Readings (comma/space)', divisorText: '√n' },
  { id: 'typeA_sn',    type: 'A', label: 'Type A — Std Dev & Count (s / √n)',    inputLabel: 'Sample std dev s',       divisorText: '√n' },
  { id: 'rect',        type: 'B', label: 'Type B — Rectangular ±a (a / √3)',     inputLabel: 'Half-width a (±)',       divisorText: '√3' },
  { id: 'tri',         type: 'B', label: 'Type B — Triangular ±a (a / √6)',      inputLabel: 'Half-width a (±)',       divisorText: '√6' },
  { id: 'normal_k2',   type: 'B', label: 'Type B — Normal Cert k=2 (U / 2)',     inputLabel: 'Expanded cert U (k=2)',  divisorText: '2' },
  { id: 'normal_k3',   type: 'B', label: 'Type B — Normal Cert k=3 (U / 3)',     inputLabel: 'Expanded cert U (k=3)',  divisorText: '3' },
  { id: 'normal_1s',   type: 'B', label: 'Type B — Normal 1σ (direct u)',        inputLabel: 'Standard uncertainty u', divisorText: '1' },
  { id: 'normal_k',    type: 'B', label: 'Type B — Normal Custom k (U / k)',     inputLabel: 'Expanded cert U',        divisorText: 'k' },
  { id: 'ushaped',     type: 'B', label: 'Type B — U-Shaped / Arcsine (a / √2)', inputLabel: 'Half-width a (±)',       divisorText: '√2' },
  { id: 'resolution',  type: 'B', label: 'Type B — Digital Resolution (d / √12)', inputLabel: 'Least count d',          divisorText: '√12' },
];

export const COVERAGE_MODES = [
  { id: 'k2',      label: 'Fixed k = 2 (~95.45% Normal)' },
  { id: 't9545',   label: 'Student-t 95.45% (GUM Table G.2, ν_eff)' },
  { id: 't95',     label: 'Student-t 95.0% (ISO 17025, ν_eff)' },
  { id: 't99',     label: 'Student-t 99.0% (ν_eff)' },
  { id: 'k3',      label: 'Fixed k = 3 (~99.73% Normal)' },
];

export function parseNum(v) {
  if (v === '' || v === null || v === undefined) return NaN;
  const n = Number(String(v).trim());
  return Number.isFinite(n) ? n : NaN;
}

export function parseReadings(text) {
  if (!text) return [];
  return String(text)
    .split(/[\s,;\n\r\t]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter(Number.isFinite);
}

/**
 * Exact two-pass sample mean & sample standard deviation (N-1 denominator).
 */
export function sampleStats(values) {
  const n = values.length;
  if (n === 0) return { n: 0, mean: NaN, s: NaN };
  let sum = 0;
  for (let i = 0; i < n; i++) sum += values[i];
  const mean = sum / n;
  if (n < 2) return { n, mean, s: NaN };
  let ssq = 0;
  let comp = 0;
  for (let i = 0; i < n; i++) {
    const d = values[i] - mean;
    ssq += d * d;
    comp += d;
  }
  const variance = Math.max(0, (ssq - (comp * comp) / n) / (n - 1));
  return { n, mean, s: Math.sqrt(variance) };
}

// --- High-precision Special Functions for Student's t quantile (GUM Table G.2) ---

function logGamma(z) {
  // Lanczos approximation (g=7, 9 coefficients) — accurate to ~1e-15 for Re(z) > 0.5
  const p = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const zm1 = z - 1;
  let x = p[0];
  for (let i = 1; i < p.length; i++) x += p[i] / (zm1 + i);
  const t = zm1 + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm1 + 0.5) * Math.log(t) - t + Math.log(x);
}

function betacf(a, b, x) {
  const MAXIT = 300;
  const EPS = 3e-14;
  const FPMIN = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function regIncompleteBeta(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

/**
 * Two-tailed Student's t CDF: P(|T| <= t) for t >= 0, df > 0.
 */
export function studentTTwoTailedProb(t, df) {
  if (t <= 0) return 0;
  if (!Number.isFinite(df) || df > 1e9) {
    // Normal limit: erf(t / sqrt(2))
    return erfApprox(t / Math.SQRT2);
  }
  const x = df / (df + t * t);
  return 1 - regIncompleteBeta(df / 2, 0.5, x);
}

function erfApprox(x) {
  // Abramowitz & Stegun 7.1.26 / high-accuracy Chebyshev — max error < 1.5e-7; refine with series/CF
  // Actually use regularized incomplete gamma P(0.5, x^2) via series/CF for ~1e-14 accuracy:
  const ax = Math.abs(x);
  if (ax === 0) return 0;
  const x2 = ax * ax;
  let val;
  if (x2 < 1.5) {
    // Series for P(1/2, x^2)
    let term = 1 / 0.5;
    let sum = term;
    for (let k = 1; k < 100; k++) {
      term *= x2 / (0.5 + k);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-15) break;
    }
    val = sum * Math.exp(-x2 + 0.5 * Math.log(x2) - logGamma(0.5));
  } else {
    // Continued fraction for Q(1/2, x^2) = erfc(ax)
    let b = x2 + 0.5;
    let c = 1e300;
    let d = 1 / b;
    let h = d;
    for (let i = 1; i < 100; i++) {
      const an = -i * (i - 0.5);
      b += 2;
      d = an * d + b;
      if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c;
      if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-15) break;
    }
    const q = Math.exp(-x2 + 0.5 * Math.log(x2) - logGamma(0.5)) * h;
    val = 1 - q;
  }
  return x < 0 ? -val : val;
}

/**
 * Inverse two-tailed Student's t quantile: returns k > 0 such that P(|T_df| <= k) = confidence.
 * E.g. studentTCoverage(0.9545, Infinity) ≈ 2.0000024, studentTCoverage(0.95, 9) ≈ 2.262157.
 * Exact to < 1e-10 via bracketed bisection + secant refinement.
 */
export function studentTCoverage(confidence, df) {
  if (!(confidence > 0 && confidence < 1)) return NaN;
  const effDf = !Number.isFinite(df) || df > 1e7 ? Infinity : Math.max(1, df);
  if (effDf === 1) {
    // Exact Cauchy quantile: tan(pi * confidence / 2)
    return Math.tan((Math.PI * confidence) / 2);
  }
  if (effDf === 2) {
    // Exact df=2 quantile: sqrt(2 * p^2 / (1 - p^2))
    return Math.sqrt((2 * confidence * confidence) / (1 - confidence * confidence));
  }

  let lo = 0;
  let hi = 2;
  while (studentTTwoTailedProb(hi, effDf) < confidence && hi < 1e6) {
    lo = hi;
    hi *= 2;
  }
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi);
    const p = studentTTwoTailedProb(mid, effDf);
    if (Math.abs(p - confidence) < 1e-13 || (hi - lo) < 1e-12 * (1 + mid)) return mid;
    if (p < confidence) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

/**
 * Formats a number with sensible precision without introducing rounding drift into math.
 */
export function fmtU(val, decimals = 4, signed = false) {
  if (!Number.isFinite(val)) return '—';
  const clean = Math.abs(val) < 1e-14 ? 0 : val;
  const s = clean.toFixed(decimals);
  return signed && clean > 0 ? `+${s}` : s;
}

export function fmtPct(val) {
  if (!Number.isFinite(val)) return '—';
  return `${val.toFixed(2)}%`;
}

/**
 * Core GUM JCGM 100:2008 budget evaluation.
 */
export function computeUncertaintyBudget(budget) {
  const unit = (budget.unit || 'µm').trim() || 'µm';
  const coverageMode = budget.coverageMode || 't9545';
  const tolHalf = parseNum(budget.toleranceHalf);
  const hasTolerance = Number.isFinite(tolHalf) && tolHalf > 0;
  const rawSources = Array.isArray(budget.sources) ? budget.sources : [];

  const rows = [];
  let sumVar = 0;
  let sumFourthOverDf = 0;
  let hasInvalid = false;

  for (let i = 0; i < rawSources.length; i++) {
    const src = rawSources[i];
    const dist = src.dist || 'rect';
    const cRaw = parseNum(src.sensitivity);
    const c = Number.isFinite(cRaw) ? cRaw : 1;

    let value = NaN;
    let divisor = NaN;
    let u = NaN;
    let df = Infinity;
    let stats = null;
    let valid = true;
    let formulaNote = '';

    if (dist === 'typeA_raw') {
      const vals = parseReadings(src.readings);
      stats = sampleStats(vals);
      if (stats.n >= 2) {
        value = stats.s;
        divisor = Math.sqrt(stats.n);
        u = stats.s / divisor;
        df = stats.n - 1;
        formulaNote = `s / √${stats.n}`;
      } else {
        valid = false;
      }
    } else if (dist === 'typeA_sn') {
      const s = parseNum(src.value);
      const n = parseNum(src.count);
      if (Number.isFinite(s) && s >= 0 && Number.isFinite(n) && n >= 2 && Number.isInteger(n)) {
        value = s;
        divisor = Math.sqrt(n);
        u = s / divisor;
        df = n - 1;
        formulaNote = `s / √${n}`;
      } else {
        valid = false;
      }
    } else {
      const v = parseNum(src.value);
      if (!Number.isFinite(v) || v < 0) {
        valid = false;
      } else {
        value = v;
        if (dist === 'rect') {
          divisor = Math.sqrt(3);
          formulaNote = 'a / √3';
        } else if (dist === 'tri') {
          divisor = Math.sqrt(6);
          formulaNote = 'a / √6';
        } else if (dist === 'normal_k2') {
          divisor = 2;
          formulaNote = 'U / 2';
        } else if (dist === 'normal_k3') {
          divisor = 3;
          formulaNote = 'U / 3';
        } else if (dist === 'normal_1s') {
          divisor = 1;
          formulaNote = 'u / 1';
        } else if (dist === 'normal_k') {
          const kIn = parseNum(src.kDivisor);
          if (Number.isFinite(kIn) && kIn > 0) {
            divisor = kIn;
            formulaNote = `U / ${kIn}`;
          } else {
            valid = false;
          }
        } else if (dist === 'ushaped') {
          divisor = Math.sqrt(2);
          formulaNote = 'a / √2';
        } else if (dist === 'resolution') {
          divisor = Math.sqrt(12);
          formulaNote = 'd / √12';
        } else {
          divisor = Math.sqrt(3);
          formulaNote = 'a / √3';
        }
        if (valid) u = value / divisor;
      }
      // Optional finite degrees of freedom for Type B
      const dfStr = String(src.df ?? '').trim().toLowerCase();
      if (dfStr === '' || dfStr === 'inf' || dfStr === '∞' || dfStr === 'infinity') {
        df = Infinity;
      } else {
        const dfNum = parseNum(dfStr);
        if (Number.isFinite(dfNum) && dfNum >= 1) df = dfNum;
        else df = Infinity;
      }
    }

    if (!valid || !Number.isFinite(u) || !Number.isFinite(c)) {
      hasInvalid = true;
      rows.push({
        id: src.id,
        name: src.name || `Source ${i + 1}`,
        dist,
        type: dist.startsWith('typeA') ? 'A' : 'B',
        valid: false,
        value,
        divisor,
        u: NaN,
        c,
        uc: NaN,
        variance: NaN,
        df,
        pct: 0,
        stats,
        formulaNote,
      });
      continue;
    }

    const uc = Math.abs(c) * u;
    const variance = uc * uc;
    sumVar += variance;
    if (Number.isFinite(df) && df > 0 && uc > 0) {
      sumFourthOverDf += (variance * variance) / df;
    }

    rows.push({
      id: src.id,
      name: src.name || `Source ${i + 1}`,
      dist,
      type: dist.startsWith('typeA') ? 'A' : 'B',
      valid: true,
      value,
      divisor,
      u,
      c,
      uc,
      variance,
      df,
      pct: 0,
      stats,
      formulaNote,
    });
  }

  const ucCombined = Math.sqrt(sumVar);
  let primaryDriver = null;
  for (const r of rows) {
    if (r.valid) {
      r.pct = sumVar > 0 ? (r.variance / sumVar) * 100 : 0;
      if (!primaryDriver || r.variance > primaryDriver.variance) primaryDriver = r;
    }
  }

  // Welch-Satterthwaite effective degrees of freedom (GUM Eq. G.2b)
  let nuEffExact = Infinity;
  let nuEffTrunc = Infinity;
  if (sumVar > 0 && sumFourthOverDf > 0) {
    nuEffExact = (sumVar * sumVar) / sumFourthOverDf;
    nuEffTrunc = Math.max(1, Math.floor(nuEffExact));
  }

  // Coverage factor k
  let k = 2;
  let confidenceLabel = '95.45% (Normal)';
  if (coverageMode === 'k2') {
    k = 2;
    confidenceLabel = '95.45% (Normal k=2)';
  } else if (coverageMode === 'k3') {
    k = 3;
    confidenceLabel = '99.73% (Normal k=3)';
  } else if (coverageMode === 't9545') {
    k = studentTCoverage(0.9545, nuEffTrunc);
    confidenceLabel = '95.45% (Student-t, GUM Table G.2)';
  } else if (coverageMode === 't95') {
    k = studentTCoverage(0.95, nuEffTrunc);
    confidenceLabel = '95.0% (Student-t)';
  } else if (coverageMode === 't99') {
    k = studentTCoverage(0.99, nuEffTrunc);
    confidenceLabel = '99.0% (Student-t)';
  }

  const expandedU = k * ucCombined;

  // Test Uncertainty Ratio (TUR = Tolerance half-width / U) & Simple Guard Band (A = T - U)
  let tur = null;
  let turStatus = 'none';
  let turMessage = 'Enter a tolerance half-width (±T) to evaluate TUR & guard-banding.';
  let guardBandLimit = null;
  if (hasTolerance && expandedU > 0) {
    tur = tolHalf / expandedU;
    guardBandLimit = tolHalf - expandedU;
    if (tur >= 4) {
      turStatus = 'pass';
      turMessage = `TUR = ${tur.toFixed(2)}:1 ≥ 4:1 benchmark (meets ISO 17025 / ANSI Z540.3 rule of thumb).`;
    } else if (tur >= 2) {
      turStatus = 'warn';
      turMessage = `TUR = ${tur.toFixed(2)}:1 is below 4:1 — apply guard-banding (acceptance limit ±${fmtU(guardBandLimit, 4)} ${unit}).`;
    } else {
      turStatus = 'fail';
      turMessage = `TUR = ${tur.toFixed(2)}:1 < 2:1 — measurement uncertainty is too large relative to tolerance.`;
    }
  } else if (hasTolerance && expandedU === 0) {
    turStatus = 'none';
    turMessage = 'Combined uncertainty is zero — add uncertainty sources to compute TUR.';
  }

  return {
    unit,
    coverageMode,
    confidenceLabel,
    rows,
    validCount: rows.filter(r => r.valid).length,
    hasInvalid,
    sumVar,
    ucCombined,
    nuEffExact,
    nuEffTrunc,
    k,
    expandedU,
    primaryDriver,
    hasTolerance,
    tolHalf: hasTolerance ? tolHalf : null,
    tur,
    turStatus,
    turMessage,
    guardBandLimit,
  };
}

export function makeExampleBudget() {
  return {
    id: 'example-micrometer-25mm',
    name: '25 mm Micrometer Calibration (Gauge Block Check)',
    isExample: true,
    unit: 'µm',
    coverageMode: 't9545',
    toleranceHalf: '4.0',
    notes: 'Worked EXAMPLE (ISO 17025 / JCGM 100:2008 GUM): 0–25 mm outside micrometer checked against a Grade 0 steel gauge block at 20 ± 0.5 °C. Tolerance ±4.0 µm per ISO 3611.',
    sources: [
      {
        id: 'u1',
        name: 'Repeatability (10 readings, µm deviation)',
        dist: 'typeA_raw',
        readings: '1.0, 2.0, 0.0, 1.0, 2.0, 1.0, 0.0, 1.0, 2.0, 1.0',
        value: '',
        count: '10',
        kDivisor: '2',
        sensitivity: '1',
        df: '',
      },
      {
        id: 'u2',
        name: 'Master Gauge Block Certificate (k=2)',
        dist: 'normal_k2',
        readings: '',
        value: '0.12',
        count: '',
        kDivisor: '2',
        sensitivity: '1',
        df: '∞',
      },
      {
        id: 'u3',
        name: 'Micrometer Digital Resolution (d = 1 µm)',
        dist: 'resolution',
        readings: '',
        value: '1.0',
        count: '',
        kDivisor: '2',
        sensitivity: '1',
        df: '∞',
      },
      {
        id: 'u4',
        name: 'Thermal Differential (±0.5 °C, c = L·α)',
        dist: 'rect',
        readings: '',
        value: '0.5',
        count: '',
        kDivisor: '2',
        sensitivity: '0.2875',
        df: '∞',
      },
      {
        id: 'u5',
        name: 'Gauge Block Calibration Drift',
        dist: 'rect',
        readings: '',
        value: '0.05',
        count: '',
        kDivisor: '2',
        sensitivity: '1',
        df: '∞',
      },
    ],
  };
}

export function makeBlankBudget() {
  return {
    id: 'budget-' + Date.now(),
    name: 'Untitled Uncertainty Budget',
    isExample: false,
    unit: 'µm',
    coverageMode: 't9545',
    toleranceHalf: '',
    notes: '',
    sources: [
      { id: 's1', name: 'Repeatability (Type A)', dist: 'typeA_sn', readings: '', value: '0.25', count: '10', kDivisor: '2', sensitivity: '1', df: '' },
      { id: 's2', name: 'Calibration Standard (k=2)', dist: 'normal_k2', readings: '', value: '0.10', count: '', kDivisor: '2', sensitivity: '1', df: '∞' },
    ],
  };
}
