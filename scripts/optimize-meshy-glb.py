"""
Creates a web-optimized copy of `public/models/lumi-meshy-single.glb` at
`public/models/lumi-meshy-single-opt.glb` by resizing/recompressing the
three embedded 2048x2048 PNG textures into crisp 1024x1024 JPEG assets.

Keeps `lumi-meshy-single.glb`, `lumi.glb`, `lumi (2).glb`, and `lumi-v1-backup.glb` untouched.
"""
import io, json, struct
from pathlib import Path
from PIL import Image

root = Path('.')
src = root / 'public' / 'models' / 'lumi-meshy-single.glb'
dst = root / 'public' / 'models' / 'lumi-meshy-single-opt.glb'

buf = src.read_bytes()
c0_len = struct.unpack_from('<I', buf, 12)[0]
gltf = json.loads(buf[20:20 + c0_len].decode('utf-8'))
bin_start = 20 + c0_len + 8
bin_data = buf[bin_start:]

# Copy geometry bufferViews (0..3) unchanged
out_parts = []
cursor = 0
def push_aligned(b: bytes):
    global cursor
    pad = (4 - (cursor % 4)) % 4
    if pad:
        out_parts.append(b'\x00' * pad)
        cursor += pad
    off = cursor
    out_parts.append(b)
    cursor += len(b)
    return off, len(b)

new_bvs = []
for i in range(4):
    bv = gltf['bufferViews'][i]
    raw = bin_data[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
    off, length = push_aligned(raw)
    entry = {'buffer': 0, 'byteOffset': off, 'byteLength': length}
    if 'target' in bv:
        entry['target'] = bv['target']
    new_bvs.append(entry)

# Compress embedded images to 1024x1024 (JPEG q=90 for diffuse, PNG optimized for normal/roughness)
new_images = []
for img_meta in gltf['images']:
    bv = gltf['bufferViews'][img_meta['bufferView']]
    raw = bin_data[bv.get('byteOffset', 0): bv.get('byteOffset', 0) + bv['byteLength']]
    im = Image.open(io.BytesIO(raw))
    im = im.resize((1024, 1024), Image.LANCZOS)
    bio = io.BytesIO()
    name = img_meta.get('name', '')
    if 'diffuse' in name:
        im.convert('RGB').save(bio, format='JPEG', quality=90, optimize=True)
        mime = 'image/jpeg'
    else:
        im.convert('RGB').save(bio, format='JPEG', quality=88, optimize=True)
        mime = 'image/jpeg'
    data = bio.getvalue()
    off, length = push_aligned(data)
    new_images.append({'name': name, 'mimeType': mime, 'bufferView': len(new_bvs)})
    new_bvs.append({'buffer': 0, 'byteOffset': off, 'byteLength': length})
    print(f"  {name}: {len(raw)/1024:.0f} KB (2048 PNG) -> {len(data)/1024:.0f} KB (1024 JPEG)")

# Final 4-byte align BIN
pad = (4 - (cursor % 4)) % 4
if pad:
    out_parts.append(b'\x00' * pad)
    cursor += pad
out_bin = b''.join(out_parts)

gltf['bufferViews'] = new_bvs
gltf['images'] = new_images
gltf['buffers'] = [{'byteLength': len(out_bin)}]
gltf['asset']['generator'] = 'LUMI Phase 5 Texture Optimizer (1024 JPEG)'

jbytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
jpad = (4 - (len(jbytes) % 4)) % 4
if jpad:
    jbytes += b' ' * jpad

total = 12 + 8 + len(jbytes) + 8 + len(out_bin)
out_glb = (
    struct.pack('<4sII', b'glTF', 2, total)
    + struct.pack('<I4s', len(jbytes), b'JSON')
    + jbytes
    + struct.pack('<I4s', len(out_bin), b'BIN\x00')
    + out_bin
)
dst.write_bytes(out_glb)
print(f"\nSaved: {dst} ({len(out_glb)/1048576:.2f} MB vs {len(buf)/1048576:.2f} MB original -> {(1-len(out_glb)/len(buf))*100:.1f}% smaller!)")
