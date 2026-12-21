# QA Toolkit

Free, 100% client-side, phone-first modular engineering & quality calculator suite. Zero accounts, zero tracking, offline-ready PWA.

## Live Modules (`v1.1.0`)

1. **Module 01 — Tolerance Stack-Up (`#/stackup`)** *(Wave 1)*
   - 1D Worst-Case & RSS (3σ) tolerance stack-up analysis
   - Symmetric and asymmetric (`+Tol / −Tol`) dimensions with exact `mm` ↔ `in` conversion (`25.4`)
   - `+` / `−` direction per link, Nominal & Mean gap, WC % & RSS % contribution ranking, primary sensitivity driver
   - Target Gap Pass/Fail evaluation with live SVG range gauge
   - Hand-checkable live formulas, device Save/Load, RFC-4180 CSV export, Print/PDF summary, worked `EXAMPLE`

2. **Module 02 — Measurement Uncertainty Budget (`#/uncertainty`)** *(Wave 2)*
   - JCGM 100:2008 (GUM) & ISO/IEC 17025 Type A (raw readings or `s, n`) & Type B (Rectangular, Triangular, Normal `k=2`/`k=3`/`1σ`/custom `k`, U-Shaped/Arcsine, Digital Resolution `d/√12`)
   - Sensitivity coefficients (`c_i`), combined standard uncertainty (`u_c`), variance contribution % breakdown, dominant contributor
   - Welch–Satterthwaite effective degrees of freedom (`ν_eff` exact & `⌊ν_eff⌋`)
   - High-precision Student's `t` coverage factor (`k` at 95.45% GUM Table G.2, 95.0%, 99.0%) or fixed `k=2` / `k=3`
   - Test Uncertainty Ratio (TUR) & ILAC-G8 simple guard-band (`A = T − U`)
   - Hand-checkable substituted formulas, device Save/Load, RFC-4180 CSV export, Print/PDF summary, worked `EXAMPLE`

## Planned Roadmap (Coming Soon)
- **Wave 3 — Module 03: SPC & Statistics Suite** (Descriptive stats, Cp/Cpk/Pp/Ppk capability, Xbar-R/I-MR/p/c control charts, t-test/ANOVA/Chi-Square, regression, DOE basics, Gage R&R, normality)
- **Wave 4 — Engineering Modules 04–08**: ISO 286 Fits, ASTM E140 Hardness Conversion, Bolt Torque / Preload, Seal Groove, Threads
- **Wave 5 — Suite Polish**: Cross-module search, enhanced offline PWA, unified export & persistence

## Verification
Run the known-answer unit test suite (Node.js 22+, zero dependencies):
```bash
node tests/unit/run-tests.mjs
```

## License
Proprietary — © 2026 Harsh Patel. All rights reserved. See [LICENSE](LICENSE).
