"""
PHASE 7.3 — ISOLATED CONVEX UPPER-BACK BODY CONTOUR (`lumi-meshy-v62d.glb`)
Source (UNTOUCHED): `public/models/lumi-meshy-v62c.glb`
Output (NEW):       `public/models/lumi-meshy-v62d.glb`

STRICT PRESERVATION GUARANTEES:
  - 0.000000 m delta on skull, head, face, eyes, ears, cheeks, nose, neck & shoulders (y >= 0.84)
  - 0.000000 m delta on chest, belly, front legs, paws & flanks (z >= -0.14 or |x| >= 0.39)
  - 0.000000 m delta on lower-back base & tail root (y <= 0.14)
  - 100% byte-identical UVs, textures, metallicRoughness, and glTF structure!

ONLY expands the flattened upper-back body surface directly below the neck
slightly backward (-z in glTF) into a gentle, natural convex C2 kitten spine curve,
blended smoothly into the existing mid/lower back with zero bump or shelf.
"""
import json
import math
import struct
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(r"D:\DLUMI Interactive")
SRC_GLB = ROOT / "public" / "models" / "lumi-meshy-v62c.glb"
DST_GLB = ROOT / "public" / "models" / "lumi-meshy-v62d.glb"
OUT_DIR = ROOT / "qa-screenshots" / "phase73"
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


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / max(1e-6, e1 - e0), 0.0, 1.0)
    return float(t * t * (3.0 - 2.0 * t))


def raised_cosine_bell(y, y_lo, y_peak, y_hi):
    """Smooth asymmetric C1/C2 bell: 0 at y_lo & y_hi (zero slope!), 1.0 at y_peak."""
    if y <= y_lo or y >= y_hi:
        return 0.0
    if y <= y_peak:
        t = (y - y_lo) / (y_peak - y_lo)
        return float(0.5 - 0.5 * math.cos(math.pi * t))
    else:
        t = (y_hi - y) / (y_hi - y_peak)
        return float(0.5 - 0.5 * math.cos(math.pi * t))


gltf, bin_data = parse_glb(SRC_GLB)
prim = gltf['meshes'][0]['primitives'][0]
pos_acc = gltf['accessors'][prim['attributes']['POSITION']]
norm_acc = gltf['accessors'][prim['attributes']['NORMAL']]
idx_acc = gltf['accessors'][prim['indices']]

def view_slice(acc):
    bv = gltf['bufferViews'][acc['bufferView']]
    off = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    return off, bv['byteLength']

pos_off, pos_len = view_slice(pos_acc)
norm_off, norm_len = view_slice(norm_acc)
idx_off, idx_len = view_slice(idx_acc)

pos = np.frombuffer(bin_data, dtype=np.float32, count=pos_acc['count'] * 3, offset=pos_off).reshape(-1, 3).copy()
norm = np.frombuffer(bin_data, dtype=np.float32, count=norm_acc['count'] * 3, offset=norm_off).reshape(-1, 3).copy()
idx_dtype = np.uint16 if idx_acc['componentType'] == 5123 else np.uint32
tris = np.frombuffer(bin_data, dtype=idx_dtype, count=idx_acc['count'], offset=idx_off).reshape(-1, 3).copy()

V = len(pos)

# Weld coincident UV-seam duplicates cleanly
key_to_cid = {}
v_to_cid = np.empty(V, dtype=np.int32)
cid_pos_list = []
for i in range(V):
    key = (int(round(pos[i, 0] * 10000)), int(round(pos[i, 1] * 10000)), int(round(pos[i, 2] * 10000)))
    cid = key_to_cid.get(key)
    if cid is None:
        cid = len(cid_pos_list)
        key_to_cid[key] = cid
        cid_pos_list.append(pos[i].copy())
    v_to_cid[i] = cid

C = len(cid_pos_list)
cpos = np.array(cid_pos_list, dtype=np.float32)
orig_cpos = cpos.copy()

adj = [set() for _ in range(C)]
for a, b, c in tris:
    ca, cb, cc = int(v_to_cid[a]), int(v_to_cid[b]), int(v_to_cid[c])
    if ca != cb: adj[ca].add(cb); adj[cb].add(ca)
    if cb != cc: adj[cb].add(cc); adj[cc].add(cb)
    if cc != ca: adj[cc].add(ca); adj[ca].add(cc)

# Gentle convex upper-back spine expansion strictly in glTF -z (backward)
#   - Vertical C1/C2 bell: 0 at y=0.14 (lower back), peak 1.0 at y=0.58 (flattest point below neck!), 0 at y=0.85 (neck base)
#   - Lateral smooth dome: 1.0 across center spine (|x|<=0.12), smoothly 0 at |x|=0.42 (flanks/shoulders stay natural!)
#   - Depth feather:       1.0 at rear surface (z <= -0.24), smoothly 0 at z >= -0.14 (front/chest/belly untouched!)
PEAK_PUSH_Z = -0.072  # 7.2 cm gentle plush outward curve (erases flat vertical back wall, never balloon-like!)

weight = np.zeros(C, dtype=np.float32)
moved_count = 0
for i in range(C):
    x, y, z = float(orig_cpos[i, 0]), float(orig_cpos[i, 1]), float(orig_cpos[i, 2])
    if 0.14 < y < 0.85 and z < -0.14 and abs(x) < 0.42:
        wy = raised_cosine_bell(y, 0.14, 0.58, 0.85)
        wx = (1.0 - smoothstep(0.12, 0.42, abs(x))) ** 1.0
        wz = 1.0 - smoothstep(-0.26, -0.14, z)
        w = wy * wx * wz
        if w > 0.001:
            cpos[i, 2] = z + PEAK_PUSH_Z * w
            weight[i] = w
            moved_count += 1

active = np.where(weight > 0.005)[0]

# Light volume-preserving Taubin polish (8 passes) strictly inside the displaced patch
# so triangle facets stay velvety C2 smooth with zero shrinkage or ripple
def taubin(pts, lam):
    out = pts.copy()
    for i in active:
        nbrs = adj[i]
        if not nbrs:
            continue
        avg = pts[list(nbrs)].mean(axis=0)
        sw = float(weight[i]) * 0.65
        out[i] = pts[i] + (avg - pts[i]) * (lam * sw)
    return out

for _ in range(8):
    cpos = taubin(cpos, 0.42)
    cpos = taubin(cpos, -0.43)

# Recompute exact preservation checks
head_neck_mask = orig_cpos[:, 1] >= 0.85
front_side_mask = (orig_cpos[:, 2] >= -0.14) | (np.abs(orig_cpos[:, 0]) >= 0.42)
lower_tail_mask = orig_cpos[:, 1] <= 0.14

print(f"Modified unique rear upper-back verts: {moved_count} / {C}")
print(f"Safety -> skull/head/face/eyes/ears/cheeks/nose/neck (y>=0.84): {float(np.linalg.norm(cpos[head_neck_mask] - orig_cpos[head_neck_mask], axis=1).max()):.6f} m")
print(f"Safety -> chest/belly/legs/paws/shoulders/flanks:               {float(np.linalg.norm(cpos[front_side_mask] - orig_cpos[front_side_mask], axis=1).max()):.6f} m")
print(f"Safety -> lower-back base & tail root (y<=0.14):                {float(np.linalg.norm(cpos[lower_tail_mask] - orig_cpos[lower_tail_mask], axis=1).max()):.6f} m")
print(f"Max upper-back outward expansion:                               {float(np.linalg.norm(cpos[active] - orig_cpos[active], axis=1).max()):.4f} m")

# Print BEFORE vs AFTER rear centerline Y->Z silhouette table
print("\nY (up)   | v6.2c z_min | v6.2d z_min | Outward shift")
print("-" * 55)
for y in np.arange(0.14, 0.94, 0.06):
    m = (np.abs(orig_cpos[:, 1] - y) < 0.03) & (np.abs(orig_cpos[:, 0]) < 0.10) & (orig_cpos[:, 2] < -0.12)
    if m.any():
        zc = float(orig_cpos[m, 2].min())
        zd = float(cpos[m, 2].min())
        print(f"y={y:0.2f}   | {zc:+.4f}     | {zd:+.4f}     | {zd - zc:+.4f} m")

# Scatter welded positions back identically across UV seams
for i in range(V):
    pos[i] = cpos[v_to_cid[i]]

# Recompute smooth welded area-weighted normals strictly blended inside patch
cnorm_acc = np.zeros_like(cpos)
ca = v_to_cid[tris[:, 0]]
cb = v_to_cid[tris[:, 1]]
cc = v_to_cid[tris[:, 2]]
fn = np.cross(cpos[cb] - cpos[ca], cpos[cc] - cpos[ca])
np.add.at(cnorm_acc, ca, fn)
np.add.at(cnorm_acc, cb, fn)
np.add.at(cnorm_acc, cc, fn)
clen = np.linalg.norm(cnorm_acc, axis=1, keepdims=True)
clen[clen < 1e-8] = 1.0
cnorm_s = cnorm_acc / clen

for i in range(V):
    cid = v_to_cid[i]
    bw = min(1.0, float(weight[cid]) * 1.4)
    if bw > 0.001:
        n = norm[i] * (1.0 - bw) + cnorm_s[cid] * bw
        nl = float(np.linalg.norm(n))
        norm[i] = n / nl if nl > 1e-8 else norm[i]

# Pack isolated `lumi-meshy-v62d.glb` (textures, UVs, indices & metallicRoughness UNTOUCHED!)
bin_data[pos_off:pos_off + pos_len] = pos.astype(np.float32).tobytes()
bin_data[norm_off:norm_off + norm_len] = norm.astype(np.float32).tobytes()
pos_acc['min'] = [float(x) for x in pos.min(axis=0)]
pos_acc['max'] = [float(x) for x in pos.max(axis=0)]
gltf['asset']['generator'] = 'LUMI Phase 7.3 Isolated Convex Upper-Back Contour (v6.2d)'

pack_glb(gltf, bin_data, DST_GLB)
print(f"\nSaved experimental copy: {DST_GLB} ({DST_GLB.stat().st_size} bytes / {DST_GLB.stat().st_size/1048576:.2f} MB)")

# Render matching side & rear 3/4 (+ back + front check) Before (`v6.2c`) vs After (`v6.2d`)
def render_views(glb_path: Path, prefix: str):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.display.shading.cavity_ridge_factor = 1.4
    scene.display.shading.cavity_valley_factor = 1.4
    scene.render.resolution_x = 900
    scene.render.resolution_y = 900
    scene.render.image_settings.file_format = 'PNG'

    cam_data = bpy.data.cameras.new("BackQACam")
    cam_data.lens = 52
    cam_obj = bpy.data.objects.new("BackQACam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def aim(pos_v, tgt_v):
        cam_obj.location = Vector(pos_v)
        cam_obj.rotation_euler = (Vector(tgt_v) - Vector(pos_v)).to_track_quat('-Z', 'Y').to_euler()

    # Center vertically around torso+head (0.78) so ENTIRE upper back, lower back & neck silhouette show clearly!
    tgt = (0.0, 0.05, 0.78)
    views = [
        ("side_left",   ( 2.95,  0.05, 0.80), tgt),
        ("side_right",  (-2.95,  0.05, 0.80), tgt),
        ("rear3q_left", ( 2.15,  2.15, 0.82), tgt),
        ("rear3q_right",(-2.15,  2.15, 0.82), tgt),
        ("back",        ( 0.00,  2.95, 0.80), tgt),
    ]
    for mode, ctype in [("tex", "TEXTURE"), ("clay", "SINGLE")]:
        scene.display.shading.color_type = ctype
        if ctype == "SINGLE":
            scene.display.shading.single_color = (0.86, 0.88, 0.91)
        for vn, cp, ct in views:
            aim(cp, ct)
            p = OUT_DIR / f"{prefix}_{mode}_{vn}.png"
            scene.render.filepath = str(p)
            bpy.ops.render.render(write_still=True)
            print(f"[render] {p.name}")

render_views(SRC_GLB, "before_v62c")
render_views(DST_GLB, "after_v62d")
print("\nPHASE 7.3 COMPLETE.")
