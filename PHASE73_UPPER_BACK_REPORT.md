# LUMI — Phase 7.3: Isolated Convex Upper-Back Body Contour (`lumi-meshy-v62d.glb`)

**Date:** 2026-12-22  
**Source (Untouched):** `public/models/lumi-meshy-v62c.glb`  
**New Experimental Asset:** `public/models/lumi-meshy-v62d.glb` (`868,088` bytes / `0.83 MB`)  
**Production Hero Status:** **NOT modified.** Production remains strictly on `lumi-meshy-v62.glb` pending your approval.

---

## 1. Exact Measurement & Isolated Correction

Measured via [scripts/measure-v62c-back.py](file:///d:/DLUMI%20Interactive/scripts/measure-v62c-back.py) and sculpted via [scripts/build-meshy-v62d.py](file:///d:/DLUMI%20Interactive/scripts/build-meshy-v62d.py):

- **Observed issue on `v6.2c`:** Rear centerline between neck base (`y = 0.86`, `z = -0.352`) and lower back (`y = 0.20`, `z = -0.389`) actually dipped **inward** to `z = -0.353` at `y = 0.56`, producing a flat compressed wall directly below the neck.
- **Applied fix (`1,482 / 11,827` unique rear upper-back verts):** Single smooth C1/C2 raised-cosine bell purely in glTF `-z` (backward), peak `-0.072 m` at `y = 0.56`, laterally feathered across `|x| ∈ [0.12, 0.42]`, followed by `8` gentle volume-preserving Taubin passes + area-weighted normal blending.

### Preservation Checks Verified
- Skull, head, face, eyes, ears, cheeks, nose, neck (`y ≥ 0.85`): **`0.000000 m` delta**
- Chest, belly, legs, paws, shoulders, flanks (`z ≥ -0.14` or `|x| ≥ 0.42`): **`0.000000 m` delta**
- Lower-back base & tail root (`y ≤ 0.14`): **`0.000000 m` delta**
- Textures, UVs, metallic/roughness & `v6.2c` rear-neck cleanup: **100% preserved**

---

## 2. Before (`v6.2c`) vs. After (`v6.2d`) Screenshots

| Angle | Before (`v6.2c`) | After (`v6.2d`) |
|---|---|---|
| **Left Side (`+x`)** | [before_v62c_tex_side_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/before_v62c_tex_side_left.png) | [after_v62d_tex_side_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/after_v62d_tex_side_left.png) |
| **Right Side (`-x`)** | [before_v62c_tex_side_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/before_v62c_tex_side_right.png) | [after_v62d_tex_side_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/after_v62d_tex_side_right.png) |
| **Rear 3/4 Left** | [before_v62c_tex_rear3q_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/before_v62c_tex_rear3q_left.png) | [after_v62d_tex_rear3q_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/after_v62d_tex_rear3q_left.png) |
| **Rear 3/4 Right** | [before_v62c_tex_rear3q_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/before_v62c_tex_rear3q_right.png) | [after_v62d_tex_rear3q_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/after_v62d_tex_rear3q_right.png) |
| **Back** | [before_v62c_tex_back.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/before_v62c_tex_back.png) | [after_v62d_tex_back.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/after_v62d_tex_back.png) |

**Live WebGL Comparison (`v6.2c` left vs. `v6.2d` right, Side view, `43 FPS`):**  
[webgl_compare_v62c_vs_v62d_side.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/webgl_compare_v62c_vs_v62d_side.png) — both GLBs returned `HTTP 200`, `0` console errors, `0` failed requests, `tsc.cmd -b` passed (`exit 0`).

*(Clay checks: [after_v62d_clay_side_left.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/after_v62d_clay_side_left.png), [after_v62d_clay_side_right.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase73/after_v62d_clay_side_right.png))*

---

## 3. Verified Backup & Untouched Models

- `D:\DLUMI_Backups\PostPhase73_Checkpoint\2026-12-22_Phase73\` (`CHECKSUMS_PHASE73_SHA256.txt`)
- `lumi-meshy-v62.glb`, `lumi-meshy-v62b.glb`, `lumi-meshy-v62c.glb`, and `lumi.glb` are all 100% untouched.
