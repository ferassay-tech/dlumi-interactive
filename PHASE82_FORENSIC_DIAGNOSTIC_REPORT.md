# LUMI — Phase 8.2: Forensic Diagnostic Report

**Date:** 2026-12-22  
**Active Asset Inspected (Untouched):** `public/models/lumi-meshy-v62e.glb`  
**Diagnostic Mode:** Read-only DEV overlay `http://127.0.0.1:5173/?diag=82` (`1280×800`)  
**Status:** **DIAGNOSTIC ONLY — ZERO fixes implemented yet (per Phase 8.2 strict stop condition).**

---

## 1. Eye Constant Byte-for-Byte Comparison (`PrePhase8_Checkpoint` vs Current)

Verified via `Compare-Object` against `D:\DLUMI_Backups\PrePhase8_Checkpoint\2026-12-22_PrePhase8\src\components\character\LumiMeshyV62Model.tsx`:

| Constant | Pre-Phase 8 (`v5.3`) | Current | Identical? |
|---|---|---|---|
| `TARGET_IRIS_WORLD_RADIUS` | `0.112` | `0.112` | **YES** |
| `EYE_L_UV.center` | `(0.3323, 0.5447)` | `(0.3323, 0.5447)` | **YES** |
| `EYE_L_UV.coverRad` | `(0.0176, 0.0168)` | `(0.0176, 0.0168)` | **YES** |
| `EYE_L_UV.right` / `up` | `(-0.666, 0.746)` / `(0.749, 0.663)` | `(-0.666, 0.746)` / `(0.749, 0.663)` | **YES** |
| `EYE_L_UV.worldScale` | `(6.595, 6.620)` | `(6.595, 6.620)` | **YES** |
| `EYE_R_UV.center` | `(0.2846, 0.6062)` | `(0.2846, 0.6062)` | **YES** |
| `EYE_R_UV.coverRad` | `(0.0212, 0.0204)` | `(0.0212, 0.0204)` | **YES** |
| `EYE_R_UV.right` / `up` | `(-0.451, 0.893)` / `(0.919, 0.395)` | `(-0.451, 0.893)` / `(0.919, 0.395)` | **YES** |
| `EYE_R_UV.worldScale` | `(6.270, 6.617)` | `(6.270, 6.617)` | **YES** |
| `lookShift` multiplier | `(0.22, 0.16)` | `(0.20, 0.14)` | Minor (`-9%`) |
| `screenCenterRef` gaze offset | None (global NDC) | Subtracts live projected head NDC | Added in Phase 8 |

---

## 2. Problem 1 — Visible Line During Eye Closure (`CONFIRMED`)

### Evidence Screenshots (Host-Inspected)
- **`0% Open` (restored `v5.3`):** [diag_open_v53_restored.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase82/diag_open_v53_restored.png)
- **`50%` Mid-Blink Close-Up (`Face Zoom: ON`):** [diag_blink_50_closeup.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase82/diag_blink_50_closeup.png)
- **`100% Closed` Close-Up (`Face Zoom: ON`):** [diag_blink_100_closed_closeup.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase82/diag_blink_100_closed_closeup.png)

*(Subagent also inspected `25%`, `75%`, `Wink L`, and `Wink R` interactively in the same `Face Zoom: ON` session — confirmed the exact same artifact in `75%`, `100% Closed`, and `Wink R`.)*

### Exact Root Causes (Three Verified Sources)

1. **Primary Root Cause — `seamFix` is Gated Strictly on `uHappy > 0.02`, NOT Blink/Wink/Sleepy!**  
   - **File & location:** [LumiMeshyV62Model.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiMeshyV62Model.tsx#L499-L508)
   - In `diag_blink_100_closed_closeup.png`, even at `100% Closed`, a **razor-thin bright-blue/dark-blue crescent line** sits clearly underneath the viewer-right closed eyelid (`~7:30 → 3:00 o'clock`), matching the **exact baked Meshy UV-seam bleed** (`uv = 0.94..0.98, 0.88..0.90` on the adjacent cheek UV island).
   - That existing fix **already** exists in the shader, **but** line `500` runs `if (uHappy > 0.02)` using `smoothstep(0.02, 0.28, uHappy)`. During **`blink`**, **`doubleBlink`**, **`wink`**, and **`sleepy`**, `uHappy === 0.0`, so `seamFix` is **0.0** and the raw baked blue cheek-island strip stays 100% exposed!

2. **Secondary Cause — Mid-Blink `softCrease` Dark Leading-Edge Line (`25%–75%`)**  
   - **File & location:** [LumiMeshyV62Model.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiMeshyV62Model.tsx#L447-L452)
   - `gentleEdge = smoothstep(0.28, 0.45, upperClose) * (1.0 - smoothstep(0.68, 0.86, upperClose))` explicitly mixes `#252B3B` (`uLashColor`) at `55%` intensity horizontally across `upperEdge`, drawing the dark gray-blue line visible across the middle of the iris in `diag_blink_50_closeup.png`.

3. **Contributing Cause — `socketMask` Outer Edge Band (`coverR ∈ [0.92, 1.16]`)**  
   - **File & location:** [LumiMeshyV62Model.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiMeshyV62Model.tsx#L393-L454)
   - Right at `coverR ∈ [0.92, 1.16]`, `gLidCoverage` feathers out, transitioning rapidly from smooth flattened lid back to bumped Meshy normal map + raw baked outer socket rim — producing the faint step/notch seen at `~7:30 o'clock` on `diag_blink_100_closed_closeup.png`.

### Recommended Minimal Fix (NOT Yet Applied)
1. Drive the existing viewer-right `seamFix` from **`max(uHappy, clamp(uUpperR * 1.15, 0.0, 1.0))`** (strictly active whenever `EYE_R` closes via Happy, Blink, Double-Blink, Wink R, or Sleepy — zero effect when open!).
2. Soften or remove `softCrease`'s dark `#252B3B` tint during fast blinks (`upperClose` transition) so the descending lid edge blends smoothly as plush cream fur (`lidCol * 0.96`).
3. Slightly widen `socketMask` feathering during closed-lid states only (`uUpper > 0.7`) to eliminate the `~7:30 o'clock` rim notch.
- **Risk Assessment:** **Very low** — shader-only, zero GLB/texture/UV edits, zero impact on open-eye proportions or existing `v5.3` alignment, instantly reversible.

---

## 3. Problem 2 — Front Paw Click Behavior (`CONFIRMED`)

### Verbatim Browser Raycast Logs (`http://127.0.0.1:5173/?diag=82`, `1280×800`)

| Target Tested | Pointer `(x, y)` | DOM Element | Hit Mesh | World Hit | Local Hit (rest) | Detected Zone | Dispatched? | `pawState` |
|---|---|---|---|---|---|---|---|---|
| **Left Paw** | `(925, 625)` | `canvas` | `Lumi_Meshy_Single` | `(1.144, -0.880, 0.168)` | `(-0.002, 0.183, 0.165)` | `pawLeft` | `true` | `hop=1.00 lean=-1.00 side=-1 pulse=1.00` |
| **Left Foreleg** | `(925, 560)` | `canvas` | `Lumi_Meshy_Single` | `(1.072, -0.558, 0.449)` | **`(-0.040, 0.444, 0.450)`** | **`belly` *(WRONG!)*** | `true` | `hop=0.00 lean=-0.10 side=-1 pulse=0.04` |
| **Left Toe** | `(915, 665)` | `canvas` | `Lumi_Meshy_Single` | `(1.044, -0.958, 0.443)` | `(-0.074, 0.096, 0.450)` | `pawLeft` | `true` | `hop=1.00 lean=-1.00 side=-1 pulse=1.00` |
| **Right Paw** | `(1015, 625)` | `canvas` | `Lumi_Meshy_Single` | `(1.420, -0.810, 0.426)` | `(0.272, 0.271, 0.363)` | `pawRight` | `true` | `hop=1.00 lean=1.00 side=1 pulse=1.00` |
| **Right Foreleg** | `(1015, 560)` | `canvas` | `Lumi_Meshy_Single` | `(1.413, -0.563, 0.426)` | `(0.248, 0.437, 0.366)` | `pawRight` | `true` | `hop=1.00 lean=1.00 side=1 pulse=1.00` |
| **Right Toe** | `(1025, 665)` | `canvas` | `Lumi_Meshy_Single` | `(1.444, -0.946, 0.480)` | `(0.291, 0.081, 0.412)` | `pawRight` | `true` | `hop=1.00 lean=1.00 side=1 pulse=1.00` |

### Exact Root Causes

1. **NOT Blocked by CSS / OrbitControls / Transforms:** Every click hit `dom=canvas` and `mesh=Lumi_Meshy_Single` cleanly; `worldToLocal` returned exact rest-space meters.
2. **Confirmed Zone Cutoff Bug (Left Foreleg Misclassified as `belly`):**  
   - **File & location:** [LumiMeshyV62Model.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiMeshyV62Model.tsx#L53-L68)
   - Clicking Left Foreleg `(925, 560)` hit `local.y = 0.444`, just **`4 mm` above** the `y < 0.44` threshold (while Right Foreleg at `local.y = 0.437` barely squeaked in by `3 mm`). In addition, clicking between `x = -0.08..+0.16` above `y = 0.30` triggers `inCenterChestTip` → `belly`.
3. **Confirmed Root Limitation of Visible "Paw Motion":**  
   - Because `lumi-meshy-v62e.glb` is a **single fused rigid mesh** (no front-paw bone), `pawWave` currently animates `rootRef.position.y` (`0.085 m` hop) + `rootRef.rotation.z` (`±0.095 rad` lean) + single-eye wink + ear flick + tail wag. Both paws stay rigidly glued relative to the torso, so the user sees a whole-cat wobble/wink rather than an isolated lifted paw!

### Recommended Minimal Fix (NOT Yet Applied)
1. Raise the front foreleg threshold cleanly on both sides to match the exact leg-to-shoulder boundary (`y < 0.50` outside the center chest V-tuft triangle) so Left and Right forelegs classify symmetrically.
2. Add a subtle, **100%-seamless GPU vertex micro-bounce** (`uPawBounceL` / `uPawBounceR`, max `0.035–0.045 m` gentle cushion lift strictly across the clicked front toes) — **OR** keep the honest whole-side lean/double-hop + playful wink/ear-flick/tail-wag and document clearly that `v6.2e` is a fused single-shell mesh (no skeletal arm lift without Blender retopology).
- **Risk Assessment:** Zone boundary fix = **Zero risk**; GPU paw micro-lift = **Low–Moderate risk** (must visually verify zero stretching near floor shadow at max amplitude).

---

## 4. Temporary Diagnostic Files Added (Clean Removal After Sign-Off)
- [src/components/experimental/Phase82DiagOverlay.tsx](file:///d:/DLUMI%20Interactive/src/components/experimental/Phase82DiagOverlay.tsx) *(strictly DEV-only, gated behind `import.meta.env.DEV && ?diag=82`)*
- Small read-only `?diag=82` hooks in `App.tsx`, `LumiController.tsx`, `LumiMeshyV62Model.tsx` *(zero effect in normal mode or production build)*
- **Untouched:** `lumi-meshy-v62e.glb`, all previous GLBs, `PrePhase8_Checkpoint`, `LumiModel.tsx`, and all textures/UVs.

**Stopping here per Phase 8.2 instructions. Awaiting your approval before applying the minimal eye-blink and paw-zone fixes.**
