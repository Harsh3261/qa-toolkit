// Pure, zero-rounding-drift 1D Tolerance Stack-Up math engine.
// Supports symmetric & asymmetric bilateral/unilateral tolerances, Worst-Case (WC),
// Root-Sum-Square (RSS / statistical 3-sigma), contribution %, sensitivity ranking,
// and exact mm <-> inch conversion (1 in = 25.4 mm exact).

export const MM_PER_INCH = 25.4;

/**
 * Parse a numeric input strictly without introducing rounding drift.
 * Returns null if blank/invalid.
 */
export function parseNum(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v ?? '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/**
 * Format a number with high precision and no ugly floating-point noise (e.g. 0.30000000000000004 -> 0.3000).
 * Default decimals: 4 for mm, 5 for in.
 */
export function fmt(n, unit = 'mm', signed = false) {
  if (!Number.isFinite(n)) return '—';
  const dp = unit === 'in' ? 5 : 4;
  // Avoid "-0.0000"
  const clean = Math.abs(n) < 1e-12 ? 0 : n;
  const s = clean.toFixed(dp);
  if (signed && clean > 0) return '+' + s;
  return s;
}

export function fmtPct(n) {
  if (!Number.isFinite(n)) return '0.00%';
  return (Math.abs(n) < 1e-12 ? 0 : n).toFixed(2) + '%';
}

/**
 * Convert a chain's numeric fields between 'mm' and 'in' using exact 25.4 factor.
 */
export function convertChainUnits(chain, toUnit) {
  if (!chain || chain.unit === toUnit) return chain;
  const k = toUnit === 'in' ? (1 / MM_PER_INCH) : MM_PER_INCH;
  const conv = (v) => {
    const n = parseNum(v);
    if (n === null) return v;
    // Keep 8 significant decimal places on conversion to avoid drift on round-trip
    return Number((n * k).toFixed(8));
  };
  return {
    ...chain,
    unit: toUnit,
    targetMin: chain.targetMin === '' || chain.targetMin == null ? '' : conv(chain.targetMin),
    targetMax: chain.targetMax === '' || chain.targetMax == null ? '' : conv(chain.targetMax),
    links: (chain.links || []).map(l => ({
      ...l,
      nominal: conv(l.nominal),
      tolPlus: conv(l.tolPlus),
      tolMinus: conv(l.tolMinus),
    })),
  };
}

/**
 * Compute full 1D tolerance stack-up results for a chain.
 *
 * Convention for each link i:
 *   dir      : +1 (adds to gap) or -1 (subtracts from gap)
 *   nominal  : N_i
 *   tolPlus  : upper deviation (+Tol). Link upper limit = N_i + tolPlus.
 *   tolMinus : lower deviation magnitude (-Tol). Link lower limit = N_i - tolMinus.
 *              (Entering a negative tolMinus supports unilateral both-above-nominal limits, e.g. +0.05 / -(-0.01) => [+0.01, +0.05].)
 *
 * Exact asymmetric equations (ASME Y14.5 / Creveling):
 *   D_max_i = max(N_i + tolPlus_i, N_i - tolMinus_i)
 *   D_min_i = min(N_i + tolPlus_i, N_i - tolMinus_i)
 *   M_i     = (D_max_i + D_min_i) / 2            (link midpoint / mean)
 *   T_i     = (D_max_i - D_min_i) / 2            (link bilateral half-tolerance >= 0)
 *
 *   Nominal Gap  = sum(dir_i * N_i)
 *   Mean Gap     = sum(dir_i * M_i)
 *   WC Half-Tol  = sum(T_i)
 *   WC Max / Min = Mean Gap +/- WC Half-Tol
 *   RSS Half-Tol = sqrt(sum(T_i^2))
 *   RSS Max / Min= Mean Gap +/- RSS Half-Tol
 *
 *   WC Contribution %_i  = (T_i / sum(T_j)) * 100
 *   RSS Contribution %_i = (T_i^2 / sum(T_j^2)) * 100
 */
export function computeStackup(chain) {
  const rawLinks = Array.isArray(chain?.links) ? chain.links : [];
  const rows = [];
  let nominalGap = 0;
  let meanGap = 0;
  let wcHalf = 0;
  let sumT2 = 0;
  let hasAsymmetric = false;

  for (let idx = 0; idx < rawLinks.length; idx++) {
    const l = rawLinks[idx];
    const dir = Number(l.dir) < 0 ? -1 : 1;
    const nominal = parseNum(l.nominal) ?? 0;
    const tolPlus = parseNum(l.tolPlus) ?? 0;
    const tolMinus = parseNum(l.tolMinus) ?? 0;

    const limA = nominal + tolPlus;
    const limB = nominal - tolMinus;
    const maxLim = Math.max(limA, limB);
    const minLim = Math.min(limA, limB);
    const mean = (maxLim + minLim) / 2;
    const halfTol = (maxLim - minLim) / 2;
    const shift = mean - nominal;
    if (Math.abs(shift) > 1e-12) hasAsymmetric = true;

    nominalGap += dir * nominal;
    meanGap += dir * mean;
    wcHalf += halfTol;
    sumT2 += halfTol * halfTol;

    rows.push({
      id: l.id || String(idx + 1),
      index: idx,
      name: (l.name || '').trim() || `Dimension ${idx + 1}`,
      dir,
      nominal,
      tolPlus,
      tolMinus,
      minLim,
      maxLim,
      mean,
      halfTol,
      shift,
      t2: halfTol * halfTol,
      wcPct: 0,
      rssPct: 0,
      rssSavingsIfHalved: 0,
    });
  }

  const rssHalf = Math.sqrt(sumT2);
  const wcMin = meanGap - wcHalf;
  const wcMax = meanGap + wcHalf;
  const rssMin = meanGap - rssHalf;
  const rssMax = meanGap + rssHalf;
  const meanShift = meanGap - nominalGap;

  for (const r of rows) {
    r.wcPct = wcHalf > 0 ? (r.halfTol / wcHalf) * 100 : 0;
    r.rssPct = sumT2 > 0 ? (r.t2 / sumT2) * 100 : 0;
    // Sensitivity: how much total RSS half-tolerance shrinks if this link's tolerance is cut in half (0.5 * T_i -> 0.25 * T_i^2)
    if (rssHalf > 0) {
      const reducedRss = Math.sqrt(Math.max(0, sumT2 - 0.75 * r.t2));
      r.rssSavingsIfHalved = rssHalf - reducedRss;
    }
  }

  // Sensitivity ranking (primary driver by RSS variance %, tie-break by WC %)
  const sensitivity = [...rows]
    .sort((a, b) => (b.rssPct - a.rssPct) || (b.wcPct - a.wcPct) || (a.index - b.index));

  const targetMin = parseNum(chain?.targetMin);
  const targetMax = parseNum(chain?.targetMax);
  const evalTarget = (lo, hi) => {
    const hasMin = targetMin !== null;
    const hasMax = targetMax !== null;
    if (!hasMin && !hasMax) return { status: 'none', minMargin: null, maxMargin: null, minPass: true, maxPass: true };
    const minPass = !hasMin || lo >= targetMin - 1e-12;
    const maxPass = !hasMax || hi <= targetMax + 1e-12;
    return {
      status: (minPass && maxPass) ? 'pass' : 'fail',
      minMargin: hasMin ? lo - targetMin : null,
      maxMargin: hasMax ? targetMax - hi : null,
      minPass,
      maxPass,
    };
  };

  return {
    unit: chain?.unit === 'in' ? 'in' : 'mm',
    rows,
    nominalGap,
    meanGap,
    meanShift,
    hasAsymmetric,
    wcHalf,
    wcMin,
    wcMax,
    rssHalf,
    rssMin,
    rssMax,
    sumT2,
    sensitivity,
    primaryDriver: sensitivity[0] && sensitivity[0].halfTol > 0 ? sensitivity[0] : null,
    targetMin,
    targetMax,
    wcEval: evalTarget(wcMin, wcMax),
    rssEval: evalTarget(rssMin, rssMax),
  };
}

/**
 * Built-in worked engineering example (labelled EXAMPLE).
 * Axial clearance of a retaining-ring shaft assembly with an asymmetric housing bore tolerance.
 */
export function makeExampleChain() {
  return {
    id: 'example-axial-clearance',
    name: 'EXAMPLE: Bearing Housing Axial Clearance',
    isExample: true,
    unit: 'mm',
    targetMin: 0.05,
    targetMax: 0.45,
    notes: 'Worked example: axial end-play gap between housing shoulder and retaining ring groove. Notice Link A has an asymmetric tolerance (+0.08 / -0.02), shifting the statistical mean by +0.0300 mm.',
    links: [
      { id: 'l1', name: 'A · Housing Groove Span', dir: 1, nominal: 25.00, tolPlus: 0.08, tolMinus: 0.02, symmetric: false },
      { id: 'l2', name: 'B · Bearing Outer Ring Width', dir: -1, nominal: 14.00, tolPlus: 0.00, tolMinus: 0.12, symmetric: false },
      { id: 'l3', name: 'C · Precision Spacer Thickness', dir: -1, nominal: 9.20, tolPlus: 0.03, tolMinus: 0.03, symmetric: true },
      { id: 'l4', name: 'D · Retaining Ring Thickness', dir: -1, nominal: 1.50, tolPlus: 0.04, tolMinus: 0.04, symmetric: true },
    ],
  };
}

export function makeBlankChain(unit = 'mm') {
  return {
    id: 'chain-' + Date.now().toString(36),
    name: 'Untitled Stack-Up',
    isExample: false,
    unit,
    targetMin: '',
    targetMax: '',
    notes: '',
    links: [
      { id: 'l1', name: 'Housing Cavity', dir: 1, nominal: unit === 'in' ? 1.000 : 25.0, tolPlus: unit === 'in' ? 0.005 : 0.10, tolMinus: unit === 'in' ? 0.005 : 0.10, symmetric: true },
      { id: 'l2', name: 'Mating Part', dir: -1, nominal: unit === 'in' ? 0.980 : 24.5, tolPlus: unit === 'in' ? 0.003 : 0.05, tolMinus: unit === 'in' ? 0.003 : 0.05, symmetric: true },
    ],
  };
}
