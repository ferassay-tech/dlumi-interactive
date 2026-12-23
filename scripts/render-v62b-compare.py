"""Renders exact matching 5-angle clay + textured comparison views for lumi-meshy-v62b.glb."""
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(r"D:\DLUMI Interactive")
V62B_GLB = ROOT / "public" / "models" / "lumi-meshy-v62b.glb"
OUT_DIR = ROOT / "qa-screenshots" / "phase71"
OUT_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(V62B_GLB))
obj = next(o for o in bpy.data.objects if o.type == 'MESH')

# Measure sharp edges (>28 deg) in neck/rear-cheek zone
bm = bmesh.new()
bm.from_mesh(obj.data)
bm.edges.ensure_lookup_table()
sharp = []
for e in bm.edges:
    if len(e.link_faces) == 2:
        mid = (e.verts[0].co + e.verts[1].co) * 0.5
        if 0.65 <= mid.z <= 1.25 and mid.y >= -0.25:
            ang = math.degrees(e.link_faces[0].normal.angle(e.link_faces[1].normal, 0.0))
            if ang > 28.0:
                sharp.append((ang, mid))
sharp.sort(reverse=True, key=lambda x: x[0])
side_pos = [x for x in sharp if x[1].x > 0.20 and -0.25 <= x[1].y <= 0.25]
side_neg = [x for x in sharp if x[1].x < -0.20 and -0.25 <= x[1].y <= 0.25]
rear_mid = [x for x in sharp if abs(x[1].x) <= 0.25 and x[1].y > 0.12]
print(f"V6.2B sharp edges (>28 deg): total={len(sharp)} | side(+x)={len(side_pos)} | side(-x)={len(side_neg)} | rear_center={len(rear_mid)}")
for ang, mid in sharp[:10]:
    print(f"  angle={ang:5.1f} deg | pos=({mid.x:+.3f},{mid.y:+.3f},{mid.z:+.3f})")

# Seam weld check
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
nm_zone = [e for e in bm.edges if len(e.link_faces) > 2 and 0.65 <= ((e.verts[0].co.z + e.verts[1].co.z) * 0.5) <= 1.25]
open_zone = [e for e in bm.edges if len(e.link_faces) == 1 and 0.65 <= ((e.verts[0].co.z + e.verts[1].co.z) * 0.5) <= 1.25]
print(f"V6.2B watertight check (0.5mm weld): non-manifold={len(nm_zone)} | open={len(open_zone)}")
bm.free()

# Check seam normal continuity
pos_map = {}
for v in obj.data.vertices:
    if 0.65 <= v.co.z <= 1.25 and v.co.y >= -0.15:
        key = (round(v.co.x, 4), round(v.co.y, 4), round(v.co.z, 4))
        pos_map.setdefault(key, []).append(v.normal.copy())
jumps = sum(
    1 for norms in pos_map.values() if len(norms) >= 2 and
    any(math.degrees(norms[i].angle(norms[j], 0.0)) > 12.0 for i in range(len(norms)) for j in range(i + 1, len(norms)))
)
print(f"V6.2B seam normal jumps >12 deg: {jumps}")

# Exact same Workbench setup & 5 cameras as inspect-v62-rear-neck.py
scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.show_cavity = True
scene.display.shading.cavity_type = 'BOTH'
scene.display.shading.cavity_ridge_factor = 1.6
scene.display.shading.cavity_valley_factor = 1.6
scene.render.resolution_x = 900
scene.render.resolution_y = 900
scene.render.image_settings.file_format = 'PNG'

cam_data = bpy.data.cameras.new("CmpCam")
cam_data.lens = 55
cam_obj = bpy.data.objects.new("CmpCam", cam_data)
bpy.context.collection.objects.link(cam_obj)
scene.camera = cam_obj

def aim(pos, target):
    cam_obj.location = Vector(pos)
    cam_obj.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

target = (0.0, 0.02, 0.90)
views = [
    ("side_left_posX",    ( 2.85,  0.02, 0.96)),
    ("side_right_negX",   (-2.85,  0.02, 0.96)),
    ("back",              ( 0.00,  2.85, 0.96)),
    ("rear3q_left_posX",  ( 2.02,  2.02, 0.98)),
    ("rear3q_right_negX", (-2.02,  2.02, 0.98)),
]

for mode_name, color_type in [("clay", "SINGLE"), ("tex", "TEXTURE")]:
    scene.display.shading.color_type = color_type
    if color_type == "SINGLE":
        scene.display.shading.single_color = (0.86, 0.88, 0.91)
    for vname, cpos in views:
        aim(cpos, target)
        out_path = OUT_DIR / f"v62b_{mode_name}_{vname}.png"
        scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)
        print(f"[render] {out_path.name}")

# Also render FRONT close-up to confirm 100% preserved face/eyes/cheeks/nose/ears!
scene.display.shading.color_type = "TEXTURE"
aim((0.0, -3.10, 1.05), (0.0, 0.0, 0.95))
out_front = OUT_DIR / "v62b_tex_front_check.png"
scene.render.filepath = str(out_front)
bpy.ops.render.render(write_still=True)
print(f"[render] {out_front.name}")
