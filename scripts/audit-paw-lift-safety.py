"""
PHASE 8.4 — EXACT FRONT PAW ISOLATION & GPU DEFORMATION SAFETY CHECK
Measures whether `lumi-meshy-v62e.glb` has enough clean front-paw geometry
to lift LEFT and RIGHT front paws independently via smooth vertex-shader rotation
around each paw's upper shoulder/elbow pivot — WITHOUT stretching the belly, chest,
hind thighs, floor-bottom skirt, or moving the opposite paw!
"""
from pathlib import Path
import numpy as np
import bpy

ROOT = Path(r"D:\DLUMI Interactive")
GLB = ROOT / "public" / "models" / "lumi-meshy-v62e.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(GLB))
mesh = next(o for o in bpy.data.objects if o.type == 'MESH').data

pts = np.array([[v.co.x, v.co.z, -v.co.y] for v in mesh.vertices], dtype=np.float64)

# Compute exact smoothstep weights matching proposed shader `aPawW` (xy = L, R)
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / max(1e-6, e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

# Measure exact center & width of each front paw at y=0.04..0.28, z>0.28
for side, cond in [("LEFT front paw (x<0.02)", (pts[:, 0] < 0.02)), ("RIGHT front paw (x>0.06)", (pts[:, 0] > 0.06))]:
    m = cond & (pts[:, 1] < 0.28) & (pts[:, 2] > 0.28)
    print(f"{side}: n={m.sum():3d} | x=[{pts[m,0].min():+.3f},{pts[m,0].max():+.3f}] x_mean={pts[m,0].mean():+.3f} | y=[{pts[m,1].min():.3f},{pts[m,1].max():.3f}] | z=[{pts[m,2].min():+.3f},{pts[m,2].max():+.3f}]")

# Check minimum Z between front paw and hind leg/belly directly behind each paw!
print("\n--- TOP-DOWN GAP CHECK BEHIND LEFT & RIGHT FRONT PAWS (y ∈ [0.02, 0.24]) ---")
for label, x_lo, x_hi in [("LEFT paw col", -0.26, -0.04), ("CENTER gap", -0.02, 0.08), ("RIGHT paw col", 0.10, 0.32)]:
    m = (pts[:, 1] >= 0.02) & (pts[:, 1] <= 0.24) & (pts[:, 0] >= x_lo) & (pts[:, 0] <= x_hi) & (pts[:, 2] > 0.0)
    if m.any():
        zs = np.sort(pts[m, 2])
        print(f"  {label:14s}: z_min={zs[0]:+.3f} p25={np.percentile(zs,25):+.3f} med={np.median(zs):+.3f} p75={np.percentile(zs,75):+.3f} z_max={zs[-1]:+.3f} n={m.sum()}")

# Test exact edge stretch ratio of a gentle localized lift (0.09m up, 0.06m forward, pivot y=0.46, z=0.34)
# Weights:
#   pawL = (1 - smoothstep(0.18, 0.44, y)) * smoothstep(0.14, 0.30, z) * (1 - smoothstep(-0.02, 0.03, x)) * smoothstep(-0.42, -0.26, x)
#   pawR = (1 - smoothstep(0.18, 0.44, y)) * smoothstep(0.14, 0.30, z) * smoothstep(0.05, 0.10, x) * (1 - smoothstep(0.36, 0.46, x))
# (Notice the clean zero-band x ∈ [0.03, 0.05] right down the gap between the two front paws!)
x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]
wL = (1.0 - smoothstep(0.22, 0.46, y)) * smoothstep(0.16, 0.32, z) * (1.0 - smoothstep(-0.01, 0.03, x)) * smoothstep(-0.40, -0.26, x)
wR = (1.0 - smoothstep(0.22, 0.46, y)) * smoothstep(0.16, 0.32, z) * smoothstep(0.06, 0.11, x) * (1.0 - smoothstep(0.36, 0.48, x))

print(f"\nActive verts -> pawL (w>0.01): {(wL>0.01).sum()} (max={wL.max():.2f}) | pawR (w>0.01): {(wR>0.01).sum()} (max={wR.max():.2f})")
print(f"Overlap (wL>0.01 & wR>0.01): {((wL>0.01) & (wR>0.01)).sum()} (MUST be 0!)")

# Test triangle edge stretch on pawL when lifted: dy=+0.115 m, dz=+0.085 m
p_def = pts.copy()
p_def[:, 1] += wL * 0.115
p_def[:, 2] += wL * 0.085

max_ratio = 1.0
worst_edge = None
stretched_edges = 0
for e in mesh.edges:
    a, b = e.vertices[0], e.vertices[1]
    if wL[a] < 0.01 and wL[b] < 0.01:
        continue
    l0 = np.linalg.norm(pts[a] - pts[b])
    l1 = np.linalg.norm(p_def[a] - p_def[b])
    if l0 < 1e-4:
        continue
    r = l1 / l0
    if r > 1.8:
        stretched_edges += 1
    if r > max_ratio:
        max_ratio = r
        worst_edge = (l0, l1, pts[a], pts[b], wL[a], wL[b])

print(f"\nEdge stretch test (lift +11.5cm UP, +8.5cm FWD): max_ratio={max_ratio:.2f}x | edges >1.8x={stretched_edges}")
if worst_edge:
    l0, l1, pa, pb, wa, wb = worst_edge
    print(f"  worst edge: l0={l0:.4f} -> l1={l1:.4f} | pa=({pa[0]:+.3f},{pa[1]:.3f},{pa[2]:+.3f}) w={wa:.2f} | pb=({pb[0]:+.3f},{pb[1]:.3f},{pb[2]:+.3f}) w={wb:.2f}")

# Check floor vertices right underneath pawL (y < 0.01) — does lifting reveal any gap?
floor_l = (wL > 0.5) & (y < 0.015)
print(f"Floor verts under pawL (y<0.015, wL>0.5): {floor_l.sum()}")
