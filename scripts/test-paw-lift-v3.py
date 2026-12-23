"""Verify exact inner-edge vertex positions & test super clean symmetric paw weights!"""
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(r"D:\DLUMI Interactive")
GLB = ROOT / "public" / "models" / "lumi-meshy-v62e.glb"
OUT = ROOT / "qa-screenshots" / "phase84"

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / max(1e-6, e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

def load_base():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(GLB))
    obj = next(o for o in bpy.data.objects if o.type == 'MESH')
    mesh = obj.data
    pts = np.array([[v.co.x, v.co.z, -v.co.y] for v in mesh.vertices], dtype=np.float64)
    return obj, mesh, pts

_, mesh, pts = load_base()
x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]

# Check the exact (x, y, z) of the vertices near x in [0.00, 0.08], y < 0.12, z > 0.28
gap = (y < 0.12) & (z > 0.28) & (x >= 0.00) & (x <= 0.08)
print(f"Gap vertices (y<0.12, z>0.28, x in [0,0.08]): n={gap.sum()}")
for v in pts[gap][:25]:
    print(f"  x={v[0]:+.3f}  y={v[1]:.3f}  z={v[2]:+.3f}")

# Check exact L and R front-paw center X and front Z at y<0.15, z>0.28
mL_front = (y < 0.15) & (z > 0.28) & (x < 0.03)
mR_front = (y < 0.15) & (z > 0.28) & (x > 0.05)
print(f"L front mean: x={x[mL_front].mean():+.3f}, z_max={z[mL_front].max():.3f}, x=[{x[mL_front].min():.3f},{x[mL_front].max():.3f}]")
print(f"R front mean: x={x[mR_front].mean():+.3f}, z_max={z[mR_front].max():.3f}, x=[{x[mR_front].min():.3f},{x[mR_front].max():.3f}]")

# Also check if inner toes are separate components or bridged at z~0.28
# Build connected-component adjacency for edges strictly inside y<0.15, z>0.25
# to see the MINIMUM z where Left and Right legs connect!
y_mask = 1.0 - smoothstep(0.26, 0.56, y)
z_mask = smoothstep(0.20, 0.34, z)
# Exact narrow seam right at x=0.035..0.042? No, check actual minimum-x vertices on R paw at z>0.34!
r_toes = (y < 0.15) & (z > 0.34) & (x > 0.0)
l_toes = (y < 0.15) & (z > 0.34) & (x < 0.04)
print(f"At z>0.34: L x_max={x[l_toes].max():+.3f} | R x_min={x[r_toes & (x>0.03)].min():+.3f}")
# Print exact sorted x of toes (z>0.34, y<0.15) near center [-0.05, 0.15]
c_toes = (y < 0.15) & (z > 0.34) & (x > -0.05) & (x < 0.15)
print("Center toes z>0.34 x:", np.sort(np.round(x[c_toes], 3)))

# Test clean, symmetric weights where BOTH paws lift evenly across ALL toes!
# Check split at x=0.035 for L vs x=0.035 for R with ultra-clean soft transition:
wL = y_mask * z_mask * (1.0 - smoothstep(-0.02, 0.030, x)) * smoothstep(-0.42, -0.28, x)
wR = y_mask * z_mask * smoothstep(0.040, 0.090, x) * (1.0 - smoothstep(0.32, 0.46, x))
# ALSO check pushing the seam slightly ONLY if z>0.35 (front toes):
# wL_toe / wR_toe: for the RIGHT inner toe that goes down to x=0.045, let's see its weight with smoothstep(0.038, 0.068, x)!
wL2 = y_mask * z_mask * (1.0 - smoothstep(-0.005, 0.028, x)) * smoothstep(-0.42, -0.28, x)
wR2 = y_mask * z_mask * smoothstep(0.038, 0.066, x) * (1.0 - smoothstep(0.32, 0.46, x))
print(f"w2 overlap: {((wL2>0.01) & (wR2>0.01)).sum()}")
print(f"Right inner toe x>0.065 mean wR2: {wR2[(y<0.12)&(z>0.34)&(x>=0.065)&(x<0.12)].mean():.2f}")

def apply_paw_rot(base_pts, w, pivot, angle_x, lift_y=0.028):
    out = base_pts.copy()
    dy = base_pts[:, 1] - pivot[1]
    dz = base_pts[:, 2] - pivot[2]
    ca, sa = np.cos(angle_x), np.sin(angle_x)
    ry = dy * ca - dz * sa + pivot[1]
    rz = dy * sa + dz * ca + pivot[2]
    tuck = lift_y * (1.0 - smoothstep(0.05, 0.44, base_pts[:, 1]))
    out[:, 1] = base_pts[:, 1] + ((ry - base_pts[:, 1]) + tuck) * w
    out[:, 2] = base_pts[:, 2] + (rz - base_pts[:, 2]) * w
    return out

pL2 = apply_paw_rot(pts, wL2, np.array([-0.16, 0.56, 0.28]), -0.24, 0.028)
pR2 = apply_paw_rot(pts, wR2, np.array([+0.18, 0.56, 0.28]), -0.24, 0.028)

def render_pose(name, p_def, views):
    _, m, _ = load_base()
    for i, v in enumerate(m.vertices):
        v.co.x = p_def[i, 0]; v.co.z = p_def[i, 1]; v.co.y = -p_def[i, 2]
    m.update()
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = False
    scene.world = bpy.data.worlds.new("W"); scene.world.color = (0.90, 0.95, 0.98)
    scene.render.resolution_x = 800; scene.render.resolution_y = 800
    cd = bpy.data.cameras.new("C"); cd.lens = 50
    cam = bpy.data.objects.new("C", cd); bpy.context.collection.objects.link(cam); scene.camera = cam
    for suffix, cp, ct in views:
        cam.location = Vector(cp)
        cam.rotation_euler = (Vector(ct) - Vector(cp)).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(OUT / f"{name}_{suffix}.png")
        bpy.ops.render.render(write_still=True)

render_pose("v3_pawL", pL2, [("front", (0.0, -2.55, 0.45), (0.0, 0.0, 0.35))])
render_pose("v3_pawR", pR2, [("front", (0.0, -2.55, 0.45), (0.0, 0.0, 0.35)), ("3q", (1.65, -2.05, 0.50), (0.0, 0.0, 0.35))])
print("Done v3!")
