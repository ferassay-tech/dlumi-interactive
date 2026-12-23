"""
PHASE 7.1 — READ-ONLY REAR GEOMETRY & SHADING INSPECTION OF lumi-meshy-v62.glb
Compares v6.2 directly against lumi-meshy-single-opt.glb (original source).
Renders 5 requested angles in BOTH clay geometry mode AND textured mode.
NEVER modifies any .blend or .glb file!
"""
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(r"D:\DLUMI Interactive")
V62_GLB = ROOT / "public" / "models" / "lumi-meshy-v62.glb"
SRC_GLB = ROOT / "public" / "models" / "lumi-meshy-single-opt.glb"
OUT_DIR = ROOT / "qa-screenshots" / "phase71"
OUT_DIR.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

print("=" * 72)
print("PHASE 7.1: READ-ONLY INSPECTION OF lumi-meshy-v62.glb vs ORIGINAL SOURCE")
print("=" * 72)

# Import v6.2
bpy.ops.import_scene.gltf(filepath=str(V62_GLB))
v62_obj = next(o for o in bpy.data.objects if o.type == 'MESH')
v62_obj.name = "Lumi_V62"

# Import original source (lumi-meshy-single-opt.glb) for exact delta comparison
existing = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=str(SRC_GLB))
src_objs = [o for o in bpy.data.objects if o not in existing]
src_obj = next(o for o in src_objs if o.type == 'MESH')
src_obj.name = "Lumi_Source_Opt"
src_obj.hide_render = True
src_obj.hide_viewport = True

print(f"\n--- MESH COUNTS ---")
print(f"  Lumi_V62:        verts={len(v62_obj.data.vertices)} polys={len(v62_obj.data.polygons)}")
print(f"  Lumi_Source_Opt: verts={len(src_obj.data.vertices)} polys={len(src_obj.data.polygons)}")

# Inspect materials & attached textures (Base Color, Normal, Roughness, etc.)
print(f"\n--- MATERIALS & TEXTURES ON Lumi_V62 ---")
for m in v62_obj.data.materials:
    print(f"  Material: {m.name}")
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                outs = [l.to_socket.name for l in n.outputs['Color'].links] if 'Color' in n.outputs else []
                print(f"    Image: {n.image.name} | size={tuple(n.image.size)} | cs={n.image.colorspace_settings.name} | links->{outs}")
            elif n.type == 'NORMAL_MAP':
                print(f"    NormalMap node: strength={n.inputs['Strength'].default_value:.3f}")

# Geometry analysis in Blender Z-up coords (remember: glTF Y = Blender Z, glTF Z = -Blender Y)
# So front is y < 0, rear is y > 0, neck height is z ∈ [0.70, 1.05]
bm_v62 = bmesh.new()
bm_v62.from_mesh(v62_obj.data)
bm_v62.verts.ensure_lookup_table()
bm_v62.edges.ensure_lookup_table()
bm_v62.faces.ensure_lookup_table()

bm_src = bmesh.new()
bm_src.from_mesh(src_obj.data)
bm_src.verts.ensure_lookup_table()
bm_src.edges.ensure_lookup_table()
bm_src.faces.ensure_lookup_table()

# Check sharp dihedral edges (> 28 deg) in neck/rear-cheek zone on BOTH v6.2 and source
def inspect_zone(bm, label):
    sharp_edges = []
    uv_layer = bm.loops.layers.uv.active
    for e in bm.edges:
        if len(e.link_faces) == 2:
            c0, c1 = e.verts[0].co, e.verts[1].co
            mid = (c0 + c1) * 0.5
            if 0.65 <= mid.z <= 1.25 and mid.y >= -0.25:
                ang = math.degrees(e.link_faces[0].normal.angle(e.link_faces[1].normal, 0.0))
                if ang > 28.0:
                    sharp_edges.append((ang, mid, c0, c1))
    sharp_edges.sort(reverse=True, key=lambda x: x[0])
    # Group by side / back
    side_pos = [x for x in sharp_edges if x[1].x > 0.20 and -0.25 <= x[1].y <= 0.25]
    side_neg = [x for x in sharp_edges if x[1].x < -0.20 and -0.25 <= x[1].y <= 0.25]
    rear_mid = [x for x in sharp_edges if abs(x[1].x) <= 0.25 and x[1].y > 0.12]
    print(f"\n--- SHARP GEOMETRY EDGES (>28 deg, z=[0.65,1.25], y>=-0.25) on {label} ---")
    print(f"  Total sharp edges: {len(sharp_edges)} | side(+x)={len(side_pos)} | side(-x)={len(side_neg)} | rear_center={len(rear_mid)}")
    for ang, mid, _, _ in sharp_edges[:12]:
        print(f"    angle={ang:5.1f} deg | pos=({mid.x:+.3f},{mid.y:+.3f},{mid.z:+.3f})")

    # Check open edges (UV seam splits) inside neck/rear-cheek zone
    open_zone = [e for e in bm.edges if len(e.link_faces) == 1 and 0.65 <= ((e.verts[0].co.z + e.verts[1].co.z) * 0.5) <= 1.25 and ((e.verts[0].co.y + e.verts[1].co.y) * 0.5) >= -0.25]
    print(f"  UV-seam/open edges in neck/rear-cheek zone: {len(open_zone)}")

inspect_zone(bm_v62, "Lumi_V62")
inspect_zone(bm_src, "Lumi_Source_Opt")

# Check exact vertex delta (v6.2 - source) in neck & cheek zone
same_topo = len(v62_obj.data.vertices) == len(src_obj.data.vertices)
print(f"\n--- EXACT VERTEX DELTA (v6.2 vs Source) same_count={same_topo} ---")
if same_topo:
    deltas = []
    for i in range(len(bm_v62.verts)):
        p1 = bm_v62.verts[i].co
        p0 = bm_src.verts[i].co
        d = (p1 - p0).length
        if d > 0.005 and 0.65 <= p0.z <= 1.25:
            deltas.append((d, p0, p1))
    deltas.sort(reverse=True, key=lambda x: x[0])
    print(f"  Vertices moved > 5 mm in z=[0.65, 1.25]: {len(deltas)}")
    if deltas:
        # Show boundary where v6.2 sculpted vs froze (potential step/shelf!)
        zs = [d[1].z for d in deltas]
        ys = [d[1].y for d in deltas]
        xs = [d[1].x for d in deltas]
        print(f"  Moved BBox: x=[{min(xs):+.3f},{max(xs):+.3f}] y=[{min(ys):+.3f},{max(ys):+.3f}] z=[{min(zs):+.3f},{max(zs):+.3f}]")
        for d, p0, p1 in deltas[:12]:
            print(f"    delta={d:.4f}m | src=({p0.x:+.3f},{p0.y:+.3f},{p0.z:+.3f}) -> v62=({p1.x:+.3f},{p1.y:+.3f},{p1.z:+.3f})")

# Check radial profile along Z on the side behind the cheek (x=+0.34, y=+0.02..+0.25) AND rear center (x=0.0, y>0)
print(f"\n--- Z-HEIGHT SILHOUETTE PROFILE (REAR NECK PINCH & SIDE CHEEK STEP) ---")
for label, bm in [("Lumi_Source_Opt", bm_src), ("Lumi_V62", bm_v62)]:
    print(f"  [{label}] Rear centerline (|x| < 0.08, y > 0.0):")
    for z_lo in [0.60, 0.66, 0.72, 0.78, 0.84, 0.90, 0.96, 1.02, 1.08, 1.14, 1.20]:
        pts = [v.co.y for v in bm.verts if abs(v.co.x) < 0.08 and v.co.y > 0.0 and z_lo <= v.co.z < z_lo + 0.06]
        val = f"y_max={max(pts):+.3f} (n={len(pts):2d})" if pts else "none"
        print(f"    z=[{z_lo:.2f},{z_lo+0.06:.2f}): {val}")

    print(f"  [{label}] Behind-cheek RIGHT side (x < -0.22, -0.08 <= y <= 0.22) [max |x| & max y]:")
    for z_lo in [0.60, 0.66, 0.72, 0.78, 0.84, 0.90, 0.96, 1.02, 1.08, 1.14, 1.20]:
        pts = [v.co for v in bm.verts if v.co.x < -0.22 and -0.08 <= v.co.y <= 0.22 and z_lo <= v.co.z < z_lo + 0.06]
        val = f"|x|_max={max(abs(p.x) for p in pts):.3f} y_max={max(p.y for p in pts):+.3f} (n={len(pts):2d})" if pts else "none"
        print(f"    z=[{z_lo:.2f},{z_lo+0.06:.2f}): {val}")

    print(f"  [{label}] Behind-cheek LEFT side (x > +0.22, -0.08 <= y <= 0.22) [max |x| & max y]:")
    for z_lo in [0.60, 0.66, 0.72, 0.78, 0.84, 0.90, 0.96, 1.02, 1.08, 1.14, 1.20]:
        pts = [v.co for v in bm.verts if v.co.x > 0.22 and -0.08 <= v.co.y <= 0.22 and z_lo <= v.co.z < z_lo + 0.06]
        val = f"|x|_max={max(abs(p.x) for p in pts):.3f} y_max={max(p.y for p in pts):+.3f} (n={len(pts):2d})" if pts else "none"
        print(f"    z=[{z_lo:.2f},{z_lo+0.06:.2f}): {val}")

# Check for welded double-layers / overlapping surfaces in rear neck zone
print(f"\n--- CHECK OVERLAPPING / COPLANAR DOUBLE SHELLS (z=[0.70, 1.15], y > 0.0) ---")
# Weld copy in memory and check non-manifold / interior faces
bm_chk = bmesh.new()
bm_chk.from_mesh(v62_obj.data)
bmesh.ops.remove_doubles(bm_chk, verts=bm_chk.verts, dist=0.0005)
nm_zone = [e for e in bm_chk.edges if len(e.link_faces) > 2 and 0.65 <= ((e.verts[0].co.z + e.verts[1].co.z) * 0.5) <= 1.25]
open_after_weld = [e for e in bm_chk.edges if len(e.link_faces) == 1 and 0.65 <= ((e.verts[0].co.z + e.verts[1].co.z) * 0.5) <= 1.25]
print(f"  After welding UV seams (0.5mm): non-manifold edges={len(nm_zone)} | open edges={len(open_after_weld)}")
bm_chk.free()

# Check normal discontinuities in the exported vertex normals across coincident UV seams
print(f"\n--- CUSTOM/VERTEX NORMAL DISCONTINUITIES ACROSS UV SEAMS (z=[0.65,1.25], y>=-0.15) ---")
pos_map = {}
for v in v62_obj.data.vertices:
    if 0.65 <= v.co.z <= 1.25 and v.co.y >= -0.15:
        key = (round(v.co.x, 4), round(v.co.y, 4), round(v.co.z, 4))
        pos_map.setdefault(key, []).append(v.normal.copy())
seam_jumps = []
for key, norms in pos_map.items():
    if len(norms) >= 2:
        max_ang = 0.0
        for i in range(len(norms)):
            for j in range(i + 1, len(norms)):
                max_ang = max(max_ang, math.degrees(norms[i].angle(norms[j], 0.0)))
        if max_ang > 12.0:
            seam_jumps.append((max_ang, key, len(norms)))
seam_jumps.sort(reverse=True)
print(f"  Seam pairs with normal jump > 12 deg: {len(seam_jumps)}")
for ang, key, cnt in seam_jumps[:10]:
    print(f"    jump={ang:5.1f} deg | pos={key} | copies={cnt}")

bm_v62.free()
bm_src.free()

# Render all 5 requested angles in BOTH Clay (pure geometry) and Textured mode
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

cam_data = bpy.data.cameras.new("InspCam")
cam_data.lens = 55
cam_obj = bpy.data.objects.new("InspCam", cam_data)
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
        out_path = OUT_DIR / f"v62_{mode_name}_{vname}.png"
        scene.render.filepath = str(out_path)
        bpy.ops.render.render(write_still=True)
        print(f"[render] {out_path.name}")

# Also render close-up clay of original SOURCE right side & back to prove what was original Meshy!
v62_obj.hide_render = True
src_obj.hide_render = False
scene.display.shading.color_type = "SINGLE"
scene.display.shading.single_color = (0.86, 0.88, 0.91)
for vname, cpos in [("side_left_posX", (2.85, 0.02, 0.96)), ("back", (0.0, 2.85, 0.96))]:
    aim(cpos, target)
    out_path = OUT_DIR / f"src_clay_{vname}.png"
    scene.render.filepath = str(out_path)
    bpy.ops.render.render(write_still=True)
    print(f"[render] {out_path.name}")

print("\nPHASE 7.1 READ-ONLY INSPECTION COMPLETE.")
