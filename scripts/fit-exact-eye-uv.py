"""
PHASE 8 — SUB-MILLIMETER EXACT EYE SOCKET & TANGENT-BASIS FIT FOR `lumi-meshy-v62e.glb`
Fits exact pixel centers of BOTH dark/blue eye regions in `texture_diffuse`,
projects them into 3D glTF space, and computes the exact ORTHOGONAL tangent basis
(+right = world +X projected onto eye plane, +up = world +Y projected onto eye plane)
mapped cleanly into UV space — eliminating skew, inward shift, and cross-eyed convergence!
"""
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

diff_img = next(
    n.image for m in mesh.materials for n in m.node_tree.nodes
    if n.type == 'TEX_IMAGE' and n.image and 'diffuse' in n.image.name.lower()
)
H, W = diff_img.size[1], diff_img.size[0]
diff = np.array(diff_img.pixels[:], dtype=np.float32).reshape(H, W, 4)  # row 0 = bottom (b_v=0)

def fit_eye_island(name, approx_gu, approx_gv, search_r=0.042):
    """Find exact outer iris bounding box & centroid strictly in glTF UV space (flipY=false)."""
    # Convert glTF UV window to Blender pixel indices (b_v = 1 - g_v)
    cx_px = approx_gu * (W - 1)
    cy_px = (1.0 - approx_gv) * (H - 1)
    rad_px = search_r * W
    x0 = max(0, int(cx_px - rad_px))
    x1 = min(W - 1, int(cx_px + rad_px))
    y0 = max(0, int(cy_px - rad_px))
    y1 = min(H - 1, int(cy_px + rad_px))

    patch = diff[y0:y1+1, x0:x1+1, :3]
    # Eye pixels = strongly blue OR dark pupil/limbal ring (white fur has R,G,B > 0.72)
    lum = 0.2126 * patch[..., 0] + 0.7152 * patch[..., 1] + 0.0722 * patch[..., 2]
    is_blue = (patch[..., 2] - patch[..., 0]) > 0.10
    is_eye = is_blue | (lum < 0.42)

    ys, xs = np.where(is_eye)
    # Keep tightest cluster around approximate center (exclude tiny distant cheek/lash specks)
    gx_arr = (x0 + xs) / (W - 1)
    gy_arr = 1.0 - (y0 + ys) / (H - 1)
    dists = np.hypot(gx_arr - approx_gu, gy_arr - approx_gv)
    keep = dists < 0.025
    gx_arr = gx_arr[keep]
    gy_arr = gy_arr[keep]

    # Exact bounding-box center (immune to pupil/glint asymmetry!)
    u_min, u_max = float(gx_arr.min()), float(gx_arr.max())
    v_min, v_max = float(gy_arr.min()), float(gy_arr.max())
    cu, cv = 0.5 * (u_min + u_max), 0.5 * (v_min + v_max)

    # Also compute exact mean of pupil/dark iris ring & outer iris radius
    print(f"\n=== {name} (pixel-fitted from baked diffuse) ===")
    print(f"  Eye pixel count: {len(gx_arr)}")
    print(f"  glTF UV bbox center: u={cu:.4f}, v={cv:.4f} (bbox u=[{u_min:.4f},{u_max:.4f}] v=[{v_min:.4f},{v_max:.4f}])")
    print(f"  glTF UV radii:       ru={(u_max-u_min)/2:.4f}, rv={(v_max-v_min)/2:.4f}")

    # Compute exact local Jacobian mapping glTF UV (du, dv) -> 3D glTF (dx, dy, dz) from triangles around (cu, cv)
    def to_gltf(v):
        return np.array([v.x, v.z, -v.y], dtype=np.float64)

    A_uv = []
    B_3d = []
    c_3d_list = []
    n_3d_list = []
    for poly in mesh.polygons:
        uvs = [uv_layer[li].uv for li in poly.loop_indices]
        gus = [u.x for u in uvs]
        gvs = [1.0 - u.y for u in uvs]
        pcu, pcv = sum(gus) / len(gus), sum(gvs) / len(gvs)
        if np.hypot(pcu - cu, pcv - cv) < 0.015:
            p0 = to_gltf(mesh.vertices[poly.vertices[0]].co)
            p1 = to_gltf(mesh.vertices[poly.vertices[1]].co)
            p2 = to_gltf(mesh.vertices[poly.vertices[2]].co)
            if p0[2] < 0.30:  # front face only!
                continue
            c_3d_list.append((p0 + p1 + p2) / 3.0)
            n_3d_list.append(to_gltf(poly.normal))
            A_uv.append([gus[1] - gus[0], gvs[1] - gvs[0]])
            B_3d.append(p1 - p0)
            A_uv.append([gus[2] - gus[0], gvs[2] - gvs[0]])
            B_3d.append(p2 - p0)

    A = np.array(A_uv)
    B = np.array(B_3d)
    # Solve A @ J = B (J is 2x3: row 0 = dP/du, row 1 = dP/dv)
    J, _, _, _ = np.linalg.lstsq(A, B, rcond=None)
    p_center = np.mean(c_3d_list, axis=0)
    n_avg = np.mean(n_3d_list, axis=0); n_avg /= np.linalg.norm(n_avg)

    # Ideal world-aligned tangent directions on the eye surface (orthogonal to face forward!)
    # Use the head's TRUE front-facing axis perpendicular to nose-to-ear midline (world +X = viewer right, +Y = world up)
    # Project world +X and world +Y onto the local eye tangent plane
    e_r_3d = np.array([1.0, 0.0, 0.0]) - np.dot([1.0, 0.0, 0.0], n_avg) * n_avg
    e_r_3d /= np.linalg.norm(e_r_3d)
    e_u_3d = np.cross(n_avg, e_r_3d)
    if e_u_3d[1] < 0:
        e_u_3d = -e_u_3d
    e_u_3d /= np.linalg.norm(e_u_3d)

    # Solve J.T @ uv_dir = e_3d (minimum-norm exact inverse Jacobian in tangent plane!)
    # J^T is 3x2, e_3d is 3
    uv_r, _, _, _ = np.linalg.lstsq(J.T, e_r_3d, rcond=None)
    uv_u, _, _, _ = np.linalg.lstsq(J.T, e_u_3d, rcond=None)

    scale_r = 1.0 / np.linalg.norm(uv_r)   # world meters per 1.0 UV unit along rAxis
    scale_u = 1.0 / np.linalg.norm(uv_u)   # world meters per 1.0 UV unit along uAxis
    r_axis = uv_r / np.linalg.norm(uv_r)
    u_axis = uv_u / np.linalg.norm(uv_u)

    # Measure exact screen-space world width/height of the fitted eye patch using this Jacobian!
    du_pts = gx_arr - cu
    dv_pts = gy_arr - cv
    proj_r = (du_pts * r_axis[0] + dv_pts * r_axis[1]) * scale_r
    proj_u = (du_pts * u_axis[0] + dv_pts * u_axis[1]) * scale_u
    w_rad = float(np.percentile(np.abs(proj_r), 99))
    h_rad = float(np.percentile(np.abs(proj_u), 99))

    print(f"  3D socket center: ({p_center[0]:+.4f}, {p_center[1]:+.4f}, {p_center[2]:+.4f})")
    print(f"  3D normal:        ({n_avg[0]:+.3f}, {n_avg[1]:+.3f}, {n_avg[2]:+.3f})")
    print(f"  EXACT rAxis (UV): ({r_axis[0]:+.4f}, {r_axis[1]:+.4f})  worldScaleX={scale_r:.3f}")
    print(f"  EXACT uAxis (UV): ({u_axis[0]:+.4f}, {u_axis[1]:+.4f})  worldScaleY={scale_u:.3f}")
    print(f"  Dot(r, u) in UV:  {float(np.dot(r_axis, u_axis)):+.4f}")
    print(f"  3D iris radii:    w_rad={w_rad:.4f} m, h_rad={h_rad:.4f} m")
    print(f"  Exact coverRad:   ({w_rad/scale_r:.4f}, {h_rad/scale_u:.4f}) UV")

    # Verify forward projection of rAxis & uAxis back to 3D!
    chk_r = J.T @ r_axis; chk_r /= np.linalg.norm(chk_r)
    chk_u = J.T @ u_axis; chk_u /= np.linalg.norm(chk_u)
    print(f"  CHECK rAxis->3D:  ({chk_r[0]:+.3f}, {chk_r[1]:+.3f}, {chk_r[2]:+.3f})")
    print(f"  CHECK uAxis->3D:  ({chk_u[0]:+.3f}, {chk_u[1]:+.3f}, {chk_u[2]:+.3f})")

    # ALSO measure the exact head-yaw-neutral direction in the cat's OWN face frame!
    # Head midline nose normal is approx (+0.11, 0, +0.994)

fit_eye_island("EYE_L (viewer-left)", 0.3323, 0.5447)
fit_eye_island("EYE_R (viewer-right)", 0.2846, 0.6062)
