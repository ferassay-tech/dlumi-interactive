# LUMI — Phase 7.5: Promote `lumi-meshy-v62e.glb` to Active Local Hero

**Date:** 2026-12-22  
**Active Default Hero:** **`meshy-v62e`** (`public/models/lumi-meshy-v62e.glb`, `0.83 MB`)  
**Automatic Fallback:** Untouched **Procedural v2.1** (`LumiModel.tsx` / `public/models/lumi.glb`)  
**Deployment Status:** **Local integration & QA only — NOT deployed, published, or pushed to GitHub.**

---

## 1. Files Changed (Complete List)

- [src/config/lumiCharacter.ts](file:///d:/DLUMI%20Interactive/src/config/lumiCharacter.ts) — Set `DEFAULT_LUMI_CHARACTER = 'meshy-v62e'`; added `LUMI_ENGINE_MODEL_URLS` mapping; preserved instant runtime/env rollbacks for `'meshy-v62e'`, `'meshy-v62'`, and `'procedural-v21'`.
- [src/components/character/LumiController.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiController.tsx) — Loads `devFallbackTestUrl ?? LUMI_ENGINE_MODEL_URLS[engine]` whenever `engine !== 'procedural-v21'`; calls `useGLTF.preload(...)` **strictly for the active engine GLB** (saves `0.82 MB` on every initial load); keeps `<CharacterFallbackBoundary>` → `<LumiModel />` automatic fallback and `webglcontextlost` recovery.
- [src/components/character/LumiMeshyV62Model.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiMeshyV62Model.tsx) — Removed only the unconditional bottom-level `useGLTF.preload(MESHY_V62_URL)` so the inactive `v6.2` rollback GLB is not downloaded unnecessarily. **100% of eye shader, blinking, winking, expressions, tracking, tail animation, and interaction logic is unchanged.**

### Preserved 100% Untouched
- All GLBs: `lumi.glb`, `lumi-v1-backup.glb`, `lumi-meshy-v62.glb`, `lumi-meshy-v62b.glb`, `lumi-meshy-v62c.glb`, `lumi-meshy-v62d.glb`, `lumi-meshy-v62e.glb` (verified SHA-256 unchanged!)
- All Blender projects (`blender/*.blend`), scripts (`scripts/*.py`), `v6.3` / `v6.3D` experimental components, and `LumiModel.tsx`.

---

## 2. Instant Rollback Switches

| Mode | URL Override (no rebuild) | Build-Time / Source |
|---|---|---|
| **Active `v6.2e` (default)** | `/?character=meshy-v62e` | `DEFAULT_LUMI_CHARACTER = 'meshy-v62e'` |
| **Rollback `v6.2`** | `/?character=meshy-v62` | `VITE_LUMI_CHARACTER=meshy-v62` |
| **Rollback Procedural `v2.1`** | `/?character=procedural-v21` | `VITE_LUMI_CHARACTER=procedural-v21` |
| **Real Fallback QA (dev only)** | `/?testFallback=1` | Triggers `procedural-v21-fallback` |

---

## 3. Build & Performance Verification

- **TypeScript (`tsc.cmd -b`):** Passed (`exit 0`, `0` errors)
- **Production Build (`vite.cmd build`):** Passed (`exit 0`, `2194` modules transformed)
  - `dist/index.html`: `1.89 kB` (`0.92 kB` gzip)
  - `dist/assets/index-CbhyTG6J.css`: `31.39 kB` (`6.49 kB` gzip)
  - `dist/assets/gsap-DdEiTQuA.js`: `70.90 kB` (`27.95 kB` gzip)
  - `dist/assets/index-DTFIOGd9.js`: `162.59 kB` (`54.47 kB` gzip — **zero `v6.3`/`v6.3D`/comparison code bundled**)
  - `dist/assets/r3f-Oopumbz8.js`: `416.24 kB` (`133.46 kB` gzip)
  - `dist/assets/three-BHt0O8NA.js`: `683.97 kB` (`176.36 kB` gzip)
- **Network efficiency:** Confirmed `/models/lumi-meshy-v62e.glb` loaded with `HTTP 200` and `/models/lumi-meshy-v62.glb` was **NOT requested** (`0` wasted preload bytes).
- **Load timing (browser QA):** `~3.4s` from `domcontentloaded` (`~10.7s` cold headless navigation including software WebGL initialization).

---

## 4. Visual & Functional QA Results (Host-Inspected)

| Check | Status | Evidence |
|---|---|---|
| **Before (`v6.2` Hero, Phase 7)** | Baseline | [after_desktop_hero.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase7/after_desktop_hero.png) |
| **After: Desktop Hero (`1280×800`, `meshy-v62e`)** | PASS (`0` errors, gaze tracks cursor, ears clear below navbar, paws grounded) | [hero_desktop_v62e.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase75/hero_desktop_v62e.png) |
| **After: Hero Orbit Side Profile (`meshy-v62e`)** | PASS (smooth convex upper-back curve, spotless rear neck, zero tail clipping; `3/4 L`, `3/4 R`, `Back` also verified) | [hero_side_v62e.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase75/hero_side_v62e.png) |
| **After: `#interact` + `#personality` Moods (`Friendly`)** | PASS (`Boop Nose` counter incremented to `1`; `Curious`, `Playful`, `Sleepy`, `Friendly` `^^` eyes spotless, `0` errors) | [personality_friendly_v62e.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase75/personality_friendly_v62e.png) |
| **After: Mobile Hero (`390×844`, `meshy-v62e`)** | PASS (full body + grounded paws inside fold, clear below `Orbit view`, `0` overflow, tap triggered `Belly Stretch`) | [hero_mobile_v62e.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase75/hero_mobile_v62e.png) |
| **Rollback `?character=meshy-v62`** | PASS (`data-lumi-engine="meshy-v62"`, `HTTP 200`, `0` errors) | Browser QA verified |
| **Rollback `?character=procedural-v21`** | PASS (`data-lumi-engine="procedural-v21"`, `0` errors) | Browser QA verified |
| **Rollback `?character=meshy-v62e`** | PASS (`data-lumi-engine="meshy-v62e"`, `HTTP 200`, `0` errors) | Browser QA verified |
| **Automatic Fallback `?testFallback=1`** | PASS (`data-lumi-engine="procedural-v21-fallback"`, `0` unexpected errors) | Browser QA verified |

---

## 5. Verified Backups

- **Pre-Phase 7.5:** `D:\DLUMI_Backups\PrePhase75_Checkpoint\2026-12-22_PrePhase75\` (`8/8` SHA-256 verified)
- **Post-Phase 7.5:** `D:\DLUMI_Backups\PostPhase75_Checkpoint\2026-12-22_Phase75\` (`CHECKSUMS_PHASE75_SHA256.txt`)
