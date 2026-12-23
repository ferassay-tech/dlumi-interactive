# LUMI — Phase 9.1 Report: Contact Shadow Correction

**Date:** 2026-12-23  
**Modified Source File:** [LumiController.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiController.tsx) (only file modified)  
**Active Default Hero (UNCHANGED):** `lumi-meshy-v62e.glb` (`59BB0DA4...4537D3`)  
**Experimental Preview Model (UNCHANGED):** `lumi-meshy-v62f.glb` (`E24A9E0F...5D21`)  
**Pre-Phase 9.1 Backup:** `D:\DLUMI_Backups\PrePhase91_Shadow\2026-12-23\` (`LumiController.tsx` SHA-256 `8357F650...`)

---

## 1. Confirmed Root Causes
Inspecting `@react-three/drei/core/ContactShadows.js`, [LumiController.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiController.tsx), [FloatingElements.tsx](file:///d:/DLUMI%20Interactive/src/components/effects/FloatingElements.tsx), and the `BEFORE` captures (`before_180_direct_rear.png`, `before_240_opposite_rear3q.png`) confirmed **three compounding causes**:

1. **Scene contamination in `ContactShadows`:** `drei`'s `ContactShadows` runs `scene.overrideMaterial = depthMaterial` over the **entire** scene, baking `FloatingElements`'s lower floating glass/pearl orbs and white halo torus into the shadow map — creating detached dark oval smudges (clearly visible over/below `SCROLL TO EXPLORE` in `before_180_direct_rear.png` and `before_240_opposite_rear3q.png`).
2. **One-shot `frames={1}` snapshot timing:** Baking on frame 1 captured stale entrance-animation / orb positions before `<Suspense>` and `MeshyHeroStage` finished settling.
3. **Vertical slicing & over-broad blur:** Placing the baked plane at `y = +0.01` (1 cm above paw bottoms) with `scale = 4.2` and `blur = 2.4` clipped toe edges slightly and spread a hazy smudge far outside Lumi's footprint.

---

## 2. Exact Implementation Change
Replaced `<ContactShadows frames={1} />` (and removed its unused import) in [LumiController.tsx](file:///d:/DLUMI%20Interactive/src/components/character/LumiController.tsx) with a dedicated **`LumiGroundShadow`** component mounted inside `stageGroupRef`:

- Generates a single 512×512 soft radial AO `CanvasTexture` once via `useMemo` (with proper `texture.dispose()` cleanup on unmount).
- Mapped strictly onto Lumi's local XZ ground plane (`2.4 × 2.4 m`, `position={[0, -0.002, 0]}`, `renderOrder={1}`, `depthWrite={false}`, `toneMapped={false}` — strictly below `y = 0` paws and above the `y = -0.01` pedestal disc).
- Layered soft pastel slate-blue AO pools matched to Lumi's actual ground footprint:
  1. Broad airy grounding pool `(0.01, -0.02)` (`alpha = 0.14`)
  2. Seated body, haunches & rounded rump `(0.0, -0.10)` (`alpha = 0.36`)
  3. Left & right tucked hind haunches `(±0.30, +0.02)` (`alpha = 0.27`)
  4. Left & right front paw toes `(-0.17, +0.34)` & `(+0.19, +0.34)` (`alpha = 0.34`)
  5. Soft fading sweep beneath the plush tail curve `(0.12, -0.44)` → `(0.33, -0.52)` → `(0.52, -0.46)` (`alpha = 0.25 / 0.19 / 0.12`)
- **Zero changes** to any GLB, geometry, texture, `v6.2f` sculpting, `LumiMeshyV62Model.tsx`, Phase 8.4 paw interactions, or `DEFAULT_LUMI_CHARACTER`.

---

## 3. Build & Performance Impact
- `tsc.cmd -b`: **PASS** (`0` errors)
- `vite.cmd build`: **PASS**
  - `dist/assets/r3f-DZQ-kBoT.js`: **`412.10 kB` (`132.34 kB` gzipped)** — **`-4.14 kB` raw / `-1.12 kB` gzipped smaller** than Phase 9 (`416.24 kB`) because `ContactShadows`, `HorizontalBlurShader`, and `VerticalBlurShader` were tree-shaken out.
  - `dist/assets/index-BYjy19tC.js`: **`172.41 kB` (`57.35 kB` gzipped)** — net bundle **`-0.66 kB` gzipped smaller**.
- **Runtime GPU win:** Eliminates 2 `512×512` (or `256×256` mobile) `WebGLRenderTarget` allocations plus the full-scene override depth render and horizontal/vertical blur passes; **0** extra scene passes per frame and **0** flickering.

---

## 4. Visual & Regression QA (`0` Console Errors)
- **Desktop `1280×800` — `http://127.0.0.1:5173/?character=meshy-v62f`:**
  - `Front 0°`: crisp soft AO beneath front paws, hind haunches, and tail base; no orb smudges.
  - `Side ~90°` (3 clicks right): anchored cleanly beneath front paw, back paw, and rounded rump.
  - `Rear 3/4 ~145°` (5 clicks right): tightly hugs rump, haunches, and tail curve; no detached smudges.
  - `Direct Rear ~180°` (6 clicks right): **detached smudge over `SCROLL TO EXPLORE` completely eliminated** (`before_180_direct_rear.png` → `after_180_direct_rear.png`); shadow hugs rump, haunches, and tail curve cleanly.
  - `Opposite Rear 3/4 ~240°` (8 clicks right): **detached smudge below `SCROLL TO EXPLORE` completely eliminated** (`before_240_opposite_rear3q.png` → `after_240_opposite_rear3q.png`).
- **Default Route (`http://127.0.0.1:5173/`):** `[data-lumi-engine]="meshy-v62e"`, clean grounded shadow, `0` console errors.
- **Mobile `390×844` (`?character=meshy-v62f`):** `Front 0°` and `Direct Rear ~180°` both verified clean and grounded, `0` console errors.

### Saved Evidence (`qa-screenshots/phase91_shadow/`)
- `before_180_direct_rear.png` vs `after_180_direct_rear.png`
- `before_240_opposite_rear3q.png` vs `after_240_opposite_rear3q.png`

---

## 5. Status
`lumi-meshy-v62e.glb` remains the active default Hero. `v6.2f` was **not** promoted automatically. No commit, push, or deployment was performed.
