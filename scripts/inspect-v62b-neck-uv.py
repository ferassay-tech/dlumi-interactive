"""
PHASE 7.2 — Step 1: Read-only UV layout & embedded texture diagnostic
for `public/models/lumi-meshy-v62b.glb`.
Maps exact rear-neck UV triangles (and safety-check front/eye/ear/paw UVs),
dumps embedded diffuse & normal PNGs + annotated UV mask preview into
`qa-screenshots/phase72/uv_diag/`.
"""
import json
import struct
from pathlib import Path
import numpy as np
import bpy

ROOT = Path(r"D:\DLUMI Interactive")
GLB = ROOT / "public" / "models" / "lumi-meshy-v62b.glb"
OUT = ROOT / "qa-screenshots" / "phase72" / "uv_diag"
OUT.mkdir(parents=True, exist_ok=True)

buf = GLB.read_bytes()
c0_len = struct.unpack_from('<I', buf, 12)[0]
gltf = json.loads(buf[20:20 + c0_len].decode('utf-8'))
bin_start = 20 + c0_len + 8
bin_data = buf[bin_start:]

print("=" * 72)
print("PHASE 7.2: GLB TEXTURE & REAR-NECK UV DIAGNOSTIC (lumi-meshy-v62b.glb)")
print("=" * 72)

print("\n--- IMAGES ---")
for i, img in enumerate(gltf.get('images', [])):
    bv = gltf['bufferViews'][img['bufferView']]
    print(f"  [{i}] name={img.get('name')} mime={img.get('mimeType')} bytes={bv['byteLength']} off={bv.get('byteOffset',0)}")

print("\n--- MATERIALS ---")
for i, m in enumerate(gltf.get('materials', [])):
    print(f"  [{i}] {m}")

# Extract raw diffuse & normal via Blender so PNG/WebP/JPEG all decode cleanly
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(GLB))
obj = next(o for o in bpy.data.objects if o.type == 'MESH')
mesh = obj.data

diffuse_img = None
normal_img = None
for m in mesh.materials:
    if not m.node_tree: continue
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            nm = n.image.name.lower()
            if 'diffuse' in nm or 'base' in nm:
                diffuse_img = n.image
            elif 'normal' in nm:
                normal_img = n.image

def img_to_np(bimg):
    w, h = bimg.size
    arr = np.array(bimg.pixels[:], dtype=np.float32).reshape(h, w, 4)
    return arr  # bottom-to-top UV convention! (row 0 = v=0, row h-1 = v=1)

def save_np_png(arr, path):
    h, w, _ = arr.shape
    out_img = bpy.data.images.new(path.stem, width=w, height=h, alpha=True)
    out_img.pixels.foreach_set(np.clip(arr, 0.0, 1.0).ravel())
    out_img.filepath_raw = str(path)
    out_img.file_format = 'PNG'
    out_img.save()
    bpy.data.images.remove(out_img)

diff = img_to_np(diffuse_img)
norm = img_to_np(normal_img)
H, W, _ = diff.shape
print(f"\nDecoded diffuse: {W}x{H} ({diffuse_img.name})")
print(f"Decoded normal:  {norm.shape[1]}x{norm.shape[0]} ({normal_img.name})")
save_np_png(diff, OUT / "raw_diffuse.png")
save_np_png(norm, OUT / "raw_normal.png")

# Rasterize UV triangles of rear-neck zone (Blender Z-up: rear is y > 0, neck is z ∈ [0.78, 0.96])
uv_layer = mesh.uv_layers.active.data
verts = mesh.vertices

def raster_tri_mask(mask, uv0, uv1, uv2, val=1.0):
    xs = [uv0[0] * (W - 1), uv1[0] * (W - 1), uv2[0] * (W - 1)]
    ys = [uv0[1] * (H - 1), uv1[1] * (H - 1), uv2[1] * (H - 1)]
    x0 = max(0, int(np.floor(min(xs))))
    x1 = min(W - 1, int(np.ceil(max(xs))))
    y0 = max(0, int(np.floor(min(ys))))
    y1 = min(H - 1, int(np.ceil(max(ys))))
    if x1 < x0 or y1 < y0:
        return
    ax, ay = xs[0], ys[0]
    bx, by = xs[1], ys[1]
    cx, cy = xs[2], ys[2]
    denom = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(denom) < 1e-8:
        return
    yy, xx = np.mgrid[y0:y1+1, x0:x1+1]
    w1 = ((by - cy) * (xx - cx) + (cx - bx) * (yy - cy)) / denom
    w2 = ((cy - ay) * (xx - cx) + (ax - cx) * (yy - cy)) / denom
    w3 = 1.0 - w1 - w2
    inside = (w1 >= -0.002) & (w2 >= -0.002) & (w3 >= -0.002)
    mask[y0:y1+1, x0:x1+1][inside] = np.maximum(mask[y0:y1+1, x0:x1+1][inside], val)

# Rear-neck candidate mask: z ∈ [0.76, 0.96], y > -0.02 (covers full rear + sides behind cheeks!)
neck_mask = np.zeros((H, W), dtype=np.float32)
front_mask = np.zeros((H, W), dtype=np.float32)
neck_polys = 0
uv_boxes = []

for poly in mesh.polygons:
    cs = [verts[vi].co for vi in poly.vertices]
    cx = sum(p.x for p in cs) / len(cs)
    cy = sum(p.y for p in cs) / len(cs)
    cz = sum(p.z for p in cs) / len(cs)
    l_uvs = [uv_layer[li].uv for li in poly.loop_indices]
    if 0.76 <= cz <= 0.96 and cy > -0.02:
        neck_polys += 1
        raster_tri_mask(neck_mask, l_uvs[0], l_uvs[1], l_uvs[2], 1.0)
        uv_boxes.append((
            min(u.x for u in l_uvs), max(u.x for u in l_uvs),
            min(u.y for u in l_uvs), max(u.y for u in l_uvs),
            cx, cy, cz
        ))
    # Track front/face/eye/ear/paw protection mask (front is y < -0.08 or z > 1.05 or z < 0.65)
    if cy < -0.08 or cz > 1.05 or cz < 0.65:
        raster_tri_mask(front_mask, l_uvs[0], l_uvs[1], l_uvs[2], 1.0)

neck_px = int((neck_mask > 0.5).sum())
overlap_px = int(((neck_mask > 0.5) & (front_mask > 0.5)).sum())
print(f"\nRear-neck UV polys (z=[0.76,0.96], y>-0.02): {neck_polys}")
print(f"Rear-neck UV pixels: {neck_px} | overlap with front/face/ears/paws: {overlap_px}")

# Check UV luminance statistics inside rear-neck mask (find dark AO stripe!)
lum = 0.2126 * diff[..., 0] + 0.7152 * diff[..., 1] + 0.0722 * diff[..., 2]
nlum = lum[neck_mask > 0.5]
print(f"Diffuse luminance inside rear-neck UV: min={nlum.min():.3f}, p5={np.percentile(nlum,5):.3f}, p25={np.percentile(nlum,25):.3f}, med={np.median(nlum):.3f}, p75={np.percentile(nlum,75):.3f}, p95={np.percentile(nlum,95):.3f}")

# Check normal map deviation from neutral (0.5, 0.5, 1.0) inside rear-neck mask
ndev = np.sqrt((norm[..., 0] - 0.5) ** 2 + (norm[..., 1] - 0.5) ** 2)
nd = ndev[neck_mask > 0.5]
print(f"Normal map XY deviation inside rear-neck UV: med={np.median(nd):.3f}, p90={np.percentile(nd,90):.3f}, p99={np.percentile(nd,99):.3f}, max={nd.max():.3f}")

# Find connected UV bounding boxes (islands) in rear-neck mask using coarse grid bins
ys_idx, xs_idx = np.where(neck_mask > 0.5)
print(f"Rear-neck UV pixel extent: u=[{xs_idx.min()/W:.3f},{xs_idx.max()/W:.3f}], v=[{ys_idx.min()/H:.3f},{ys_idx.max()/H:.3f}]")

# Group into coarse 8x8 tiles to inspect where the dark pixels sit in UV space
dark_mask = (neck_mask > 0.5) & (lum < np.percentile(nlum, 30))
print(f"Dark AO candidate pixels (lum < p30={np.percentile(nlum,30):.3f}): {int(dark_mask.sum())}")
print("\n--- REAR-NECK UV TILE BREAKDOWN (u, v ranges with >= 40 neck px) ---")
for tv in range(16):
    for tu in range(16):
        y0, y1 = tv * (H // 16), (tv + 1) * (H // 16)
        x0, x1 = tu * (W // 16), (tu + 1) * (W // 16)
        cnt = int((neck_mask[y0:y1, x0:x1] > 0.5).sum())
        if cnt >= 40:
            dk = int(dark_mask[y0:y1, x0:x1].sum())
            ml = float(lum[y0:y1, x0:x1][neck_mask[y0:y1, x0:x1] > 0.5].mean())
            mn = float(ndev[y0:y1, x0:x1][neck_mask[y0:y1, x0:x1] > 0.5].max())
            print(f"  u=[{tu/16:.3f},{(tu+1)/16:.3f}] v=[{tv/16:.3f},{(tv+1)/16:.3f}] | px={cnt:4d} | dark_px={dk:4d} | mean_lum={ml:.3f} | max_ndev={mn:.3f}")

# Save annotated overlay (green = rear-neck mask, red = darkest AO pixels) on top of diffuse & normal
ov_diff = diff.copy()
ov_diff[neck_mask > 0.5, 0] = ov_diff[neck_mask > 0.5, 0] * 0.55
ov_diff[neck_mask > 0.5, 1] = ov_diff[neck_mask > 0.5, 1] * 0.55 + 0.45
ov_diff[neck_mask > 0.5, 2] = ov_diff[neck_mask > 0.5, 2] * 0.55
ov_diff[dark_mask, 0] = 0.95
ov_diff[dark_mask, 1] = 0.15
ov_diff[dark_mask, 2] = 0.15
save_np_png(ov_diff, OUT / "uv_overlay_diffuse.png")

ov_norm = norm.copy()
ov_norm[neck_mask > 0.5, 0] = ov_norm[neck_mask > 0.5, 0] * 0.55
ov_norm[neck_mask > 0.5, 1] = ov_norm[neck_mask > 0.5, 1] * 0.55 + 0.45
ov_norm[neck_mask > 0.5, 2] = ov_norm[neck_mask > 0.5, 2] * 0.55
strong_norm = (neck_mask > 0.5) & (ndev > np.percentile(nd, 85))
ov_norm[strong_norm, 0] = 0.95
ov_norm[strong_norm, 1] = 0.15
ov_norm[strong_norm, 2] = 0.15
save_np_png(ov_norm, OUT / "uv_overlay_normal.png")

# Save exact binary mask for Step 2
np.save(OUT / "rear_neck_mask.npy", neck_mask)
np.save(OUT / "front_protect_mask.npy", front_mask)
print(f"\nSaved UV diagnostics & masks to {OUT}")
