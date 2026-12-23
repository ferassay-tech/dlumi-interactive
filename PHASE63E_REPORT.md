# LUMI — Phase 6.3E: Final Wave Stump Investigation Report

**Date:** 2026-12-22  
**Source Inspected (Read-Only):** `blender/lumi_v63d.blend` (vs. `public/models/lumi-meshy-v62.glb`)  
**Decision:** **STOPPED per Phase 6.3E instruction** — `lumi-meshy-v63e.glb` was intentionally **NOT** fabricated with another approximate Boolean/height-based patch.

> [!IMPORTANT]
> **No existing model, Blender file, production file, or prior backup was overwritten or modified.**  
> Production (`LumiModel.tsx`, `public/models/lumi.glb`, `public/models/lumi-v1-backup.glb`) remains 100% untouched.

---

## 1. Exact Root Cause (Topology & Symmetry Proof)

Read-only inspection via [scripts/inspect-v63d-stump.py](file:///d:/DLUMI%20Interactive/scripts/inspect-v63d-stump.py) and [scripts/analyze-v63d-leg-vs-belly.py](file:///d:/DLUMI%20Interactive/scripts/analyze-v63d-leg-vs-belly.py) in **Blender 5.3.1** proves conclusively why the stationary white stump column appears during `Hold Wave` and mid-return `Release Paw`:

### Scene Topology of `blender/lumi_v63d.blend`
- `Lumi_Body`: **1 single watertight connected component** — `11,622` verts, `34,440` edges, `22,816` polys (`open_edges=0`, `non_manifold_edges=1`). Bound 100% to `spine` (`weight = 1.0`).
- `Lumi_Arm_L`: Separate mesh — `2,021` verts, `2,553` polys, `6` components (`ArmComp 0` = `867` verts main arm + 5 pink toe/palm pads). Bound to `shoulder_L` / `elbow_L` / `wrist_L`.
- `PawR_Pad_Palm` + `PawR_Pad_Toe_1..4`: Resting-paw pads (`spine`).

### The Exact 256 Target Vertices (`x > 0.025`, `y < -0.14`, `z < 0.16` in Blender Z-up)
| Metric | Measured Value |
|---|---|
| Vertex count | **256** (all in `Lumi_Body` **Component 0**) |
| Sub-components inside filter | **1 single connected patch** |
| Bounding box (Blender Z-up) | `x=[+0.0575, +0.4300]`, `y=[-0.2122, -0.1404]`, `z=[+0.0015, +0.1600]` |
| Bone binding | `('spine', 1.0)` on **256 / 256** verts (stationary!) |
| Material index | `0` (`Lumi_Meshy_Material`) on all `402` inside+bridge faces |
| Strictly inside faces | **304** (normals: `104` back `+y`, `82` up `+z`, `51` down `-z`, `41` front `-y`, `14` right `-x`, `12` left `+x`) |
| Boundary bridge edges / faces | **98 bridge edges / 98 bridge faces** |
| Outside boundary neighbors | **53 unique verts**: `35` flow backward into **belly / torso / hind-left paw** (`y ≥ -0.14`), `18` flow upward into **upper-arm stump / chest / armpit** (`z ≥ +0.16`), `0` cross centerline `x ≤ +0.025` |
| Flat Boolean cap overlap | **113 / 256** verts sit on the **44 flat Boolean cap faces** (`y ∈ [-0.212, -0.182]`, `z ∈ [0.014, 0.290]`, `normal.y < -0.85`). The remaining **143 / 256** verts (`y ∈ [-0.202, -0.140]`, `z ∈ [0.002, 0.158]`) are original curved Meshy surface transitioning directly into the belly and hind paw. |

### Evaluated Pose Check (`PawWave`, 30 fps)
| Frame | Pose | `Lumi_Body` 256-vert patch | `Lumi_Arm_L` world Z / Y |
|---:|---|---|---|
| `1` | Rest | `z=[0.002, 0.160]`, `y=[-0.212, -0.140]` | `z=[-0.007, 0.356]`, `y=[-0.475, -0.182]` |
| `24` | Hold Wave | `z=[0.002, 0.160]`, `y=[-0.212, -0.140]` *(unchanged!)* | `z=[+0.259, 0.617]`, `y=[-0.546, -0.183]` |
| `62` | Mid-Return | `z=[0.002, 0.160]`, `y=[-0.212, -0.140]` *(unchanged!)* | `z=[+0.092, 0.446]`, `y=[-0.613, -0.222]` |

### Visual Confirmation in Blender Clay Renders
Direct Blender 5.3.1 Workbench renders (no GPU/WebGL artifacts) reveal **all three coupled defects** of Boolean-splitting a fused single-shell Meshy cat:

1. **Flat-sliced front-left leg stump (vertical bread-slice wall):**  
   [diag_wave_front.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase63e/diag_wave_front.png) and [diag_wave_3q.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase63e/diag_wave_3q.png) show that `v6.3D`'s squircle cylinder cut (`y ≈ -0.195`) sliced the original front-left leg in half vertically. The front half lifts up (`Lumi_Arm_L`), while the rear half remains fused to the belly & hind-left paw on `Lumi_Body`, capped by a flat vertical slab standing on the floor.
2. **Horizontal wafer tab clipped onto the raised waving paw:**  
   [diag_wave_side.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase63e/diag_wave_side.png) and [diag_midreturn_3q.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase63e/diag_midreturn_3q.png) show a flat wing-like slice protruding horizontally off the bottom-rear outer edge of `Lumi_Arm_L`, grabbed by the Boolean `INTERSECT` from the front edge of the hind-left paw / floor skirt.
3. **Mid-forearm horizontal cut seam & upper shoulder stump:**  
   [diag_rest_front.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase63e/diag_rest_front.png) and [diag_wave_3q.png](file:///d:/DLUMI%20Interactive/qa-screenshots/phase63e/diag_wave_3q.png) show the Boolean cut stops mid-forearm (`z ≈ 0.24..0.29`), leaving the upper shoulder rigidly attached to `Lumi_Body` and slicing the inner-front corner off the hind-left paw.

---

## 2. Why It Cannot Be Removed Cleanly Programmatically

Comparing left (`+x`, cut) vs. right (`-x`, untouched original `v6.2`) confirms that the AI-generated Meshy mesh **never contained a separate front-left leg or armpit cavity**:

- At `z=[0.02, 0.14]`, `y=[-0.24, -0.04)`, the untouched right leg (`-x`) and the cut left side (`+x`) share the same fused volume from the front paw (`y ≈ -0.47`) straight back into the belly and hind haunch (`y ≈ -0.04`).
- Deleting the 256 vertices opens a **53-vertex jagged hole** spanning the lower chest, belly, and hind-left paw — while still leaving the mid-forearm shoulder stump, the sliced hind-left paw corner, and the horizontal wafer tab attached to `Lumi_Arm_L`.
- Attempting another automated Boolean or height-based cut would either repeat the earlier L-shaped torso notch (`63d_bool`) or carve directly into the belly and hind-left paw.

---

## 3. Verified Untouched Checksums

| File | SHA-256 | Status |
|---|---|---|
| `blender/lumi_v63d.blend` | `7B837882D41BEDA43D6A7CE7127483F7C5C48567007CB133ABB029E255367ECD` | Untouched |
| `public/models/lumi-meshy-v63d.glb` | `691EBB29C91F7CF19766757D5A634678CA9F84F5CB484D65AA6674B1EA7532CD` | Untouched |
| `public/models/lumi-meshy-v62.glb` | `B3A5C1B8A09AD8C23F4FBC6BB79AFF126F4F0712DBB097C5A1BDAB2A68733410` | Untouched |
| `public/models/lumi.glb` | `0C76B32CEEE26D50197B451303017CA05F6FF5B132106A60DFBD97BF4824DCA5` | Untouched (Production) |

---

## 4. Recommended Next Options

1. **Option A (Recommended for Production Now): Promote `Meshy v6.2` (`0.82 MB`)**  
   Cleanest seated silhouette from all angles (Front, 3/4, Side, Back), smooth continuous tail animation, verified `v5.3` eye tracking + `Happy / Pat` fix, zero stumps/seams/holes, lightweight for mobile. Keep procedural `v2.1` as fallback. Add a subtle whole-paw bounce or playful head/ear tilt instead of an amputated arm wave until a dedicated rigged mesh is sculpted.
2. **Option B (If Full Articulated Paw Wave Is Required):**  
   Perform **manual edge-loop retopology & interior sculpting inside the Blender 5.3.1 GUI** on `blender/lumi_v63d.blend` (or rebuild from `v6.2` in Sculpt Mode) to:
   - Separate the full front-left arm up through the shoulder/armpit,
   - Re-sculpt the rounded chest, belly, and inner-front hind-left paw behind the cut,
   - Clean the horizontal wafer tab off `Lumi_Arm_L`, and
   - Re-weight-paint `shoulder_L` / `elbow_L` / `wrist_L` with smooth organic falloff.
