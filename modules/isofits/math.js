// Module 04: ISO 286-1 / ISO 286-2 Limits & Fits Pure Math Engine (0 to 500 mm).
// Two-source verified ISO 286-1 Table 1 IT grades & ISO 286-2 verified preferred hole/shaft deviations.
// Zero guessed numbers; supports full mm & inch (÷ 25.4) output.

import { MM_PER_INCH } from '../../js/units.js?v=2.3.0';

// 13 standard ISO 286-1 diameter steps (over min, up to and including max, in mm)
export const SIZE_BANDS = [
  [0, 3], [3, 6], [6, 10], [10, 18], [18, 30], [30, 50],
  [50, 80], [80, 120], [120, 180], [180, 250], [250, 315], [315, 400], [400, 500],
];

// Two-source verified ISO 286-1 Table 1 IT values in micrometres (µm) for IT5..IT11
export const IT_TABLE_UM = {
  5:  [4,  5,  6,   8,   9,  11,  13,  15,  18,  20,  23,  25,  27],
  6:  [6,  8,  9,  11,  13,  16,  19,  22,  25,  29,  32,  36,  40],
  7:  [10, 12, 15, 18,  21,  25,  30,  35,  40,  46,  52,  57,  63],
  8:  [14, 18, 22, 27,  33,  39,  46,  54,  63,  72,  81,  89,  97],
  9:  [25, 30, 36, 43,  52,  62,  74,  87, 100, 115, 130, 140, 155],
  10: [40, 48, 58, 70,  84, 100, 120, 140, 160, 185, 210, 230, 250],
  11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360, 400],
};

// Two-source verified ISO 286-2 Hole limit deviations [EI, ES] in µm across the 13 bands
export const HOLE_DEVIATIONS_UM = {
  H7:  [[0, 10], [0, 12], [0, 15], [0, 18], [0, 21], [0, 25], [0, 30], [0, 35], [0, 40], [0, 46], [0, 52], [0, 57], [0, 63]],
  H8:  [[0, 14], [0, 18], [0, 22], [0, 27], [0, 33], [0, 39], [0, 46], [0, 54], [0, 63], [0, 72], [0, 81], [0, 89], [0, 97]],
  H9:  [[0, 25], [0, 30], [0, 36], [0, 43], [0, 52], [0, 62], [0, 74], [0, 87], [0, 100], [0, 115], [0, 130], [0, 140], [0, 155]],
  H11: [[0, 60], [0, 75], [0, 90], [0, 110], [0, 130], [0, 160], [0, 190], [0, 220], [0, 250], [0, 290], [0, 320], [0, 360], [0, 400]],
  G7:  [[2, 12], [4, 16], [5, 20], [6, 24], [7, 28], [9, 34], [10, 40], [12, 47], [14, 54], [15, 61], [17, 69], [18, 75], [20, 83]],
  JS7: [[-5, 5], [-6, 6], [-7.5, 7.5], [-9, 9], [-10.5, 10.5], [-12.5, 12.5], [-15, 15], [-17.5, 17.5], [-20, 20], [-23, 23], [-26, 26], [-28.5, 28.5], [-31.5, 31.5]],
};

// Two-source verified ISO 286-2 Shaft limit deviations [ei, es] in µm across the 13 bands
export const SHAFT_DEVIATIONS_UM = {
  c11: [[-120, -60], [-145, -70], [-170, -80], [-205, -95], [-240, -110], [-280, -120], [-330, -140], [-390, -170], [-450, -200], [-530, -240], [-600, -280], [-690, -330], [-780, -380]],
  d9:  [[-45, -20], [-60, -30], [-76, -40], [-93, -50], [-117, -65], [-142, -80], [-174, -100], [-207, -120], [-245, -145], [-285, -170], [-320, -190], [-350, -210], [-385, -230]],
  e8:  [[-28, -14], [-38, -20], [-47, -25], [-59, -32], [-73, -40], [-89, -50], [-106, -60], [-126, -72], [-148, -85], [-172, -100], [-191, -110], [-214, -125], [-232, -135]],
  f7:  [[-16, -6], [-22, -10], [-28, -13], [-34, -16], [-41, -20], [-50, -25], [-60, -30], [-71, -36], [-83, -43], [-96, -50], [-108, -56], [-119, -62], [-131, -68]],
  g6:  [[-8, -2], [-12, -4], [-14, -5], [-17, -6], [-20, -7], [-25, -9], [-29, -10], [-34, -12], [-39, -14], [-44, -15], [-49, -17], [-54, -18], [-60, -20]],
  h6:  [[-6, 0], [-8, 0], [-9, 0], [-11, 0], [-13, 0], [-16, 0], [-19, 0], [-22, 0], [-25, 0], [-29, 0], [-32, 0], [-36, 0], [-40, 0]],
  h7:  [[-10, 0], [-12, 0], [-15, 0], [-18, 0], [-21, 0], [-25, 0], [-30, 0], [-35, 0], [-40, 0], [-46, 0], [-52, 0], [-57, 0], [-63, 0]],
  js6: [[-3, 3], [-4, 4], [-4.5, 4.5], [-5.5, 5.5], [-6.5, 6.5], [-8, 8], [-9.5, 9.5], [-11, 11], [-12.5, 12.5], [-14.5, 14.5], [-16, 16], [-18, 18], [-20, 20]],
  k6:  [[0, 6], [1, 9], [1, 10], [1, 12], [2, 15], [2, 18], [2, 21], [3, 25], [3, 28], [4, 33], [4, 36], [4, 40], [5, 45]],
  m6:  [[2, 8], [4, 12], [6, 15], [7, 18], [8, 21], [9, 25], [11, 30], [13, 35], [15, 40], [17, 46], [20, 52], [21, 57], [23, 63]],
  n6:  [[4, 10], [8, 16], [10, 19], [12, 23], [15, 28], [17, 33], [20, 39], [23, 45], [27, 52], [31, 60], [34, 66], [37, 73], [40, 80]],
  p6:  [[6, 12], [12, 20], [15, 24], [18, 29], [22, 35], [26, 42], [32, 51], [37, 59], [43, 68], [50, 79], [56, 88], [62, 98], [68, 108]],
};

export const PREFERRED_FITS = [
  { id: 'H11/c11', hole: 'H11', shaft: 'c11', label: 'H11/c11 — Loose Running (large play, dirty/thermal)' },
  { id: 'H9/d9',   hole: 'H9',  shaft: 'd9',  label: 'H9/d9 — Free Running (plain bearings, loose pulleys)' },
  { id: 'H8/f7',   hole: 'H8',  shaft: 'f7',  label: 'H8/f7 — Close Running (oiled gearbox/pump shafts)' },
  { id: 'H7/g6',   hole: 'H7',  shaft: 'g6',  label: 'H7/g6 — Sliding / Locating (spigots, pistons, bushings)' },
  { id: 'H7/h6',   hole: 'H7',  shaft: 'h6',  label: 'H7/h6 — Locating Clearance (snug removable spigot)' },
  { id: 'H7/js6',  hole: 'H7',  shaft: 'js6', label: 'H7/js6 — Transition Locational (light hand/mallet)' },
  { id: 'H7/k6',   hole: 'H7',  shaft: 'k6',  label: 'H7/k6 — Transition (keyed gears, bearing inner ring)' },
  { id: 'H7/m6',   hole: 'H7',  shaft: 'm6',  label: 'H7/m6 — Tight Transition (dowel pins, medium location)' },
  { id: 'H7/n6',   hole: 'H7',  shaft: 'n6',  label: 'H7/n6 — Heavy Transition / Light Press (mallet/press)' },
  { id: 'H7/p6',   hole: 'H7',  shaft: 'p6',  label: 'H7/p6 — Press / Interference Fit (Hole Basis)' },
  { id: 'G7/h6',   hole: 'G7',  shaft: 'h6',  label: 'G7/h6 — Sliding Clearance (Shaft Basis)' },
  { id: 'JS7/h6',  hole: 'JS7', shaft: 'h6',  label: 'JS7/h6 — Transition Locational (Shaft Basis)' },
  { id: 'H8/h7',   hole: 'H8',  shaft: 'h7',  label: 'H8/h7 — Running / Clearance (Shaft Basis)' },
];

export function findSizeBandIndex(nominalMm) {
  if (!(nominalMm > 0 && nominalMm <= 500)) return -1;
  for (let i = 0; i < SIZE_BANDS.length; i++) {
    const [lo, hi] = SIZE_BANDS[i];
    if (nominalMm > lo && nominalMm <= hi) return i;
  }
  return -1;
}

export function computeIsoFit({ nominalValue, inputUnit = 'mm', holeClass = 'H7', shaftClass = 'g6' }) {
  const nominalMm = inputUnit === 'in' ? nominalValue * MM_PER_INCH : nominalValue;
  const bandIdx = findSizeBandIndex(nominalMm);
  if (bandIdx < 0) return { error: 'ISO 286 verified range is > 0 mm to 500 mm (up to 19.685 in).' };

  const holePair = HOLE_DEVIATIONS_UM[holeClass];
  const shaftPair = SHAFT_DEVIATIONS_UM[shaftClass];
  if (!holePair || !shaftPair) return { error: 'Select a verified ISO 286 hole and shaft class.' };

  const [EI, ES] = holePair[bandIdx];
  const [ei, es] = shaftPair[bandIdx];
  const [bandLo, bandHi] = SIZE_BANDS[bandIdx];

  const holeMinMm = nominalMm + EI / 1000;
  const holeMaxMm = nominalMm + ES / 1000;
  const holeTolUm = ES - EI;

  const shaftMinMm = nominalMm + ei / 1000;
  const shaftMaxMm = nominalMm + es / 1000;
  const shaftTolUm = es - ei;

  // Clearance = Hole - Shaft (negative value means interference)
  const minClearanceUm = EI - es;
  const maxClearanceUm = ES - ei;

  let fitType = 'Transition Fit';
  let fitStatus = 'warn';
  if (minClearanceUm >= 0) {
    fitType = 'Clearance Fit';
    fitStatus = 'pass';
  } else if (maxClearanceUm <= 0) {
    fitType = 'Interference Fit';
    fitStatus = 'fail';
  }

  return {
    nominalMm,
    nominalIn: nominalMm / MM_PER_INCH,
    bandLo,
    bandHi,
    holeClass,
    shaftClass,
    hole: { EI, ES, tolUm: holeTolUm, minMm: holeMinMm, maxMm: holeMaxMm, minIn: holeMinMm / MM_PER_INCH, maxIn: holeMaxMm / MM_PER_INCH },
    shaft: { ei, es, tolUm: shaftTolUm, minMm: shaftMinMm, maxMm: shaftMaxMm, minIn: shaftMinMm / MM_PER_INCH, maxIn: shaftMaxMm / MM_PER_INCH },
    minClearanceUm,
    maxClearanceUm,
    minClearanceMm: minClearanceUm / 1000,
    maxClearanceMm: maxClearanceUm / 1000,
    minClearanceIn: minClearanceUm / 1000 / MM_PER_INCH,
    maxClearanceIn: maxClearanceUm / 1000 / MM_PER_INCH,
    fitType,
    fitStatus,
  };
}
