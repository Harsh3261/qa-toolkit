# QA Toolkit

A free, 100% client-side, phone-first **modular engineering & quality toolkit** built for GitHub Pages. No accounts, no uploads, offline-ready.

## Modular Architecture
Each calculator lives in its own isolated folder under `modules/<id>/` (`math.js` + `view.js` with `mount()` / `unmount()` and isolated `qatoolkit.<id>.*` local storage) and registers in [`js/registry.js`](js/registry.js) — so new modules can be added without modifying or risking existing ones.

### Modules
- **01 · Tolerance Stack-Up (`LIVE · v1.0.0`):** 1D Worst-Case & RSS (3σ) calculator supporting symmetric and asymmetric bilateral/unilateral tolerances, exact `mm` ↔ `in` conversion (`25.4`), Nominal & Mean Gap, WC % & RSS % contribution per link, Primary Sensitivity Driver, Target Gap Pass/Fail + SVG range gauge, built-in `EXAMPLE`, hand-checkable live formulas, device Save/Load, RFC-4180 CSV export, and clean Print/PDF summary.
- **02 · Uncertainty Budget** *(Coming Soon)*
- **03 · ISO Fits** *(Coming Soon)*
- **04 · Hardness Conversion** *(Coming Soon)*
- **05 · Bolt Torque / Preload** *(Coming Soon)*
- **06 · Seal Groove** *(Coming Soon)*
- **07 · Threads** *(Coming Soon)*

## License
Proprietary — © 2026 Harsh Patel. All rights reserved. See [`LICENSE`](LICENSE).
