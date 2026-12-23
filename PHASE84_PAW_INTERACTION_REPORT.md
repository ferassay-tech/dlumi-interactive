# LUMI — Phase 8.4 Report: Visible Independent Front-Paw Interaction

**Date:** 2026-12-23  
**Active Hero Model:** `public/models/lumi-meshy-v62e.glb` (unchanged, `0.83 MB`)  
**Modified Source File:** [LumiMeshyV62Model.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiMeshyV62Model.tsx) (only file modified)  
**Pre-Phase 8.4 Rollback:** `D:\DLUMI_Backups\PrePhase84_Checkpoint\2026-12-23_PrePhase84\`

---

## 1. Root Cause Diagnosed
- Raycasting and side dispatch from Phase 8.3 were already working cleanly (`pawLeft`, `pawRight`, upper forelegs).
- However, because `lumi-meshy-v62e.glb` is a single fused mesh without skeletal paw joints, clicking either paw only animated whole-body channels (`rootRef.current.position.y` bounce up to `0.085–0.15 m` and `rootRef.current.rotation.z` roll `-0.095 rad`). Both paws stayed rigidly welded flat relative to each other, making clicks look like the whole kitten randomly hopped instead of lifting the tapped paw.

---

## 2. Blender Topology & Deformation Safety Verification
Using portable Blender `5.3.1` (`D:\tools\blender-5.3.1\blender.exe`), we measured the front-paw geometry directly on `lumi-meshy-v62e.glb` (glTF Y-up):

- Clean **6.8 cm empty gap** between the front toes at `z > 0.34, y < 0.15`: left paw `x ≤ -0.035` (`mean -0.174`), right paw `x ≥ +0.033` (`mean +0.194`).
- An initial linear upward/forward translation test (`scripts/audit-paw-lift-safety.py`) caused `3.80×` edge stretch near `z = 0.292` and was rejected.
- Switching to a **soft rotational pivot lift** around each shoulder/elbow (`PAW_L_PIVOT = (-0.16, 0.56, 0.28)`, `PAW_R_PIVOT = (+0.18, 0.56, 0.28)`) with narrow gap-aligned `smoothstep` weights achieved **zero overlap (`0` shared vertices)** and clean, uniform lift across all toes on both paws (`scripts/test-paw-lift-v3.py`).
  - Blender stretch metrics at `-0.28 rad`, `+0.035 m` tuck:
    - **Left paw:** `dy = +7.6 cm, dz = +12.3 cm | p95 = 1.63×, p99 = 2.11×` (peak edge on underside floor patch)
    - **Right paw:** `dy = +7.8 cm, dz = +13.1 cm | p95 = 1.97×, p99 = 2.30×` (peak edge on underside floor patch)
  - Note: A small inner-toe skew observed on the right paw in the first symmetrical render (`sym_pawR_front.png`) was eliminated by aligning the right inner taper (`smoothstep(x, 0.038, 0.066)`) to the exact measured gap (`v3_pawR_front.png`).

---

## 3. Changes Implemented (`LumiMeshyV62Model.tsx`)
Strictly scoped to front-paw vertex deformation and paw-click body balance — **zero changes** to the eye shader, `v5.3` UV constants, blink/wink/seamFix logic, tail mesh/shader, ears, nose, cheeks, belly, `InteractionZones.ts`, GLB assets, or fallback architecture.

- Added `aPawW` (`vec2`: `x = left`, `y = right`) vertex attribute with zero-overlap masks keeping chest, belly, hind paws, and the opposite front paw at `0.00`.
- Added `uPawLMat`, `uPawRMat`, `uPawLiftL`, `uPawLiftR` uniforms and updated `#include <beginnormal_vertex>` and `#include <begin_vertex>` so normals and vertices rotate cleanly around `PAW_L_PIVOT` / `PAW_R_PIVOT` with subtle toe tuck (`0.032 m` max).
- Bumped `customProgramCacheKey` to `'lumi-meshy-v6.2e-p84-paw-lift'`.
- Replaced whole-body paw jumping (`tBodyY` bounce removed for paw clicks and `pawWave` UI action; `tBodyY` kept on `playful` only) with a grounded, gentle `0.022 rad` balance weight shift onto the opposite supporting paw.
- Added a smooth plateau lift + mini pat-wave envelope (`Math.pow(Math.sin(pProg * Math.PI), 0.52) * (0.86 + 0.14 * Math.sin(pProg * Math.PI * 3.0))`) so the tapped paw rises clearly, holds visibly with a cute bounce, and settles flush back to rest.

---

## 4. Build Verification
- `tsc.cmd -b`: **PASS** (`exit 0`, 0 errors)
- `vite.cmd build`: **PASS** (`exit 0`, `25.90s`)
  - `dist/index.html`: `1.89 kB` (`0.91 kB` gzipped)
  - `dist/assets/index-B-6MsZqP.js`: `171.30 kB` (`56.87 kB` gzipped, `+0.51 kB` gzipped vs Phase 8.3)
  - `dist/assets/index-BLEl-HzT.css`: `31.31 kB` (`6.45 kB` gzipped)

---

## 5. Live Browser QA (`http://127.0.0.1:5173/`)
- **Load & Health:** `48/48` network requests succeeded (`0` failed), `0` console / WebGL / shader errors across desktop and mobile.
- **Desktop `1280×800` Tests:**
  - **Left front paw toes `(865, 675)`:** Triggered `Left Paw Tap!` — viewer-left paw clearly lifted off the floor, viewer-right paw planted flat, body grounded, settled flush after `1.8s`.
  - **Right front paw toes `(975, 678)`:** Triggered `Right Paw Tap!` — viewer-right paw lifted independently while viewer-left paw stayed planted flat; settled flush after `1.8s`.
  - **Left upper foreleg `(845, 600)`:** Triggered `Left Paw Tap!` — viewer-left paw lifted independently.
  - **Right upper foreleg `(980, 600)`:** Triggered `Right Paw Tap!` — viewer-right paw lifted independently.
  - **3/4 Rotated Inspection `(950, 660)`:** Foreground right paw visibly lifted off the floor with clean chest fur, inner gap, and planted opposite paw; no holes, tears, or distortion.
  - **Regression Spot-Checks:** Nose Boop `(942, 382)` (`Nose Boop!`), Tail Swish `(1090, 550)` (`Tail Swish!`), open eyes symmetrical at rest.
- **Mobile `390×844` Tests:**
  - Left paw tap `(162, 670)` → `Left Paw Tap!`, viewer-left paw lifted while viewer-right remained flat.
  - Right paw tap `(228, 670)` → `Right Paw Tap!`, viewer-right paw lifted cleanly while viewer-left remained flat.
  - `0` console errors.

### Saved Visual Evidence (`qa-screenshots/phase84/`)
- `desktop_left_paw_lift.png` — Live desktop `1280×800` left-paw lift (`Left Paw Tap!`)
- `mobile_right_paw_lift.png` — Live mobile `390×844` right-paw lift (`Right Paw Tap!`)
- `sym_rest_front.png` — Blender rest baseline
- `v3_pawL_front.png` — Blender left-paw lift verification
- `v3_pawR_front.png`, `v3_pawR_3q.png` — Blender right-paw lift verification (front & 3/4)

---

## 6. Known Limitations
- Because `lumi-meshy-v62e.glb` is a fused single-shell mesh without detached paw geometry or sculpted toe-bean pads, the lift is a localized front-leg rotational bend (~7.6 cm rise, ~12–13 cm forward swing) rather than a high waving arm revealing underside pink toe beans (those remain isolated in the archived `v6.3` experimental work).
- From a strictly straight-on desktop front view, the viewer-right paw's lift reads slightly subtler than the viewer-left paw's lift due to slight natural model yaw and shadow perspective, though both are clearly lifted in mobile and 3/4 views.
- OrbitControls scroll-wheel zoom is disabled on `#hero`/`#interact` so normal page scrolling works seamlessly.
