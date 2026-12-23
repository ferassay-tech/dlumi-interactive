"""Test symmetrical rotational paw lifts for BOTH front paws in Blender."""
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(r"D:\DLUMI Interactive")
GLB = ROOT / "public" / "models" / "lumi-meshy-v62e.glb"
OUT = ROOT / "qa-screenshots" / "phase84"
OUT.mkdir(parents=True, exist_ok=True)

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

def compute_weights(pts):
    x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]
    # Center between front legs is x = +0.035..+0.040
    # Soften upper transition slightly (y: 0.24..0.60) and inner X transition to minimize max stretch
    # while preserving strictly ZERO overlap between left and right paws and keeping belly/thighs at 0.
    y_mask = 1.0 - smoothstep(0.24, 0.58, y)
    z_mask = smoothstep(0.18, 0.34, z)
    wL = y_mask * z_mask * (1.0 - smoothstep(-0.08, 0.032, x)) * smoothstep(-0.42, -0.24, x)
    wR = y_mask * z_mask * smoothstep(0.042, 0.16, x) * (1.0 - smoothstep(0.30, 0.48, x))
    return wL, wR

def apply_paw_rot(base_pts, w, pivot, angle_x, lift_y=0.032, angle_z=0.0):
    out = base_pts.copy()
    dy = base_pts[:, 1] - pivot[1]
    dz = base_pts[:, 2] - pivot[2]
    ca, sa = np.cos(angle_x), np.sin(angle_x)
    ry = dy * ca - dz * sa + pivot[1]
    rz = dy * sa + dz * ca + pivot[2]
    # Tiny upward curl + very slight outward fan (angle_z)
    tuck = lift_y * (1.0 - smoothstep(0.05, 0.44, base_pts[:, 1]))
    dx = base_pts[:, 0] - pivot[0]
    cz, sz = np.cos(angle_z), np.sin(angle_z)
    rx = dx * cz - (ry - pivot[1]) * sz + pivot[0]
    ry2 = dx * sz + (ry - pivot[1]) * cz + pivot[1]
    out[:, 0] = base_pts[:, 0] + (rx - base_pts[:, 0]) * w
    out[:, 1] = base_pts[:, 1] + ((ry2 - base_pts[:, 1]) + tuck) * w
    out[:, 2] = base_pts[:, 2] + (rz - base_pts[:, 2]) * w
    return out

def print_stats(label, mesh, pts, p_def, w):
    y = pts[:, 1]
    ratios = []
    worst = (0.0, None, None)
    for e in mesh.edges:
        a, b = e.vertices[0], e.vertices[1]
        if w[a] < 0.01 and w[b] < 0.01:
            continue
        l0 = np.linalg.norm(pts[a] - pts[b])
        if l0 < 1e-4:
            continue
        r = np.linalg.norm(p_def[a] - p_def[b]) / l0
        ratios.append(r)
        if r > worst[0]:
            worst = (r, (pts[a], w[a]), (pts[b], w[b]))
    ra = np.array(ratios)
    toes = (w > 0.65) & (y < 0.12)
    dy_toe = (p_def[toes, 1] - pts[toes, 1]).mean() if toes.any() else 0.0
    dz_toe = (p_def[toes, 2] - pts[toes, 2]).mean() if toes.any() else 0.0
    print(f"{label}: active={(w>0.01).sum()} toes={toes.sum()} | toe dy=+{dy_toe*100:.1f}cm dz=+{dz_toe*100:.1f}cm | p95={np.percentile(ra,95):.2f}x p99={np.percentile(ra,99):.2f}x max={ra.max():.2f}x")
    if worst[1] is not None:
        pa, wa = worst[1]; pb, wb = worst[2]
        print(f"   worst edge: ({pa[0]:+.3f},{pa[1]:.3f},{pa[2]:+.3f}) w={wa:.2f} -> ({pb[0]:+.3f},{pb[1]:.3f},{pb[2]:+.3f}) w={wb:.2f}")

def render_pose(name, p_def, views):
    obj, mesh, _ = load_base()
    for i, v in enumerate(mesh.vertices):
        v.co.x = p_def[i, 0]
        v.co.z = p_def[i, 1]
        v.co.y = -p_def[i, 2]
    mesh.update()
    # Ensure bright neutral background + flat lighting showing actual diffuse texture
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = False
    scene.world = bpy.data.worlds.new("W")
    scene.world.color = (0.90, 0.95, 0.98)
    scene.render.resolution_x = 800
    scene.render.resolution_y = 800
    cam_data = bpy.data.cameras.new("C"); cam_data.lens = 50
    cam = bpy.data.objects.new("C", cam_data); bpy.context.collection.objects.link(cam); scene.camera = cam
    for suffix, cp, ct in views:
        cam.location = Vector(cp)
        cam.rotation_euler = (Vector(ct) - Vector(cp)).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(OUT / f"{name}_{suffix}.png")
        bpy.ops.render.render(write_still=True)

_, mesh, pts = load_base()
wL, wR = compute_weights(pts)
print(f"Overlap (wL>0.01 & wR>0.01): {((wL>0.01) & (wR>0.01)).sum()}")
print(f"Right paw x range at y<0.28,z>0.28: [{pts[(pts[:,0]>0.04)&(pts[:,1]<0.28)&(pts[:,2]>0.28),0].min():.3f}, {pts[(pts[:,0]>0.04)&(pts[:,1]<0.28)&(pts[:,2]>0.28),0].max():.3f}]")
print(f"Left  paw x range at y<0.28,z>0.28: [{pts[(pts[:,0]<0.03)&(pts[:,1]<0.28)&(pts[:,2]>0.28),0].min():.3f}, {pts[(pts[:,0]<0.03)&(pts[:,1]<0.28)&(pts[:,2]>0.28),0].max():.3f}]")

for ang, ly in [(-0.22, 0.025), (-0.28, 0.035), (-0.34, 0.040)]:
    pL = apply_paw_rot(pts, wL, np.array([-0.17, 0.56, 0.28]), ang, ly, 0.0)
    pR = apply_paw_rot(pts, wR, np.array([+0.19, 0.56, 0.28]), ang, ly, 0.0)
    print(f"\n--- angle={ang} lift_y={ly} ---")
    print_stats("LEFT ", mesh, pts, pL, wL)
    print_stats("RIGHT", mesh, pts, pR, wR)

# Render final balanced candidate (-0.28 rad, lift_y=0.035) for BOTH paws + REST baseline
pL_best = apply_paw_rot(pts, wL, np.array([-0.17, 0.56, 0.28]), -0.28, 0.035, 0.0)
pR_best = apply_paw_rot(pts, wR, np.array([+0.19, 0.56, 0.28]), -0.28, 0.035, 0.0)

render_pose("sym_rest", pts, [("front", (0.0, -2.55, 0.45), (0.0, 0.0, 0.35))])
render_pose("sym_pawL", pL_best, [
    ("front", (0.0, -2.55, 0.45), (0.0, 0.0, 0.35)),
    ("3q", (-1.65, -2.05, 0.50), (0.0, 0.0, 0.35)),
])
render_pose("sym_pawR", pR_best, [
    ("front", (0.0, -2.55, 0.45), (0.0, 0.0, 0.35)),
    ("3q", (1.65, -2.05, 0.50), (0.0, 0.0, 0.35)),
])
print("Done!")
