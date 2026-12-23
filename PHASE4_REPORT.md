# LUMI — Phase 4 Hybrid Animation System Report

## 1. Safety & Preservation Status
- **Production Hero (`/`):** **100% untouched** (still renders Procedural v2.1 `buildLumiRig`).
- **Models in `public/models/`:** All preserved untouched (`lumi.glb`, `lumi-v1-backup.glb`, `lumi (2).glb`, `lumi-meshy-single.glb`).
- **Production Bundle Impact:** `MeshyComparePreview` and `LumiMeshyHybridModel` are gated behind `import.meta.env.DEV` (`/?compare=meshy`) and completely tree-shaken out of production builds (`dist/assets/index-DlMhJRSw.js` remains `138.14 kB`).

---

## 2. Vertex & Topology Mesh Analysis (`public/models/lumi-meshy-single.glb`)

Measured directly from the binary glTF 2.0 vertex buffer and `2048×2048` diffuse texture:

| Metric / Region | Exact Measurement |
| --- | --- |
| Vertices / Triangles | **`13,072` vertices (`uint16`) / `23,658` triangles** (`1` watertight fused mesh) |
| Normalized Bounds | `X [-0.603, +0.603]`, `Y [0.000, +1.920]`, `Z [-0.645, +0.645]` |
| Front Orientation | Nose tip `[-0.001, 1.158, 0.645]` (`nz = 0.996`); ear yaw `-2.57°` |
| Left Eye (viewer left) | 3D `[-0.177, 1.315, 0.495]` · UV `c=(0.3323, 0.5447)`, `r=(0.0176, 0.0168)` |
| Right Eye (viewer right) | 3D `[+0.296, 1.326, 0.445]` · UV `c=(0.2856, 0.6062)`, `r=(0.0205, 0.0218)` |
| Surrounding Fur Tone | Average cheek RGB **`[232, 223, 213]` (`#E8DFD5`)** |
| Rear Double-Tail Region | **Continuously welded** into lower back (`Left lobe: 527 verts`, `Right lobe: 483 verts`, zero gap bridging across haunches) |
| Front Paws | **Continuously welded** to the floor plane and inner chest/haunch wall |

### Honest Assessment: What Requires Blender / DCC Mesh Editing
Because `lumi-meshy-single.glb` is a **single fused watertight mesh with baked textures and zero internal cap geometry**, the following 3 fixes **cannot** be cleanly performed in browser code without leaving open holes or distorted textures — they require **Blender** (or regenerating from a single cropped front image):
1. **Removing the duplicate rear tail curl** (visible in `Back` view as two symmetric curled lobes welded into both haunches — needs Blender sculpt/merge + back UV texture re-paint).
2. **True articulated paw lift/wave with pink toe beans** (front paws are welded into the floor and lower chest — needs Blender cut, torso hole fill, inner arm/underside paw sculpting, toe-bean texture paint, and armature weighting).
3. **Production asset compression** (`lumi-meshy-single.glb` is currently `9.57 MB` solely due to 3 embedded `2048×2048` PNGs — resizing/converting to `1024×1024` WebP/JPEG drops it to ~`1.0–1.5 MB`).

*(No fake severed arm animation or hole-tearing tail slice was fabricated.)*

---

## 3. What Was Implemented & Verified (`LumiMeshyHybridModel.tsx`)

Implemented as a **single-draw-call GPU shader hybrid** (`onBeforeCompile`) directly on `lumi-meshy-single.glb`:

1. **Real GPU Soft-Weight Vertex Deformation** (NOT whole-body rotation!):
   - **Independent Head Bone (`headPivot = [0.04, 0.90, 0.04]`):** Smooth neck-blended yaw, pitch, and curious head tilt while **seated paws stay firmly planted on `Y = 0`**.
   - **Independent Left & Right Ear Bones:** Localized ear-tip micro-twitches, curious perks, and sleepy relaxed droop.
   - **Chest Breathing Deformation:** Subtle organic ribcage expansion & upper-torso lift while floor contact remains pinned.
   - **Rear Tail Sway Weight:** Smooth localized wagging/sway on the rear tail vertices (`z < -0.32, y < 0.78`).
2. **In-Surface UV Eye & Eyelid Animation (Zero Floating Overlays!):**
   - Initially tested curved sphere overlays (`v4.0`), which QA honestly caught as slightly smaller than the baked sockets (causing double-eye & cheek overhang).
   - Replaced in `v4.2 / v4.3` with **pixel-exact UV-space eye shader animation directly on Meshy's actual baked texture**:
     - **Real cursor eye tracking** smoothly shifting irises/pupils inside the real baked sapphire sockets.
     - **Natural blinking, double-blinking, winking, sleepy half-closed lids, and joyful `^ ^` happy smile arcs**.
     - **Matte roughness override** (`roughnessFactor -> 0.96`, `metalnessFactor -> 0`) across closed lids so underlying glossy corneal highlights never bleed through.
     - **Slightly expanded right-eye UV ellipse** (`r=(0.0205, 0.0218)`) eliminating the faint lower-right blue rim fringe.
3. **All 7 Virtual Touch Zones Preserved:** `head`, `nose`, `body`, `pawLeft`, `pawRight`, `ear`, and `tail` map accurately in local coordinates and drive reactions + mood transitions (`Calm`, `Curious`, `Playful`, `Sleepy`, `Friendly`).
4. **Comparison Studio Upgraded:** **`http://127.0.0.1:5173/?compare=meshy`** now includes `Side by Side` / `Procedural` / `Meshy`, `Front` / `3/4` / `Side` / `Back` / `Face Close-up`, all 5 moods, and dedicated `Wink / Wave`, `Boop Nose`, `Happy / Pat`, `Head Tilt`, and `Stretch` triggers.

---

## 4. Verification Results
- **Console / WebGL / GLSL (`onBeforeCompile`) Errors:** **`0`** errors across all browser inspection steps.
- **Network Requests:** **`0`** failed requests (`200 OK`).
- **Directly Verified Screenshots:**
  - `final_step_30.png` (`Side by Side` `Head Tilt`): Meshy Hybrid v4 shows stunning likeness to `lumi-turnaround.jpg`, **zero floating eye overlays**, **zero double-eyes**, independent neck-pivot head tilt with **seated paws planted flat on `Y = 0`**, and clean ear perks.
  - `final_step_49.png` (`Back` view): Smooth back head, clean `27 FPS` rendering, and clearly documents the source mesh's double-tail curl artifact & neck crease.
- **TypeScript & Production Build:** Verified green (`npx tsc -b` and `npx vite build`, exit code `0`).

---

## 5. Recommended Next Step
1. **Before switching the production hero:** Review **`http://127.0.0.1:5173/?compare=meshy`** yourself (test `Face Close-up`, `Sleepy`, `Wink / Wave`, `Happy / Pat`, `Head Tilt`, and `Back`).
2. **If you approve the Hybrid Meshy direction**, the cleanest final production step is:
   - *(Best)* Open `lumi-meshy-single.glb` in **Blender** (or re-generate from a **single cropped front portrait** instead of the 4-view sheet) to remove the rear double-tail curl, optionally separate the front right paw for a true lifted wave, and compress the three 2K PNGs down to ~1 MB WebP/JPEG.
   - *(Fastest)* Compress the textures in `lumi-meshy-single.glb` (~1–1.5 MB) and switch the hero to `LumiMeshyHybridModel.tsx` (keeping `LumiModel.tsx` + `lumi.glb` safely archived for instant fallback).
