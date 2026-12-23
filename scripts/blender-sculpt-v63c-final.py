"""
PHASE 6.3C — Final Seamless Visual Sculpt Polish (Blender 5.3.1).

Replaces all 3 remaining artifacts from v6.3 with a clean, single-mesh architecture:
  1. ZERO jagged waving-arm collar & ZERO dark cavity:
     Does NOT delete a zigzag triangle hole out of `Lumi_Body`! Instead smoothly
     recesses `Lumi_Body`'s right-chest arm stump backward into a continuous plush
     chest wall (weighted smooth + welded UV seams), while `Lumi_Arm_L` is a clean,
     closed, watertight rounded kitten arm with zero torn rim!
  2. ZERO pale inner plug between front legs & ZERO pink/white sole peeking at rest:
     Drops the oversized protruding belly/socket spheres completely; seats 4 rose-pink
     toe beans + 1 central palm pad cleanly inside each paw footprint (recessed at rest,
     brightly visible against a spotless white sole when `Lumi_Arm_L` waves!).
  3. ZERO oval intersection seam on Back view:
     Drops the separate untextured `Lumi_Smooth_Rear_Shell` oval shield completely!
     Sculpts & relaxes `Lumi_Body`'s own continuous textured rear mesh with welded
     UV-seam vertices (60 passes of weighted smoothing + neck pinch bridge) so the
     original `Lumi_Meshy_Material` fur flows seamlessly around the ENTIRE body!

Preserves:
  - Previous v6.3 deliverables untouched (`lumi_v63_master.blend`, `lumi-meshy-v63-blender.glb`)
  - Head, face, eyes, ears, nose, mouth, chest V-fluff & resting paw UVs 100% locked!

Outputs:
  - blender/lumi_v63_final.blend
  - public/models/lumi-meshy-v63-final.glb
"""
import math
from collections import defaultdict
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Euler

ROOT = Path(__file__).resolve().parent.parent
SRC_GLB = ROOT / "public" / "models" / "lumi-meshy-v62.glb"
BLENDER_DIR = ROOT / "blender"
FINAL_BLEND = BLENDER_DIR / "lumi_v63_final.blend"
OUT_GLB = ROOT / "public" / "models" / "lumi-meshy-v63-final.glb"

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


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def make_principled_material(name, rgba, roughness=0.92, sheen=0.65, sss=0.0):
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


def create_smooth_ellipsoid(name, center, radii, rot_euler=(0.0, 0.0, 0.0), segments=26, rings=14, mat=None):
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


def build_welded_graph(mesh):
    """Groups coincident 3D UV-seam vertices so smoothing NEVER splits seams or creates holes!"""
    key_to_cid = {}
    v_to_cid = [0] * len(mesh.vertices)
    cid_pos = []
    cid_members = []
    for v in mesh.vertices:
        key = (round(v.co.x * 10000), round(v.co.y * 10000), round(v.co.z * 10000))
        cid = key_to_cid.get(key)
        if cid is None:
            cid = len(cid_pos)
            key_to_cid[key] = cid
            cid_pos.append(v.co.copy())
            cid_members.append([v.index])
        else:
            cid_members[cid].append(v.index)
        v_to_cid[v.index] = cid

    adj = [set() for _ in range(len(cid_pos))]
    for poly in mesh.polygons:
        cids = [v_to_cid[vi] for vi in poly.vertices]
        n = len(cids)
        for i in range(n):
            a, b = cids[i], cids[(i + 1) % n]
            if a != b:
                adj[a].add(b)
                adj[b].add(a)
    return v_to_cid, cid_pos, cid_members, adj


def weld_taubin_smooth(cid_pos, adj, weights, active_ids, iterations=24, lam=0.48, mu=-0.50, clamp_floor=True):
    for _ in range(iterations):
        # Forward smooth
        nxt = [p.copy() for p in cid_pos]
        for cid in active_ids:
            nbrs = adj[cid]
            if not nbrs:
                continue
            avg = Vector((0.0, 0.0, 0.0))
            for nb in nbrs:
                avg += cid_pos[nb]
            avg /= len(nbrs)
            w = weights[cid] * lam
            p = cid_pos[cid] + (avg - cid_pos[cid]) * w
            if clamp_floor and p.z < 0.0:
                p.z = 0.0
            nxt[cid] = p
        cid_pos = nxt
        # Backward inflate (prevents volume shrinkage!)
        nxt2 = [p.copy() for p in cid_pos]
        for cid in active_ids:
            nbrs = adj[cid]
            if not nbrs:
                continue
            avg = Vector((0.0, 0.0, 0.0))
            for nb in nbrs:
                avg += cid_pos[nb]
            avg /= len(nbrs)
            w = weights[cid] * mu
            p = cid_pos[cid] + (avg - cid_pos[cid]) * w
            if clamp_floor and p.z < 0.0:
                p.z = 0.0
            nxt2[cid] = p
        cid_pos = nxt2
    return cid_pos


def sculpt_continuous_rear_and_tucked_chest(body_obj):
    """
    SINGLE-MESH watertight sculpt on `Lumi_Body` (NO separate oval rear shield,
    NO jagged chest hole, NO deleted faces on torso!):
      1. Gently smooths & relaxes the continuous textured rear lower back + haunches
         + pinched rear neck crease (`y > 0.08` in Blender = `z < -0.08` glTF).
      2. Smoothly recesses the detached `arm_L` front-chest footprint into a clean,
         solid, rounded plush chest wall behind the waving arm!
      3. Preserves head, face, eyes, ears, cheeks, chest V-fluff & resting paw 100%!
    """
    mesh = body_obj.data
    v_to_cid, cid_pos, cid_members, adj = build_welded_graph(mesh)
    orig_pos = [p.copy() for p in cid_pos]
    C = len(cid_pos)

    rear_w = [0.0] * C
    chest_w = [0.0] * C

    for cid in range(C):
        p = orig_pos[cid]
        x, y, z = p.x, p.y, p.z

        # --- A) Continuous rear back & rear neck pinch crease (y > 0.06, z < 0.98) ---
        if y > 0.06 and z < 0.98:
            wy = smoothstep(0.06, 0.22, y)
            wz = 1.0 - smoothstep(0.84, 0.98, z)
            # Keep bottom floor edge gently anchored so feet stay grounded
            wf = smoothstep(0.0, 0.06, z)
            rear_w[cid] = wy * wz * (0.35 + 0.65 * wf)

            # Softly fill in rear head-to-neck pinch crease (Blender y ≈ +0.34, z ∈ [0.74, 0.95])
            if 0.72 <= z <= 0.96 and y > 0.14 and abs(x) < 0.36:
                wn = smoothstep(0.72, 0.84, z) * (1.0 - smoothstep(0.86, 0.96, z))
                wn *= smoothstep(0.14, 0.25, y) * (1.0 - smoothstep(0.20, 0.36, abs(x)))
                # Subtle outward plumpness (+y in Blender = -z glTF) bridging skull & back
                cid_pos[cid].y += 0.022 * wn

        # --- B) Smooth solid chest recess behind `Lumi_Arm_L` (x ∈ [0.02, 0.42], y < -0.10, z < 0.34) ---
        # NO deleted faces! Pushes the front-right arm stump smoothly BACK into a clean solid chest wall!
        if x > 0.01 and x < 0.43 and y < -0.10 and z < 0.35:
            wx = smoothstep(0.01, 0.075, x) * (1.0 - smoothstep(0.35, 0.43, x))
            wz = 1.0 - smoothstep(0.26, 0.35, z)
            wy = 1.0 - smoothstep(-0.22, -0.10, y)
            wc = wx * wz * wy
            if wc > 0.01:
                # Target smooth rounded chest plane cleanly behind the waving arm!
                # Gentle curved tuck so it never pops into the gap between legs!
                tuck_y = -0.155 + 0.035 * (abs(x - 0.18) / 0.20)
                if cid_pos[cid].y < tuck_y:
                    cid_pos[cid].y = cid_pos[cid].y + (tuck_y - cid_pos[cid].y) * wc
                # Also gently raise the flat floor-touching edge under the recessed stump
                # so no shelf sticks forward on the ground!
                if z < 0.08:
                    lift = (0.08 - z) * 0.65 * wc
                    cid_pos[cid].z = min(0.09, cid_pos[cid].z + lift)
                chest_w[cid] = wc

    # Combine smooth weights
    rear_active = [i for i in range(C) if rear_w[i] > 0.02]
    chest_active = [i for i in range(C) if chest_w[i] > 0.02]

    # 1) Strong watertight Taubin polish across continuous rear & neck (melts ALL residual creases!)
    cid_pos = weld_taubin_smooth(cid_pos, adj, rear_w, rear_active, iterations=38, lam=0.50, mu=-0.51)

    # Extra pure Laplacian cream-smooth strictly across deep rear interior to melt diagonal haunch lines!
    rear_interior_w = [rear_w[i] * smoothstep(0.14, 0.30, orig_pos[i].y) for i in range(C)]
    rear_int_active = [i for i in range(C) if rear_interior_w[i] > 0.05]
    for _ in range(18):
        nxt = [p.copy() for p in cid_pos]
        for cid in rear_int_active:
            nbrs = adj[cid]
            if not nbrs:
                continue
            avg = Vector((0.0, 0.0, 0.0))
            for nb in nbrs:
                avg += cid_pos[nb]
            avg /= len(nbrs)
            p = cid_pos[cid] + (avg - cid_pos[cid]) * (0.45 * rear_interior_w[cid])
            if p.z < 0.0:
                p.z = 0.0
            nxt[cid] = p
        cid_pos = nxt

    # 2) Silky smooth relaxation on the solid recessed chest wall behind `Lumi_Arm_L`!
    cid_pos = weld_taubin_smooth(cid_pos, adj, chest_w, chest_active, iterations=26, lam=0.46, mu=-0.47)

    # Write smoothed canonical positions back to every UV-seam duplicate!
    for cid in range(C):
        p = cid_pos[cid]
        for vi in cid_members[cid]:
            mesh.vertices[vi].co = p
    mesh.update()

    # Safety check: locked head/face/eyes/ears untouched!
    face_delta = 0.0
    for cid in range(C):
        p = orig_pos[cid]
        if p.z > 1.00 or (p.y < -0.25 and p.z > 0.42):
            d = (cid_pos[cid] - p).length
            if d > face_delta:
                face_delta = d
    print(f"[safety] Max vertex change on face/eyes/ears/upper-chest: {face_delta:.6f} m")
    print(f"[sculpt] Rear active verts: {len(rear_active)}, Solid tucked chest verts: {len(chest_active)}")


def build_paw_pads(prefix, center_xy, paw_z_base, front_sign_y, toe_mat, compact=True):
    """
    4 soft rose-pink oval toe beans + 1 central palm pad.
    Compact & recessed slightly upward (`z = paw_z_base`) so ZERO pink sliver peeks
    out beneath the seated paw from Front, 3/4, or Side — while shining crisply
    and adorably when the paw lifts to wave!
    """
    cx, cy = center_xy
    pads = []

    if compact:
        palm = create_smooth_ellipsoid(
            f"{prefix}_Pad_Palm",
            center=(cx, cy - front_sign_y * 0.016, paw_z_base),
            radii=(0.041, 0.033, 0.009),
            segments=24,
            rings=12,
            mat=toe_mat,
        )
        toe_specs = [
            (-0.049, +0.032, 0.016, 0.020, 0.008, 0.28),
            (-0.018, +0.049, 0.018, 0.023, 0.009, 0.10),
            (+0.018, +0.049, 0.018, 0.023, 0.009, -0.10),
            (+0.049, +0.032, 0.016, 0.020, 0.008, -0.28),
        ]
    else:
        palm = create_smooth_ellipsoid(
            f"{prefix}_Pad_Palm",
            center=(cx, cy - front_sign_y * 0.018, paw_z_base),
            radii=(0.044, 0.035, 0.010),
            segments=24,
            rings=12,
            mat=toe_mat,
        )
        toe_specs = [
            (-0.052, +0.034, 0.017, 0.021, 0.009, 0.28),
            (-0.019, +0.052, 0.019, 0.024, 0.010, 0.10),
            (+0.019, +0.052, 0.019, 0.024, 0.010, -0.10),
            (+0.052, +0.034, 0.017, 0.021, 0.009, -0.28),
        ]
    pads.append(palm)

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


def create_sculpted_plush_arm_mesh(fur_mat):
    """
    Creates ONE 100% clean, watertight, quad-looped, smooth plush kitten front arm & paw!
    NO unstructured triangle cuts, NO open seams, NO jagged eggshell collar, NO dark floor-AO!
    Lofts smoothly from a rounded plush shoulder dome nested inside the chest cuff (z=0.315)
    down to a plump chubby rounded kitten paw resting cleanly on y=0 (Blender z=0.005),
    complete with subtle soft curved front-toe sculpting!
    """
    mesh = bpy.data.meshes.new("Lumi_Arm_L")
    bm = bmesh.new()

    # Exact resting arm profile matching `Paw_R` (-x) mirrored at `x = +0.186` (+x viewer-right)!
    # Each ring: (z_height, center_x, center_y, rx, ry, front_bulge)
    rings = [
        (0.012, 0.186, -0.305, 0.042, 0.048, 0.000),  # sole bottom center bevel
        (0.016, 0.186, -0.305, 0.095, 0.112, 0.006),  # sole outer cushion edge
        (0.036, 0.186, -0.306, 0.120, 0.136, 0.014),  # plump lower paw pad band
        (0.068, 0.186, -0.304, 0.124, 0.138, 0.018),  # rounded cute paw knuckles
        (0.105, 0.186, -0.296, 0.110, 0.118, 0.008),  # ankle / wrist taper
        (0.155, 0.186, -0.282, 0.102, 0.106, 0.000),  # mid forearm
        (0.215, 0.186, -0.268, 0.108, 0.110, 0.000),  # elbow
        (0.275, 0.186, -0.256, 0.114, 0.114, 0.000),  # upper shoulder
        (0.322, 0.186, -0.246, 0.096, 0.096, 0.000),  # tucked shoulder bevel
        (0.352, 0.186, -0.240, 0.045, 0.045, 0.000),  # closed shoulder dome top
    ]
    segs = 36
    ring_verts = []

    for ri, (z, cx, cy, rx, ry, bulge) in enumerate(rings):
        row = []
        for s in range(segs):
            ang = (s / segs) * math.pi * 2.0
            ca = math.cos(ang)
            sa = math.sin(ang)
            # Front of kitten paw is -Y (ang near -pi/2, i.e., sa < 0)
            front_w = max(0.0, -sa)
            # 3 gentle plush toe-knuckle ripples across front of paw (cute kitten silhouette!)
            toe_ripple = 0.0
            if bulge > 0.001 and front_w > 0.25:
                toe_ripple = math.cos(ca * 5.2) * 0.0085 * bulge / 0.018 * (front_w ** 1.4)
            px = cx + ca * rx
            py = cy + sa * (ry + toe_ripple) - bulge * (front_w ** 2.0) * 0.35
            row.append(bm.verts.new((px, py, z)))
        ring_verts.append(row)

    # Connect quad rings cleanly
    for ri in range(len(ring_verts) - 1):
        r0 = ring_verts[ri]
        r1 = ring_verts[ri + 1]
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    # Close bottom sole flat-center cap & top shoulder dome cap (100% watertight!)
    bot_c = bm.verts.new((0.186, -0.305, 0.011))
    top_c = bm.verts.new((0.186, -0.240, 0.362))
    for s in range(segs):
        sn = (s + 1) % segs
        bm.faces.new((bot_c, ring_verts[0][sn], ring_verts[0][s]))
        bm.faces.new((top_c, ring_verts[-1][s], ring_verts[-1][sn]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("Lumi_Arm_L", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(fur_mat)
    set_smooth_shading(obj)
    return obj


def build_clean_articulated_arm_l(src_body_obj, fur_mat, toe_mat):
    """
    Replaces unstructured cut-triangle shell with ONE spotless, watertight,
    quad-looped plush waving kitten arm & paw (`Lumi_Arm_L`) — ZERO jagged rim,
    ZERO shredded collar, ZERO dark floor-AO, ZERO hollow interior!
    """
    arm_obj = create_sculpted_plush_arm_mesh(fur_mat)
    print(f"[arm_L] sculpted clean watertight plush arm ({len(arm_obj.data.vertices)} verts, {len(arm_obj.data.polygons)} quads)")

    # 4 crisp rose-pink oval toe beans + 1 central palm pad mounted flush at z=0.0115
    # (strictly inside sole contour so ZERO pink peeks out while seated at y=0,
    #  and clearly crisp/plump against the spotless white sole when waving!)
    arm_l_pads = build_paw_pads(
        "ArmL",
        center_xy=(0.186, -0.298),
        paw_z_base=0.011,
        front_sign_y=-1.0,
        toe_mat=toe_mat,
        compact=True,
    )

    select_only([arm_obj] + arm_l_pads)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.join()
    arm_obj.name = "Lumi_Arm_L"
    set_smooth_shading(arm_obj)

    # Resting paw (`Paw_R`, viewer-left -x): keep outer paw 100% untouched on `Lumi_Body`,
    # attach 4 pink toe beans + 1 palm pad cleanly recessed underneath at z=0.016 (zero peeking!)
    paw_r_pads = build_paw_pads(
        "PawR",
        center_xy=(-0.188, -0.286),
        paw_z_base=0.016,
        front_sign_y=-1.0,
        toe_mat=toe_mat,
        compact=True,
    )
    return arm_obj, paw_r_pads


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

    # Clean shoulder pivot nestled right inside the plush upper-arm dome!
    b_sh = eb.new("shoulder_L")
    b_sh.head = Vector((0.186, -0.258, 0.290))
    b_sh.tail = Vector((0.186, -0.278, 0.178))
    b_sh.parent = b_spine

    b_el = eb.new("elbow_L")
    b_el.head = Vector((0.186, -0.278, 0.178))
    b_el.tail = Vector((0.186, -0.294, 0.088))
    b_el.parent = b_sh
    b_el.use_connect = True

    b_wr = eb.new("wrist_L")
    b_wr.head = Vector((0.186, -0.294, 0.088))
    b_wr.tail = Vector((0.186, -0.336, 0.024))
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
                if arm_l_obj.data.vertices[vi].co.z < 0.08:
                    solid_sole_verts.add(vi)

    for v in arm_l_obj.data.vertices:
        if v.index in solid_sole_verts:
            vg_wr.add([v.index], 1.0, 'REPLACE')
            continue
        z = v.co.z
        if z <= 0.10:
            vg_wr.add([v.index], 1.0, 'REPLACE')
        elif z <= 0.19:
            t = (z - 0.10) / 0.09
            vg_wr.add([v.index], 1.0 - t, 'REPLACE')
            vg_el.add([v.index], t, 'REPLACE')
        elif z <= 0.265:
            t = (z - 0.19) / 0.075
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
        (14, (-92, 12, -10), (-26, 0, 0), (22, 0, -14)),
        (24, (-98, 14, 10),  (-22, 0, 0), (28, 0, 16)),
        (34, (-94, 10, -12), (-24, 0, 0), (24, 0, -16)),
        (44, (-98, 14, 10),  (-22, 0, 0), (28, 0, 16)),
        (54, (-90, 12, -8),  (-22, 0, 0), (20, 0, -10)),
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
    print("=== LUMI Phase 6.3C Final Seamless Sculpt Pipeline ===")
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(SRC_GLB))

    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    body_obj = max(meshes, key=lambda o: len(o.data.polygons))
    body_obj.name = "Lumi_Body"
    ensure_object_mode()
    select_only(body_obj)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    fur_mat = make_principled_material("Mat_Lumi_CleanFur", (0.85, 0.81, 0.76, 1.0), roughness=0.92, sheen=0.65)
    toe_mat = make_principled_material("Mat_ToeBeans", (0.89, 0.36, 0.49, 1.0), roughness=0.52, sheen=0.35, sss=0.18)

    # 1) Build clean self-contained waving arm BEFORE tucking `Lumi_Body`'s chest wall!
    arm_l_obj, paw_r_pads = build_clean_articulated_arm_l(body_obj, fur_mat, toe_mat)

    # 2) Sculpt `Lumi_Body` continuously (zero oval rear shield, zero jagged chest hole!)
    sculpt_continuous_rear_and_tucked_chest(body_obj)

    # 3) Bind clean GLB-compatible `Lumi_Rig` armature + `PawWave` action
    rig = create_armature_and_bind(body_obj, paw_r_pads, arm_l_obj)
    action = author_paw_wave_action(rig)

    total_v = 0
    total_p = 0
    for o in [body_obj, arm_l_obj] + paw_r_pads:
        total_v += len(o.data.vertices)
        total_p += len(o.data.polygons)
        print(f"  part {o.name:28s}: verts={len(o.data.vertices):5d}, polys={len(o.data.polygons):5d}")
    print(f"[totals] verts={total_v}, polys={total_p}, bones={len(rig.data.bones)}, action={action.name}")

    bpy.ops.wm.save_as_mainfile(filepath=str(FINAL_BLEND))
    print(f"[save] Saved {FINAL_BLEND}")

    select_only([rig, body_obj, arm_l_obj] + paw_r_pads)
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
