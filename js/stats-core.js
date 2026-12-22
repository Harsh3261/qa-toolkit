// Shared High-Precision Mathematical & Statistical Core for QA Toolkit.
// Pure IEEE-754 float64, zero DOM dependencies, zero approximations where exact forms exist.

export function logGamma(z) {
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
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  const zm1 = z - 1;
  let x = p[0];
  for (let i = 1; i < p.length; i++) x += p[i] / (zm1 + i);
  const t = zm1 + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm1 + 0.5) * Math.log(t) - t + Math.log(x);
}

// Regularized lower incomplete gamma P(a, x)
export function gammaP(a, x) {
  if (x <= 0) return 0;
  if (a <= 0) return NaN;
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= 300; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-15) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  return 1 - gammaQ(a, x);
}

// Regularized upper incomplete gamma Q(a, x)
export function gammaQ(a, x) {
  if (x <= 0) return 1;
  if (a <= 0) return NaN;
  if (x < a + 1) return 1 - gammaP(a, x);
  let b = x + 1 - a;
  let c = 1e300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 300; i++) {
    const an = -i * (i - a);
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
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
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

export function regIncompleteBeta(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export function erf(x) {
  if (x === 0) return 0;
  const sign = x < 0 ? -1 : 1;
  return sign * gammaP(0.5, x * x);
}

export function normalPdf(z) {
  return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
}

export function normalCdf(z) {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

// Acklam's rational approximation + 1 Halley step -> machine precision (~1e-15)
export function normalInv(p) {
  if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0, -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0, 3.754408661907416e0];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let x;
  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const e = normalCdf(x) - p;
  const u = e / normalPdf(x);
  return x - u / (1 + 0.5 * x * u);
}

// Student's t two-tailed p-value: P(|T_df| >= |t|)
export function studentTTwoTailedP(t, df) {
  if (!Number.isFinite(t) || !Number.isFinite(df) || df <= 0) return NaN;
  const x = df / (df + t * t);
  return regIncompleteBeta(df / 2, 0.5, x);
}

// Student's t inverse two-tailed quantile: k > 0 such that P(|T_df| <= k) = confidence
export function studentTInv(confidence, df) {
  if (!(confidence > 0 && confidence < 1)) return NaN;
  if (!Number.isFinite(df) || df > 1e7) return normalInv(0.5 + confidence / 2);
  if (df === 1) return Math.tan((Math.PI * confidence) / 2);
  if (df === 2) return Math.sqrt((2 * confidence * confidence) / (1 - confidence * confidence));
  let lo = 0;
  let hi = 2;
  while (1 - studentTTwoTailedP(hi, df) < confidence && hi < 1e6) { lo = hi; hi *= 2; }
  for (let i = 0; i < 80; i++) {
    const mid = 0.5 * (lo + hi);
    const prob = 1 - studentTTwoTailedP(mid, df);
    if (Math.abs(prob - confidence) < 1e-13 || (hi - lo) < 1e-12 * (1 + mid)) return mid;
    if (prob < confidence) lo = mid; else hi = mid;
  }
  return 0.5 * (lo + hi);
}

// Chi-Square upper-tail p-value: P(X^2_df >= x)
export function chiSquareUpperP(x, df) {
  if (!Number.isFinite(x) || !Number.isFinite(df) || df <= 0) return NaN;
  if (x <= 0) return 1;
  return gammaQ(df / 2, x / 2);
}

// F-distribution upper-tail p-value: P(F_{d1,d2} >= f)
export function fDistUpperP(f, d1, d2) {
  if (!Number.isFinite(f) || !Number.isFinite(d1) || !Number.isFinite(d2) || d1 <= 0 || d2 <= 0) return NaN;
  if (f <= 0) return 1;
  const x = d2 / (d2 + d1 * f);
  return regIncompleteBeta(d2 / 2, d1 / 2, x);
}

// Exact two-pass descriptive statistics (Minitab / R Type 7 quartiles)
export function descriptiveStats(rawValues) {
  const vals = rawValues.filter(Number.isFinite);
  const n = vals.length;
  if (n === 0) return null;
  const sorted = [...vals].sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += sorted[i];
  const mean = sum / n;

  let m2 = 0, m3 = 0, m4 = 0, comp = 0;
  for (let i = 0; i < n; i++) {
    const d = sorted[i] - mean;
    comp += d;
    const d2 = d * d;
    m2 += d2;
    m3 += d2 * d;
    m4 += d2 * d2;
  }
  const ssq = Math.max(0, m2 - (comp * comp) / n);
  const variance = n > 1 ? ssq / (n - 1) : 0;
  const popVar = ssq / n;
  const sd = Math.sqrt(variance);
  const popSd = Math.sqrt(popVar);
  const seMean = n > 0 ? sd / Math.sqrt(n) : NaN;
  const tCrit = n > 1 ? studentTInv(0.95, n - 1) : NaN;
  const ci95Lo = n > 1 ? mean - tCrit * seMean : NaN;
  const ci95Hi = n > 1 ? mean + tCrit * seMean : NaN;

  // Quantile (R type 7 / Excel PERCENTILE.INC — exact median match)
  const quantile = (q) => {
    if (n === 1) return sorted[0];
    const pos = q * (n - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    const frac = pos - lo;
    return sorted[lo] + frac * (sorted[hi] - sorted[lo]);
  };
  const min = sorted[0];
  const q1 = quantile(0.25);
  const median = quantile(0.5);
  const q3 = quantile(0.75);
  const max = sorted[n - 1];
  const iqr = q3 - q1;

  // Adjusted Fisher-Pearson skewness (G1) & excess kurtosis (G2) — matches Minitab/Excel SKEW/KURT
  let skewness = NaN;
  if (n >= 3 && sd > 0) {
    skewness = (n / ((n - 1) * (n - 2))) * (m3 / (sd * sd * sd));
  }
  let kurtosis = NaN;
  if (n >= 4 && sd > 0) {
    const term1 = (n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3)) * (m4 / (variance * variance));
    const term2 = (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3));
    kurtosis = term1 - term2;
  }

  return {
    n, sorted, sum, mean, sd, popSd, variance, popVar, seMean,
    ci95Lo, ci95Hi, min, q1, median, q3, max, range: max - min, iqr,
    skewness, kurtosis,
  };
}

/**
 * Anderson-Darling Normality Test (Case 3: mean & variance estimated from data).
 * Matches Minitab & R nortest::ad.test (D'Agostino & Stephens, 1986).
 */
export function andersonDarlingTest(rawValues) {
  const st = descriptiveStats(rawValues);
  if (!st || st.n < 3 || st.sd <= 0) return null;
  const { n, sorted, mean, sd } = st;
  let S = 0;
  for (let i = 0; i < n; i++) {
    const z1 = (sorted[i] - mean) / sd;
    const z2 = (sorted[n - 1 - i] - mean) / sd;
    const f1 = Math.min(1 - 1e-15, Math.max(1e-15, normalCdf(z1)));
    const f2 = Math.min(1 - 1e-15, Math.max(1e-15, normalCdf(z2)));
    S += (2 * (i + 1) - 1) * (Math.log(f1) + Math.log(1 - f2));
  }
  const A2 = -n - S / n;
  const A2star = A2 * (1 + 0.75 / n + 2.25 / (n * n));

  let pValue;
  if (A2star >= 0.6) {
    pValue = Math.exp(1.2937 - 5.709 * A2star + 0.0186 * A2star * A2star);
  } else if (A2star >= 0.34) {
    pValue = Math.exp(0.9177 - 4.279 * A2star - 1.38 * A2star * A2star);
  } else if (A2star >= 0.2) {
    pValue = 1 - Math.exp(-8.318 + 42.796 * A2star - 59.938 * A2star * A2star);
  } else {
    pValue = 1 - Math.exp(-13.436 + 101.14 * A2star - 223.73 * A2star * A2star);
  }
  pValue = Math.max(0, Math.min(1, pValue));

  // Normal probability plot coordinates (Benard's median rank (i - 0.3)/(n + 0.4))
  const probPoints = sorted.map((x, idx) => {
    const p = (idx + 1 - 0.3) / (n + 0.4);
    return { x, p, z: normalInv(p) };
  });

  return { n, A2, A2star, pValue, isNormal05: pValue >= 0.05, probPoints };
}

// Verified AIAG SPC Control Chart Constants (n = 2..10).
// Derived directly from exact d2, d3, and c4 (two-source verified: AIAG SPC 2nd Ed & Minitab Support).
export const SPC_CONSTANTS = {
  2:  { d2: 1.128, d3: 0.8525, c4: 0.7979 },
  3:  { d2: 1.693, d3: 0.8884, c4: 0.8862 },
  4:  { d2: 2.059, d3: 0.8798, c4: 0.9213 },
  5:  { d2: 2.326, d3: 0.8641, c4: 0.9400 },
  6:  { d2: 2.534, d3: 0.8480, c4: 0.9515 },
  7:  { d2: 2.704, d3: 0.8332, c4: 0.9594 },
  8:  { d2: 2.847, d3: 0.8198, c4: 0.9650 },
  9:  { d2: 2.970, d3: 0.8078, c4: 0.9693 },
  10: { d2: 3.078, d3: 0.7971, c4: 0.9727 },
};

export function getSpcConstants(n) {
  const c = SPC_CONSTANTS[n];
  if (!c) return null;
  const A2 = 3 / (c.d2 * Math.sqrt(n));
  const D3 = Math.max(0, 1 - (3 * c.d3) / c.d2);
  const D4 = 1 + (3 * c.d3) / c.d2;
  const A3 = 3 / (c.c4 * Math.sqrt(n));
  const B3 = Math.max(0, 1 - (3 * Math.sqrt(1 - c.c4 * c.c4)) / c.c4);
  const B4 = 1 + (3 * Math.sqrt(1 - c.c4 * c.c4)) / c.c4;
  const E2 = 3 / c.d2;
  return { n, ...c, A2, D3, D4, A3, B3, B4, E2 };
}

export function parseNumberList(text) {
  if (!text) return [];
  return String(text)
    .split(/[\s,;\t\n\r]+/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter(Number.isFinite);
}
