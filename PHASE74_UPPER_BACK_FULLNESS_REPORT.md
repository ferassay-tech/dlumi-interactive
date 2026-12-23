# LUMI — Phase 7.4: Natural Upper-Back Fullness (`lumi-meshy-v62e.glb`)

**Date:** 2026-12-22  
**Source (Untouched):** `public/models/lumi-meshy-v62d.glb`  
**New Experimental Asset:** `public/models/lumi-meshy-v62e.glb` (`868,080` bytes / `0.83 MB`)  
**Production Hero Status:** **NOT modified.** Production remains strictly on `lumi-meshy-v62.glb` pending your approval.

---

## 1. Exact Change ([scripts/build-meshy-v62e.py](file:///d:/DLUMI%20Interactive/scripts/build-meshy-v62e.py))

- Scaled `v6.2d`'s existing rear upper-back deformation cleanly by **`1.35×` (`+35%`)**: peak at `y = 0.56` moves from `-0.3531` (`v6.2c`) → `-0.4251` (`v6.2d`) → **`-0.4503` (`v6.2e`)**.
- Added subtle broad convex lateral fullness (`+0.015 m` max in `±x`, `z < -0.16`, `y ∈ [0.18, 0.84]`, fading smoothly to `0` at outer shoulders `|x| = 0.44`) + `10` gentle Taubin passes and blended area-weighted normals.
- **Total active vertices:** `1,496 / 11,827` unique rear upper-back vertices.

### Strict Preservation Checks Verified
- Skull, head, cheeks, eyes, ears, face, neck (`y ≥ 0.85`): **`0.000000 m` delta**
- Chest, belly, legs, paws (`z ≥ -0.14`): **`0.000000 m` delta**
- Lower-back base & tail root (`y ≤ 0.14`): **`0.000000 m` delta**
- Textures, UVs, metallic/roughness & `v6.2c` rear-neck cleanup: **100% unchanged**

---

## 2. Before (`v6.2d`) vs. After (`v6.2e`) Screenshots

| Angle | Before (`v6.2d`) | After (`v6.2e`) |
|---|---|---|
| **Left Side (`+x`)** | [before_v62d_tex_side_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/before_v62d_tex_side_left.png) | [after_v62e_tex_side_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/after_v62e_tex_side_left.png) |
| **Right Side (`-x`)** | [before_v62d_tex_side_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/before_v62d_tex_side_right.png) | [after_v62e_tex_side_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/after_v62e_tex_side_right.png) |
| **Back** | [before_v62d_tex_back.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/before_v62d_tex_back.png) | [after_v62e_tex_back.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/after_v62e_tex_back.png) |
| **Rear 3/4 Left** | [before_v62d_tex_rear3q_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/before_v62d_tex_rear3q_left.png) | [after_v62e_tex_rear3q_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/after_v62e_tex_rear3q_left.png) |
| **Rear 3/4 Right** | [before_v62d_tex_rear3q_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/before_v62d_tex_rear3q_right.png) | [after_v62e_tex_rear3q_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/after_v62e_tex_rear3q_right.png) |

**Live WebGL Comparison (`v6.2d` left vs. `v6.2e` right, Side view):**  
[webgl_compare_v62d_vs_v62e_side.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase74/webgl_compare_v62d_vs_v62e_side.png) — both GLBs `HTTP 200`, `0` console errors, `0` failed requests, `tsc.cmd -b` passed (`exit 0`).

---

## 3. Verified Backup & Untouched Models

- `D:\DLUMI_Backups\PostPhase74_Checkpoint\2026-12-22_Phase74\` (`CHECKSUMS_PHASE74_SHA256.txt`)
- `lumi-meshy-v62.glb`, `lumi-meshy-v62b.glb`, `lumi-meshy-v62c.glb`, `lumi-meshy-v62d.glb`, and `lumi.glb` are all 100% untouched.
