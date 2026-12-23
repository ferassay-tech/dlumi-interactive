import bpy
import bmesh
from mathutils import Vector
from collections import deque

print("=" * 72)
print("PHASE 6.3E: READ-ONLY TOPOLOGY INSPECTION OF blender/lumi_v63d.blend")
print("=" * 72)

print("\n--- SCENE OBJECTS ---")
for obj in bpy.data.objects:
    info = f"  {obj.name} ({obj.type})"
    if obj.type == 'MESH':
        info += f" | verts={len(obj.data.vertices)} polys={len(obj.data.polygons)} mats={[m.name if m else None for m in obj.data.materials]}"
        info += f" | vgroups={[vg.name for vg in obj.vertex_groups]}"
        info += f" | parent={obj.parent.name if obj.parent else None}"
    elif obj.type == 'ARMATURE':
        info += f" | bones={[b.name for b in obj.data.bones]}"
    print(info)

print("\n--- ACTIONS ---")
for act in bpy.data.actions:
    print(f"  {act.name} | frame_range={tuple(round(x, 2) for x in act.frame_range)}")

body = bpy.data.objects.get("Lumi_Body")
arm = bpy.data.objects.get("Lumi_Arm_L")
rig = bpy.data.objects.get("Lumi_Rig")

if body is None:
    print("ERROR: Lumi_Body not found!")
    raise SystemExit(1)

# Helper: connected components of a bmesh
bm = bmesh.new()
bm.from_mesh(body.data)
bm.verts.ensure_lookup_table()
bm.edges.ensure_lookup_table()
bm.faces.ensure_lookup_table()

visited = set()
components = []
for v in bm.verts:
    if v.index in visited:
        continue
    q = deque([v])
    visited.add(v.index)
    comp = []
    while q:
        cur = q.popleft()
        comp.append(cur.index)
        for e in cur.link_edges:
            ov = e.other_vert(cur)
            if ov.index not in visited:
                visited.add(ov.index)
                q.append(ov)
    components.append(comp)

components.sort(key=len, reverse=True)
print(f"\n--- Lumi_Body FULL TOPOLOGY ---")
print(f"  Total verts={len(bm.verts)} edges={len(bm.edges)} faces={len(bm.faces)}")
open_edges = [e for e in bm.edges if len(e.link_faces) == 1]
non_manifold_edges = [e for e in bm.edges if len(e.link_faces) > 2]
print(f"  Open edges={len(open_edges)} | Non-manifold edges={len(non_manifold_edges)}")
print(f"  Connected components count={len(components)}")
for i, c in enumerate(components[:15]):
    xs = [bm.verts[vi].co.x for vi in c]
    ys = [bm.verts[vi].co.y for vi in c]
    zs = [bm.verts[vi].co.z for vi in c]
    print(
        f"    Comp {i}: verts={len(c):5d} | "
        f"x=[{min(xs):+.3f},{max(xs):+.3f}] "
        f"y=[{min(ys):+.3f},{max(ys):+.3f}] "
        f"z=[{min(zs):+.3f},{max(zs):+.3f}]"
    )

# Exact 256 target verts
target_256 = [
    v.index for v in bm.verts
    if v.co.x > 0.025 and v.co.y < -0.14 and v.co.z < 0.16
]
target_set = set(target_256)
print(f"\n--- EXACT TARGET VERTEX FILTER (x>0.025, y<-0.14, z<0.16) ---")
print(f"  Count = {len(target_256)}")
if target_256:
    xs = [bm.verts[i].co.x for i in target_256]
    ys = [bm.verts[i].co.y for i in target_256]
    zs = [bm.verts[i].co.z for i in target_256]
    print(
        f"  BBox: x=[{min(xs):+.4f},{max(xs):+.4f}] "
        f"y=[{min(ys):+.4f},{max(ys):+.4f}] "
        f"z=[{min(zs):+.4f},{max(zs):+.4f}]"
    )

# Check which full connected components these 256 verts belong to
vert_to_comp = {}
for ci, c in enumerate(components):
    for vi in c:
        vert_to_comp[vi] = ci

comp_hits = {}
for vi in target_256:
    ci = vert_to_comp[vi]
    comp_hits[ci] = comp_hits.get(ci, 0) + 1
print(f"  Component membership of target verts: {comp_hits}")

# Sub-components strictly inside target_256
sub_vis = set()
sub_comps = []
for vi in target_256:
    if vi in sub_vis:
        continue
    q = deque([bm.verts[vi]])
    sub_vis.add(vi)
    sc = []
    while q:
        cur = q.popleft()
        sc.append(cur.index)
        for e in cur.link_edges:
            ov = e.other_vert(cur)
            if ov.index in target_set and ov.index not in sub_vis:
                sub_vis.add(ov.index)
                q.append(ov)
    sub_comps.append(sc)
sub_comps.sort(key=len, reverse=True)
print(f"  Sub-components inside target filter: {len(sub_comps)}")
for i, sc in enumerate(sub_comps):
    xs = [bm.verts[vi].co.x for vi in sc]
    ys = [bm.verts[vi].co.y for vi in sc]
    zs = [bm.verts[vi].co.z for vi in sc]
    print(
        f"    SubComp {i}: verts={len(sc):4d} | "
        f"x=[{min(xs):+.4f},{max(xs):+.4f}] "
        f"y=[{min(ys):+.4f},{max(ys):+.4f}] "
        f"z=[{min(zs):+.4f},{max(zs):+.4f}]"
    )

# Faces strictly inside vs crossing boundary
inside_faces = [f for f in bm.faces if all(v.index in target_set for v in f.verts)]
bridge_faces = [
    f for f in bm.faces
    if any(v.index in target_set for v in f.verts) and not all(v.index in target_set for v in f.verts)
]
bridge_edges = [
    e for e in bm.edges
    if (e.verts[0].index in target_set) != (e.verts[1].index in target_set)
]
print(f"  Strictly inside faces: {len(inside_faces)}")
print(f"  Bridge faces crossing target boundary: {len(bridge_faces)}")
print(f"  Bridge edges crossing target boundary: {len(bridge_edges)}")

# Check vertex groups & material indices on target faces
vg_names = [vg.name for vg in body.vertex_groups]
vg_counts = {}
for vi in target_256:
    v_obj = body.data.vertices[vi]
    for g in v_obj.groups:
        key = (vg_names[g.group], round(g.weight, 2))
        vg_counts[key] = vg_counts.get(key, 0) + 1
print(f"  Vertex group weights on target verts: {vg_counts}")

mat_counts = {}
for f in inside_faces + bridge_faces:
    mat_counts[f.material_index] = mat_counts.get(f.material_index, 0) + 1
print(f"  Material indices on inside+bridge faces: {mat_counts}")

# Analyze neighbor vertices just across the bridge edges
outside_neighbors = sorted({
    (e.verts[1].index if e.verts[0].index in target_set else e.verts[0].index)
    for e in bridge_edges
})
print(f"  Unique outside boundary verts directly connected to target: {len(outside_neighbors)}")
if outside_neighbors:
    # Categorize by where they go (y >= -0.14 = deeper back, z >= 0.16 = upward into shoulder/chest, x <= 0.025 = toward center/chest/other leg)
    go_back = [i for i in outside_neighbors if bm.verts[i].co.y >= -0.14]
    go_up = [i for i in outside_neighbors if bm.verts[i].co.z >= 0.16]
    go_center = [i for i in outside_neighbors if bm.verts[i].co.x <= 0.025]
    print(f"    Boundary neighbors crossing y>=-0.14 (back/belly/thigh): {len(go_back)}")
    print(f"    Boundary neighbors crossing z>=+0.16 (up/chest/armpit):  {len(go_up)}")
    print(f"    Boundary neighbors crossing x<=+0.025 (center/chest):    {len(go_center)}")
    # Print cross-section Z and Y ranges of those boundary neighbors
    print("    Sample boundary loop coords (first 20 sorted by angle/z):")
    for i in sorted(outside_neighbors, key=lambda idx: (round(bm.verts[idx].co.z, 2), round(bm.verts[idx].co.y, 2)))[:25]:
        c = bm.verts[i].co
        print(f"      v{i:5d}: x={c.x:+.4f} y={c.y:+.4f} z={c.z:+.4f}")

# Check UV island distribution on inside_faces
uv_layer = bm.loops.layers.uv.active
if uv_layer:
    us, vs = [], []
    for f in inside_faces:
        for l in f.loops:
            u, v = l[uv_layer].uv
            us.append(u); vs.append(v)
    if us:
        print(f"  Inside-face UV bounds: u=[{min(us):.3f},{max(us):.3f}] v=[{min(vs):.3f},{max(vs):.3f}]")

# Check broader stump / front-left lower-body region (x>0.025, z<0.34, y<-0.02)
print("\n--- CROSS-SECTION SLICE ANALYSIS OF FRONT-LEFT LOWER TORSO (x>0.025, y<-0.02, z<0.34) ---")
for z_lo, z_hi in [(0.00, 0.04), (0.04, 0.08), (0.08, 0.12), (0.12, 0.16), (0.16, 0.20), (0.20, 0.26), (0.26, 0.34)]:
    sl = [v.co for v in bm.verts if v.co.x > 0.025 and v.co.y < -0.02 and z_lo <= v.co.z < z_hi]
    if sl:
        print(
            f"  z=[{z_lo:.2f},{z_hi:.2f}): n={len(sl):4d} | "
            f"x=[{min(p.x for p in sl):+.3f},{max(p.x for p in sl):+.3f}] "
            f"y=[{min(p.y for p in sl):+.3f},{max(p.y for p in sl):+.3f}]"
        )
    else:
        print(f"  z=[{z_lo:.2f},{z_hi:.2f}): n=   0")

# Check Y-slices of the x>0.025, z<0.16 region to see where leg column merges into belly/hind haunch
print("\n--- Y-SLICE PROFILE (x>0.025, z<0.16) FROM FRONT (-y) TO REAR (+y) ---")
for y_lo, y_hi in [(-0.40, -0.26), (-0.26, -0.22), (-0.22, -0.18), (-0.18, -0.14), (-0.14, -0.10), (-0.10, -0.06), (-0.06, -0.02), (-0.02, 0.06), (0.06, 0.20)]:
    sl = [v.co for v in bm.verts if v.co.x > 0.025 and v.co.z < 0.16 and y_lo <= v.co.y < y_hi]
    if sl:
        print(
            f"  y=[{y_lo:+.2f},{y_hi:+.2f}): n={len(sl):4d} | "
            f"x=[{min(p.x for p in sl):+.3f},{max(p.x for p in sl):+.3f}] "
            f"z=[{min(p.z for p in sl):+.3f},{max(p.z for p in sl):+.3f}]"
        )
    else:
        print(f"  y=[{y_lo:+.2f},{y_hi:+.2f}): n=   0")

# Check the mirroring front-RIGHT resting leg (x<-0.025, y<-0.14, z<0.16) for comparison
paw_r = [v.co for v in bm.verts if v.co.x < -0.025 and v.co.y < -0.14 and v.co.z < 0.16]
print(f"\n--- MIRROR COMPARISON: RESTING RIGHT PAW (x<-0.025, y<-0.14, z<0.16) ---")
print(f"  Count = {len(paw_r)}")
if paw_r:
    print(
        f"  BBox: x=[{min(p.x for p in paw_r):+.4f},{max(p.x for p in paw_r):+.4f}] "
        f"y=[{min(p.y for p in paw_r):+.4f},{max(p.y for p in paw_r):+.4f}] "
        f"z=[{min(p.z for p in paw_r):+.4f},{max(p.z for p in paw_r):+.4f}]"
    )

# Also inspect Lumi_Arm_L bounding box & boolean cap edges
if arm:
    bm_a = bmesh.new()
    bm_a.from_mesh(arm.data)
    bm_a.verts.ensure_lookup_table()
    # connected comps of arm
    va_vis = set()
    ac = []
    for v in bm_a.verts:
        if v.index in va_vis: continue
        q = deque([v]); va_vis.add(v.index); comp = []
        while q:
            cur = q.popleft(); comp.append(cur.index)
            for e in cur.link_edges:
                ov = e.other_vert(cur)
                if ov.index not in va_vis:
                    va_vis.add(ov.index); q.append(ov)
        ac.append(comp)
    ac.sort(key=len, reverse=True)
    print(f"\n--- Lumi_Arm_L TOPOLOGY ---")
    print(f"  Total verts={len(bm_a.verts)} polys={len(bm_a.faces)} comps={len(ac)}")
    for i, c in enumerate(ac[:10]):
        xs = [bm_a.verts[vi].co.x for vi in c]
        ys = [bm_a.verts[vi].co.y for vi in c]
        zs = [bm_a.verts[vi].co.z for vi in c]
        print(f"    ArmComp {i}: verts={len(c):4d} | x=[{min(xs):+.3f},{max(xs):+.3f}] y=[{min(ys):+.3f},{max(ys):+.3f}] z=[{min(zs):+.3f},{max(zs):+.3f}]")
    bm_a.free()

# Check exact ASCII cross-section (top-down XY) at z=0.05..0.10 of Lumi_Body for visual clarity
print("\n--- TOP-DOWN ASCII MAP OF Lumi_Body AT z=[0.04, 0.10] (x left->right, y front top -> rear bottom) ---")
pts = [v.co for v in bm.verts if 0.04 <= v.co.z <= 0.10]
arm_pts = [v.co for v in arm.data.vertices if 0.04 <= v.co.z <= 0.10] if arm else []
grid_w, grid_h = 44, 24
xmin, xmax = -0.35, 0.35
ymin, ymax = -0.42, 0.25
grid = [['.' for _ in range(grid_w)] for _ in range(grid_h)]
for p in pts:
    if xmin <= p.x <= xmax and ymin <= p.y <= ymax:
        gx = int((p.x - xmin) / (xmax - xmin) * (grid_w - 1))
        gy = int((p.y - ymin) / (ymax - ymin) * (grid_h - 1))
        grid[gy][gx] = '#'
for p in arm_pts:
    if xmin <= p.x <= xmax and ymin <= p.y <= ymax:
        gx = int((p.x - xmin) / (xmax - xmin) * (grid_w - 1))
        gy = int((p.y - ymin) / (ymax - ymin) * (grid_h - 1))
        grid[gy][gx] = 'A' if grid[gy][gx] == '.' else '*'
# Mark target 256 projection
for vi in target_256:
    p = bm.verts[vi].co
    if 0.04 <= p.z <= 0.10 and xmin <= p.x <= xmax and ymin <= p.y <= ymax:
        gx = int((p.x - xmin) / (xmax - xmin) * (grid_w - 1))
        gy = int((p.y - ymin) / (ymax - ymin) * (grid_h - 1))
        grid[gy][gx] = 'T'
print("  Legend: #=Lumi_Body  T=target_256_on_Body  A=Lumi_Arm_L  *=overlap")
print(f"  x: {xmin:+.2f} (viewer-right/-x) ----------> {xmax:+.2f} (viewer-left/+x)")
for gy in range(grid_h):
    yv = ymin + (gy / (grid_h - 1)) * (ymax - ymin)
    print(f"  y={yv:+.2f} | " + "".join(grid[gy]))

# Check face normals of target_256 inside_faces
normal_dirs = {"front(-y)": 0, "back(+y)": 0, "left(+x)": 0, "right(-x)": 0, "up(+z)": 0, "down(-z)": 0}
for f in inside_faces:
    n = f.normal
    ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
    if ay >= ax and ay >= az:
        normal_dirs["front(-y)" if n.y < 0 else "back(+y)"] += 1
    elif ax >= ay and ax >= az:
        normal_dirs["left(+x)" if n.x > 0 else "right(-x)"] += 1
    else:
        normal_dirs["up(+z)" if n.z > 0 else "down(-z)"] += 1
print(f"\n  Target inside-face dominant normals: {normal_dirs}")

# Evaluated world-space positions at Rest (1), Hold Wave (24), mid-return (62)
print("\n--- EVALUATED POSE CHECK (Rest=1, Hold Wave=24, Mid-Return=62) ---")
scene = bpy.context.scene
depsgraph = bpy.context.evaluated_depsgraph_get()
if rig and rig.animation_data and rig.animation_data.action:
    print(f"  Active rig action: {rig.animation_data.action.name}")
for frame, label in [(1, "Rest"), (24, "Hold Wave"), (62, "Mid-Return")]:
    scene.frame_set(frame)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    # Check target 256 on Lumi_Body
    body_eval = body.evaluated_get(depsgraph)
    body_mesh = body_eval.to_mesh()
    mw_b = body_eval.matrix_world
    b_pts = [mw_b @ body_mesh.vertices[i].co for i in target_256]
    b_min_z = min(p.z for p in b_pts)
    b_max_z = max(p.z for p in b_pts)
    b_min_y = min(p.y for p in b_pts)
    b_max_y = max(p.y for p in b_pts)
    body_eval.to_mesh_clear()

    # Check Lumi_Arm_L centroid/bottom
    arm_eval = arm.evaluated_get(depsgraph)
    arm_mesh = arm_eval.to_mesh()
    mw_a = arm_eval.matrix_world
    a_pts = [mw_a @ v.co for v in arm_mesh.vertices]
    a_min_z = min(p.z for p in a_pts)
    a_max_z = max(p.z for p in a_pts)
    a_min_y = min(p.y for p in a_pts)
    a_max_y = max(p.y for p in a_pts)
    arm_eval.to_mesh_clear()

    print(
        f"  Frame {frame:2d} ({label:10s}): "
        f"BodyTarget256 z=[{b_min_z:.3f},{b_max_z:.3f}] y=[{b_min_y:+.3f},{b_max_y:+.3f}] | "
        f"Lumi_Arm_L z=[{a_min_z:.3f},{a_max_z:.3f}] y=[{a_min_y:+.3f},{a_max_y:+.3f}]"
    )

# Also check specifically the bone transforms at those frames
if rig:
    print("\n--- BONE WORLD LOCATIONS ---")
    for frame, label in [(1, "Rest"), (24, "Hold Wave"), (62, "Mid-Return")]:
        scene.frame_set(frame)
        line = f"  Frame {frame:2d} ({label:10s}): "
        for bn in ["spine", "shoulder_L", "elbow_L", "wrist_L"]:
            pb = rig.pose.bones.get(bn)
            if pb:
                p = rig.matrix_world @ pb.head
                line += f"{bn}=({p.x:+.3f},{p.y:+.3f},{p.z:+.3f}) "
        print(line)

# Check if any OTHER mesh object sits in the stump zone (x>0.025, y<-0.14, z<0.16)
print("\n--- OTHER MESH OBJECTS OVERLAPPING STUMP ZONE ---")
for obj in bpy.data.objects:
    if obj.type != 'MESH' or obj.name == 'Lumi_Body':
        continue
    hits = [v.co for v in obj.data.vertices if v.co.x > 0.025 and v.co.y < -0.14 and v.co.z < 0.16]
    if hits:
        print(
            f"  {obj.name}: {len(hits)} verts | "
            f"x=[{min(p.x for p in hits):+.3f},{max(p.x for p in hits):+.3f}] "
            f"y=[{min(p.y for p in hits):+.3f},{max(p.y for p in hits):+.3f}] "
            f"z=[{min(p.z for p in hits):+.3f},{max(p.z for p in hits):+.3f}]"
        )

# Check if there are flat Boolean cap faces on Lumi_Body right along y ≈ -0.205 (or tilted plane)
print("\n--- POTENTIAL BOOLEAN CUT FACES ON Lumi_Body (x>0.025, z<0.28, y<-0.14) ---")
cap_faces = [
    f for f in bm.faces
    if all(v.co.x > 0.025 and v.co.y < -0.14 and v.co.z < 0.28 for v in f.verts)
]
# Find large faces (>0.0004 area) or faces with sharp normal change relative to neighbors
large_faces = sorted(cap_faces, key=lambda f: f.calc_area(), reverse=True)[:15]
for f in large_faces:
    c = f.calc_center_median()
    n = f.normal
    print(f"  f{f.index:5d}: verts={len(f.verts)} area={f.calc_area():.6f} center=({c.x:+.3f},{c.y:+.3f},{c.z:+.3f}) normal=({n.x:+.2f},{n.y:+.2f},{n.z:+.2f})")

bm.free()
print("\nINSPECTION COMPLETE.")
