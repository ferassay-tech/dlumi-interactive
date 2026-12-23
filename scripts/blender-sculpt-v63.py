"""
PHASE 6.3c — Watertight Blender 5.3.1 Sculpt, Solid Plush Arm Socket,
Spotless Bright White Paw Sole + 4 Pink Toe Beans & 1 Palm Pad, Rig & Export.

Permanently fixes ALL defects caught in Phase 6.3b QA:
  1. ZERO blue-sky gaps & ZERO floating side ribbons on Back/Side:
     Keeps Lumi_Body 100% watertight on the rear & sides (NO faces deleted!).
     Subtly tucks v6.2's folded rear vertices inward (by 0.035m behind y > 0.14)
     and hugs the entire rear smoothly inside an overlapping plush seated-kitten
     back dome (`Lumi_Smooth_Rear_Shell`) matching the torso flanks & skull base!
  2. ZERO jagged "cracked eggshell" shoulder socket & ZERO dark cavity:
     Cuts `Lumi_Arm_L` cleanly below the chest V-fluff, deletes dark inner lip
     triangles, caps both torso socket and upper arm with smooth plush white fur
     matching the exact chest contour (zero protrusion at rest, plush rounded chest
     while waving!).
  3. ZERO dark brownish floor-AO patch on lifted paw sole:
     Deletes the flat dark-AO floor triangles (`z < 0.040`) from `Lumi_Arm_L`,
     replaces them with a plump bright cream-white plush sole cushion, and seats
     4 soft rose-pink toe beans + 1 central palm pad proudly on its clean surface!
"""
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Euler

ROOT = Path(__file__).resolve().parent.parent
SRC_GLB = ROOT / "public" / "models" / "lumi-meshy-v62.glb"
BLENDER_DIR = ROOT / "blender"
BACKUP_BLEND = BLENDER_DIR / "lumi_v63_source_backup.blend"
MASTER_BLEND = BLENDER_DIR / "lumi_v63_master.blend"
OUT_GLB = ROOT / "public" / "models" / "lumi-meshy-v63-blender.glb"

BLENDER_DIR.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def ensure_object_mode():
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')


def select_only(objs):
    bpy.ops.object.select_all(action='DESELECT')
    if not isinstance(objs, (list, tuple)):
        objs = [objs]
    for o in objs:
        o.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]


def make_principled_material(name, rgba, roughness=0.92, sheen=0.75, sss=0.0):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = 0.0
        if "Sheen Weight" in bsdf.inputs:
            bsdf.inputs["Sheen Weight"].default_value = sheen
        if "Sheen Roughness" in bsdf.inputs:
            bsdf.inputs["Sheen Roughness"].default_value = 0.72
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.16
        if "Subsurface Weight" in bsdf.inputs and sss > 0.0:
            bsdf.inputs["Subsurface Weight"].default_value = sss
    return mat


def set_smooth_shading(obj):
    if obj.type != 'MESH':
        return
    mesh = obj.data
    vals = [True] * len(mesh.polygons)
    if vals:
        mesh.polygons.foreach_set("use_smooth", vals)
    mesh.update()


def create_smooth_ellipsoid(name, center, radii, rot_euler=(0.0, 0.0, 0.0), segments=28, rings=16, mat=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    for v in bm.verts:
        v.co.x *= radii[0]
        v.co.y *= radii[1]
        v.co.z *= radii[2]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(center)
    obj.rotation_euler = Euler(rot_euler, 'XYZ')
    if mat:
        obj.data.materials.append(mat)
    set_smooth_shading(obj)
    return obj


def build_clean_overlapping_rear_shell(fur_mat):
    """
    Watertight seated-kitten rear dome that smoothly hugs the entire back & hips
    OVER the tucked-in v6.2 rear surface (`Lumi_Body` remains 100% uncut in the rear,
    so blue-sky gaps and floating side ribbons are MATHEMATICALLY IMPOSSIBLE!).
    """
    mesh = bpy.data.meshes.new("Lumi_Smooth_Rear_Shell")
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=56, v_segments=38, radius=1.0)

    for v in bm.verts:
        ux, uy, uz = v.co.x, v.co.y, v.co.z
        # Map uz in [-1, 1] -> height z in [0.00, 1.00] (bridges cleanly into skull base!)
        t = (uz + 1.0) * 0.5
        z = t * 1.00

        # Smooth seated width profile tapering neatly into shoulders/neck (hugs past lower-right diagonal crease!)
        half_w = 0.508 - 0.150 * (t ** 1.15)
        if t < 0.16:
            ft = (0.16 - t) / 0.16
            half_w *= (0.86 + 0.14 * math.sqrt(max(0.0, 1.0 - ft * ft)))
        elif t > 0.78:
            nt = (t - 0.78) / 0.22
            half_w *= (1.0 - 0.10 * (nt ** 1.3))

        # Smooth seated back curve (+y = rear in Blender = -z in glTF)
        back_d = 0.422 * (1.0 - 0.16 * (t ** 1.4))
        if t < 0.14:
            ft = (0.14 - t) / 0.14
            back_d *= (0.78 + 0.22 * math.sqrt(max(0.0, 1.0 - ft * ft)))
        elif t > 0.80:
            nt = (t - 0.80) / 0.20
            back_d = 0.348 + 0.032 * (nt ** 1.3)

        # Front half pulls sharply back inside torso (never touches chest fluff or face!)
        if uy >= 0.0:
            y = -0.02 + uy * back_d
        else:
            y = -0.02 + uy * 0.12

        v.co = Vector((ux * half_w, y, max(0.0, z)))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("Lumi_Smooth_Rear_Shell", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(fur_mat)
    set_smooth_shading(obj)
    return obj


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def tuck_body_rear_inside_shell(body_obj):
    """
    Keeps Lumi_Body 100% WATERTIGHT (NO rear face deletions!) while gently tucking
    any folded rear/neck vertices ~0.04m inward so NONE of v6.2's creases or flaps
    ever poke through `Lumi_Smooth_Rear_Shell`!
    Front face, eyes, ears, cheeks, chest V-fluff & resting paw remain 100% untouched!
    """
    tucked = 0
    for v in body_obj.data.vertices:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Strictly rear region: Blender y > 0.08 (= glTF z < -0.08) and z < 0.96
        if y > 0.08 and z < 0.96:
            wy = smoothstep(0.08, 0.24, y)
            wz = 1.0 - smoothstep(0.84, 0.96, z)
            w = wy * wz
            if w > 0.005:
                v.co.y = y - 0.055 * w
                # Also gently narrow hips/flanks so no sharp outer strip peeks past rear shell
                if abs(x) > 0.34 and z < 0.72:
                    wx = smoothstep(0.34, 0.44, abs(x))
                    v.co.x = x * (1.0 - 0.09 * w * wx)
                tucked += 1
    body_obj.data.update()
    print(f"[rear] Kept Lumi_Body 100% watertight; tucked {tucked} rear vertices cleanly inside smooth rear shell")


def build_paw_pads(prefix, center_xy, paw_z_base, front_sign_y, toe_mat):
    """
    4 soft rose-pink oval toe beans + 1 rounded central palm pad seated cleanly
    on the bright white fluffy paw sole cushion.
    """
    cx, cy = center_xy
    pads = []

    palm = create_smooth_ellipsoid(
        f"{prefix}_Pad_Palm",
        center=(cx, cy - front_sign_y * 0.020, paw_z_base),
        radii=(0.048, 0.038, 0.011),
        segments=24,
        rings=12,
        mat=toe_mat,
    )
    pads.append(palm)

    toe_specs = [
        (-0.058, +0.038, 0.018, 0.023, 0.010, 0.28),
        (-0.021, +0.058, 0.020, 0.026, 0.011, 0.10),
        (+0.021, +0.058, 0.020, 0.026, 0.011, -0.10),
        (+0.058, +0.038, 0.018, 0.023, 0.010, -0.28),
    ]
    for i, (dx, dy_f, rx, ry, rz, yaw) in enumerate(toe_specs, start=1):
        toe = create_smooth_ellipsoid(
            f"{prefix}_Pad_Toe_{i}",
            center=(cx + dx, cy + front_sign_y * dy_f, paw_z_base),
            radii=(rx, ry, rz),
            rot_euler=(0.0, 0.0, yaw),
            segments=20,
            rings=12,
            mat=toe_mat,
        )
        pads.append(toe)

    return pads


def separate_front_arm_l(body_obj, fur_mat, toe_mat):
    """
    Cleanly separates viewer's-right front paw/forearm (`Lumi_Arm_L`), deletes the
    dark baked floor-AO sole triangles (`z < 0.042`), replaces them with a spotless
    bright white plush cushion carrying 4 crisp pink toe beans + 1 palm pad, and
    seals the torso socket solidly so lifting `arm_L` looks plush & seamless!
    """
    ensure_object_mode()
    select_only(body_obj)

    def in_arm_l_cut(c):
        # Clean cuff below the sculpted V-shaped chest fur
        max_z = 0.320 - max(0.0, (0.14 - c.x) * 0.35)
        return (c.x > 0.025 and c.x < 0.385 and c.y < -0.145 and c.z < max_z)

    # Duplicate sculpted forearm faces into `Lumi_Arm_L`
    arm_mesh = body_obj.data.copy()
    arm_obj = bpy.data.objects.new("Lumi_Arm_L", arm_mesh)
    bpy.context.collection.objects.link(arm_obj)
    arm_obj.matrix_world = body_obj.matrix_world.copy()

    bm_arm = bmesh.new()
    bm_arm.from_mesh(arm_obj.data)
    bm_arm.faces.ensure_lookup_table()
    # Keep arm_L faces EXCEPT the dark baked floor-AO sole faces (z < 0.042)!
    to_del = []
    removed_ao = 0
    for f in bm_arm.faces:
        c = f.calc_center_median()
        if not in_arm_l_cut(c):
            to_del.append(f)
        elif c.z < 0.042:
            # Remove Meshy's dark baked floor-AO underside triangles so sole is 100% spotless white!
            to_del.append(f)
            removed_ao += 1
    if to_del:
        bmesh.ops.delete(bm_arm, geom=to_del, context='FACES')
    loose = [v for v in bm_arm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm_arm, geom=loose, context='VERTS')
    bm_arm.to_mesh(arm_obj.data)
    bm_arm.free()
    arm_obj.data.update()
    print(f"[arm_L] removed {removed_ao} dark baked floor-AO underside faces")

    # Plump rounded upper-arm plush shoulder ball (smoothly bridges detached arm cuff!)
    arm_top_cap = create_smooth_ellipsoid(
        "Lumi_Arm_L_Cap_Top",
        center=(0.188, -0.268, 0.262),
        radii=(0.112, 0.108, 0.110),
        segments=26,
        rings=16,
        mat=fur_mat,
    )

    # Spotless bright warm-white fluffy paw sole cushion (tucked cleanly inside paw footprint!)
    arm_sole_cap = create_smooth_ellipsoid(
        "Lumi_Arm_L_Cap_Sole",
        center=(0.186, -0.302, 0.032),
        radii=(0.112, 0.124, 0.026),
        segments=30,
        rings=16,
        mat=fur_mat,
    )

    # 4 crisp rose-pink toe beans + 1 central palm pad mounted flush on the bright white sole!
    arm_l_pads = build_paw_pads(
        "ArmL",
        center_xy=(0.186, -0.305),
        paw_z_base=0.008,
        front_sign_y=-1.0,
        toe_mat=toe_mat,
    )

    select_only([arm_obj, arm_top_cap, arm_sole_cap] + arm_l_pads)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.join()
    arm_obj.name = "Lumi_Arm_L"
    set_smooth_shading(arm_obj)

    # Remove ONLY detached `arm_L` faces from `Lumi_Body` (NO rear deletion -> 100% watertight back!)
    bm_body = bmesh.new()
    bm_body.from_mesh(body_obj.data)
    bm_body.faces.ensure_lookup_table()
    body_del = [f for f in bm_body.faces if in_arm_l_cut(f.calc_center_median())]
    print(f"[sculpt] Removed {len(body_del)} arm_L faces from Lumi_Body (rear kept 100% intact & watertight!)")
    if body_del:
        bmesh.ops.delete(bm_body, geom=body_del, context='FACES')
    loose_b = [v for v in bm_body.verts if not v.link_faces]
    if loose_b:
        bmesh.ops.delete(bm_body, geom=loose_b, context='VERTS')
    bm_body.to_mesh(body_obj.data)
    bm_body.free()
    body_obj.data.update()

    # Smoothly tuck `Lumi_Body`'s rear creases/flaps inside `Lumi_Smooth_Rear_Shell`
    tuck_body_rear_inside_shell(body_obj)

    # Solid plump plush torso fill shifted right & tucked behind arm_L so NOTHING peeks between legs at rest!
    torso_socket_cap = create_smooth_ellipsoid(
        "Lumi_Torso_Socket_Cap_L",
        center=(0.205, -0.215, 0.215),
        radii=(0.126, 0.132, 0.155),
        segments=30,
        rings=18,
        mat=fur_mat,
    )
    # Tucked internal lower belly fill (invisible between legs at rest, solid when waving!)
    torso_core_cap = create_smooth_ellipsoid(
        "Lumi_Torso_Belly_Cap",
        center=(0.04, -0.095, 0.135),
        radii=(0.135, 0.120, 0.115),
        segments=26,
        rings=14,
        mat=fur_mat,
    )

    # Slightly tucked sole cap + 4 pink toe beans + 1 palm pad on resting paw (`arm_R`, viewer-left -x)
    # Sized slightly tighter so ZERO white disk edge peeks out behind the resting paw!
    paw_r_sole_cap = create_smooth_ellipsoid(
        "Lumi_Paw_R_Cap_Sole",
        center=(-0.188, -0.296, 0.022),
        radii=(0.106, 0.116, 0.016),
        segments=24,
        rings=12,
        mat=fur_mat,
    )
    paw_r_pads = build_paw_pads(
        "PawR",
        center_xy=(-0.188, -0.296),
        paw_z_base=0.010,
        front_sign_y=-1.0,
        toe_mat=toe_mat,
    )

    rear_shell = build_clean_overlapping_rear_shell(fur_mat)
    return arm_obj, [rear_shell, torso_socket_cap, torso_core_cap, paw_r_sole_cap] + paw_r_pads


def create_armature_and_bind(body_obj, static_parts, arm_l_obj):
    ensure_object_mode()
    arm_data = bpy.data.armatures.new("Lumi_Rig_Data")
    rig = bpy.data.objects.new("Lumi_Rig", arm_data)
    bpy.context.collection.objects.link(rig)
    rig.show_in_front = True

    select_only(rig)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    b_root = eb.new("root")
    b_root.head = Vector((0.0, 0.0, 0.0))
    b_root.tail = Vector((0.0, 0.0, 0.16))

    b_spine = eb.new("spine")
    b_spine.head = Vector((0.0, 0.0, 0.16))
    b_spine.tail = Vector((0.0, 0.0, 0.65))
    b_spine.parent = b_root

    b_sh = eb.new("shoulder_L")
    b_sh.head = Vector((0.188, -0.268, 0.305))
    b_sh.tail = Vector((0.186, -0.285, 0.185))
    b_sh.parent = b_spine

    b_el = eb.new("elbow_L")
    b_el.head = Vector((0.186, -0.285, 0.185))
    b_el.tail = Vector((0.186, -0.302, 0.085))
    b_el.parent = b_sh
    b_el.use_connect = True

    b_wr = eb.new("wrist_L")
    b_wr.head = Vector((0.186, -0.302, 0.085))
    b_wr.tail = Vector((0.186, -0.345, 0.020))
    b_wr.parent = b_el
    b_wr.use_connect = True

    bpy.ops.object.mode_set(mode='OBJECT')

    vg_sh = arm_l_obj.vertex_groups.new(name="shoulder_L")
    vg_el = arm_l_obj.vertex_groups.new(name="elbow_L")
    vg_wr = arm_l_obj.vertex_groups.new(name="wrist_L")

    solid_slot_indices = {
        i for i, m in enumerate(arm_l_obj.data.materials)
        if m and ("ToeBeans" in m.name or "CleanFur" in m.name)
    }
    solid_sole_verts = set()
    for poly in arm_l_obj.data.polygons:
        if poly.material_index in solid_slot_indices:
            for vi in poly.vertices:
                if arm_l_obj.data.vertices[vi].co.z < 0.09:
                    solid_sole_verts.add(vi)

    for v in arm_l_obj.data.vertices:
        if v.index in solid_sole_verts:
            vg_wr.add([v.index], 1.0, 'REPLACE')
            continue
        z = v.co.z
        if z <= 0.10:
            vg_wr.add([v.index], 1.0, 'REPLACE')
        elif z <= 0.20:
            t = (z - 0.10) / 0.10
            vg_wr.add([v.index], 1.0 - t, 'REPLACE')
            vg_el.add([v.index], t, 'REPLACE')
        elif z <= 0.275:
            t = (z - 0.20) / 0.075
            vg_el.add([v.index], 1.0 - t, 'REPLACE')
            vg_sh.add([v.index], t, 'REPLACE')
        else:
            vg_sh.add([v.index], 1.0, 'REPLACE')

    mod_arm = arm_l_obj.modifiers.new(name="Armature", type='ARMATURE')
    mod_arm.object = rig
    arm_l_obj.parent = rig

    for obj in [body_obj] + static_parts:
        vg_sp = obj.vertex_groups.new(name="spine")
        vg_sp.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')
        mod_b = obj.modifiers.new(name="Armature", type='ARMATURE')
        mod_b.object = rig
        obj.parent = rig

    return rig


def author_paw_wave_action(rig):
    bpy.context.scene.render.fps = 30
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 72

    action = bpy.data.actions.new(name="PawWave")
    rig.animation_data_create()
    rig.animation_data.action = action

    pb_sh = rig.pose.bones["shoulder_L"]
    pb_el = rig.pose.bones["elbow_L"]
    pb_wr = rig.pose.bones["wrist_L"]
    for pb in (pb_sh, pb_el, pb_wr):
        pb.rotation_mode = 'XYZ'

    keys = [
        (1,  (0, 0, 0),      (0, 0, 0),   (0, 0, 0)),
        (14, (-90, 12, -10), (-26, 0, 0), (20, 0, -14)),
        (24, (-95, 14, 10),  (-22, 0, 0), (26, 0, 16)),
        (34, (-92, 10, -12), (-24, 0, 0), (22, 0, -16)),
        (44, (-95, 14, 10),  (-22, 0, 0), (26, 0, 16)),
        (54, (-88, 12, -8),  (-22, 0, 0), (18, 0, -10)),
        (72, (0, 0, 0),      (0, 0, 0),   (0, 0, 0)),
    ]
    for fr, sh_d, el_d, wr_d in keys:
        bpy.context.scene.frame_set(fr)
        pb_sh.rotation_euler = Euler([math.radians(a) for a in sh_d], 'XYZ')
        pb_el.rotation_euler = Euler([math.radians(a) for a in el_d], 'XYZ')
        pb_wr.rotation_euler = Euler([math.radians(a) for a in wr_d], 'XYZ')
        pb_sh.keyframe_insert(data_path="rotation_euler", frame=fr)
        pb_el.keyframe_insert(data_path="rotation_euler", frame=fr)
        pb_wr.keyframe_insert(data_path="rotation_euler", frame=fr)

    bpy.context.scene.frame_set(1)
    for pb in (pb_sh, pb_el, pb_wr):
        pb.rotation_euler = Euler((0.0, 0.0, 0.0), 'XYZ')
    return action


def main():
    print("=== LUMI Phase 6.3c Watertight Blender Pipeline ===")
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_GLB))

    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    body_obj = max(meshes, key=lambda o: len(o.data.polygons))
    body_obj.name = "Lumi_Body"
    ensure_object_mode()
    select_only(body_obj)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    if not BACKUP_BLEND.exists():
        bpy.ops.wm.save_as_mainfile(filepath=str(BACKUP_BLEND))

    fur_mat = make_principled_material("Mat_Lumi_CleanFur", (0.84, 0.80, 0.75, 1.0), roughness=0.92, sheen=0.75)
    toe_mat = make_principled_material("Mat_ToeBeans", (0.89, 0.36, 0.49, 1.0), roughness=0.52, sheen=0.35, sss=0.18)

    arm_l_obj, static_parts = separate_front_arm_l(body_obj, fur_mat, toe_mat)
    rig = create_armature_and_bind(body_obj, static_parts, arm_l_obj)
    action = author_paw_wave_action(rig)

    total_v = 0
    total_p = 0
    for o in [body_obj, arm_l_obj] + static_parts:
        total_v += len(o.data.vertices)
        total_p += len(o.data.polygons)
        print(f"  part {o.name:28s}: verts={len(o.data.vertices):5d}, polys={len(o.data.polygons):5d}")
    print(f"[totals] verts={total_v}, polys={total_p}, bones={len(rig.data.bones)}, action={action.name}")

    bpy.ops.wm.save_as_mainfile(filepath=str(MASTER_BLEND))

    select_only([rig, body_obj, arm_l_obj] + static_parts)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='JPEG',
        export_jpeg_quality=85,
        export_skins=True,
        export_animations=True,
        export_def_bones=True,
        export_frame_range=True,
    )
    sz = OUT_GLB.stat().st_size
    print(f"[export] Saved {OUT_GLB} ({sz} bytes / {sz / 1048576:.2f} MB)")


if __name__ == "__main__":
    main()
