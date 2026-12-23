"""Inspect exact rear body cross-section profile of active lumi-meshy-v62e.glb."""
import json, struct
from pathlib import Path
import numpy as np

GLB = Path(r"D:\DLUMI Interactive\public\models\lumi-meshy-v62e.glb")
buf = GLB.read_bytes()
c0_len = struct.unpack_from('<I', buf, 12)[0]
gltf = json.loads(buf[20:20 + c0_len].decode('utf-8'))
bin_data = buf[20 + c0_len + 8:]
prim = gltf['meshes'][0]['primitives'][0]
pa = gltf['accessors'][prim['attributes']['POSITION']]
bv = gltf['bufferViews'][pa['bufferView']]
off = bv.get('byteOffset', 0) + pa.get('byteOffset', 0)
pos = np.frombuffer(bin_data, dtype=np.float32, count=pa['count'] * 3, offset=off).reshape(-1, 3)

print(f"Total vertices: {len(pos)}  min={np.round(pos.min(0),3)}  max={np.round(pos.max(0),3)}")
print("\nY (up)  | center z_min | z_min (all x) | x_min (z<-0.20) | x_max (z<-0.20) | front z_max | rear_verts(z<-0.15)")
print("-" * 102)
for y in np.arange(0.02, 0.94, 0.05):
    band = pos[np.abs(pos[:, 1] - y) < 0.028]
    if not len(band):
        continue
    center_rear = band[(np.abs(band[:, 0]) < 0.14) & (band[:, 2] < -0.10)]
    all_rear = band[band[:, 2] < -0.15]
    wide_rear = band[band[:, 2] < -0.20]
    cz = f"{center_rear[:,2].min():+.4f}" if len(center_rear) else "   n/a "
    az = f"{all_rear[:,2].min():+.4f}" if len(all_rear) else "   n/a "
    xl = f"{wide_rear[:,0].min():+.3f}" if len(wide_rear) else "  n/a"
    xr = f"{wide_rear[:,0].max():+.3f}" if len(wide_rear) else "  n/a"
    fz = f"{band[:,2].max():+.4f}"
    print(f"y={y:0.2f}  |   {cz}   |    {az}   |      {xl}     |      {xr}     |   {fz}   | {len(all_rear)}")

print("\nCheck rear-most vertices around lower tail-root seam (y in [0.08, 0.30], z < -0.35):")
tail_area = pos[(pos[:, 1] >= 0.08) & (pos[:, 1] <= 0.30) & (pos[:, 2] < -0.35)]
print(f"Count={len(tail_area)}, x=[{tail_area[:,0].min():.3f},{tail_area[:,0].max():.3f}], y=[{tail_area[:,1].min():.3f},{tail_area[:,1].max():.3f}], z=[{tail_area[:,2].min():.3f},{tail_area[:,2].max():.3f}]")
