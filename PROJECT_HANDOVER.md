# DLUMI Interactive — Project Handover & Full Technical Checkpoint

**Checkpoint Date:** 2026-12-24  
**Project Root:** `D:\DLUMI Interactive`  
**Stack:** React 18 · TypeScript · Vite `6.4.6` · Three.js · React Three Fiber · `@react-three/drei` · GSAP · Tailwind CSS  
**Local Tools:** Portable Blender `5.3.1` (`D:\tools\blender-5.3.1\blender.exe`) · Git `2.55.0` · Git LFS `3.7.1` · GitHub CLI `2.106.0`  
**Git Status:** Connected to private GitHub repo `https://github.com/ferassay-tech/dlumi-interactive` (branch `main`, baseline `b26d4d0`, Phase 10 promotion committed & pushed).  
**Deployment Status:** Local + private GitHub only. No production deployment has been made.

---

## 1. Current Environment & Running Servers

| Item | Value |
|---|---|
| Project Directory | `D:\DLUMI Interactive` |
| Active LUMI Dev Server | **Port `5174`** (`npm run dev -- --host 127.0.0.1 --port 5174 --strictPort`, PID `12984`) |
| Default Official Hero URL | `http://127.0.0.1:5174/` (serves **`meshy-v62f`**) |
| Rollback Comparison URL | `http://127.0.0.1:5174/?character=meshy-v62e` (serves preserved `meshy-v62e`) |
| Other User Project Port | **Port `5173`** — **DO NOT STOP, RESTART, OR MODIFY** |
| Occupied Neighbor Port | Port `5175` was observed occupied during port scan; `5176–5180` were free |

> **Important:** Future LUMI development servers must always run on port `5174` or another verified free port (starting at `5176` if `5174` is busy). Never terminate processes on port `5173`.

---

## 2. Model Versions & Feature Switch

Character selection is centralized in [lumiCharacter.ts](file:///d:/DLUMI%20Interactive/src/config/lumiCharacter.ts) (SHA-256 `E4205AC186E4360CC2FBA444800E3BE4A882082EA45B92FA2505CE429A40BA15`):

- **Official Default Hero (Promoted Phase 10):** **`lumi-meshy-v62f.glb`** (`868,084` bytes / `0.83 MB`, SHA-256 `E24A9E0F10F13E1F3C81AC4D9A08275B25ED979548D6424F100005F15BAA5D21`)
  - `DEFAULT_LUMI_CHARACTER = 'meshy-v62f'`
  - Loaded automatically at `/`.
  - Build-time override: `VITE_LUMI_CHARACTER=meshy-v62f`
- **Preserved Rollback Model:** **`lumi-meshy-v62e.glb`** (`868,080` bytes / `0.83 MB`, SHA-256 `59BB0DA41B9197AEB7C0CABD130FB554349F2E5CD618931FC7066A8C114537D3`)
  - Instant URL rollback: `/?character=meshy-v62e` (or `?character=v62e`)
  - Preserved untouched both locally and in Git LFS.
- **Additional Rollback / Fallback Options (all preserved intact):**
  - `/?character=meshy-v62` → `public/models/lumi-meshy-v62.glb`
  - `/?character=procedural-v21` → [LumiModel.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiModel.tsx) (also automatic WebGL / GLB-load failure fallback via [CharacterFallbackBoundary.tsx](file:///d:/DLUMI%20Interactive/src/components/character/CharacterFallbackBoundary.tsx))
  - Dev-only fallback test flag: `/?testFallback=1`
- **All Preserved Historical GLBs (`public/models/`):**
  - `lumi.glb` (original procedural v2.1), `lumi-v1-backup.glb`, `lumi (2).glb` (raw Meshy source), `lumi-meshy-single.glb`, `lumi-meshy-single-opt.glb`, `lumi-meshy-v6.glb`, `lumi-meshy-v62.glb`, `lumi-meshy-v62b.glb`, `lumi-meshy-v62c.glb`, `lumi-meshy-v62d.glb`, `lumi-meshy-v62e.glb`, `lumi-meshy-v62f.glb`, `lumi-meshy-v63-blender.glb`, `lumi-meshy-v63-final.glb`, `lumi-meshy-v63d.glb`. Full hashes are recorded in [CHECKPOINT_SHA256_MANIFEST.txt](file:///d:/DLUMI%20Interactive/CHECKPOINT_SHA256_MANIFEST.txt).

---

## 3. Architecture Overview

| File | Responsibility |
|---|---|
| [src/config/lumiCharacter.ts](file:///d:/DLUMI%20Interactive/src/config/lumiCharacter.ts) | Single-point feature switch (`meshy-v62f` / `meshy-v62e` / `meshy-v62` / `procedural-v21`), GLB URL map, dev fallback test flag |
| [src/components/character/LumiController.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiController.tsx) | Full-viewport R3F Canvas, studio lighting, scroll choreography, `MeshyHeroStage` (pointer smoothing, head-NDC `screenCenterRef`, entrance pop-in), active-only GLB preloading, `LumiGroundShadow` |
| [src/components/character/LumiMeshyV62Model.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiMeshyV62Model.tsx) | Meshy shader rig: preserved `v5.3` eye UV shader + Phase 8.3 clean blink/seamFix, GPU head/ear/breath deformations, procedural plush tail (`Lumi_V62_Smooth_Tail`), Phase 8.4 localized front-paw lift (`aPawW` + pivot matrices), 14-zone raycast classifier |
| [src/components/character/InteractionZones.ts](file:///d:/DLUMI%20Interactive/src/components/character/InteractionZones.ts) | Interaction zone labels, reactions, and action dispatch metadata |
| [src/components/character/LumiModel.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiModel.tsx) | Original procedural v2.1 character (automatic fallback) |
| [src/components/character/CharacterFallbackBoundary.tsx](file:///d:/DLUMI%20Interactive/src/components/character/CharacterFallbackBoundary.tsx) | React error boundary triggering automatic procedural fallback on GLB / WebGL errors |
| [src/components/effects/FloatingElements.tsx](file:///d:/DLUMI%20Interactive/src/components/effects/FloatingElements.tsx) | Atmospheric frosted-glass spheres, pearl orbs, halo ring, sparkles |

---

## 4. Summary of Recent Completed Phases

### Prior Baseline (Archived & Verified)
- **Phases 1–6.2:** Procedural v2.1 baseline, Meshy extraction, `v5.3` symmetrical UV eye shader, refined continuous plush tail, rear-neck cleanup (`v6.2`).
- **Phases 6.3–6.3E:** Experimental Blender paw-separation/toe-bean branch archived separately (`lumi-meshy-v63-*.glb`, `PHASE63E_REPORT.md`); not used in production.
- **Phases 7–7.5:** Safe reversible integration (`v6.2`), rear-neck geometry (`v6.2b`) & AO stripe cleanup (`v6.2c`), convex upper back (`v6.2d`) & fullness (`v6.2e`), promoted `meshy-v62e` as active default (`PHASE75_PROMOTION_REPORT.md`).
- **Phases 8–8.3:** Restored exact `v5.3` eye UV constants + live `screenCenterRef` gaze centering; extended raycasting to 14 touch zones (`eyeLeft`/`eyeRight`/`earLeft`/`earRight`/`cheekLeft`/`cheekRight`/`head`/`nose`/`belly`/`body`/`pawLeft`/`pawRight`/`ear`/`tail`); fixed mid-blink line and `EYE_R` closure UV-seam sliver; fixed left-foreleg raycast boundary; removed temporary diagnostic overlay (`PHASE83_IMPLEMENTATION_REPORT.md`).

### Phase 8.4 — Independent Front-Paw Lift & Interaction System
- **Report:** [PHASE84_PAW_INTERACTION_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE84_PAW_INTERACTION_REPORT.md)
- **Modified File:** [LumiMeshyV62Model.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiMeshyV62Model.tsx) (SHA-256 `65908BEC6FBB6D32D2814019492EF81DD427E54C14449D2FB9626C6FDEECE6B7`)
- **Problem:** Paw clicks detected correctly (`pawLeft`/`pawRight`) but only drove whole-body `y` bounce and `z` roll, so both paws remained rigidly flat relative to each other.
- **Blender Safety Verification:** Measured a **6.8 cm empty gap** between front toes (`x ∈ [-0.035, +0.033]`, `z > 0.34, y < 0.15`). Rejected linear lift (`3.80×` stretch); validated soft rotational pivot lift (`scripts/test-paw-lift-v3.py`) with **0 overlapping vertices** and uniform toe lift (`dy = +7.6–7.8 cm`, `dz = +12.3–13.1 cm`, `p95 = 1.63× / 1.97×`).
- **Implementation:**
  - Added `aPawW` (`vec2`), `uPawLMat`/`uPawRMat`, `uPawLiftL`/`uPawLiftR` in `#include <beginnormal_vertex>` and `#include <begin_vertex>` around `PAW_L_PIVOT = (-0.16, 0.56, 0.28)` and `PAW_R_PIVOT = (+0.18, 0.56, 0.28)`.
  - Bumped `customProgramCacheKey` to `'lumi-meshy-v6.2e-p84-paw-lift'`.
  - Removed whole-body `tBodyY` jumping on paw clicks and `pawWave`; added gentle `0.022 rad` balance weight shift onto the opposite supporting paw and a smooth plateau lift + mini pat-wave return envelope.
  - Preserved eye shader, `v5.3` UV constants, tail, ears, nose, cheeks, belly, and GLBs untouched.
- **Evidence:** `qa-screenshots/phase84/` (`desktop_left_paw_lift.png`, `mobile_right_paw_lift.png`, `sym_rest_front.png`, `v3_pawL_front.png`, `v3_pawR_front.png`, `v3_pawR_3q.png`).

### Phase 9 — Experimental Rear Body Silhouette Refinement (`lumi-meshy-v62f.glb`)
- **Report:** [PHASE9_REAR_SILHOUETTE_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE9_REAR_SILHOUETTE_REPORT.md)
- **Files Created / Modified:**
  - New GLB: [lumi-meshy-v62f.glb](file:///d:/DLUMI%20Interactive/public/models/lumi-meshy-v62f.glb) (`868,084` bytes, SHA-256 `E24A9E0F...5D21`)
  - New Script: [build-meshy-v62f.py](file:///d:/DLUMI%20Interactive/scripts/build-meshy-v62f.py)
  - Updated: [lumiCharacter.ts](file:///d:/DLUMI%20Interactive/src/config/lumiCharacter.ts) (added opt-in `'meshy-v62f'` preview token only; default remains `'meshy-v62e'`)
- **Reference:** Side-view and rear-view panels of [lumi-turnaround.jpg](file:///d:/DLUMI%20Interactive/public/images/lumi-turnaround.jpg) *(no separate standalone image was attached to the prompt or workspace)*.
- **Geometry Changes:** `2,715 / 11,827` unique welded rear vertices shifted with 14 passes of gentle volume-preserving Taubin smoothing (`BACK_RUMP_Z = 0.104`, `BACK_UPPER_Z = 0.028`, `HIP_LAT_X = 0.028`, `RUMP_Y_SOFT_DROP = 0.004`, grounded low-base ease across `y = 0.015..0.11`).
  - Upper back (`y = 0.57`): `-0.4503 → -0.5081`
  - Rear torso (`y = 0.42`): `-0.4356 → -0.5221`
  - Hips/rump (`y = 0.27`): `-0.4017 → -0.5062`; (`y = 0.17`): `-0.3926 → -0.4969`
  - Low haunch (`y = 0.07`): `-0.3914 → -0.4441`
  - **Frozen (`0.000000 m` delta):** head/skull/eyes/ears/face/neck (`y ≥ 0.85`), chest/front torso/legs/paws (`z ≥ -0.06`), floor plane (`y ≤ 0.015`). Tail geometry/placement unchanged (`+0.141 m` outer clearance at `x = +0.32`).
- **Evidence:** `qa-screenshots/phase9_rear/` (`26` PNGs + `final_inspection/` with 5 `1200×1200` Blender studio views at `90°`, `135°`, `180°`, `225°`, `270°` and `live_v62f_180_direct_rear_with_tail.png`).

### Phase 9.1 — Custom `LumiGroundShadow` Contact Shadow Fix
- **Report:** [PHASE91_SHADOW_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE91_SHADOW_REPORT.md)
- **Modified File:** [LumiController.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiController.tsx) (SHA-256 `2441BD6002CD01E69B87B094BFB58876F2D31CAECEDE14659D2891EA5D0D49A9`)
- **Root Causes Found:**
  1. Drei's `<ContactShadows frames={1} />` ran `scene.overrideMaterial = depthMaterial` over the entire scene, baking `FloatingElements` orbs and halo ring as detached dark floor smudges on rear/3-4 orbits.
  2. `frames={1}` baked on frame 1 during initial entrance before the scene settled.
  3. Plane sat at `y = +0.01` (`1 cm` above paw bottoms) with `scale = 4.2` and `blur = 2.4`.
- **Implementation:** Replaced `<ContactShadows>` with `LumiGroundShadow` — a single 512×512 soft radial AO `CanvasTexture` mapped to Lumi's local XZ ground plane (`2.4 × 2.4 m`, `y = -0.002`, `renderOrder={1}`, `depthWrite={false}`, `toneMapped={false}`, disposed on unmount) aligned under seated body/rump, left/right hind haunches, left/right front paws, and the sweeping tail curve.
- **Performance Impact:** Tree-shook `ContactShadows`, `HorizontalBlurShader`, and `VerticalBlurShader` out of the `r3f` chunk (`416.24 kB → 412.10 kB`, net `-0.66 kB` gzipped bundle). Eliminated 2 `WebGLRenderTarget` allocations and extra depth/blur passes; 0 extra scene passes per frame, 0 flicker.
- **Evidence:** `qa-screenshots/phase91_shadow/` (`before_180_direct_rear.png` vs `after_180_direct_rear.png`, `before_240_opposite_rear3q.png` vs `after_240_opposite_rear3q.png`).

### Phase 10 — Promote `lumi-meshy-v62f.glb` as Official Default Hero
- **Report:** [PHASE10_PROMOTION_REPORT.md](file:///d:/DLUMI%20Interactive/PHASE10_PROMOTION_REPORT.md)
- **Modified File:** [lumiCharacter.ts](file:///d:/DLUMI%20Interactive/src/config/lumiCharacter.ts) (changed `DEFAULT_LUMI_CHARACTER` from `'meshy-v62e'` to `'meshy-v62f'`; SHA-256 `E4205AC1...BA15`).
- **Preserved:** `lumi-meshy-v62e.glb` untouched and selectable via `/?character=meshy-v62e`; both `v6.2e` and `v6.2f` preserved in Git LFS.
- **Verification:** `tsc -b` (`0` errors), `vite build` (`index-D4180g8F.js`: `172.41 kB` / `57.35 kB` gz), HTTP `200` on port `5174` for `/`, `/models/lumi-meshy-v62f.glb`, `/models/lumi-meshy-v62e.glb`, plus manual user browser inspection and explicit approval.
- **Backups:** `D:\DLUMI_Backups\PrePhase10_Promotion\2026-12-24\` and `D:\DLUMI_Backups\PostPhase10_Promotion\2026-12-24_v62f_Hero\`.

---

## 5. Backups Inventory (`D:\DLUMI_Backups\`)

### Key Phase 9, 9.1 & 10 Backups (All Verified Against `SHA256_MANIFEST.txt`)
| Backup Directory | Status | Files | Manifest | Notes |
|---|---|---|---|---|
| `D:\DLUMI_Backups\PrePhase9_RearSilhouette\2026-12-23\` | **INCOMPLETE / SUPERSEDED** | 1 | No | Interrupted copy during restart (`lumi-meshy-v62e.glb` hash `91687547...`, does NOT match valid `59BB0DA4...`). Left untouched for audit trail — **do not restore from this folder.** |
| `D:\DLUMI_Backups\PrePhase9_RearSilhouette\2026-12-23_Verified\` | **VERIFIED (`3/3`)** | 4 | Yes | Clean pre-sculpt backup (`lumi-meshy-v62e.glb` `59BB0DA4...`, `lumiCharacter.ts` `A784EAD1...`, `LumiMeshyV62Model.tsx` `65908BEC...`). |
| `D:\DLUMI_Backups\PostPhase9_RearSilhouette\2026-12-23_v62f\` | **VERIFIED (`10/10`)** | 11 | Yes | `lumi-meshy-v62f.glb`, updated `lumiCharacter.ts`, `build-meshy-v62f.py`, `PHASE9_REAR_SILHOUETTE_REPORT.md`, and 6 key PNGs. |
| `D:\DLUMI_Backups\PostPhase91_Shadow\2026-12-23_Phase91\` | **VERIFIED (`6/6`)** | 7 | Yes | `LumiController.tsx` (`2441BD60...`), `PHASE91_SHADOW_REPORT.md`, and 4 before/after shadow PNGs. |
| `D:\DLUMI_Backups\PrePhase10_Promotion\2026-12-24\` | **VERIFIED (`1/1`)** | 1 | No | Pre-promotion `lumiCharacter.ts` (`4DBCAD17...`). |
| `D:\DLUMI_Backups\PostPhase10_Promotion\2026-12-24_v62f_Hero\` | **VERIFIED** | 5+ | Yes | Post-promotion `lumiCharacter.ts` (`E4205AC1...`), `PHASE10_PROMOTION_REPORT.md`, `CURRENT_STATUS.md`, `PROJECT_HANDOVER.md`, `CHECKPOINT_SHA256_MANIFEST.txt`. |

### Additional Preserved Checkpoints
- `PrePhase84_Checkpoint\2026-12-23_PrePhase84\` (1 file: pre-Phase 8.4 `LumiMeshyV62Model.tsx`)
- `PostPhase84_Checkpoint\2026-12-23_Phase84\` (10 files + `SHA256_MANIFEST.txt`, verified `9/9`)
- `PrePhase91_Shadow\2026-12-23\` (1 file: pre-Phase 9.1 `LumiController.tsx`, SHA-256 `8357F650...`)
- Earlier checkpoints intact: `PreRestart_Checkpoint`, `PrePhase63C_Checkpoint`, `PostPhase63C_Checkpoint`, `PostPhase63D_Checkpoint`, `PostPhase63E_Checkpoint`, `PrePhase7_Checkpoint`, `PostPhase7_Checkpoint`, `PostPhase72_Checkpoint`, `PostPhase73_Checkpoint`, `PostPhase74_Checkpoint`, `PrePhase75_Checkpoint`, `PostPhase75_Checkpoint`, `PrePhase8_Checkpoint`, `PostPhase83_Checkpoint`.

---

## 6. Verification Status Matrix

### Completed & Passed
| Check | Result |
|---|---|
| `tsc -b` (TypeScript check) | **PASS** (`0` errors, post-Phase 9.1) |
| `vite build` (Production build) | **PASS** (`dist/assets/index-BYjy19tC.js`: `172.41 kB` / `57.35 kB` gz; `r3f-DZQ-kBoT.js`: `412.10 kB` / `132.34 kB` gz; `three-DGaqBc2v.js`: `683.97 kB` / `176.35 kB` gz; `gsap-DdEiTQuA.js`: `70.90 kB` / `27.95 kB` gz) |
| Phase 8.4 paw lift (desktop `1280×800` & mobile `390×844`) | **PASS** — left/right paw toes & upper forelegs lift independently, opposite paw planted, `0` console errors |
| Phase 9 `v6.2f` camera angles (`90°`, `135°`, `180°`, `225°`, `270°` Blender + `~83°`, `~146°`, `~178°`, `~240°` live) | **PASS** — smooth rounded arch & rump, grounded base, tail root attached |
| Phase 9 `v6.2f` interaction regression (Left Paw Tap, Right Paw Tap, Nose Boop, Tail Swish) | **PASS** — all 4 fired cleanly, `0` console errors |
| Phase 9.1 `LumiGroundShadow` (desktop `0°`, `~90°`, `~145°`, `~180°`, `~240°` + mobile `390×844` `0°` & `~180°`) | **PASS** — detached orb/halo smudges eliminated, crisp grounded shadow under paws/rump/tail, `0` console errors |
| Phase 10 default promotion (`tsc -b` + `vite build` + port `5174` HTTP + manual user browser inspection) | **PASS** — `index-D4180g8F.js` (`172.41 kB` / `57.35 kB` gz), `/` serves `meshy-v62f`, `/?character=meshy-v62e` preserved, user approved |

### NOT Performed / Pending
| Check | Reason / Status |
|---|---|
| Automated webview browser check post-Phase 10 edit on port `5174` | No active webview browser window connected to Language Server; user manually inspected both `v6.2f` and `v6.2e` and approved promotion. |
| Full re-test of all 14 zones & all 5 moods specifically on `v6.2f` post-Phase 9.1 | Not re-run after `LumiGroundShadow` change. |
| Production hosting deployment | **NOT performed** (private GitHub repo only; local build verified). |

---

## 7. Known Visual Limitations & Open Decisions
1. **Fused single-shell mesh (no skeletal joints / toe beans):** Phase 8.4 paw lifts are smooth localized rotational bends (`~7.6 cm` lift) rather than high articulated arm waves revealing pink toe beans (archived in isolated `v6.3` work).
2. **Pre-existing lower-back seam (inherited from `v6.2e`):** Visible in unobstructed tail-off Blender renders (`90°`/`135°`, faint V-line in `180°`); covered cleanly by the live procedural tail on the website.
3. **Subtle tubular tail root in direct `180°` rear view:** Tail emerges cleanly with zero floating/clipping, reading slightly cylindrical close up at the low coccyx seam.
4. **Right paw angle perspective:** On a strictly straight-on desktop front view, the viewer-right paw lift reads slightly subtler than the viewer-left lift due to natural model yaw/shadow angle; both read clearly in 3/4 and mobile views.
5. **Static AO footprint for fallback:** `LumiGroundShadow` is calibrated to the Meshy `v6.2e`/`v6.2f` ground footprint; if the rare `procedural-v21` fallback activates, the shadow remains centered beneath the character without dynamic light-direction projection.
6. **Resolved (Phase 10):** `lumi-meshy-v62f.glb` is now promoted as the official default Hero (`DEFAULT_LUMI_CHARACTER = 'meshy-v62f'`), with `lumi-meshy-v62e.glb` preserved for instant rollback via `/?character=meshy-v62e`.
