# QA Toolkit (`v2.0.0`)

Free, 100% client-side, phone-first engineering, metrology, and Minitab-class SPC calculator suite. Zero accounts, zero tracking, global `mm` ↔ `in` unit switching, offline-ready PWA.

## Live Modules (9 Complete Tools)

### Metrology & Dimensional
1. **01 — Tolerance Stack-Up (`#/stackup`)**: 1D Worst-Case & RSS (3σ), asymmetric tolerances, exact `mm` ↔ `in`, sensitivity ranking, Target Gap Pass/Fail + SVG gauge, CSV & Print/PDF.
2. **02 — Uncertainty Budget (`#/uncertainty`)**: JCGM 100:2008 GUM / ISO 17025 Type A & B budget, Welch–Satterthwaite `ν_eff`, exact Student's `t` coverage factor `k`, TUR & ILAC-G8 guard-banding.

### Statistics & SPC
3. **03 — SPC & Statistics Suite (`#/statistics`)**:
   - **Descriptive & Normality**: Mean, SD, 95% CI, Quartiles, Skewness/Kurtosis, Anderson-Darling `A²` / `A²*` / D'Agostino–Stephens `p-value`, Histogram + Normal curve.
   - **Process Capability**: `Cp`, `Cpk`, `Pp`, `Ppk`, `Cpm`, Within vs. Overall σ, Expected & Observed PPM.
   - **Control Charts**: `X̄–R`, `I–MR`, `p-Chart` (variable `n`), `c-Chart` with exact AIAG constants & Western Electric Rules 1–2.
   - **Hypothesis Tests**: 1-Sample `t`, 2-Sample Welch `t`, One-Way ANOVA, Chi-Square Independence (`r × c`).
   - **Regression & DOE**: Simple Linear Regression (OLS + `R²` + F-test + scatter plot) and `2³` Full Factorial DOE (main effects, interactions, ANOVA F/p, Pareto).
   - **Gage R&R**: Crossed ANOVA (AIAG MSA 4th Ed.), `%StudyVar`, `%Tolerance`, `ndc`, interaction pooling.

### Engineering Standards (Two-Source Verified)
4. **04 — ISO 286 Fits (`#/isofits`)**: ISO 286-1/2 hole & shaft limits (`0–500 mm` / `in`), zone diagram, clearance/transition/interference classification.
5. **05 — Hardness Conversion (`#/hardness`)**: Verified ASTM E140 Table 1 (HRC 20–68) & Table 2 (HRB 60–100) for non-austenitic steels + approximate tensile MPa / ksi.
6. **06 — Bolt Torque & Preload (`#/torque`)**: ISO 898-1 Metric & SAE J429 Inch stress area, size-break proof loads, clamp preload (kN / lbf), torque (N·m / ft·lb / in·lb).
7. **07 — O-Ring Seal Groove (`#/sealgroove`)**: AS568 & metric squeeze %, corner-radius-adjusted gland fill %, ID stretch %, Parker ORD 5700 static/dynamic evaluation (`mm` & `in`).
8. **08 — Threads & 3-Wire (`#/threads`)**: ISO 68-1 Metric & ASME B1.1 Unified 60° geometry, exact 3-wire MOW & inverse pitch diameter, lead-angle correction, tap drill (`mm` & `in`).

### Tool Advisor & Reference Helpers
9. **09 — Tool Advisor, GD&T & Converters (`#/tools`)**: Interactive QA tool selector, ASME Y14.5 GD&T True Position & MMC/LMC bonus calculator with SVG bullseye, Sample Size / ANSI Z1.4 Level II & exact Binomial OC calculator, and metrology unit converters.

## Verification
```bash
node tests/unit/run-tests.mjs
```

## License
Proprietary — © 2026 Harsh Patel. All rights reserved. See [LICENSE](LICENSE).
