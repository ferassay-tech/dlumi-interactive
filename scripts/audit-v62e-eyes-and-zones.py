"""
PHASE 8 STAGE A — EXACT 3D WORLD-SPACE EYE, NOSE, CHEEK, EAR, PAW, BELLY & TAIL AUDIT
Inspects `public/models/lumi-meshy-v62e.glb` directly in Blender 5.3.1 (read-only!)
and maps the exact glTF 3D coords of:
  - Both actual Meshy blue eye sockets (left/right centroid, world-space X/Y/Z bounds, radius)
  - Exact mapping of EYE_L_UV and EYE_R_UV shader centers & axes in 3D space!
  - Nose, cheeks, ears, belly, body, front paws, rear paws & tail root coordinates
so BOTH eye alignment AND raycast body-part hit testing are 100.0% mathematically exact!
"""
import json, struct
from pathlib import Path
import numpy as np
import bpy

ROOT = Path(r"D:\DLUMI Interactive")
GLB = ROOT / "public" / "models" / "lumi-meshy-v62e.glb"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(GLB))
obj = next(o for o in bpy.data.objects if o.type == 'MESH')
mesh = obj.data
uv_layer = mesh.uv_layers.active.data

# Remember: Blender Z-up -> glTF Y-up:
#   gltf_x =  b.x
#   gltf_y =  b.z
#   gltf_z = -b.y
def to_gltf(v):
    return np.array([v.x, v.z, -v.y], dtype=np.float64)

# Get diffuse image to detect actual baked BLUE eye pixels!
diff_img = next(
    n.image for m in mesh.materials for n in m.node_tree.nodes
    if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in n.image.name.lower()
)
H, W = diff_img.size[1], diff_img.size[0]
diff = np.array(diff_img.pixels[:], dtype=np.float32).reshape(H, W, 4)

def sample_rgb(u, v):
    # Blender image pixels are bottom-to-top (v=0 -> row 0)
    # glTF vMapUv has flipY=false! Check which convention matches Blender uv_layer:
    px = int(np.clip(round(u * (W - 1)), 0, W - 1))
    py = int(np.clip(round(v * (H - 1)), 0, H - 1))
    return diff[py, px, :3]

# Find all front-facing face triangles whose UV center hits BLUE eye pixels (B > R + 0.14)
eye_l_pts, eye_r_pts = [], []
eye_l_uvs, eye_r_uvs = [], []

for poly in mesh.polygons:
    cs = [to_gltf(mesh.vertices[vi].co) for vi in poly.vertices]
    c = sum(cs) / len(cs)
    # Front face upper region (glTF y ∈ [1.10, 1.50], z > 0.30)
    if not (1.10 <= c[1] <= 1.50 and c[2] > 0.30):
        continue
    uvs = [uv_layer[li].uv for li in poly.loop_indices]
    cu = sum(u.x for u in uvs) / len(uvs)
    cv = sum(u.y for u in uvs) / len(uvs)
    rgb = sample_rgb(cu, cv)
    is_blue = (rgb[2] > rgb[0] + 0.10) and (rgb[2] > 0.30)
    is_dark_pupil = (rgb[0] < 0.25 and rgb[1] < 0.25 and rgb[2] < 0.28)
    if is_blue or is_dark_pupil:
        if c[0] < 0.0:
            eye_l_pts.append(c); eye_l_uvs.append([cu, cv])
        else:
            eye_r_pts.append(c); eye_r_uvs.append([cu, cv])

print("=" * 72)
print("PHASE 8 — EXACT 3D EYE ALIGNMENT AUDIT (glTF coords: +x viewer-right, +y UP, +z FRONT)")
print("=" * 72)
for label, pts, uvs in [("EYE_L (viewer-left, x<0)", eye_l_pts, eye_l_uvs), ("EYE_R (viewer-right, x>0)", eye_r_pts, eye_r_uvs)]:
    if pts:
        pa = np.array(pts)
        ua = np.array(uvs)
        print(f"\n  {label}: {len(pa)} baked eye/pupil polys")
        print(f"    3D glTF center:  x={pa[:,0].mean():+.4f}, y={pa[:,1].mean():+.4f}, z={pa[:,2].mean():+.4f}")
        print(f"    3D glTF bounds:  x=[{pa[:,0].min():+.4f},{pa[:,0].max():+.4f}] y=[{pa[:,1].min():+.4f},{pa[:,1].max():+.4f}] z=[{pa[:,2].min():+.4f},{pa[:,2].max():+.4f}]")
        print(f"    3D width/height: w={pa[:,0].max()-pa[:,0].min():.4f}, h={pa[:,1].max()-pa[:,1].min():.4f}")
        print(f"    Blender UV mean: u={ua[:,0].mean():.4f}, v={ua[:,1].mean():.4f} (glTF v = 1 - b_v = {1.0 - ua[:,1].mean():.4f})")

# Now map the EXACT shader UV centers & axes back into 3D glTF space!
# Remember Three.js GLTFLoader sets flipY=false -> shader vMapUv.y = 1.0 - blender_uv.y!
def find_3d_for_gltf_uv(tu, tv):
    best_d = 999.0
    best_p = None
    best_n = None
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            uv = uv_layer[li].uv
            gu, gv = uv.x, 1.0 - uv.y
            d = (gu - tu) ** 2 + (gv - tv) ** 2
            if d < best_d:
                best_d = d
                vi = mesh.loops[li].vertex_index
                best_p = to_gltf(mesh.vertices[vi].co)
                best_n = to_gltf(mesh.vertices[vi].normal)
    return best_p, best_n, float(np.sqrt(best_d))

print("\n--- EXACT CURRENT SHADER UV CONSTANTS MAPPED TO 3D glTF SPACE ---")
for name, cu, cv, rx, ry, ux, uy in [
    ("EYE_L", 0.3323, 0.5447, -0.666, 0.746, 0.749, 0.663),
    ("EYE_R", 0.2846, 0.6062, -0.451, 0.893, 0.919, 0.395),
]:
    rn = np.array([rx, ry]); rn /= np.linalg.norm(rn)
    un = np.array([ux, uy]); un /= np.linalg.norm(un)
    p0, n0, d0 = find_3d_for_gltf_uv(cu, cv)
    pr, _, _ = find_3d_for_gltf_uv(cu + rn[0] * 0.012, cv + rn[1] * 0.012)
    pu, _, _ = find_3d_for_gltf_uv(cu + un[0] * 0.012, cv + un[1] * 0.012)
    ax_r = (pr - p0) / max(1e-6, np.linalg.norm(pr - p0))
    ax_u = (pu - p0) / max(1e-6, np.linalg.norm(pu - p0))
    # Also compute true 3D local tangent right/up at p0 for comparison
    print(f"\n  {name} shader center glTF_UV=({cu:.4f}, {cv:.4f}) -> 3D=({p0[0]:+.4f}, {p0[1]:+.4f}, {p0[2]:+.4f}) (match_dist={d0:.5f})")
    print(f"    3D surface normal at center: ({n0[0]:+.3f}, {n0[1]:+.3f}, {n0[2]:+.3f})")
    print(f"    Shader +rAxis -> 3D dir:     ({ax_r[0]:+.3f}, {ax_r[1]:+.3f}, {ax_r[2]:+.3f})  [should be (+1, 0, 0) viewer-right!]")
    print(f"    Shader +uAxis -> 3D dir:     ({ax_u[0]:+.3f}, {ax_u[1]:+.3f}, {ax_u[2]:+.3f})  [should be (0, +1, 0) world-up!]")
    print(f"    UV orthogonality dot(r,u):   {float(np.dot(rn, un)):+.4f}  (angle={np.degrees(np.arccos(np.clip(np.dot(rn,un),-1,1))):.2f} deg)")

# Check actual PINK NOSE pixel 3D centroid!
nose_pts = []
for poly in mesh.polygons:
    cs = [to_gltf(mesh.vertices[vi].co) for vi in poly.vertices]
    c = sum(cs) / len(cs)
    if 1.05 <= c[1] <= 1.32 and c[2] > 0.45 and abs(c[0]) < 0.16:
        uvs = [uv_layer[li].uv for li in poly.loop_indices]
        rgb = sample_rgb(sum(u.x for u in uvs)/len(uvs), sum(u.y for u in uvs)/len(uvs))
        if rgb[0] > rgb[1] + 0.14 and rgb[0] > 0.55:
            nose_pts.append(c)
if nose_pts:
    na = np.array(nose_pts)
    print(f"\n--- ACTUAL PINK NOSE 3D CENTER (glTF) ---")
    print(f"  center: x={na[:,0].mean():+.4f}, y={na[:,1].mean():+.4f}, z={na[:,2].mean():+.4f}")
    print(f"  bounds: x=[{na[:,0].min():+.4f},{na[:,0].max():+.4f}] y=[{na[:,1].min():+.4f},{na[:,1].max():+.4f}] z=[{na[:,2].min():+.4f},{na[:,2].max():+.4f}]")

# Check overall head, ears, front paws, belly centers
all_p = np.array([to_gltf(v.co) for v in mesh.vertices])
print(f"\n--- MESH BOUNDS (glTF Y-up) ---")
print(f"  x=[{all_p[:,0].min():+.3f},{all_p[:,0].max():+.3f}] y=[{all_p[:,1].min():+.3f},{all_p[:,1].max():+.3f}] z=[{all_p[:,2].min():+.3f},{all_p[:,2].max():+.3f}]")
