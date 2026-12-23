"""
PHASE 7.4 — ISOLATED NATURAL UPPER-BACK FULLNESS (`lumi-meshy-v62e.glb`)
Source (UNTOUCHED): `public/models/lumi-meshy-v62d.glb`
Ref    (READ-ONLY): `public/models/lumi-meshy-v62c.glb` (to measure exact total delta vs v6.2c!)
Output (NEW):       `public/models/lumi-meshy-v62e.glb`

Changes strictly relative to `v6.2d`:
  - Increases backward upper-back volume by +35% of the v6.2d deformation
    (extra -0.0252 m peak at y=0.56 -> total ≈ -0.097 m vs v6.2c).
  - Adds gentle broad convex lateral fullness (max +0.015 m outward in ±x
    strictly across the rear upper torso z < -0.18, y ∈ [0.18, 0.84], fading
    smoothly to 0 at y=0.85 neck base, y=0.14 lower back, z=-0.14 front/belly,
    and |x|=0.44 outer shoulders) so the silhouette reads as one continuous
    naturally rounded torso extension — NOT a narrow spine bump or sphere!
  - Preserves skull, head, cheeks, eyes, ears, face, neck, chest, belly, legs,
    paws, tail, tail root, textures, UVs, and metallicRoughness 100% untouched!
"""
import json
import math
import struct
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(r"D:\DLUMI Interactive")
SRC_V62D = ROOT / "public" / "models" / "lumi-meshy-v62d.glb"
REF_V62C = ROOT / "public" / "models" / "lumi-meshy-v62c.glb"
DST_V62E = ROOT / "public" / "models" / "lumi-meshy-v62e.glb"
OUT_DIR = ROOT / "qa-screenshots" / "phase74"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def parse_glb(path: Path):
    buf = path.read_bytes()
    c0_len = struct.unpack_from('<I', buf, 12)[0]
    gltf = json.loads(buf[20:20 + c0_len].decode('utf-8'))
    bin_data = bytearray(buf[20 + c0_len + 8:])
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
    if y <= y_lo or y >= y_hi:
        return 0.0
    if y <= y_peak:
        t = (y - y_lo) / (y_peak - y_lo)
        return float(0.5 - 0.5 * math.cos(math.pi * t))
    t = (y_hi - y) / (y_hi - y_peak)
    return float(0.5 - 0.5 * math.cos(math.pi * t))


gltf, bin_data = parse_glb(SRC_V62D)
_, bin_c = parse_glb(REF_V62C)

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
pos_c = np.frombuffer(bin_c, dtype=np.float32, count=pos_acc['count'] * 3, offset=pos_off).reshape(-1, 3).copy()
norm = np.frombuffer(bin_data, dtype=np.float32, count=norm_acc['count'] * 3, offset=norm_off).reshape(-1, 3).copy()
idx_dtype = np.uint16 if idx_acc['componentType'] == 5123 else np.uint32
tris = np.frombuffer(bin_data, dtype=idx_dtype, count=idx_acc['count'], offset=idx_off).reshape(-1, 3).copy()

V = len(pos)

# Weld coincident UV-seam duplicates cleanly
key_to_cid = {}
v_to_cid = np.empty(V, dtype=np.int32)
cid_d_list = []
cid_c_list = []
for i in range(V):
    key = (int(round(pos[i, 0] * 10000)), int(round(pos[i, 1] * 10000)), int(round(pos[i, 2] * 10000)))
    cid = key_to_cid.get(key)
    if cid is None:
        cid = len(cid_d_list)
        key_to_cid[key] = cid
        cid_d_list.append(pos[i].copy())
        cid_c_list.append(pos_c[i].copy())
    v_to_cid[i] = cid

C = len(cid_d_list)
cpos_d = np.array(cid_d_list, dtype=np.float32)
cpos_c = np.array(cid_c_list, dtype=np.float32)
cpos = cpos_d.copy()

adj = [set() for _ in range(C)]
for a, b, c in tris:
    ca, cb, cc = int(v_to_cid[a]), int(v_to_cid[b]), int(v_to_cid[c])
    if ca != cb: adj[ca].add(cb); adj[cb].add(ca)
    if cb != cc: adj[cb].add(cc); adj[cc].add(cb)
    if cc != ca: adj[cc].add(ca); adj[ca].add(cc)

# 1) Scale v6.2d's own deformation cleanly by 1.35 (+35% right in the middle of 30-40%!)
# 2) Add subtle broad convex lateral rounding (±x) strictly inside rear upper torso
#    (gives a natural wider plush back silhouette from both Side & Rear 3/4 views, zero bump!)
EXTRA_SCALE = 1.35   # exact +35% of v6.2d deformation
LAT_EXPAND = 0.015   # subtle +1.5 cm broad rear torso width (zero head/flank ballooning!)

weight = np.zeros(C, dtype=np.float32)
moved_count = 0

for i in range(C):
    xd, yd, zd = float(cpos_d[i, 0]), float(cpos_d[i, 1]), float(cpos_d[i, 2])
    delta_d = cpos_d[i] - cpos_c[i]
    d_mag = float(np.linalg.norm(delta_d))

    # Scale existing v6.2d backward deformation smoothly to 1.35x (strictly inside v6.2d active mask!)
    w_scale = 0.0
    if 0.14 < yd < 0.85 and zd < -0.14 and abs(xd) < 0.44 and d_mag > 1e-5:
        cpos[i] = cpos_c[i] + delta_d * EXTRA_SCALE
        w_scale = min(1.0, d_mag / 0.06)

    # Broad convex lateral fullness strictly on the rear upper torso (peaks around |x|=0.24, y=0.58, z<-0.24)
    w_lat = 0.0
    if 0.18 < yd < 0.84 and zd < -0.16 and 0.04 < abs(xd) < 0.44:
        wy = raised_cosine_bell(yd, 0.18, 0.58, 0.84)
        wx = smoothstep(0.04, 0.20, abs(xd)) * (1.0 - smoothstep(0.28, 0.44, abs(xd)))
        wz = 1.0 - smoothstep(-0.28, -0.16, zd)
        w_lat = wy * wx * wz
        if w_lat > 0.002:
            cpos[i, 0] += math.copysign(LAT_EXPAND * w_lat, xd)

    w_tot = max(w_scale, w_lat)
    if w_tot > 0.002:
        weight[i] = w_tot
        moved_count += 1

# Hard safety freeze (guarantees 0.000000 m on all protected anatomy!)
for i in range(C):
    yd, zd = float(cpos_d[i, 1]), float(cpos_d[i, 2])
    if yd >= 0.85 or yd <= 0.14 or zd >= -0.14:
        cpos[i] = cpos_d[i]
        weight[i] = 0.0

active = np.where(weight > 0.005)[0]

# Gentle volume-preserving Taubin polish (10 passes) strictly inside active rear torso patch
def taubin(pts, lam):
    out = pts.copy()
    for i in active:
        nbrs = adj[i]
        if not nbrs:
            continue
        avg = pts[list(nbrs)].mean(axis=0)
        sw = float(weight[i]) * 0.62
        out[i] = pts[i] + (avg - pts[i]) * (lam * sw)
    return out

for _ in range(10):
    cpos = taubin(cpos, 0.42)
    cpos = taubin(cpos, -0.43)

# Re-assert strict anatomical preservation checks
head_neck_mask = cpos_d[:, 1] >= 0.85
front_mask = cpos_d[:, 2] >= -0.14
lower_tail_mask = cpos_d[:, 1] <= 0.14

print(f"Modified unique rear upper-back verts: {moved_count} / {C}")
print(f"Safety -> skull/head/cheeks/eyes/ears/face/neck (y>=0.85): {float(np.linalg.norm(cpos[head_neck_mask] - cpos_d[head_neck_mask], axis=1).max()):.6f} m")
print(f"Safety -> chest/belly/legs/paws (z>=-0.14):                {float(np.linalg.norm(cpos[front_mask] - cpos_d[front_mask], axis=1).max()):.6f} m")
print(f"Safety -> lower-back base & tail root (y<=0.14):           {float(np.linalg.norm(cpos[lower_tail_mask] - cpos_d[lower_tail_mask], axis=1).max()):.6f} m")
print(f"Delta vs v6.2d (max):                                      {float(np.linalg.norm(cpos[active] - cpos_d[active], axis=1).max()):.4f} m")
print(f"Total delta vs v6.2c (max):                                {float(np.linalg.norm(cpos[active] - cpos_c[active], axis=1).max()):.4f} m")

print("\nY (up)   | v6.2c z_min | v6.2d z_min | v6.2e z_min | v6.2e width (z<-0.22)")
print("-" * 78)
for y in np.arange(0.14, 0.92, 0.06):
    mc = (np.abs(cpos_c[:, 1] - y) < 0.03) & (np.abs(cpos_c[:, 0]) < 0.10) & (cpos_c[:, 2] < -0.12)
    mw = (np.abs(cpos[:, 1] - y) < 0.03) & (cpos[:, 2] < -0.22)
    if mc.any():
        zc = float(cpos_c[mc, 2].min())
        zd = float(cpos_d[mc, 2].min())
        ze = float(cpos[mc, 2].min())
        we = float(np.abs(cpos[mw, 0]).max()) if mw.any() else 0.0
        print(f"y={y:0.2f}   | {zc:+.4f}     | {zd:+.4f}     | {ze:+.4f}     | |x|_max={we:.3f}")

# Scatter welded positions back identically across UV seams
for i in range(V):
    pos[i] = cpos[v_to_cid[i]]

# Recompute smooth welded area-weighted normals strictly blended inside active patch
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

# Pack isolated `lumi-meshy-v62e.glb` (textures, UVs, indices & metallicRoughness verbatim!)
bin_data[pos_off:pos_off + pos_len] = pos.astype(np.float32).tobytes()
bin_data[norm_off:norm_off + norm_len] = norm.astype(np.float32).tobytes()
pos_acc['min'] = [float(x) for x in pos.min(axis=0)]
pos_acc['max'] = [float(x) for x in pos.max(axis=0)]
gltf['asset']['generator'] = 'LUMI Phase 7.4 Natural Upper-Back Fullness (v6.2e)'

pack_glb(gltf, bin_data, DST_V62E)
print(f"\nSaved experimental copy: {DST_V62E} ({DST_V62E.stat().st_size} bytes / {DST_V62E.stat().st_size/1048576:.2f} MB)")

# Render matching Side, Back, Rear 3/4 Left & Rear 3/4 Right (textured + clay)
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

    cam_data = bpy.data.cameras.new("QACam74")
    cam_data.lens = 52
    cam_obj = bpy.data.objects.new("QACam74", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def aim(pos_v, tgt_v):
        cam_obj.location = Vector(pos_v)
        cam_obj.rotation_euler = (Vector(tgt_v) - Vector(pos_v)).to_track_quat('-Z', 'Y').to_euler()

    tgt = (0.0, 0.05, 0.78)
    views = [
        ("side_left",    ( 2.95,  0.05, 0.80), tgt),
        ("side_right",   (-2.95,  0.05, 0.80), tgt),
        ("back",         ( 0.00,  2.95, 0.80), tgt),
        ("rear3q_left",  ( 2.15,  2.15, 0.82), tgt),
        ("rear3q_right", (-2.15,  2.15, 0.82), tgt),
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

render_views(SRC_V62D, "before_v62d")
render_views(DST_V62E, "after_v62e")
print("\nPHASE 7.4 COMPLETE.")
