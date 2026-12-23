# LUMI — Phase 9 Report: Rear Body Silhouette Refinement (`v6.2f` Experimental)

**Date:** 2026-12-23  
**Active Default Hero (UNCHANGED):** `public/models/lumi-meshy-v62e.glb` (`0.83 MB`, SHA-256 `59BB0DA41B9197AEB7C0CABD130FB554349F2E5CD618931FC7066A8C114537D3`)  
**New Experimental Model:** `public/models/lumi-meshy-v62f.glb` (`868,084` bytes / `0.83 MB`)  
**Preview URL (opt-in, NOT default):** `http://127.0.0.1:5173/?character=meshy-v62f`  
**Modified Source File:** [lumiCharacter.ts](file:///d:/DLUMI%20Interactive/src/config/lumiCharacter.ts) (added opt-in `'meshy-v62f'` preview token only; `DEFAULT_LUMI_CHARACTER` remains `'meshy-v62e'`)  
**Reference Used:** Side-view and rear-view panels of [lumi-turnaround.jpg](file:///d:/DLUMI%20Interactive/public/images/lumi-turnaround.jpg) *(no separate standalone image file was attached to the message payload or added to the workspace)*.

---

## 1. Recovery & Backup Status
- Pre-restart check confirmed `lumi-meshy-v62e.glb`, `lumiCharacter.ts`, and `LumiMeshyV62Model.tsx` were intact and no partial `v62f` files existed.
- The interrupted pre-restart backup copy (`D:\DLUMI_Backups\PrePhase9_RearSilhouette\2026-12-23\public\models\lumi-meshy-v62e.glb`) was incomplete (`91687547...`) and left untouched.
- A fresh SHA-256-verified pre-sculpt backup (`3/3` matches) was created at `D:\DLUMI_Backups\PrePhase9_RearSilhouette\2026-12-23_Verified\`.

---

## 2. Geometry Diagnosis & Changes (`scripts/build-meshy-v62f.py`)
Measuring `lumi-meshy-v62e.glb` showed why the rear read flat: its rear peak sat too high up (`y = 0.57`, `z_min = -0.4503`), then **receded inward** straight down from `y = 0.47` (`-0.4448`) to `y = 0.12` (`-0.3935`), leaving a flat vertical rear wall with flat hips.

`lumi-meshy-v62f.glb` applies localized, welded-seam deformation with 14 passes of gentle volume-preserving Taubin smoothing (`2,715 / 11,827` unique rear vertices modified; `BACK_RUMP_Z = 0.104`, `BACK_UPPER_Z = 0.028`, `HIP_LAT_X = 0.028`, `RUMP_Y_SOFT_DROP = 0.004`, grounded low-base ease across `y = 0.015..0.11`):

| Region | Safety / Delta vs `v6.2e` |
|---|---|
| Head / skull / eyes / ears / face / neck (`y ≥ 0.85`) | **`0.000000 m`** |
| Chest / front torso / front legs / front paws (`z ≥ -0.06`) | **`0.000000 m`** |
| Floor plane vertices (`y ≤ 0.015`) | **`0.000000 m`** |
| Max rear displacement (rounded rump peak) | **`0.1051 m`** |

### Centerline Profile (`v6.2e` → `v6.2f`)
| Height `y` | `v6.2e z_min` | `v6.2f z_min` | `Δz` | `v6.2e |x|` | `v6.2f |x|` |
|---|---|---|---|---|---|
| `0.87` (neck base) | `-0.3518` | `-0.3518` | `+0.0000` | `0.275` | `0.275` |
| `0.72` (upper back) | `-0.4215` | `-0.4382` | `-0.0168` | `0.385` | `0.386` |
| `0.57` (mid-upper) | `-0.4503` | `-0.5081` | `-0.0578` | `0.373` | `0.378` |
| `0.42` (rear torso) | `-0.4356` | `-0.5221` | `-0.0865` | `0.395` | `0.403` |
| `0.27` (hips / rump) | `-0.4017` | `-0.5062` | `-0.1045` | `0.414` | `0.420` |
| `0.17` (lower rump) | `-0.3926` | `-0.4969` | `-0.1043` | `0.435` | `0.436` |
| `0.07` (low haunch) | `-0.3914` | `-0.4441` | `-0.0527` | `0.427` | `0.428` |
| `0.02` (floor edge) | `-0.3802` | `-0.3884` | `-0.0082` | `0.410` | `0.410` |

### Tail Root Clearance (`Lumi_V62_Smooth_Tail` unchanged)
- Tail `(+0.12, 0.19, -0.45)` → rump `z_min = -0.494` (anchored flush inside rounded lower rump)
- Tail `(+0.32, 0.17, -0.54)` → rump `z_min = -0.399` (sweeps **`+0.141 m`** clear of surface)
- Tail `(+0.52, 0.22, -0.49)` → completely clear

---

## 3. Build & Regression Verification
- `tsc.cmd -b`: **PASS** (`exit 0`, 0 errors)
- `vite.cmd build`: **PASS** (`exit 0`, `48.33s`)
  - `dist/assets/index-DientLq8.js`: `171.39 kB` (`56.89 kB` gzipped)
- Default route `http://127.0.0.1:5173/`: confirmed `[data-lumi-engine]="meshy-v62e"` (active Hero untouched).
- Experimental route `http://127.0.0.1:5173/?character=meshy-v62f`:
  - Confirmed `[data-lumi-engine]="meshy-v62f"`, `GET /models/lumi-meshy-v62f.glb` → HTTP `200 OK` (`868,084` bytes), no fetch of `v6.2e`, `0` failed requests, `0` console/WebGL errors.
  - Visual multi-angle check: ~90° viewer-right side profile, rear 3/4, ~180° direct back, opposite ~90° viewer-left side profile, and front/front-3/4 all smooth with plush grounded haunches and clean tail-to-rump attachment.
  - Interaction regressions:
    - **Left Paw Tap** (`658, 608` mapped canvas): `Left Paw Tap! · Soft left paw bounce!` — viewer-left paw lifted independently, viewer-right planted.
    - **Right Paw Tap** (`748, 615` mapped canvas): `Right Paw Tap! · Playful right paw boop!` — viewer-right paw lifted independently, viewer-left planted.
    - **Nose Boop** (`732, 332`): `Nose Boop! · Boop! Instant giggle.`
    - **Tail Swish** (`838, 515`): `Tail Swish! · Whoa — fluffy tail alert!`

*(Note: the first browser run timed out after closing its initial page tab; a fresh single-tab browser session completed all remaining side/rear/3-4 and interaction checks cleanly.)*

---

## 4. Saved Visual Evidence (`qa-screenshots/phase9_rear/`)
- **Live Website Renders:** `live_v62f_side_profile.png`, `live_v62f_front3q.png`
- **Blender Textured Before vs After:** `before_v62e_tex_side_left.png` / `after_v62f_tex_side_left.png`, `before_v62e_tex_side_right.png` / `after_v62f_tex_side_right.png`, `before_v62e_tex_back.png` / `after_v62f_tex_back.png`, `before_v62e_tex_rear3q_left.png` / `after_v62f_tex_rear3q_left.png`, `before_v62e_tex_rear3q_right.png` / `after_v62f_tex_rear3q_right.png`, `after_v62f_tex_front.png`
- **Blender Clay Before vs After:** `before_v62e_clay_*.png` / `after_v62f_clay_*.png`

---

## 5. Promotion Status
**NOT promoted.** `lumi-meshy-v62e.glb` remains the active default Hero model. To review `v6.2f` directly, open `http://127.0.0.1:5173/?character=meshy-v62f` and confirm when ready to promote. No deployment, commit, or push was performed.
