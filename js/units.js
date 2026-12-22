// Global dimensional unit system preference (mm / in) shared across all modules.
export const MM_PER_INCH = 25.4;
const KEY = 'qatoolkit.unitSystem.v1';

let currentUnit = (() => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'in' || saved === 'mm') return saved;
  } catch { }
  return 'mm';
})();

const listeners = new Set();

export function getGlobalUnit() {
  return currentUnit;
}

export function setGlobalUnit(unit) {
  const next = unit === 'in' ? 'in' : 'mm';
  if (next === currentUnit) return;
  currentUnit = next;
  try { localStorage.setItem(KEY, next); } catch { }
  for (const fn of listeners) {
    try { fn(next); } catch { }
  }
}

export function onUnitChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function mmToIn(mm) { return mm / MM_PER_INCH; }
export function inToMm(inch) { return inch * MM_PER_INCH; }

export function fmtDim(mmVal, unit = currentUnit, signed = false) {
  if (!Number.isFinite(mmVal)) return '—';
  const v = unit === 'in' ? mmVal / MM_PER_INCH : mmVal;
  const clean = Math.abs(v) < 1e-12 ? 0 : v;
  const dec = unit === 'in' ? 4 : 3;
  const s = clean.toFixed(dec);
  return signed && clean > 0 ? `+${s}` : s;
}
