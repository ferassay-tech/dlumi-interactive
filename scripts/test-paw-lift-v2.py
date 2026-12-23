"""Find exact inner toe X coordinates for Left & Right front paws, and test clean uniform lift!"""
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

# Print X histogram of front leg/paw vertices at different heights (z > 0.25)
for y0, y1 in [(0.0, 0.08), (0.08, 0.20), (0.20, 0.32)]:
    mL = (y >= y0) & (y < y1) & (z > 0.25) & (x < 0.035)
    mR = (y >= y0) & (y < y1) & (z > 0.25) & (x > 0.035)
    print(f"y=[{y0:.2f},{y1:.2f}] z>0.25: L x=[{x[mL].min():.3f}, {x[mL].max():.3f}] (n={mL.sum()}) | R x=[{x[mR].min():.3f}, {x[mR].max():.3f}] (n={mR.sum()})")
    # Check if there is a gap near x=0.0..0.06
    mid = (y >= y0) & (y < y1) & (z > 0.25) & (x >= -0.02) & (x <= 0.10)
    if mid.any():
        print(f"   mid x in [-0.02,0.10]: {np.sort(np.round(x[mid], 3))}")
    else:
        print(f"   mid x in [-0.02,0.10]: EMPTY")

# Test uniform-across-paw weights using narrower X transition right in the inter-paw gap!
y_mask = 1.0 - smoothstep(0.24, 0.56, y)
z_mask = smoothstep(0.18, 0.33, z)
wL = y_mask * z_mask * (1.0 - smoothstep(-0.01, 0.035, x)) * smoothstep(-0.42, -0.28, x)
wR = y_mask * z_mask * smoothstep(0.038, 0.085, x) * (1.0 - smoothstep(0.32, 0.46, x))
print(f"Overlap (wL>0.01 & wR>0.01): {((wL>0.01) & (wR>0.01)).sum()}")

# Also check min weight on inner toes of each paw!
toeL = (y < 0.08) & (z > 0.32) & (x < 0.03)
toeR = (y < 0.08) & (z > 0.32) & (x > 0.04)
print(f"toeL w range: [{wL[toeL].min():.2f}, {wL[toeL].max():.2f}], mean={wL[toeL].mean():.2f}")
print(f"toeR w range: [{wR[toeR].min():.2f}, {wR[toeR].max():.2f}], mean={wR[toeR].mean():.2f}")

def apply_paw_rot(base_pts, w, pivot, angle_x, lift_y=0.032):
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

pL = apply_paw_rot(pts, wL, np.array([-0.16, 0.56, 0.28]), -0.26, 0.030)
pR = apply_paw_rot(pts, wR, np.array([+0.18, 0.56, 0.28]), -0.26, 0.030)

for label, p_def, w in [("LEFT ", pL, wL), ("RIGHT", pR, wR)]:
    ratios = []
    for e in mesh.edges:
        a, b = e.vertices[0], e.vertices[1]
        if w[a] < 0.01 and w[b] < 0.01:
            continue
        l0 = np.linalg.norm(pts[a] - pts[b])
        if l0 < 1e-4:
            continue
        ratios.append(np.linalg.norm(p_def[a] - p_def[b]) / l0)
    ra = np.array(ratios)
    print(f"{label}: p95={np.percentile(ra,95):.2f}x p99={np.percentile(ra,99):.2f}x max={ra.max():.2f}x")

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

render_pose("v2_pawL", pL, [("front", (0.0, -2.55, 0.45), (0.0, 0.0, 0.35))])
render_pose("v2_pawR", pR, [("front", (0.0, -2.55, 0.45), (0.0, 0.0, 0.35)), ("3q", (1.65, -2.05, 0.50), (0.0, 0.0, 0.35))])
print("Done v2!")
