# LUMI — Phase 7.2: Isolated Rear-Neck Texture Cleanup Report

**Date:** 2026-12-22  
**Source (Untouched):** `public/models/lumi-meshy-v62b.glb`  
**New Experimental Asset:** `public/models/lumi-meshy-v62c.glb` (`868,088` bytes / `0.83 MB`)  
**Production Hero Status:** **NOT modified.** Production remains strictly on `lumi-meshy-v62.glb` pending your approval.

---

## 1. Exact UV & Texture Findings

Inspected via [scripts/inspect-v62b-neck-uv.py](file:///d:/DLUMI%20Interactive/scripts/inspect-v62b-neck-uv.py):
- Embedded textures (`1024×1024`, JPEG):
  - `texture_normal` (`[0]`) — sharp crease spike inside rear-neck ribbons (`med = 0.017`, `p99 = 0.171`, `max = 0.291`)
  - `texture_diffuse` (`[1]`) — dark baked AO stripe inside rear-neck ribbons (`min = 0.617`, `p5 = 0.726`, vs. clean fur `med = 0.853`)
  - `texture_metallic-texture_roughness` (`[2]`) — preserved verbatim (untouched)
- Rear-neck UV ribbons (`z ∈ [0.75, 0.96]`, `y > -0.02` in Blender Z-up): **`6,863` core px**, **`0` px overlap** with face, eyes, ears, front cheeks, paws, or lower back!
- UV overlays: [uv_overlay_diffuse.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/uv_diag/uv_overlay_diffuse.png), [uv_overlay_normal.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/uv_diag/uv_overlay_normal.png)

---

## 2. Surgical Cleanup Applied ([scripts/clean-v62c-textures.py](file:///d:/DLUMI%20Interactive/scripts/clean-v62c-textures.py))

| Metric | Before (`v6.2b`) | After (`v6.2c`) |
|---|---|---|
| **Geometry / UV / vertex-normal bytes** | `560,252` B | **Identical byte-for-byte** (`560,252` B matched) |
| **Diffuse pixels modified** | — | **`8,379 / 1,048,576` (`0.80%`)** |
| **Normal pixels modified** | — | **`7,797 / 1,048,576` (`0.74%`)** |
| **Max delta outside rear-neck mask** | — | **`0.000000` (diffuse & normal)** |
| **Diffuse luminance inside neck** | `min = 0.617`, `med = 0.853` | **`min = 0.827`, `med = 0.860`** |
| **Normal XY deviation inside neck** | `p99 = 0.171`, `max = 0.291` | **`p99 = 0.014`, `max = 0.014`** |
| **GLB size** | `856,576` B (`0.82 MB`) | `868,088` B (`0.83 MB`) |

- Preserved subtle high-frequency fur grain while smoothly lifting only the dark AO trough toward the local clean cream reference `RGB (0.898, 0.863, 0.820)`.
- Added safe `3 px` dilation strictly into unmapped UV gutter pixels to prevent mipmap/linear edge bleed.

---

## 3. Visual QA — Before (`v6.2b`) vs. After (`v6.2c`)

### Identical 6-Angle Blender Textured Renders
| Angle | Before (`v6.2b`) | After (`v6.2c`) |
|---|---|---|
| **Front** | [before_v62b_tex_front.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/before_v62b_tex_front.png) | [after_v62c_tex_front.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/after_v62c_tex_front.png) |
| **Left Side (`+x`)** | [before_v62b_tex_side_left_posX.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/before_v62b_tex_side_left_posX.png) | [after_v62c_tex_side_left_posX.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/after_v62c_tex_side_left_posX.png) |
| **Right Side (`-x`)** | [before_v62b_tex_side_right_negX.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/before_v62b_tex_side_right_negX.png) | [after_v62c_tex_side_right_negX.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/after_v62c_tex_side_right_negX.png) |
| **Back** | [before_v62b_tex_back.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/before_v62b_tex_back.png) | [after_v62c_tex_back.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/after_v62c_tex_back.png) |
| **Rear 3/4 Left** | [before_v62b_tex_rear3q_left_posX.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/before_v62b_tex_rear3q_left_posX.png) | [after_v62c_tex_rear3q_left_posX.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/after_v62c_tex_rear3q_left_posX.png) |
| **Rear 3/4 Right** | [before_v62b_tex_rear3q_right_negX.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/before_v62b_tex_rear3q_right_negX.png) | [after_v62c_tex_rear3q_right_negX.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/after_v62c_tex_rear3q_right_negX.png) |

### Live WebGL Dev Comparison Studio (`/?compare=meshy` → `v6.2 vs v6.2c`)
- **Screenshot (`v6.2` left vs `v6.2c` right, Back view):** [webgl_compare_v62_vs_v62c_back.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase72/webgl_compare_v62_vs_v62c_back.png)
- Both GLBs returned `HTTP 200`, `0` console errors, `0` failed requests; `tsc.cmd -b` passed (`exit 0`).
- Only dev-only buttons (`v6.2 vs v6.2c`, `Meshy v6.2c`) were added to [MeshyComparePreview.tsx](file:///d:/DLUMI%20Interactive/src/components/experimental/MeshyComparePreview.tsx).

---

## 4. Untouched Checksums & Verified Backup

- `D:\DLUMI_Backups\PostPhase72_Checkpoint\2026-12-22_Phase72\` (`CHECKSUMS_PHASE72_SHA256.txt`)
- `public/models/lumi-meshy-v62.glb`, `public/models/lumi-meshy-v62b.glb`, `public/models/lumi.glb`, `LumiController.tsx`, and `LumiMeshyV62Model.tsx` are all 100% untouched.
