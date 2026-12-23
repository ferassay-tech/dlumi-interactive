"""
PHASE 9 — ISOLATED REAR BODY SILHOUETTE REFINEMENT (`lumi-meshy-v62f.glb`)
Source (UNTOUCHED): `public/models/lumi-meshy-v62e.glb`
Output (NEW):       `public/models/lumi-meshy-v62f.glb`

Objective (matching side-view & rear-view silhouette in `public/images/lumi-turnaround.jpg`):
  - Upper back: smoother, fuller continuous convex arch from neck base (y=0.85) downward.
  - Rear torso & hindquarters: fuller, softer rounded volume across mid/lower back.
  - Rump / buttocks: prominent, naturally rounded kitten rump peaking around y=0.28..0.34
    (replacing v6.2e's flat vertical drop-off from y=0.47 down to y=0.12!).
  - Smooth pear-shaped hip rounding (±x) strictly in the rear torso/hips, curving cleanly
    forward into the flanks so the back never looks boxy, flat, or balloon-like.
  - Strictly preserves: head/skull (y>=0.85), face, eyes, ears, chest, front torso/legs/paws
    (z>=-0.06), floor plane contact (y<=0.015), UVs, textures, and metallicRoughness!
"""
import json
import math
import struct
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(r"D:\DLUMI Interactive")
SRC_V62E = ROOT / "public" / "models" / "lumi-meshy-v62e.glb"
DST_V62F = ROOT / "public" / "models" / "lumi-meshy-v62f.glb"
OUT_DIR = ROOT / "qa-screenshots" / "phase9_rear"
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
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return float(t * t * (3.0 - 2.0 * t))


def raised_cosine_bell(y, y_lo, y_peak, y_hi):
    if y <= y_lo or y >= y_hi:
        return 0.0
    if y <= y_peak:
        t = (y - y_lo) / max(1e-6, y_peak - y_lo)
        return float(0.5 - 0.5 * math.cos(math.pi * t))
    t = (y_hi - y) / max(1e-6, y_hi - y_peak)
    return float(0.5 - 0.5 * math.cos(math.pi * t))


def view_slice(gltf, acc):
    bv = gltf['bufferViews'][acc['bufferView']]
    off = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
    return off, bv['byteLength']


gltf, bin_data = parse_glb(SRC_V62E)
prim = gltf['meshes'][0]['primitives'][0]
pos_acc = gltf['accessors'][prim['attributes']['POSITION']]
norm_acc = gltf['accessors'][prim['attributes']['NORMAL']]
idx_acc = gltf['accessors'][prim['indices']]

pos_off, pos_len = view_slice(gltf, pos_acc)
norm_off, norm_len = view_slice(gltf, norm_acc)
idx_off, idx_len = view_slice(gltf, idx_acc)

pos = np.frombuffer(bin_data, dtype=np.float32, count=pos_acc['count'] * 3, offset=pos_off).reshape(-1, 3).copy()
norm = np.frombuffer(bin_data, dtype=np.float32, count=norm_acc['count'] * 3, offset=norm_off).reshape(-1, 3).copy()
idx_dtype = np.uint16 if idx_acc['componentType'] == 5123 else np.uint32
tris = np.frombuffer(bin_data, dtype=idx_dtype, count=idx_acc['count'], offset=idx_off).reshape(-1, 3).copy()

V = len(pos)

# Weld coincident UV-seam vertices cleanly so UV boundaries never crack
key_to_cid = {}
v_to_cid = np.empty(V, dtype=np.int32)
cid_list = []
for i in range(V):
    key = (int(round(pos[i, 0] * 10000)), int(round(pos[i, 1] * 10000)), int(round(pos[i, 2] * 10000)))
    cid = key_to_cid.get(key)
    if cid is None:
        cid = len(cid_list)
        key_to_cid[key] = cid
        cid_list.append(pos[i].copy())
    v_to_cid[i] = cid

C = len(cid_list)
cpos_0 = np.array(cid_list, dtype=np.float32)
cpos = cpos_0.copy()

adj = [set() for _ in range(C)]
for a, b, c in tris:
    ca, cb, cc = int(v_to_cid[a]), int(v_to_cid[b]), int(v_to_cid[c])
    if ca != cb: adj[ca].add(cb); adj[cb].add(ca)
    if cb != cc: adj[cb].add(cc); adj[cc].add(cb)
    if cc != ca: adj[cc].add(ca); adj[ca].add(cc)

# --- Anatomically coherent localized rear-body deformation ---
# Measured v6.2e centerline rear profile -> target smooth plump kitten profile:
#   y=0.85 neck base:  -0.352 -> -0.352 (0.000, strictly frozen)
#   y=0.72 upper back: -0.422 -> ~-0.440 (~ -0.018)
#   y=0.57 mid-upper:  -0.450 -> ~-0.486 (~ -0.036)
#   y=0.42 rear torso: -0.436 -> ~-0.518 (~ -0.082)
#   y=0.30 hips/rump:  -0.410 -> ~-0.528 (~ -0.118)  <-- natural rounded rump peak!
#   y=0.18 low rump:   -0.393 -> ~-0.490 (~ -0.097)
#   y=0.08 floor tuck: -0.391 -> ~-0.425 (~ -0.034)
#   y<=0.015 floor:    frozen (0.000) so feet stay firmly grounded!
#
# Combined smooth lobes (NO sharp ridges or bulges!):
#  1) Full rear-arch backward push (-z): broad bell centered at y=0.30 (rump/hips)
#     plus gentle upper-back carry centered at y=0.56 so slope from neck->rump is one
#     continuous convex curve!
#  2) Broad elliptical X falloff centered at x=0.0 so the rear reads plump & curved
#     (tail exits naturally around x=+0.12..+0.32, y=0.17..0.22 without being swallowed!).
#  3) Subtle lateral hip/hindquarter fullness (±x) peaking around y=0.28..0.38 so
#     direct rear and 3/4 rear views match the soft pear-shaped kitten silhouette!

BACK_RUMP_Z = 0.104    # natural rounded rump/hindquarter fullness (peak ~y=0.26, grounded haunches!)
BACK_UPPER_Z = 0.028   # gentle upper-back convex arch carry (peak ~y=0.58)
HIP_LAT_X = 0.028      # broad soft hip/hindquarter rounding (±x, peak ~y=0.28)
RUMP_Y_SOFT_DROP = 0.004  # very subtle bottom rounding without sagging/overhang

weight = np.zeros(C, dtype=np.float32)
moved_count = 0

for i in range(C):
    x0, y0, z0 = float(cpos_0[i, 0]), float(cpos_0[i, 1]), float(cpos_0[i, 2])

    # Hard anatomical safety boundary: head/neck, front/chest/legs/paws, floor plane
    if y0 >= 0.85 or y0 <= 0.015 or z0 >= -0.06:
        continue

    # Smooth rear depth mask:
    wz_back = 1.0 - smoothstep(-0.34, -0.10, z0)
    wz_hip = 1.0 - smoothstep(-0.30, -0.06, z0)

    # Vertical smooth bells:
    #   Rump/hips bell: peaks slightly lower (y=0.26) with fuller low-base ease (y=0.015..0.14)
    #   so the sitting kitten has softly grounded haunches rather than a floating spherical overhang!
    wy_rump = raised_cosine_bell(y0, 0.015, 0.25, 0.72)
    wy_base_ease = smoothstep(0.015, 0.11, y0) * (1.0 - smoothstep(0.18, 0.34, y0)) * 0.28
    wy_rump = min(1.0, wy_rump + wy_base_ease)
    wy_upper = raised_cosine_bell(y0, 0.26, 0.57, 0.85)
    wy_hip = raised_cosine_bell(y0, 0.02, 0.28, 0.78)

    # Smooth 3D spherical/elliptical horizontal falloff so the rump curves naturally around
    # the back (leaving the sweeping tail root at x=+0.12..+0.32 cleanly visible!)
    ax = abs(x0)
    wx_back = 1.0 - smoothstep(0.06, 0.43, ax)
    # Slightly smoother rounded curve (power 0.85 keeps plush center broad without pointy ridge)
    wx_back_round = math.pow(wx_back, 0.85) if wx_back > 0.0 else 0.0

    # Lateral hip widening: 0 at spine centerline, peaks around |x|=0.24..0.34, 0 past |x|=0.47
    wx_hip = smoothstep(0.03, 0.22, ax) * (1.0 - smoothstep(0.32, 0.47, ax))

    dz = -(BACK_RUMP_Z * wy_rump + BACK_UPPER_Z * wy_upper) * wz_back * wx_back_round
    dx = math.copysign(HIP_LAT_X * wy_hip * wz_hip * wx_hip, x0) if ax > 1e-4 else 0.0
    # Slight lower-back/buttock tuck shaping (keeps bottom curve rounded, never sagging)
    dy = -RUMP_Y_SOFT_DROP * raised_cosine_bell(y0, 0.08, 0.20, 0.36) * wz_back * wx_back_round

    disp_mag = math.sqrt(dx * dx + dy * dy + dz * dz)
    if disp_mag > 1e-5:
        cpos[i, 0] += dx
        cpos[i, 1] += dy
        cpos[i, 2] += dz
        weight[i] = min(1.0, disp_mag / 0.085)
        moved_count += 1

# Re-freeze protected zones explicitly (0.000000 m guaranteed)
for i in range(C):
    y0, z0 = float(cpos_0[i, 1]), float(cpos_0[i, 2])
    if y0 >= 0.85 or y0 <= 0.015 or z0 >= -0.06:
        cpos[i] = cpos_0[i]
        weight[i] = 0.0

active = np.where(weight > 0.005)[0]

# Gentle volume-preserving Taubin smoothing (14 passes) strictly inside active rear patch
def taubin(pts, lam):
    out = pts.copy()
    for i in active:
        nbrs = adj[i]
        if not nbrs:
            continue
        avg = pts[list(nbrs)].mean(axis=0)
        sw = float(weight[i]) * 0.58
        out[i] = pts[i] + (avg - pts[i]) * (lam * sw)
    return out

for _ in range(14):
    cpos = taubin(cpos, 0.40)
    cpos = taubin(cpos, -0.415)

# Clamp floor vertices so nothing dips below y = 0.0
cpos[:, 1] = np.maximum(cpos[:, 1], 0.0)

# Strict preservation assertions
head_neck_mask = cpos_0[:, 1] >= 0.85
front_mask = cpos_0[:, 2] >= -0.06
floor_mask = cpos_0[:, 1] <= 0.015

print(f"Modified unique rear vertices: {moved_count} / {C}")
print(f"Safety -> skull/head/eyes/ears/face/neck (y>=0.85): {float(np.linalg.norm(cpos[head_neck_mask] - cpos_0[head_neck_mask], axis=1).max()):.6f} m")
print(f"Safety -> chest/front torso/legs/paws (z>=-0.06):   {float(np.linalg.norm(cpos[front_mask] - cpos_0[front_mask], axis=1).max()):.6f} m")
print(f"Safety -> floor plane vertices (y<=0.015):          {float(np.linalg.norm(cpos[floor_mask] - cpos_0[floor_mask], axis=1).max()):.6f} m")
print(f"Max rear displacement vs v6.2e:                     {float(np.linalg.norm(cpos[active] - cpos_0[active], axis=1).max()):.4f} m")

print("\nY (up)  | v6.2e z_min | v6.2f z_min | Δz (rump) | v6.2e |x|  | v6.2f |x|")
print("-" * 76)
for y in np.arange(0.02, 0.92, 0.05):
    mc = (np.abs(cpos_0[:, 1] - y) < 0.028) & (np.abs(cpos_0[:, 0]) < 0.14) & (cpos_0[:, 2] < -0.10)
    mw = (np.abs(cpos_0[:, 1] - y) < 0.028) & (cpos_0[:, 2] < -0.20)
    if mc.any():
        ze = float(cpos_0[mc, 2].min())
        zf = float(cpos[mc, 2].min())
        we = float(np.abs(cpos_0[mw, 0]).max()) if mw.any() else 0.0
        wf = float(np.abs(cpos[mw, 0]).max()) if mw.any() else 0.0
        print(f"y={y:0.2f}  |   {ze:+.4f}   |   {zf:+.4f}   | {zf-ze:+.4f}   |  {we:.3f}    |  {wf:.3f}")

# Check tail-root clearance relative to Lumi_V62_Smooth_Tail centerline!
tail_pts = [(0.12, 0.19, -0.45), (0.32, 0.17, -0.54), (0.52, 0.22, -0.49)]
print("\nTail centerline clearance (nearest rear mesh z_min near each tail point):")
for tx, ty, tz in tail_pts:
    m = (np.abs(cpos[:, 0] - tx) < 0.06) & (np.abs(cpos[:, 1] - ty) < 0.05) & (cpos[:, 2] < -0.20)
    if m.any():
        zm = float(cpos[m, 2].min())
        print(f"  tail ({tx:+.2f},{ty:.2f},{tz:+.2f}) -> rump z_min={zm:+.3f} (tail sticks out {zm - tz:+.3f} m beyond surface!)")
    else:
        print(f"  tail ({tx:+.2f},{ty:.2f},{tz:+.2f}) -> completely clear (no mesh verts)")

# Scatter welded positions back identically across UV seams
for i in range(V):
    pos[i] = cpos[v_to_cid[i]]

# Recompute smooth welded area-weighted normals blended smoothly across active patch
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
    bw = min(1.0, float(weight[cid]) * 1.35)
    if bw > 0.001:
        n = norm[i] * (1.0 - bw) + cnorm_s[cid] * bw
        nl = float(np.linalg.norm(n))
        norm[i] = n / nl if nl > 1e-8 else norm[i]

# Pack isolated `lumi-meshy-v62f.glb` (textures, UVs, indices & metallicRoughness verbatim!)
bin_data[pos_off:pos_off + pos_len] = pos.astype(np.float32).tobytes()
bin_data[norm_off:norm_off + norm_len] = norm.astype(np.float32).tobytes()
pos_acc['min'] = [float(x) for x in pos.min(axis=0)]
pos_acc['max'] = [float(x) for x in pos.max(axis=0)]
gltf['asset']['generator'] = 'LUMI Phase 9 Rear Body Silhouette Refinement (v6.2f)'

pack_glb(gltf, bin_data, DST_V62F)
print(f"\nSaved experimental model: {DST_V62F} ({DST_V62F.stat().st_size} bytes / {DST_V62F.stat().st_size/1048576:.2f} MB)")


# Render matching Side, Back, Rear 3/4 Left/Right & Front views (textured + clay)
def render_views(glb_path: Path, prefix: str):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.display.shading.cavity_ridge_factor = 1.25
    scene.display.shading.cavity_valley_factor = 1.25
    scene.world = bpy.data.worlds.new("W")
    scene.world.color = (0.91, 0.96, 0.99)
    scene.render.resolution_x = 900
    scene.render.resolution_y = 900
    scene.render.image_settings.file_format = 'PNG'

    cam_data = bpy.data.cameras.new("QACam9")
    cam_data.lens = 52
    cam_obj = bpy.data.objects.new("QACam9", cam_data)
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
        ("front",        ( 0.00, -2.95, 0.80), tgt),
    ]
    for mode, ctype in [("tex", "TEXTURE"), ("clay", "SINGLE")]:
        scene.display.shading.color_type = ctype
        if ctype == "SINGLE":
            scene.display.shading.single_color = (0.88, 0.90, 0.93)
        for vn, cp, ct in views:
            aim(cp, ct)
            p = OUT_DIR / f"{prefix}_{mode}_{vn}.png"
            scene.render.filepath = str(p)
            bpy.ops.render.render(write_still=True)
            print(f"[render] {p.name}")


render_views(SRC_V62E, "before_v62e")
render_views(DST_V62F, "after_v62f")
print("\nPHASE 9 BUILD & RENDER COMPLETE.")
