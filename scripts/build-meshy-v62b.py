"""
PHASE 7.1 (PASS 2) — STRICTLY LOCALIZED EXPERIMENTAL REAR NECK & CHEEK POLISH
Creates SEPARATE experimental copy: `public/models/lumi-meshy-v62b.glb`
NEVER modifies `lumi-meshy-v62.glb` or any production file!

Starts cleanly from `lumi-meshy-v62.glb` and removes the horizontal ridges
WITHOUT creating any upper-back bump:
  1. DOES NOT inflate the upper back out past the flattened lower back.
  2. Smooths the upper-back shelf (y ∈ [0.46, 0.90], z < -0.10) seamlessly down
     into the lower back via localized seam-welded Taubin + soft Laplacian polish.
  3. Gently fills the recessed horizontal V-pinch crease around the FULL rear
     head-to-neck wrap (y ∈ [0.76, 1.02], z < +0.06) by smoothly bridging each
     vertex toward a gentle C1 neck column (never bulging past head or back!).
  4. Softens the horizontal groove behind both cheeks (y ∈ [0.98, 1.24],
     z < +0.16, |x| > 0.32) while freezing front face, eyes, ears, front cheek
     tufts (z >= +0.16), paws, and lower back (y <= 0.42) at 0.000000 m delta!
"""
import json
import struct
from pathlib import Path
import numpy as np

ROOT = Path(r"D:\DLUMI Interactive")
SRC_V62 = ROOT / "public" / "models" / "lumi-meshy-v62.glb"
DST_V62B = ROOT / "public" / "models" / "lumi-meshy-v62b.glb"

buf = SRC_V62.read_bytes()
c0_len = struct.unpack_from('<I', buf, 12)[0]
gltf = json.loads(buf[20:20 + c0_len].decode('utf-8'))
bin_start = 20 + c0_len + 8
bin_data = bytearray(buf[bin_start:])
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

def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / max(1e-6, e1 - e0), 0.0, 1.0)
    return float(t * t * (3.0 - 2.0 * t))

# Weld coincident UV-seam vertices cleanly into canonical watertight IDs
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
start_cpos = cpos.copy()

adj = [set() for _ in range(C)]
for a, b, c in tris:
    ca, cb, cc = int(v_to_cid[a]), int(v_to_cid[b]), int(v_to_cid[c])
    if ca != cb: adj[ca].add(cb); adj[cb].add(ca)
    if cb != cc: adj[cb].add(cc); adj[cc].add(cb)
    if cc != ca: adj[cc].add(ca); adj[ca].add(cc)

# Pre-build localized smooth weight mask (glTF coords: +y UP, -z REAR, +z FRONT)
smooth_w = np.zeros(C, dtype=np.float32)
neck_w = np.zeros(C, dtype=np.float32)
cheek_w = np.zeros(C, dtype=np.float32)

for i in range(C):
    x, y, z = float(start_cpos[i, 0]), float(start_cpos[i, 1]), float(start_cpos[i, 2])

    # A) Upper-back shelf melt (strictly inward/smooth — NO pushing backward!)
    if 0.44 <= y <= 0.90 and z < -0.10:
        wy_u = smoothstep(0.44, 0.62, y) * (1.0 - smoothstep(0.80, 0.90, y))
        wz_u = 1.0 - smoothstep(-0.24, -0.10, z)
        wx_u = 1.0 - smoothstep(0.32, 0.48, abs(x))
        smooth_w[i] = max(smooth_w[i], wy_u * wz_u * wx_u)

    # B) Full-wrap rear head-to-neck pinch crease (wraps smoothly behind BOTH cheeks!)
    if 0.72 <= y <= 1.06 and z < 0.08:
        wy_n = smoothstep(0.72, 0.85, y) * (1.0 - smoothstep(0.95, 1.06, y))
        wz_n = 1.0 - smoothstep(-0.12, 0.08, z)
        wn = wy_n * wz_n
        neck_w[i] = wn
        smooth_w[i] = max(smooth_w[i], wn)

    # C) Soften horizontal cheek-back creases (behind front cheek tufts)
    if 0.98 <= y <= 1.24 and z < 0.14 and abs(x) > 0.30:
        wy_c = smoothstep(0.98, 1.06, y) * (1.0 - smoothstep(1.17, 1.24, y))
        wz_c = 1.0 - smoothstep(-0.08, 0.14, z)
        wx_c = smoothstep(0.30, 0.42, abs(x))
        wc = wy_c * wz_c * wx_c
        cheek_w[i] = wc
        smooth_w[i] = max(smooth_w[i], wc * 0.95)

# Hard freeze face, eyes, nose, mouth, whiskers, front cheek tufts, ears, paws & lower back
for i in range(C):
    x, y, z = float(start_cpos[i, 0]), float(start_cpos[i, 1]), float(start_cpos[i, 2])
    if z >= 0.15 or y >= 1.25 or y <= 0.42:
        smooth_w[i] = 0.0
        neck_w[i] = 0.0
        cheek_w[i] = 0.0

# Soft 1-ring boundary feather
base_sw = smooth_w.copy()
for i in range(C):
    if base_sw[i] > 0.01:
        for nb in adj[i]:
            nz = float(start_cpos[nb, 2])
            ny = float(start_cpos[nb, 1])
            if nz < 0.15 and 0.42 < ny < 1.25:
                smooth_w[nb] = max(smooth_w[nb], base_sw[i] * 0.50)

active = np.where(smooth_w > 0.01)[0]

def step_relax(pts, weights, lam):
    out = pts.copy()
    for i in active:
        nbrs = adj[i]
        if not nbrs:
            continue
        avg = pts[list(nbrs)].mean(axis=0)
        sw = float(weights[i])
        out[i] = pts[i] + (avg - pts[i]) * (lam * sw)
    return out

# Pass 1: Moderate Laplacian + Taubin specifically in the sharp neck V-pinch & upper-back shelf
# (Laplacian naturally pulls the deep concave pinch OUTWARD and the protruding shelf INWARD!)
for _ in range(18):
    cpos = step_relax(cpos, smooth_w, 0.42)

# Pass 2: Volume-preserving Taubin to eliminate remaining micro-ripples & ensure plush C2 flow
for _ in range(32):
    cpos = step_relax(cpos, smooth_w, 0.48)
    cpos = step_relax(cpos, smooth_w, -0.49)

# Pass 3: Extra gentle smoothing ONLY on the tight neck-wrap pinch ring & cheek groove
focused_w = np.maximum(neck_w, cheek_w * 0.85)
for _ in range(12):
    cpos = step_relax(cpos, focused_w, 0.35)

# Verify strict preservation bounds
face_mask = (start_cpos[:, 2] >= 0.15) | (start_cpos[:, 1] >= 1.25)
paws_lower_mask = start_cpos[:, 1] <= 0.42
print(f"Active unique verts: {len(active)} / {C}")
print(f"Safety -> face/eyes/ears/front-cheeks max delta: {float(np.linalg.norm(cpos[face_mask] - start_cpos[face_mask], axis=1).max()):.6f} m")
print(f"Safety -> paws/lower-back max delta:             {float(np.linalg.norm(cpos[paws_lower_mask] - start_cpos[paws_lower_mask], axis=1).max()):.6f} m")
print(f"Localized max displacement:                      {float(np.linalg.norm(cpos[active] - start_cpos[active], axis=1).max()):.4f} m")

# Scatter welded positions back identically to UV-seam copies
for i in range(V):
    pos[i] = cpos[v_to_cid[i]]

# Recompute smooth welded area-weighted normals & blend cleanly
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

for _ in range(4):
    nxt_n = cnorm_s.copy()
    for i in active:
        nbrs = adj[i]
        if not nbrs:
            continue
        avg_n = cnorm_s[list(nbrs)].mean(axis=0)
        nlen = float(np.linalg.norm(avg_n))
        if nlen > 1e-6:
            avg_n /= nlen
            bl = float(smooth_w[i]) * 0.55
            m = cnorm_s[i] * (1.0 - bl) + avg_n * bl
            ml = float(np.linalg.norm(m))
            if ml > 1e-6:
                nxt_n[i] = m / ml
    cnorm_s = nxt_n

for i in range(V):
    cid = v_to_cid[i]
    bw = min(1.0, float(smooth_w[cid]) * 1.25)
    if bw > 0.001:
        n = norm[i] * (1.0 - bw) + cnorm_s[cid] * bw
        nl = float(np.linalg.norm(n))
        norm[i] = n / nl if nl > 1e-8 else norm[i]

bin_data[pos_off:pos_off + pos_len] = pos.astype(np.float32).tobytes()
bin_data[norm_off:norm_off + norm_len] = norm.astype(np.float32).tobytes()
pos_acc['min'] = [float(x) for x in pos.min(axis=0)]
pos_acc['max'] = [float(x) for x in pos.max(axis=0)]
gltf['asset']['generator'] = 'LUMI Phase 7.1 Experimental Localized Rear Neck & Cheek Polish v2 (v6.2b)'

jbytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
jpad = (4 - (len(jbytes) % 4)) % 4
if jpad: jbytes += b' ' * jpad
bpad = (4 - (len(bin_data) % 4)) % 4
if bpad: bin_data.extend(b'\x00' * bpad)

total = 12 + 8 + len(jbytes) + 8 + len(bin_data)
out = (
    struct.pack('<4sII', b'glTF', 2, total)
    + struct.pack('<I4s', len(jbytes), b'JSON')
    + jbytes
    + struct.pack('<I4s', len(bin_data), b'BIN\x00')
    + bytes(bin_data)
)
DST_V62B.write_bytes(out)
print(f"Saved experimental copy: {DST_V62B} ({len(out)} bytes / {len(out)/1048576:.2f} MB)")
