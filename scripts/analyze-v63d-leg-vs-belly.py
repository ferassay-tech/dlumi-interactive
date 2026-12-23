import bpy
import bmesh
from mathutils import Vector, Euler
from pathlib import Path

ROOT = Path(r"D:\DLUMI Interactive")
OUT_DIR = ROOT / "qa-screenshots" / "phase63e"
OUT_DIR.mkdir(parents=True, exist_ok=True)

body = bpy.data.objects["Lumi_Body"]
arm = bpy.data.objects["Lumi_Arm_L"]
rig = bpy.data.objects["Lumi_Rig"]

# 1. Exact symmetry comparison: belly / chest surface on -x (untouched) vs +x (cut side)
bm = bmesh.new()
bm.from_mesh(body.data)
bm.verts.ensure_lookup_table()
bm.faces.ensure_lookup_table()

print("=" * 72)
print("LUMI_BODY LEFT (+x, CUT) vs RIGHT (-x, ORIGINAL) Y-DEPTH COMPARISON")
print("=" * 72)
print("Shows min(y) (most forward point, negative = toward camera) per Z and |x| band:")
for z_lo, z_hi in [(0.00, 0.05), (0.05, 0.10), (0.10, 0.15), (0.15, 0.20), (0.20, 0.26), (0.26, 0.34)]:
    for x_lo, x_hi in [(0.00, 0.08), (0.08, 0.16), (0.16, 0.26), (0.26, 0.38)]:
        pos_x = [v.co for v in bm.verts if x_lo <= v.co.x < x_hi and z_lo <= v.co.z < z_hi and v.co.y < 0.0]
        neg_x = [v.co for v in bm.verts if -x_hi < v.co.x <= -x_lo and z_lo <= v.co.z < z_hi and v.co.y < 0.0]
        py = f"{min(p.y for p in pos_x):+.3f} (n={len(pos_x):3d})" if pos_x else "  none        "
        ny = f"{min(p.y for p in neg_x):+.3f} (n={len(neg_x):3d})" if neg_x else "  none        "
        print(f"  z=[{z_lo:.2f},{z_hi:.2f}) |x|=[{x_lo:.2f},{x_hi:.2f}) -> +x(cut): {py} | -x(orig): {ny}")

# 2. Classify the 256 target verts & compare their Y/X against the original RIGHT (-x) leg vs belly center
print("\n" + "=" * 72)
print("CROSS-SECTION AT z=[0.02,0.14], COMPARING +x vs -x AT EVERY Y SLICE")
print("=" * 72)
for y_lo, y_hi in [(-0.24, -0.20), (-0.20, -0.18), (-0.18, -0.16), (-0.16, -0.14), (-0.14, -0.12), (-0.12, -0.08), (-0.08, -0.04)]:
    px = [v.co.x for v in bm.verts if v.co.x > 0.02 and 0.02 <= v.co.z <= 0.14 and y_lo <= v.co.y < y_hi]
    nx = [v.co.x for v in bm.verts if v.co.x < -0.02 and 0.02 <= v.co.z <= 0.14 and y_lo <= v.co.y < y_hi]
    pstr = f"n={len(px):3d} x=[{min(px):+.3f},{max(px):+.3f}]" if px else "n=  0"
    nstr = f"n={len(nx):3d} x=[{min(nx):+.3f},{max(nx):+.3f}]" if nx else "n=  0"
    print(f"  y=[{y_lo:+.2f},{y_hi:+.2f}) | +x: {pstr:28s} | -x: {nstr}")

# 3. Inspect original untouched v6.2 mesh for exact comparison of where belly vs leg actually sit!
print("\n" + "=" * 72)
print("COMPARING WITH ORIGINAL lumi-meshy-v62.glb CENTERLINE & LEG-GROIN")
print("=" * 72)
bm.free()

# Load v6.2 into a temp collection just to raycast / measure
existing_objs = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=str(ROOT / "public" / "models" / "lumi-meshy-v62.glb"))
v62_objs = [o for o in bpy.data.objects if o not in existing_objs]
v62_mesh = next((o for o in v62_objs if o.type == 'MESH'), None)
if v62_mesh:
    # Check centerline (|x| < 0.04) and armpit/groin (0.04 < |x| < 0.12) in v6.2
    for x_lo, x_hi, label in [(0.00, 0.04, "Centerline belly/chest"), (0.04, 0.10, "Inner leg/groin gap"), (0.14, 0.24, "Front leg center")]:
        print(f"  v6.2 {label} (x in [{x_lo:.2f},{x_hi:.2f}]):")
        for z_lo, z_hi in [(0.02, 0.06), (0.06, 0.12), (0.12, 0.18), (0.18, 0.26), (0.26, 0.34)]:
            pts = [v.co for v in v62_mesh.data.vertices if x_lo <= abs(v.co.x) < x_hi and z_lo <= v.co.z < z_hi and v.co.y < 0.0]
            if pts:
                print(f"    z=[{z_lo:.2f},{z_hi:.2f}): y_min={min(p.y for p in pts):+.3f} (front) y_max={max(p.y for p in pts):+.3f} (back of front half) n={len(pts)}")
    for o in v62_objs:
        bpy.data.objects.remove(o, do_unlink=True)

# 4. Also check EXACT Boolean cap faces (large planar n_y < -0.90 faces) on v6.3D
bm = bmesh.new()
bm.from_mesh(body.data)
bm.verts.ensure_lookup_table()
bm.faces.ensure_lookup_table()
target_set = {v.index for v in bm.verts if v.co.x > 0.025 and v.co.y < -0.14 and v.co.z < 0.16}
cap_faces = [
    f for f in bm.faces
    if all(v.co.x > 0.025 and v.co.y < -0.175 and v.co.z < 0.30 for v in f.verts)
    and f.normal.y < -0.85
]
print(f"\n--- EXACT FLAT BOOLEAN CAP FACES ON Lumi_Body ---")
print(f"  Count = {len(cap_faces)}")
if cap_faces:
    xs = [v.co.x for f in cap_faces for v in f.verts]
    ys = [v.co.y for f in cap_faces for v in f.verts]
    zs = [v.co.z for f in cap_faces for v in f.verts]
    print(f"  BBox: x=[{min(xs):+.3f},{max(xs):+.3f}] y=[{min(ys):+.3f},{max(ys):+.3f}] z=[{min(zs):+.3f},{max(zs):+.3f}]")
    # How many target_256 verts are part of those cap_faces?
    cap_verts = {v.index for f in cap_faces for v in f.verts}
    overlap = target_set & cap_verts
    non_cap_target = target_set - cap_verts
    print(f"  Target 256 verts on cap_faces: {len(overlap)} | NOT on cap_faces: {len(non_cap_target)}")
    if non_cap_target:
        xs2 = [bm.verts[i].co.x for i in non_cap_target]
        ys2 = [bm.verts[i].co.y for i in non_cap_target]
        zs2 = [bm.verts[i].co.z for i in non_cap_target]
        print(f"  Non-cap target verts BBox: x=[{min(xs2):+.3f},{max(xs2):+.3f}] y=[{min(ys2):+.3f},{max(ys2):+.3f}] z=[{min(zs2):+.3f},{max(zs2):+.3f}]")

# Also check if there is ANY thin side collar tab on Lumi_Body near x=[0.30, 0.45], y=[-0.22, -0.14]
print("\n--- OUTER LEFT SIDE (x > 0.30, y < -0.14, z < 0.30) ---")
outer_left = [v.co for v in bm.verts if v.co.x > 0.30 and v.co.y < -0.14 and v.co.z < 0.30]
print(f"  Count = {len(outer_left)}")
if outer_left:
    print(f"  BBox: x=[{min(p.x for p in outer_left):+.3f},{max(p.x for p in outer_left):+.3f}] y=[{min(p.y for p in outer_left):+.3f},{max(p.y for p in outer_left):+.3f}] z=[{min(p.z for p in outer_left):+.3f},{max(p.z for p in outer_left):+.3f}]")

cap_set = {f.index for f in cap_faces}
bm.free()

# 5. Render color-coded diagnostic shots in Blender at Hold Wave (frame 24) & Mid-Return (62)
# Material override copies (NOT saved to .blend!)
mat_body = bpy.data.materials.new("Diag_Body")
mat_body.use_nodes = True
mat_body.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.85, 0.88, 0.92, 1.0)
mat_body.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.8

mat_target = bpy.data.materials.new("Diag_Target256")
mat_target.use_nodes = True
mat_target.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.95, 0.12, 0.12, 1.0)
mat_target.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.5

mat_cap = bpy.data.materials.new("Diag_BoolCap")
mat_cap.use_nodes = True
mat_cap.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1.0, 0.62, 0.05, 1.0)
mat_cap.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.5

mat_arm = bpy.data.materials.new("Diag_Arm")
mat_arm.use_nodes = True
mat_arm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.18, 0.58, 0.95, 1.0)
mat_arm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.6

mat_pads = bpy.data.materials.new("Diag_Pads")
mat_pads.use_nodes = True
mat_pads.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (1.0, 0.45, 0.62, 1.0)

body.data.materials.clear()
body.data.materials.append(mat_body)   # idx 0
body.data.materials.append(mat_target) # idx 1
body.data.materials.append(mat_cap)    # idx 2

for p in body.data.polygons:
    verts = body.data.vertices
    in_t = all(verts[vi].co.x > 0.025 and verts[vi].co.y < -0.14 and verts[vi].co.z < 0.16 for vi in p.vertices)
    if p.index in cap_set:
        p.material_index = 2  # orange = flat boolean cap
    elif in_t:
        p.material_index = 1  # red = target_256 non-cap faces
    else:
        p.material_index = 0  # gray = rest of body

arm.data.materials.clear()
arm.data.materials.append(mat_arm)
for p in arm.data.polygons:
    p.material_index = 0

for obj in bpy.data.objects:
    if obj.name.startswith("PawR_Pad"):
        obj.data.materials.clear()
        obj.data.materials.append(mat_pads)

# Setup clean studio render (Workbench / EEVEE)
scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'MATERIAL'
scene.display.shading.show_cavity = True
scene.display.shading.cavity_type = 'BOTH'
scene.render.resolution_x = 900
scene.render.resolution_y = 750
scene.render.image_settings.file_format = 'PNG'

# Add camera
cam_data = bpy.data.cameras.new("DiagCam")
cam_data.lens = 55
cam_obj = bpy.data.objects.new("DiagCam", cam_data)
bpy.context.collection.objects.link(cam_obj)
scene.camera = cam_obj

def aim_camera(pos, target):
    cam_obj.location = Vector(pos)
    direction = Vector(target) - Vector(pos)
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

views = [
    ("diag_wave_front.png",    24, (0.12, -2.05, 0.55), (0.08, -0.15, 0.36)),
    ("diag_wave_3q.png",       24, (1.35, -1.65, 0.58), (0.10, -0.18, 0.32)),
    ("diag_wave_side.png",     24, (1.95, -0.25, 0.42), (0.10, -0.18, 0.28)),
    ("diag_midreturn_3q.png",  62, (1.35, -1.65, 0.58), (0.10, -0.18, 0.32)),
    ("diag_rest_front.png",     1, (0.12, -2.05, 0.55), (0.08, -0.15, 0.36)),
]

for fname, frame, cpos, ctgt in views:
    scene.frame_set(frame)
    aim_camera(cpos, ctgt)
    scene.render.filepath = str(OUT_DIR / fname)
    bpy.ops.render.render(write_still=True)
    print(f"[render] Saved {OUT_DIR / fname}")

print("\nDIAGNOSTIC RENDERS COMPLETE (blend file NOT overwritten).")
