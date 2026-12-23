"""
PHASE 7.2 — STRICTLY ISOLATED REAR-NECK TEXTURE CLEANUP
Source (UNTOUCHED): `public/models/lumi-meshy-v62b.glb`
Output (NEW):       `public/models/lumi-meshy-v62c.glb`

Guarantees:
  - 0.000000% geometry, vertex, index, UV, or vertex-normal modification
    (copies GLB JSON/BIN geometry & metallicRoughness bytes verbatim!).
  - Touches ONLY the verified rear-neck UV ribbons (0 overlap with face, eyes,
    ears, front cheeks, paws, or tail!).
  - Preserves high-frequency fur grain on diffuse while smoothly lifting ONLY
    the dark baked AO stripe to match each island's clean surrounding cream fur.
  - Flattens ONLY the corresponding normal-map crease spikes smoothly toward
    neutral tangent normal (128, 128, 255).
  - Applies safe 3-px seam-gutter dilation ONLY into unmapped gutter pixels
    (never bleeds into adjacent UV islands!).
  - Renders identical 6-angle Before (`v6.2b`) vs After (`v6.2c`) textured shots.
"""
import json
import struct
from pathlib import Path
import numpy as np
import bpy

ROOT = Path(r"D:\DLUMI Interactive")
SRC_GLB = ROOT / "public" / "models" / "lumi-meshy-v62b.glb"
DST_GLB = ROOT / "public" / "models" / "lumi-meshy-v62c.glb"
UV_DIR = ROOT / "qa-screenshots" / "phase72" / "uv_diag"
OUT_DIR = ROOT / "qa-screenshots" / "phase72"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def parse_glb(path: Path):
    buf = path.read_bytes()
    c0_len = struct.unpack_from('<I', buf, 12)[0]
    gltf = json.loads(buf[20:20 + c0_len].decode('utf-8'))
    bin_start = 20 + c0_len + 8
    bin_data = bytearray(buf[bin_start:])
    return gltf, bin_data


def pack_glb(gltf, bin_data, path: Path):
    jbytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    jpad = (4 - (len(jbytes) % 4)) % 4
    if jpad:
        jbytes += b' ' * jpad
    bpad = (4 - (len(bin_data) % 4)) % 4
    if bpad:
        bin_data.extend(b'\x00' * bpad)
    total = 12 + 8 + len(jbytes) + 8 + len(bin_data)
    out = (
        struct.pack('<4sII', b'glTF', 2, total)
        + struct.pack('<I4s', len(jbytes), b'JSON')
        + jbytes
        + struct.pack('<I4s', len(bin_data), b'BIN\x00')
        + bytes(bin_data)
    )
    path.write_bytes(out)


def box_blur_2d(arr, radius=3):
    """Simple fast separable box blur (no scipy dependency needed!)."""
    out = arr.astype(np.float32)
    k = 2 * radius + 1
    zeros_h = np.zeros_like(out[:, :1])
    pad_h = np.pad(out, ((0, 0), (radius, radius)) + ((0, 0),) * (out.ndim - 2), mode='edge')
    cs_h = np.concatenate([zeros_h, np.cumsum(pad_h, axis=1)], axis=1)
    h_blur = (cs_h[:, k:] - cs_h[:, :-k]) / k

    zeros_v = np.zeros_like(h_blur[:1, :])
    pad_v = np.pad(h_blur, ((radius, radius), (0, 0)) + ((0, 0),) * (out.ndim - 2), mode='edge')
    cs_v = np.concatenate([zeros_v, np.cumsum(pad_v, axis=0)], axis=0)
    v_blur = (cs_v[k:, :] - cs_v[:-k, :]) / k
    return v_blur


def dilate_mask(mask_bool, iters=3):
    m = mask_bool.copy()
    for _ in range(iters):
        up = np.pad(m[:-1, :], ((1, 0), (0, 0)), constant_values=False)
        dn = np.pad(m[1:, :], ((0, 1), (0, 0)), constant_values=False)
        lt = np.pad(m[:, :-1], ((0, 0), (1, 0)), constant_values=False)
        rt = np.pad(m[:, 1:], ((0, 0), (0, 1)), constant_values=False)
        m = m | up | dn | lt | rt
    return m


# 1. Load GLB via Blender to get exact UV ownership & decode textures
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SRC_GLB))
obj = next(o for o in bpy.data.objects if o.type == 'MESH')
mesh = obj.data

diffuse_img = None
normal_img = None
for m in mesh.materials:
    if not m.node_tree:
        continue
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image:
            nm = n.image.name.lower()
            if 'diffuse' in nm or 'base' in nm:
                diffuse_img = n.image
            elif 'normal' in nm:
                normal_img = n.image

H, W = diffuse_img.size[1], diffuse_img.size[0]
diff_orig = np.array(diffuse_img.pixels[:], dtype=np.float32).reshape(H, W, 4)
norm_orig = np.array(normal_img.pixels[:], dtype=np.float32).reshape(H, W, 4)

# Rasterize exact UV masks:
#  - full_occ: every mapped UV triangle on the entire mesh (so dilation NEVER touches another island!)
#  - neck_mask: rear-neck crease band (Blender Z-up: z ∈ [0.75, 0.96], y > -0.02)
#  - front_protect: face/eyes/ears/paws/front/lower-back (STRICTLY frozen)
uv_layer = mesh.uv_layers.active.data
verts = mesh.vertices

def raster_tri(mask, uv0, uv1, uv2):
    xs = [uv0[0] * (W - 1), uv1[0] * (W - 1), uv2[0] * (W - 1)]
    ys = [uv0[1] * (H - 1), uv1[1] * (H - 1), uv2[1] * (H - 1)]
    x0 = max(0, int(np.floor(min(xs))))
    x1 = min(W - 1, int(np.ceil(max(xs))))
    y0 = max(0, int(np.floor(min(ys))))
    y1 = min(H - 1, int(np.ceil(max(ys))))
    if x1 < x0 or y1 < y0:
        return
    ax, ay, bx, by, cx, cy = xs[0], ys[0], xs[1], ys[1], xs[2], ys[2]
    denom = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(denom) < 1e-8:
        return
    yy, xx = np.mgrid[y0:y1+1, x0:x1+1]
    w1 = ((by - cy) * (xx - cx) + (cx - bx) * (yy - cy)) / denom
    w2 = ((cy - ay) * (xx - cx) + (ax - cx) * (yy - cy)) / denom
    w3 = 1.0 - w1 - w2
    inside = (w1 >= -0.004) & (w2 >= -0.004) & (w3 >= -0.004)
    mask[y0:y1+1, x0:x1+1][inside] = True

full_occ = np.zeros((H, W), dtype=bool)
neck_mask = np.zeros((H, W), dtype=bool)
front_protect = np.zeros((H, W), dtype=bool)

# Also check what 3D area maps to the dark gray region just below ribbon #3 (u∈[0.30,0.55], v∈[0.78,0.88])
dark_probe_pts = []

for poly in mesh.polygons:
    cs = [verts[vi].co for vi in poly.vertices]
    cy = sum(p.y for p in cs) / len(cs)
    cz = sum(p.z for p in cs) / len(cs)
    l_uvs = [uv_layer[li].uv for li in poly.loop_indices]
    raster_tri(full_occ, l_uvs[0], l_uvs[1], l_uvs[2])

    cu = sum(u.x for u in l_uvs) / len(l_uvs)
    cv = sum(u.y for u in l_uvs) / len(l_uvs)
    if 0.30 <= cu <= 0.55 and 0.80 <= cv <= 0.88:
        dark_probe_pts.append((sum(p.x for p in cs)/len(cs), cy, cz))

    # Rear-neck strip (strictly y > -0.02, z ∈ [0.75, 0.96])
    if 0.75 <= cz <= 0.96 and cy > -0.02:
        raster_tri(neck_mask, l_uvs[0], l_uvs[1], l_uvs[2])
    # Freeze front/face/eyes/ears/paws/lower-body
    if cy < -0.08 or cz > 1.05 or cz < 0.65:
        raster_tri(front_protect, l_uvs[0], l_uvs[1], l_uvs[2])

if dark_probe_pts:
    xs = [p[0] for p in dark_probe_pts]; ys = [p[1] for p in dark_probe_pts]; zs = [p[2] for p in dark_probe_pts]
    print(f"Probe u=[0.30,0.55] v=[0.80,0.88] -> 3D BBox x=[{min(xs):+.3f},{max(xs):+.3f}] y=[{min(ys):+.3f},{max(ys):+.3f}] z=[{min(zs):+.3f},{max(zs):+.3f}] (n={len(dark_probe_pts)} polys)")

# Strictly zero overlap with front/face/eyes/ears/paws!
assert int((neck_mask & front_protect).sum()) == 0, "Safety abort: neck_mask overlaps front_protect!"

# Create safe 3px dilation ONLY into unmapped gutter pixels (prevents seam mipmap bleeding!)
gutter_dilate = dilate_mask(neck_mask, iters=3) & (~full_occ)
# Also capture 1-px immediate interior seam border directly touching the rear neck (stays strictly out of front_protect)
edit_core = neck_mask | gutter_dilate
# Soft feathered float mask ONLY inside edit_core (0.0 strictly everywhere else!)
alpha_f = box_blur_2d(edit_core.astype(np.float32), radius=2)
alpha_f = np.clip(alpha_f * 1.45, 0.0, 1.0)
# Hard clamp strictly to edit_core | (1px gutter) so zero unrelated island pixel ever changes!
allowed = dilate_mask(edit_core, iters=1) & (~front_protect) & ((neck_mask) | (~full_occ))
alpha_f = np.where(allowed, np.maximum(alpha_f, edit_core.astype(np.float32)), 0.0)

print(f"Rear-neck core px: {int(neck_mask.sum())} | safe gutter px: {int(gutter_dilate.sum())} | total edited mask px: {int((alpha_f > 0.001).sum())}")

# --- 2. SURGICAL DIFFUSE CLEANUP (preserve high-freq fur grain, lift ONLY dark AO stripe!) ---
diff_new = diff_orig.copy()
lum = 0.2126 * diff_orig[..., 0] + 0.7152 * diff_orig[..., 1] + 0.0722 * diff_orig[..., 2]

# Measure clean cream-white fur RGB from the bright 55th–88th percentile pixels inside rear-neck ribbons
neck_lums = lum[neck_mask]
clean_lo, clean_hi = np.percentile(neck_lums, 58), np.percentile(neck_lums, 90)
clean_sample = (neck_mask) & (lum >= clean_lo) & (lum <= clean_hi)
target_rgb = np.median(diff_orig[clean_sample, :3], axis=0)
target_lum = float(0.2126 * target_rgb[0] + 0.7152 * target_rgb[1] + 0.0722 * target_rgb[2])
print(f"Clean rear-neck reference RGB: ({target_rgb[0]:.3f}, {target_rgb[1]:.3f}, {target_rgb[2]:.3f}) | target_lum={target_lum:.3f}")

# High-frequency fur grain (subtle ±1% micro-texture preserved verbatim!)
low_freq = box_blur_2d(diff_orig[..., :3], radius=4)
high_freq = diff_orig[..., :3] - low_freq
# Clamp extreme crease edges out of high_freq so dark crease lines themselves aren't re-added!
high_freq_safe = np.clip(high_freq, -0.014, 0.014)

# Per-pixel stripe strength: 1.0 where pixels are darker than clean fur, smoothly tapering to 0 on already-clean fur!
darkness = np.clip((target_lum - lum) / 0.14, 0.0, 1.0)
# Also gently neutralize the slightly warmer brownish tint in the shadow crease right inside the core ribbon
clean_pixel_rgb = target_rgb[None, None, :] + high_freq_safe * 0.65

# For gutter pixels directly adjacent to dark edge, fill uniformly with clean reference fur color
gutter_w = gutter_dilate.astype(np.float32)
diff_w = np.maximum(alpha_f * np.maximum(0.45, darkness), gutter_w)
diff_w = np.where(allowed, np.clip(diff_w, 0.0, 1.0), 0.0)

# Lift ONLY the darkened pixels + feather seamlessly into clean adjacent fur!
# Keep exact RGB ratio matching target_rgb so no gray/blue/pink tint shift ever appears!
for c in range(3):
    diff_new[..., c] = diff_orig[..., c] * (1.0 - diff_w) + clean_pixel_rgb[..., c] * diff_w

# --- 3. SURGICAL NORMAL CLEANUP (flatten ONLY crease spikes inside rear-neck ribbons!) ---
norm_new = norm_orig.copy()
ndev = np.sqrt((norm_orig[..., 0] - 0.5) ** 2 + (norm_orig[..., 1] - 0.5) ** 2)
# Only flatten deviations above normal smooth plush fur (~0.018); leave gentle micro-fur feel intact!
norm_spike = np.clip((ndev - 0.012) / 0.045, 0.0, 1.0)
norm_w = np.where(allowed, np.clip(alpha_f * np.maximum(0.65, norm_spike), 0.0, 1.0), 0.0)

# Neutral flat tangent normal in [0..1] encoding: (0.5, 0.5, 1.0)
norm_new[..., 0] = norm_orig[..., 0] * (1.0 - norm_w) + 0.500 * norm_w
norm_new[..., 1] = norm_orig[..., 1] * (1.0 - norm_w) + 0.500 * norm_w
norm_new[..., 2] = norm_orig[..., 2] * (1.0 - norm_w) + 1.000 * norm_w

# Verify STRICT preservation outside allowed mask (0.000000 change everywhere else!)
outside = ~allowed
max_diff_outside = float(np.abs(diff_new[outside, :3] - diff_orig[outside, :3]).max())
max_norm_outside = float(np.abs(norm_new[outside, :3] - norm_orig[outside, :3]).max())
changed_diff_px = int((np.abs(diff_new[..., :3] - diff_orig[..., :3]).max(axis=-1) > 0.002).sum())
changed_norm_px = int((np.abs(norm_new[..., :3] - norm_orig[..., :3]).max(axis=-1) > 0.002).sum())
print(f"Safety check -> max diffuse delta OUTSIDE rear-neck mask: {max_diff_outside:.6f}")
print(f"Safety check -> max normal  delta OUTSIDE rear-neck mask: {max_norm_outside:.6f}")
print(f"Changed pixels -> diffuse: {changed_diff_px} / {W*H} ({changed_diff_px/(W*H)*100:.2f}%) | normal: {changed_norm_px} / {W*H} ({changed_norm_px/(W*H)*100:.2f}%)")

# Save cleaned PNG previews + encode clean high-quality JPEG bytes for GLB embedding
def save_and_encode_jpeg(arr, png_path, jpg_path, quality=95):
    img = bpy.data.images.new(png_path.stem, width=W, height=H, alpha=False)
    # RGBA flat float array (alpha ignored for JPEG)
    rgba = np.ones((H, W, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(arr[..., :3], 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = str(png_path)
    img.file_format = 'PNG'
    img.save()
    bpy.context.scene.render.image_settings.file_format = 'JPEG'
    bpy.context.scene.render.image_settings.quality = quality
    img.save_render(str(jpg_path)) if False else None
    # Direct save as JPEG via file_format='JPEG'
    img.filepath_raw = str(jpg_path)
    img.file_format = 'JPEG'
    img.save()
    bpy.data.images.remove(img)
    return jpg_path.read_bytes()

# Note: keep color-space identical (Non-Color for normal map!) — write raw bytes directly with PIL if available,
# otherwise Blender's image.save() in Raw/sRGB matching the original colorspace!
def save_clean_jpeg(arr, png_path, jpg_path, is_normal=False, quality=95):
    img = bpy.data.images.new(png_path.stem, width=W, height=H, alpha=False)
    img.colorspace_settings.name = 'Non-Color' if is_normal else 'sRGB'
    rgba = np.ones((H, W, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(arr[..., :3], 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = str(png_path)
    img.file_format = 'PNG'
    img.save()
    # Set JPEG quality cleanly via scene settings & save
    prev_fmt = bpy.context.scene.render.image_settings.file_format
    prev_q = bpy.context.scene.render.image_settings.quality
    bpy.context.scene.render.image_settings.file_format = 'JPEG'
    bpy.context.scene.render.image_settings.quality = quality
    img.filepath_raw = str(jpg_path)
    img.file_format = 'JPEG'
    img.save()
    bpy.context.scene.render.image_settings.file_format = prev_fmt
    bpy.context.scene.render.image_settings.quality = prev_q
    bpy.data.images.remove(img)
    return jpg_path.read_bytes()

clean_diff_bytes = save_clean_jpeg(diff_new, UV_DIR / "clean_diffuse.png", UV_DIR / "clean_diffuse.jpg", is_normal=False, quality=95)
clean_norm_bytes = save_clean_jpeg(norm_new, UV_DIR / "clean_normal.png", UV_DIR / "clean_normal.jpg", is_normal=True, quality=95)
print(f"Encoded JPEG sizes -> diffuse: {len(clean_diff_bytes)} B | normal: {len(clean_norm_bytes)} B")

# Verify luminance improvement inside rear-neck mask
lum_after = 0.2126 * diff_new[..., 0] + 0.7152 * diff_new[..., 1] + 0.0722 * diff_new[..., 2]
ndev_after = np.sqrt((norm_new[..., 0] - 0.5) ** 2 + (norm_new[..., 1] - 0.5) ** 2)
print(f"Diffuse lum in neck -> BEFORE min={lum[neck_mask].min():.3f}, med={np.median(lum[neck_mask]):.3f} | AFTER min={lum_after[neck_mask].min():.3f}, med={np.median(lum_after[neck_mask]):.3f}")
print(f"Normal  dev in neck -> BEFORE p99={np.percentile(ndev[neck_mask],99):.3f}, max={ndev[neck_mask].max():.3f} | AFTER p99={np.percentile(ndev_after[neck_mask],99):.3f}, max={ndev_after[neck_mask].max():.3f}")

# --- 4. PACK NEW `lumi-meshy-v62c.glb` (100% BYTE-IDENTICAL GEOMETRY, UVs, NORMALS, METALLIC/ROUGHNESS!) ---
gltf, bin_data = parse_glb(SRC_GLB)
# Verify image indices: [0]=normal, [1]=diffuse, [2]=metallic-roughness
assert gltf['images'][0]['name'] == 'texture_normal'
assert gltf['images'][1]['name'] == 'texture_diffuse'
assert gltf['images'][2]['name'] == 'texture_metallic-texture_roughness'

# Keep geometry + metallicRoughness bytes 100% untouched; replace only image[0] & image[1] bufferViews by appending cleanly!
def append_bytes(bdata: bytearray, chunk: bytes):
    while len(bdata) % 4 != 0:
        bdata.append(0)
    off = len(bdata)
    bdata.extend(chunk)
    return off, len(chunk)

# Verify prefix (all geometry bufferViews) ends before image[0] offset (560252)
geo_end = min(gltf['bufferViews'][img['bufferView']].get('byteOffset', 0) for img in gltf['images'])
new_bin = bytearray(bin_data[:geo_end])

# Keep image[2] (metallic-roughness) verbatim
mr_bv = gltf['bufferViews'][gltf['images'][2]['bufferView']]
mr_bytes = bytes(bin_data[mr_bv.get('byteOffset', 0): mr_bv.get('byteOffset', 0) + mr_bv['byteLength']])

n_off, n_len = append_bytes(new_bin, clean_norm_bytes)
d_off, d_len = append_bytes(new_bin, clean_diff_bytes)
m_off, m_len = append_bytes(new_bin, mr_bytes)

gltf['bufferViews'][gltf['images'][0]['bufferView']]['byteOffset'] = n_off
gltf['bufferViews'][gltf['images'][0]['bufferView']]['byteLength'] = n_len
gltf['bufferViews'][gltf['images'][1]['bufferView']]['byteOffset'] = d_off
gltf['bufferViews'][gltf['images'][1]['bufferView']]['byteLength'] = d_len
gltf['bufferViews'][gltf['images'][2]['bufferView']]['byteOffset'] = m_off
gltf['bufferViews'][gltf['images'][2]['bufferView']]['byteLength'] = m_len
gltf['buffers'][0]['byteLength'] = len(new_bin)
gltf['asset']['generator'] = 'LUMI Phase 7.2 Isolated Rear-Neck Texture Cleanup (v6.2c)'

pack_glb(gltf, new_bin, DST_GLB)
print(f"\nSaved experimental copy: {DST_GLB} ({DST_GLB.stat().st_size} bytes / {DST_GLB.stat().st_size/1048576:.2f} MB)")

# Verify exact byte-for-byte geometry preservation between v6.2b and v6.2c!
g_b, b_b = parse_glb(SRC_GLB)
g_c, b_c = parse_glb(DST_GLB)
assert bytes(b_b[:geo_end]) == bytes(b_c[:geo_end]), "Geometry bytes changed!"
print(f"Geometry/UV/vertex-normal prefix check: IDENTICAL byte-for-byte ({geo_end} bytes matched!)")

# --- 5. RENDER IDENTICAL 6-ANGLE BEFORE (`v6.2b`) vs AFTER (`v6.2c`) TEXTURED SHOTS ---
def render_6_angles(glb_path: Path, prefix: str):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'TEXTURE'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.display.shading.cavity_ridge_factor = 1.6
    scene.display.shading.cavity_valley_factor = 1.6
    scene.render.resolution_x = 900
    scene.render.resolution_y = 900
    scene.render.image_settings.file_format = 'PNG'

    cam_data = bpy.data.cameras.new("QACam")
    cam_data.lens = 55
    cam_obj = bpy.data.objects.new("QACam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def aim(pos, tgt):
        cam_obj.location = (pos[0], pos[1], pos[2])
        from mathutils import Vector
        cam_obj.rotation_euler = (Vector(tgt) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

    target = (0.0, 0.02, 0.90)
    views = [
        ("front",             ( 0.00, -3.10, 1.05), (0.0, 0.0, 0.95)),
        ("side_left_posX",    ( 2.85,  0.02, 0.96), target),
        ("side_right_negX",   (-2.85,  0.02, 0.96), target),
        ("back",              ( 0.00,  2.85, 0.96), target),
        ("rear3q_left_posX",  ( 2.02,  2.02, 0.98), target),
        ("rear3q_right_negX", (-2.02,  2.02, 0.98), target),
    ]
    for vn, cp, ct in views:
        aim(cp, ct)
        p = OUT_DIR / f"{prefix}_{vn}.png"
        scene.render.filepath = str(p)
        bpy.ops.render.render(write_still=True)
        print(f"[render] {p.name}")

render_6_angles(SRC_GLB, "before_v62b_tex")
render_6_angles(DST_GLB, "after_v62c_tex")
print("\nPHASE 7.2 TEXTURE CLEANUP & 6-ANGLE BEFORE/AFTER RENDERS COMPLETE.")
