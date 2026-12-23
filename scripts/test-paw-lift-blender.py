"""Test exact edge stretch AND render 2 side-by-side Blender views of gentle rotational GPU paw lift!"""
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(r"D:\DLUMI Interactive")
GLB = ROOT / "public" / "models" / "lumi-meshy-v62e.glb"
OUT = ROOT / "qa-screenshots" / "phase84"
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(GLB))
obj = next(o for o in bpy.data.objects if o.type == 'MESH')
mesh = obj.data
pts = np.array([[v.co.x, v.co.z, -v.co.y] for v in mesh.vertices], dtype=np.float64)

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / max(1e-6, e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]
# Clean anatomically bounded paw/foreleg weights (strictly front-half z > 0.22 so belly/thighs stay 0.00!)
# Overlap between Left and Right MUST be 0!
wL = (1.0 - smoothstep(0.28, 0.56, y)) * smoothstep(0.20, 0.34, z) * (1.0 - smoothstep(-0.04, 0.035, x)) * smoothstep(-0.40, -0.24, x)
wR = (1.0 - smoothstep(0.28, 0.56, y)) * smoothstep(0.20, 0.34, z) * smoothstep(0.045, 0.12, x) * (1.0 - smoothstep(0.32, 0.46, x))

# Soft rotational swing around upper elbow/shoulder pivot (x_side, y=0.58, z=0.28):
# Negative X rotation lifts front paw (+z) UP (+y) and FORWARD (+z)!
ANGLE = -0.26  # ~15 deg natural cute paw lift/pat!
ca, sa = np.cos(ANGLE), np.sin(ANGLE)

def apply_paw_rot(base_pts, w, pivot):
    out = base_pts.copy()
    dy = base_pts[:, 1] - pivot[1]
    dz = base_pts[:, 2] - pivot[2]
    ry = dy * ca - dz * sa + pivot[1]
    rz = dy * sa + dz * ca + pivot[2]
    # Also add a tiny gentle upward tuck so toes clearly lift off the shadow pedestal!
    out[:, 1] = base_pts[:, 1] + ((ry - base_pts[:, 1]) + 0.035 * (1.0 - smoothstep(0.05, 0.45, base_pts[:, 1]))) * w
    out[:, 2] = base_pts[:, 2] + (rz - base_pts[:, 2]) * w
    return out

pL = apply_paw_rot(pts, wL, np.array([-0.17, 0.58, 0.28]))
pR = apply_paw_rot(pts, wR, np.array([+0.19, 0.58, 0.28]))

def stats(label, p_def, w):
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
    toes = (w > 0.7) & (y < 0.10)
    dy_toe = (p_def[toes, 1] - pts[toes, 1]).mean()
    dz_toe = (p_def[toes, 2] - pts[toes, 2]).mean()
    print(f"{label}: active={(w>0.01).sum()} | toe lift dy=+{dy_toe*100:.1f}cm, dz=+{dz_toe*100:.1f}cm | edge stretch p95={np.percentile(ra,95):.2f}x, p99={np.percentile(ra,99):.2f}x, max={ra.max():.2f}x")

print(f"Overlap (wL>0.01 & wR>0.01): {((wL>0.01) & (wR>0.01)).sum()}")
stats("LEFT  paw lift (-0.26 rad)", pL, wL)
stats("RIGHT paw lift (-0.26 rad)", pR, wR)

# Save a quick Blender preview of LEFT paw lift (glTF Y-up -> Blender Z-up)
for i, v in enumerate(mesh.vertices):
    v.co.x = pL[i, 0]
    v.co.z = pL[i, 1]
    v.co.y = -pL[i, 2]
mesh.update()

scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.display.shading.show_cavity = True
scene.render.resolution_x = 900
scene.render.resolution_y = 900
cam_data = bpy.data.cameras.new("PawCam"); cam_data.lens = 50
cam = bpy.data.objects.new("PawCam", cam_data); bpy.context.collection.objects.link(cam); scene.camera = cam
for vn, cp, ct in [
    ("test_pawL_front.png", (0.0, -2.55, 0.45), (0.0, 0.0, 0.35)),
    ("test_pawL_3q.png",    (-1.65, -2.05, 0.50), (0.0, 0.0, 0.35)),
]:
    cam.location = Vector(cp)
    cam.rotation_euler = (Vector(ct) - Vector(cp)).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = str(OUT / vn)
    bpy.ops.render.render(write_still=True)
print("Saved visual safety previews!")
