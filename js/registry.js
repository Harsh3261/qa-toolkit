// Modular Registry — single source of truth for all QA Toolkit modules.
// Adding a future module requires only creating modules/<id>/ and setting status: 'live' + load().

export const APP_VERSION = '1.0.0';

export const MODULES = [
  {
    id: 'stackup',
    num: '01',
    name: 'Tolerance Stack-Up',
    shortName: 'Stack-Up',
    tagline: '1D Worst-Case & RSS analysis with asymmetric tolerances, sensitivity ranking, target Pass/Fail, CSV & PDF summary.',
    status: 'live',
    icon: '⇄',
    load: () => import('../modules/stackup/view.js?v=1.0.0'),
  },
  {
    id: 'uncertainty',
    num: '02',
    name: 'Uncertainty Budget',
    shortName: 'Uncertainty',
    tagline: 'GUM / ISO 17025 Type A & B uncertainty budget, expanded U (k=2), and Test Uncertainty Ratio (TUR).',
    status: 'soon',
    icon: '±',
  },
  {
    id: 'isofits',
    num: '03',
    name: 'ISO Fits',
    shortName: 'ISO Fits',
    tagline: 'ISO 286 hole & shaft limits (H7/g6, H7/p6, etc.), clearance/interference range, and fit classification.',
    status: 'soon',
    icon: '⌀',
  },
  {
    id: 'hardness',
    num: '04',
    name: 'Hardness Conversion',
    shortName: 'Hardness',
    tagline: 'ASTM E140 conversions across HRC, HRB, Vickers (HV), Brinell (HB), and approximate tensile strength.',
    status: 'soon',
    icon: '◈',
  },
  {
    id: 'torque',
    num: '05',
    name: 'Bolt Torque / Preload',
    shortName: 'Bolt Torque',
    tagline: 'Clamp load, nut factor (K), proof load percentage, and metric/imperial fastener torque recommendations.',
    status: 'soon',
    icon: '⬡',
  },
  {
    id: 'sealgroove',
    num: '06',
    name: 'Seal Groove',
    shortName: 'Seal Groove',
    tagline: 'O-ring squeeze %, gland fill %, stretch, and AS568 static/dynamic groove dimension checks.',
    status: 'soon',
    icon: '◎',
  },
  {
    id: 'threads',
    num: '07',
    name: 'Threads',
    shortName: 'Threads',
    tagline: 'Unified (UNC/UNF) & ISO Metric major, pitch, and minor diameters, 3-wire measurement, and tap drill sizes.',
    status: 'soon',
    icon: '∥',
  },
];

export const getModule = (id) => MODULES.find(m => m.id === id) || null;
