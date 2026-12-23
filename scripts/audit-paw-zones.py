"""
PHASE 8.1 — EXACT 3D BOUNDING BOXES OF FRONT PAWS, FRONT LEGS, HIND PAWS, BELLY, CHEST,
TAIL, EARS, CHEEKS, EYES, AND NOSE on `public/models/lumi-meshy-v62e.glb` (glTF Y-up coords!).
"""
from pathlib import Path
import numpy as np
import bpy

ROOT = Path(r"D:\DLUMI Interactive")
GLB = ROOT / "public" / "models" / "lumi-meshy-v62e.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(GLB))
mesh = next(o for o in bpy.data.objects if o.type == 'MESH').data

# Blender Z-up -> glTF Y-up
pts = np.array([[v.co.x, v.co.z, -v.co.y] for v in mesh.vertices], dtype=np.float64)

print("=" * 72)
print("EXACT FRONT PAW & LEG PROFILE (glTF Y-up: +x viewer-right, +y UP, +z FRONT)")
print("=" * 72)
for y_lo in [0.00, 0.08, 0.16, 0.24, 0.32, 0.40, 0.48, 0.56, 0.64]:
    # Print front-most vertices (z > 0.15) split by left (x < 0.04) vs right (x >= 0.04)
    ml = (pts[:, 1] >= y_lo) & (pts[:, 1] < y_lo + 0.08) & (pts[:, 2] > 0.15) & (pts[:, 0] < 0.04)
    mr = (pts[:, 1] >= y_lo) & (pts[:, 1] < y_lo + 0.08) & (pts[:, 2] > 0.15) & (pts[:, 0] >= 0.04)
    sl = f"x=[{pts[ml,0].min():+.3f},{pts[ml,0].max():+.3f}] z=[{pts[ml,2].min():+.3f},{pts[ml,2].max():+.3f}] n={ml.sum():3d}" if ml.any() else "none"
    sr = f"x=[{pts[mr,0].min():+.3f},{pts[mr,0].max():+.3f}] z=[{pts[mr,2].min():+.3f},{pts[mr,2].max():+.3f}] n={mr.sum():3d}" if mr.any() else "none"
    print(f"  y=[{y_lo:.2f},{y_lo+0.08:.2f}):  L: {sl} | R: {sr}")

print("\n--- GAP BETWEEN LEFT & RIGHT FRONT LEGS (|x - 0.02| < 0.08, z > 0.15) ---")
for y_lo in [0.00, 0.08, 0.16, 0.24, 0.32, 0.40, 0.48, 0.56]:
    mg = (pts[:, 1] >= y_lo) & (pts[:, 1] < y_lo + 0.08) & (pts[:, 2] > 0.15) & (np.abs(pts[:, 0] - 0.02) < 0.08)
    sg = f"z_max={pts[mg,2].max():+.3f} z_min={pts[mg,2].min():+.3f} n={mg.sum():3d}" if mg.any() else "none"
    print(f"  y=[{y_lo:.2f},{y_lo+0.08:.2f}):  {sg}")

print("\n--- FRONT-VIEW ASCII MAP OF TORSO & LEGS (y=[0.00..0.90], z > 0.12) ---")
# Rows top (y=0.90) to bottom (y=0.00), Cols x=-0.52..+0.52
# Legend: L=left leg/paw region, R=right leg/paw region, .=empty, #=front-most surface
grid_w, grid_h = 44, 22
print("  x: -0.52 (viewer-left) --------------------> +0.52 (viewer-right)")
for r in range(grid_h):
    y_hi = 0.90 - r * (0.90 / grid_h)
    y_lo = y_hi - (0.90 / grid_h)
    row = []
    for c in range(grid_w):
        x_lo = -0.52 + c * (1.04 / grid_w)
        x_hi = x_lo + (1.04 / grid_w)
        m = (pts[:, 1] >= y_lo) & (pts[:, 1] < y_hi) & (pts[:, 0] >= x_lo) & (pts[:, 0] < x_hi) & (pts[:, 2] > 0.0)
        if not m.any():
            row.append(' ')
        else:
            zm = pts[m, 2].max()
            if zm > 0.40: row.append('#')
            elif zm > 0.30: row.append('+')
            elif zm > 0.20: row.append(':')
            else: row.append('.')
    print(f"  y={y_lo:.2f} | " + "".join(row))
