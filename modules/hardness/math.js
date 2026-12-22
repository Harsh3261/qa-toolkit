// Module 05: ASTM E140 Hardness Conversion Pure Math Engine (Non-Austenitic Carbon & Alloy Steels).
// Two-source verified verbatim against ASTM E140 Table 1 (HRC 20-68) & Table 2 (HRB 60-100).
// Values outside verified standard ranges are returned as null (never guessed or extrapolated).

export const MPA_TO_KSI = 0.14503773773;

// ASTM E140 Table 1: Non-Austenitic Steels (Rockwell C Range, 20 to 68 HRC)
// Columns: { hrc, hv, hbw, hra, hr15n, hr30n, hr45n, mpa }
// Note: hbw > 654 omitted (>650 HBW carbide-ball limit); mpa omitted > 55 HRC per published tables.
export const E140_TABLE1 = [
  { hrc: 68, hv: 940, hbw: null, hra: 85.6, hr15n: 93.2, hr30n: 84.4, hr45n: 75.4, mpa: null },
  { hrc: 67, hv: 900, hbw: null, hra: 85.0, hr15n: 92.9, hr30n: 83.6, hr45n: 74.2, mpa: null },
  { hrc: 66, hv: 865, hbw: null, hra: 84.5, hr15n: 92.5, hr30n: 82.8, hr45n: 73.3, mpa: null },
  { hrc: 65, hv: 832, hbw: null, hra: 83.9, hr15n: 92.2, hr30n: 81.9, hr45n: 72.0, mpa: null },
  { hrc: 64, hv: 800, hbw: null, hra: 83.4, hr15n: 91.8, hr30n: 81.1, hr45n: 71.0, mpa: null },
  { hrc: 63, hv: 772, hbw: null, hra: 82.8, hr15n: 91.4, hr30n: 80.1, hr45n: 69.9, mpa: null },
  { hrc: 62, hv: 746, hbw: null, hra: 82.3, hr15n: 91.1, hr30n: 79.3, hr45n: 68.8, mpa: null },
  { hrc: 61, hv: 720, hbw: null, hra: 81.8, hr15n: 90.7, hr30n: 78.4, hr45n: 67.7, mpa: null },
  { hrc: 60, hv: 697, hbw: 654,  hra: 81.2, hr15n: 90.2, hr30n: 77.5, hr45n: 66.6, mpa: null },
  { hrc: 59, hv: 674, hbw: 634,  hra: 80.7, hr15n: 89.8, hr30n: 76.6, hr45n: 65.5, mpa: null },
  { hrc: 58, hv: 653, hbw: 615,  hra: 80.1, hr15n: 89.3, hr30n: 75.7, hr45n: 64.3, mpa: null },
  { hrc: 57, hv: 633, hbw: 595,  hra: 79.6, hr15n: 88.9, hr30n: 74.8, hr45n: 63.2, mpa: null },
  { hrc: 56, hv: 613, hbw: 577,  hra: 79.0, hr15n: 88.3, hr30n: 73.9, hr45n: 62.0, mpa: null },
  { hrc: 55, hv: 595, hbw: 560,  hra: 78.5, hr15n: 87.9, hr30n: 73.0, hr45n: 60.9, mpa: 2075 },
  { hrc: 54, hv: 577, hbw: 543,  hra: 78.0, hr15n: 87.4, hr30n: 72.0, hr45n: 59.8, mpa: 2010 },
  { hrc: 53, hv: 560, hbw: 525,  hra: 77.4, hr15n: 86.9, hr30n: 71.2, hr45n: 58.6, mpa: 1945 },
  { hrc: 52, hv: 544, hbw: 512,  hra: 76.8, hr15n: 86.4, hr30n: 70.2, hr45n: 57.4, mpa: 1880 },
  { hrc: 51, hv: 528, hbw: 496,  hra: 76.3, hr15n: 85.9, hr30n: 69.4, hr45n: 56.1, mpa: 1820 },
  { hrc: 50, hv: 513, hbw: 481,  hra: 75.9, hr15n: 85.5, hr30n: 68.5, hr45n: 55.0, mpa: 1760 },
  { hrc: 49, hv: 498, hbw: 469,  hra: 75.2, hr15n: 85.0, hr30n: 67.6, hr45n: 53.8, mpa: 1695 },
  { hrc: 48, hv: 484, hbw: 455,  hra: 74.7, hr15n: 84.5, hr30n: 66.7, hr45n: 52.5, mpa: 1635 },
  { hrc: 47, hv: 471, hbw: 443,  hra: 74.1, hr15n: 83.9, hr30n: 65.8, hr45n: 51.4, mpa: 1580 },
  { hrc: 46, hv: 458, hbw: 432,  hra: 73.6, hr15n: 83.5, hr30n: 64.8, hr45n: 50.3, mpa: 1530 },
  { hrc: 45, hv: 446, hbw: 421,  hra: 73.1, hr15n: 83.0, hr30n: 64.0, hr45n: 49.0, mpa: 1480 },
  { hrc: 44, hv: 434, hbw: 409,  hra: 72.5, hr15n: 82.5, hr30n: 63.1, hr45n: 47.8, mpa: 1430 },
  { hrc: 43, hv: 423, hbw: 400,  hra: 72.0, hr15n: 82.0, hr30n: 62.2, hr45n: 46.7, mpa: 1385 },
  { hrc: 42, hv: 412, hbw: 390,  hra: 71.5, hr15n: 81.5, hr30n: 61.3, hr45n: 45.5, mpa: 1340 },
  { hrc: 41, hv: 402, hbw: 381,  hra: 70.9, hr15n: 80.9, hr30n: 60.4, hr45n: 44.3, mpa: 1295 },
  { hrc: 40, hv: 392, hbw: 371,  hra: 70.4, hr15n: 80.4, hr30n: 59.5, hr45n: 43.1, mpa: 1250 },
  { hrc: 39, hv: 382, hbw: 362,  hra: 69.9, hr15n: 79.9, hr30n: 58.6, hr45n: 41.9, mpa: 1215 },
  { hrc: 38, hv: 372, hbw: 353,  hra: 69.4, hr15n: 79.4, hr30n: 57.7, hr45n: 40.8, mpa: 1180 },
  { hrc: 37, hv: 363, hbw: 344,  hra: 68.9, hr15n: 78.8, hr30n: 56.8, hr45n: 39.6, mpa: 1150 },
  { hrc: 36, hv: 354, hbw: 336,  hra: 68.4, hr15n: 78.3, hr30n: 55.9, hr45n: 38.4, mpa: 1125 },
  { hrc: 35, hv: 345, hbw: 327,  hra: 67.9, hr15n: 77.7, hr30n: 55.0, hr45n: 37.2, mpa: 1100 },
  { hrc: 34, hv: 336, hbw: 319,  hra: 67.4, hr15n: 77.2, hr30n: 54.2, hr45n: 36.1, mpa: 1065 },
  { hrc: 33, hv: 327, hbw: 311,  hra: 66.8, hr15n: 76.6, hr30n: 53.3, hr45n: 34.9, mpa: 1035 },
  { hrc: 32, hv: 318, hbw: 301,  hra: 66.3, hr15n: 76.1, hr30n: 52.1, hr45n: 33.7, mpa: 1005 },
  { hrc: 31, hv: 310, hbw: 294,  hra: 65.8, hr15n: 75.6, hr30n: 51.3, hr45n: 32.5, mpa: 985 },
  { hrc: 30, hv: 302, hbw: 286,  hra: 65.3, hr15n: 75.0, hr30n: 50.4, hr45n: 31.3, mpa: 965 },
  { hrc: 29, hv: 294, hbw: 279,  hra: 64.8, hr15n: 74.5, hr30n: 49.5, hr45n: 30.1, mpa: 930 },
  { hrc: 28, hv: 286, hbw: 271,  hra: 64.3, hr15n: 73.9, hr30n: 48.6, hr45n: 28.9, mpa: 900 },
  { hrc: 27, hv: 279, hbw: 264,  hra: 63.8, hr15n: 73.3, hr30n: 47.7, hr45n: 27.8, mpa: 880 },
  { hrc: 26, hv: 272, hbw: 258,  hra: 63.3, hr15n: 72.8, hr30n: 46.8, hr45n: 26.7, mpa: 865 },
  { hrc: 25, hv: 266, hbw: 253,  hra: 62.8, hr15n: 72.2, hr30n: 45.9, hr45n: 25.5, mpa: 850 },
  { hrc: 24, hv: 260, hbw: 247,  hra: 62.4, hr15n: 71.6, hr30n: 45.0, hr45n: 24.3, mpa: 825 },
  { hrc: 23, hv: 254, hbw: 243,  hra: 62.0, hr15n: 71.0, hr30n: 44.0, hr45n: 23.1, mpa: 805 },
  { hrc: 22, hv: 248, hbw: 237,  hra: 61.5, hr15n: 70.5, hr30n: 43.2, hr45n: 22.0, mpa: 785 },
  { hrc: 21, hv: 243, hbw: 231,  hra: 61.0, hr15n: 69.9, hr30n: 42.3, hr45n: 20.7, mpa: 770 },
  { hrc: 20, hv: 238, hbw: 226,  hra: 60.5, hr15n: 69.4, hr30n: 41.5, hr45n: 19.6, mpa: 760 },
];

// ASTM E140 Table 2: Non-Austenitic Steels (Rockwell B Range, 60 to 100 HRB)
export const E140_TABLE2 = [
  { hrb: 100, hv: 240, hbw: 240, mpa: 800 },
  { hrb: 99,  hv: 234, hbw: 234, mpa: 780 },
  { hrb: 98,  hv: 228, hbw: 228, mpa: 760 },
  { hrb: 97,  hv: 222, hbw: 222, mpa: 740 },
  { hrb: 96,  hv: 216, hbw: 216, mpa: 720 },
  { hrb: 95,  hv: 210, hbw: 210, mpa: 705 },
  { hrb: 94,  hv: 205, hbw: 205, mpa: 685 },
  { hrb: 93,  hv: 200, hbw: 200, mpa: 670 },
  { hrb: 92,  hv: 195, hbw: 195, mpa: 655 },
  { hrb: 91,  hv: 190, hbw: 190, mpa: 635 },
  { hrb: 90,  hv: 185, hbw: 185, mpa: 620 },
  { hrb: 89,  hv: 180, hbw: 180, mpa: 605 },
  { hrb: 88,  hv: 176, hbw: 176, mpa: 595 },
  { hrb: 87,  hv: 172, hbw: 172, mpa: 585 },
  { hrb: 86,  hv: 169, hbw: 169, mpa: 575 },
  { hrb: 85,  hv: 165, hbw: 165, mpa: 565 },
  { hrb: 84,  hv: 162, hbw: 162, mpa: 555 },
  { hrb: 83,  hv: 159, hbw: 159, mpa: 545 },
  { hrb: 82,  hv: 156, hbw: 156, mpa: 535 },
  { hrb: 81,  hv: 153, hbw: 153, mpa: 525 },
  { hrb: 80,  hv: 150, hbw: 150, mpa: 515 },
  { hrb: 79,  hv: 147, hbw: 147, mpa: null },
  { hrb: 78,  hv: 144, hbw: 144, mpa: null },
  { hrb: 77,  hv: 141, hbw: 141, mpa: null },
  { hrb: 76,  hv: 139, hbw: 139, mpa: null },
  { hrb: 75,  hv: 137, hbw: 137, mpa: null },
  { hrb: 74,  hv: 135, hbw: 135, mpa: null },
  { hrb: 73,  hv: 132, hbw: 132, mpa: null },
  { hrb: 72,  hv: 130, hbw: 130, mpa: null },
  { hrb: 71,  hv: 127, hbw: 127, mpa: null },
  { hrb: 70,  hv: 125, hbw: 125, mpa: null },
  { hrb: 69,  hv: 123, hbw: 123, mpa: null },
  { hrb: 68,  hv: 121, hbw: 121, mpa: null },
  { hrb: 67,  hv: 119, hbw: 119, mpa: null },
  { hrb: 66,  hv: 117, hbw: 117, mpa: null },
  { hrb: 65,  hv: 116, hbw: 116, mpa: null },
  { hrb: 64,  hv: 114, hbw: 114, mpa: null },
  { hrb: 63,  hv: 112, hbw: 112, mpa: null },
  { hrb: 62,  hv: 110, hbw: 110, mpa: null },
  { hrb: 61,  hv: 108, hbw: 108, mpa: null },
  { hrb: 60,  hv: 107, hbw: 107, mpa: null },
];

function interpTable(table, key, val) {
  const valid = table.filter(r => r[key] !== null && r[key] !== undefined);
  if (!valid.length) return null;
  // Table is descending
  const hi = valid[0][key];
  const lo = valid[valid.length - 1][key];
  if (val > hi || val < lo) return null;

  for (let i = 0; i < valid.length; i++) {
    if (Math.abs(valid[i][key] - val) < 1e-9) return { ...valid[i], exactRow: true };
    if (i < valid.length - 1 && val < valid[i][key] && val > valid[i + 1][key]) {
      const a = valid[i], b = valid[i + 1];
      const t = (val - b[key]) / (a[key] - b[key]);
      const out = { exactRow: false };
      for (const k of Object.keys(a)) {
        if (a[k] !== null && b[k] !== null && typeof a[k] === 'number') {
          out[k] = b[k] + t * (a[k] - b[k]);
        } else {
          out[k] = null;
        }
      }
      return out;
    }
  }
  return null;
}

export function convertHardness(scale, value) {
  if (!Number.isFinite(value)) return { error: 'Enter a numeric hardness value.' };
  let res1 = null;
  let res2 = null;

  if (scale === 'hrc' || scale === 'hra' || scale === 'hr15n' || scale === 'hr30n' || scale === 'hr45n') {
    res1 = interpTable(E140_TABLE1, scale, value);
    if (!res1) return { error: `Value out of verified ASTM E140 Table 1 range for ${scale.toUpperCase()}.` };
  } else if (scale === 'hrb') {
    res2 = interpTable(E140_TABLE2, 'hrb', value);
    if (!res2) return { error: 'Verified ASTM E140 Table 2 HRB range is 60 to 100 HRB (above 100 HRB switch to HRC).' };
  } else if (scale === 'hv' || scale === 'hbw') {
    res1 = interpTable(E140_TABLE1, scale, value);
    res2 = interpTable(E140_TABLE2, scale, value);
    if (!res1 && !res2) {
      const rng = scale === 'hv' ? '107–940 HV' : '107–654 HBW';
      return { error: `Value out of verified ASTM E140 steel range (${rng}).` };
    }
  }

  const primary = res1 || res2;
  const mpa = primary.mpa;
  return {
    sourceScale: scale.toUpperCase(),
    sourceValue: value,
    tableUsed: res1 && res2 ? 'ASTM E140 Table 1 & Table 2 (overlap zone)' : res1 ? 'ASTM E140 Table 1 (HRC range)' : 'ASTM E140 Table 2 (HRB range)',
    hrc: res1 ? res1.hrc : null,
    hrb: res2 ? res2.hrb : null,
    hv: primary.hv,
    hbw: primary.hbw,
    hra: res1 ? res1.hra : null,
    hr15n: res1 ? res1.hr15n : null,
    hr30n: res1 ? res1.hr30n : null,
    hr45n: res1 ? res1.hr45n : null,
    mpa,
    ksi: mpa !== null ? mpa * MPA_TO_KSI : null,
  };
}
