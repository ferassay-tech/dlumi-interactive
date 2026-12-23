"""
PHASE 7.3 — READ-ONLY UPPER-BACK CONTOUR MEASUREMENT + ISOLATED `lumi-meshy-v62d.glb`
First prints the exact glTF Y->Z rear profile of `v6.2c` so we see the exact flat
compression zone directly below the neck (and confirms zero bump/shelf!).
"""
import json, struct
from pathlib import Path
import numpy as np

ROOT = Path(r"D:\DLUMI Interactive")
SRC = ROOT / "public" / "models" / "lumi-meshy-v62c.glb"
ORIG = ROOT / "public" / "models" / "lumi-meshy-single-opt.glb"

def load_pos(path):
    buf = path.read_bytes()
    c0_len = struct.unpack_from('<I', buf, 12)[0]
    gltf = json.loads(buf[20:20 + c0_len].decode('utf-8'))
    bin_data = buf[20 + c0_len + 8:]
    prim = gltf['meshes'][0]['primitives'][0]
    pa = gltf['accessors'][prim['attributes']['POSITION']]
    bv = gltf['bufferViews'][pa['bufferView']]
    off = bv.get('byteOffset', 0) + pa.get('byteOffset', 0)
    return np.frombuffer(bin_data, dtype=np.float32, count=pa['count'] * 3, offset=off).reshape(-1, 3)

p_c = load_pos(SRC)
p_o = load_pos(ORIG)

print("Y (up)   | v6.2c rear min(z) | Orig rear min(z) | Diff (c - o) | v6.2c |x|_max at z<-0.20")
print("-" * 82)
for y in np.arange(0.10, 1.06, 0.04):
    mc = (np.abs(p_c[:, 1] - y) < 0.025) & (np.abs(p_c[:, 0]) < 0.12) & (p_c[:, 2] < -0.10)
    mo = (np.abs(p_o[:, 1] - y) < 0.025) & (np.abs(p_o[:, 0]) < 0.12) & (p_o[:, 2] < -0.10)
    mw = (np.abs(p_c[:, 1] - y) < 0.025) & (p_c[:, 2] < -0.20)
    zc = f"{p_c[mc, 2].min():+.4f}" if mc.any() else "   n/a "
    zo = f"{p_o[mo, 2].min():+.4f}" if mo.any() else "   n/a "
    df = f"{p_c[mc, 2].min() - p_o[mo, 2].min():+.4f}" if (mc.any() and mo.any()) else "   n/a "
    xw = f"{np.abs(p_c[mw, 0]).max():.3f}" if mw.any() else " n/a"
    print(f"y={y:0.2f}   | {zc}           | {zo}          | {df}      | {xw}")

print("\nSide profile across |x| bands at y=[0.30..0.82] (v6.2c min z):")
hdr = "y      | " + " | ".join(f"|x|={x:.2f}" for x in [0.00, 0.10, 0.20, 0.30, 0.40])
print(hdr)
print("-" * len(hdr))
for y in np.arange(0.22, 0.88, 0.06):
    row = f"{y:0.2f}   | "
    cols = []
    for x in [0.00, 0.10, 0.20, 0.30, 0.40]:
        m = (np.abs(p_c[:, 1] - y) < 0.03) & (np.abs(np.abs(p_c[:, 0]) - x) < 0.055) & (p_c[:, 2] < -0.10)
        cols.append(f"{p_c[m, 2].min():+.3f} " if m.any() else "  n/a ")
    print(row + " | ".join(cols))
