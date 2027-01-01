extends Node3D
# Everything that can be knocked about, and the way round the houses.
# Jolt Physics moves the crates, balls, bins and fallen bodies. Recast works out the walking map and the paths over it.

const STILL := 1
const LOOSE := 2
const FOLK := 4
const CARS := 8
const FALLEN := 16
const KINDS := {"crate": [Vector3(.8, .8, .8), 14.0], "ball": [Vector3(.5, .5, .5), 1.2], "bin": [Vector3(.56, .9, .56), 9.0]}

var main: Node3D
var loose := []
var folk: Array[AnimatableBody3D] = []
var carts: Array[AnimatableBody3D] = []
var fallen := []
var map: RID
var region: RID
var baked := 0

func build(m: Node3D) -> void:
	main = m
	# the ground, the houses, the lamps
	var g := StaticBody3D.new()
	g.collision_layer = STILL
	g.collision_mask = 0
	var hs := HeightMapShape3D.new()
	hs.map_width = 141
	hs.map_depth = 141
	hs.map_data = m.heights
	var c := CollisionShape3D.new()
	c.shape = hs
	c.scale = Vector3(6, 1, 6)
	g.add_child(c)
	for i in m.walls.size():
		var q: Rect2 = m.walls[i]
		var s := BoxShape3D.new()
		var y: float = m.H(q.get_center().x, q.get_center().y)
		s.size = Vector3(q.size.x, m.tops[i] - y + 1, q.size.y)
		c = CollisionShape3D.new()
		c.shape = s
		c.position = Vector3(q.get_center().x, (m.tops[i] + y - 1) / 2, q.get_center().y)
		g.add_child(c)
	for p: Vector3 in m.posts:
		var s := CylinderShape3D.new()
		s.radius = p.z
		s.height = 4
		c = CollisionShape3D.new()
		c.shape = s
		c.position = Vector3(p.x, m.H(p.x, p.y) + 1.6, p.y)
		g.add_child(c)
	add_child(g)
	# things on the pavements, and balls on the sand
	var r := RandomNumberGenerator.new()
	r.seed = int(m.city.cap) + 11
	for i in 15:
		var n := Vector4i(r.randi_range(-2, 2), r.randi_range(-2, 2), 1 if r.randf() < .5 else -1, 1 if r.randf() < .5 else -1)
		var at: Vector3 = m._corner(n) + Vector3(n.z * r.randf_range(.5, 1.0), 0, n.w * r.randf_range(4, 14))
		if i < 3: at = Vector3(23 + i * 1.6, 0, 32 + (i % 2) * .5)
		if m._solve(at, .9).distance_to(at) > .01: continue
		if i % 3 < 2:
			_loose("crate", at, r)
			_loose("crate", at + Vector3(.95, 0, .1), r)
			_loose("crate", at + Vector3(.45, .82, .05), r)
		else: _loose("bin", at, r)
	for i in 9:
		var x := r.randf_range(-70, 90)
		var z := 150.0
		while z < 250 and m.H(x, z) > m.SEA + .5: z += 1.5
		_loose("ball", Vector3(x, 0, z - 5), r)
	_loose("ball", Vector3(20, 0, 30), r)
	_loose("ball", Vector3(26.5, 0, 34), r)
	for i in 44: folk.append(_pusher(FOLK, CapsuleShape3D.new()))
	for i in m.cars.size(): carts.append(_pusher(CARS, BoxShape3D.new()))

func _loose(k: String, at: Vector3, r: RandomNumberGenerator) -> void:
	var b := RigidBody3D.new()
	var s: Shape3D
	var z: Vector3 = KINDS[k][0]
	match k:
		"crate":
			s = BoxShape3D.new()
			s.size = z
		"ball":
			s = SphereShape3D.new()
			s.radius = z.x / 2
		_:
			s = CylinderShape3D.new()
			s.radius = z.x / 2
			s.height = z.y
	var c := CollisionShape3D.new()
	c.shape = s
	b.add_child(c)
	b.mass = KINDS[k][1]
	b.physics_material_override = PhysicsMaterial.new()
	b.physics_material_override.bounce = .62 if k == "ball" else .08
	b.physics_material_override.friction = .5 if k == "ball" else .8
	b.angular_damp = .6
	b.linear_damp = .12
	b.collision_layer = LOOSE
	b.collision_mask = STILL | LOOSE | FOLK | CARS | FALLEN
	b.continuous_cd = k == "ball"
	b.position = Vector3(at.x, main.H(at.x, at.z) + at.y + z.y / 2 + .02, at.z)
	if at.y == 0 and k == "bin": b.rotation.y = r.randf() * 6
	add_child(b)
	loose.append({"b": b, "k": k, "z": z, "c": [Color(.66, .47, .3, 5), Color(.55, .4, .28, 5), Color(.72, .55, .36, 5)][loose.size() % 3] if k == "crate" else Color(main.world.colours[r.randi() % 9]) * Color(1, 1, 1, 0), "wet": false})

func _pusher(layer: int, s: Shape3D) -> AnimatableBody3D:
	if s is CapsuleShape3D:
		s.radius = .32
		s.height = 1.8
	else: s.size = Vector3(1.9, 1.3, 4.6)
	var b := AnimatableBody3D.new()
	b.sync_to_physics = false
	b.collision_layer = layer
	b.collision_mask = 0
	var c := CollisionShape3D.new()
	c.shape = s
	c.disabled = true
	b.add_child(c)
	b.position = Vector3(0, -80, 0)
	add_child(b)
	return b

# someone who jumps across the map must not sweep everything up on the way
func _carry(b: AnimatableBody3D, t: Transform3D, on: bool) -> void:
	var c: CollisionShape3D = b.get_child(0)
	var far := b.position.distance_squared_to(t.origin) > 2.5
	c.disabled = far or not on
	b.transform = t

func _physics_process(_dt: float) -> void:
	if not main or folk.is_empty(): return
	var n := 0
	var all: Array = main.people
	_carry(folk[0], Transform3D(Basis.IDENTITY, main.me.pos + Vector3(0, .95, 0)), not main.picking)
	n = 1
	for f in all:
		if n >= folk.size(): break
		_carry(folk[n], Transform3D(Basis.IDENTITY, f.pos + Vector3(0, .95, 0)), f.down <= 0 and f.dead <= 0)
		n += 1
	while n < folk.size():
		_carry(folk[n], Transform3D(Basis.IDENTITY, Vector3(0, -80, 0)), false)
		n += 1
	for i in carts.size():
		var q: Dictionary = main.cars[i]
		_carry(carts[i], Transform3D(Basis(Vector3.UP, 0.0 if q.ax == 0 else PI / 2), q.p + Vector3(0, .8, 0)), true)
	# water holds light things up
	for q in loose:
		var b: RigidBody3D = q.b
		if b.sleeping: continue
		_float(b, 1.0 if q.k == "ball" else .75, q.z.y)
		if b.position.y < -40: b.position = Vector3(23, 3, 32)
	for f in fallen.duplicate():
		if not f in all: bury(f)
		elif is_instance_valid(f.rag) and not f.rag.sleeping: _float(f.rag, .7, .5)

func _float(b: RigidBody3D, light: float, tall: float) -> void:
	var under: float = clampf((main.SEA - b.position.y) / tall + .5, 0, 1)
	if under <= 0 or main.H(b.position.x, b.position.z) > main.SEA: return
	b.apply_central_force(Vector3.UP * b.mass * 9.8 * under * 2.2 * light)
	b.apply_central_force(-b.linear_velocity * b.mass * 2.4 * under)
	b.apply_torque(-b.angular_velocity * b.mass * .12 * under)

# a blow, or a burst, sends loose things flying
func punt(from: Vector3, dir: Vector3, reach: float, power: float) -> int:
	var n := 0
	for q in loose:
		var b: RigidBody3D = q.b
		var d: Vector3 = b.position - from
		var l := d.length()
		if l > reach or dir != Vector3.ZERO and d.normalized().dot(dir) < .35: continue
		var to := (dir if dir != Vector3.ZERO else d.normalized()) + Vector3.UP * .5
		b.sleeping = false
		# a heavy thing is harder to shift, but not hopeless; the far ones in a pile get less
		b.apply_impulse(to * power * pow(b.mass, .85) * (1 - l / reach * .5), Vector3(0, q.z.y * .2, 0))
		n += 1
	return n

# does a thing in flight meet something loose?
func meets(p: Vector3) -> bool:
	for q in loose: if q.b.position.distance_squared_to(p) < .36: return true
	return false

# the dead fall as a body does, and lie where they come to rest
func fall(f, push: Vector3) -> void:
	var b := RigidBody3D.new()
	var s := CapsuleShape3D.new()
	s.radius = .24
	s.height = 1.72 * f.h
	var c := CollisionShape3D.new()
	c.shape = s
	b.add_child(c)
	b.mass = 62
	b.angular_damp = 1.4
	b.linear_damp = .25
	b.collision_layer = FALLEN
	b.collision_mask = STILL | LOOSE | CARS
	b.transform = Transform3D(Basis(Vector3.UP, f.yaw), f.pos + Vector3(0, .88 * f.h, 0))
	add_child(b)
	b.linear_velocity = push * .8 + Vector3.UP * 1.6
	b.angular_velocity = Vector3.UP.cross(push.normalized()) * 3.4
	f.rag = b
	fallen.append(f)

func bury(f) -> void:
	fallen.erase(f)
	if is_instance_valid(f.rag): f.rag.queue_free()
	f.rag = null

# ---------- the way
func chart() -> void:
	var t := Time.get_ticks_msec()
	var nm := NavigationMesh.new()
	nm.cell_size = .4
	nm.cell_height = .25
	nm.agent_radius = .8
	nm.agent_height = 1.75
	nm.agent_max_climb = .25
	nm.edge_max_length = 24
	nm.filter_baking_aabb = AABB(Vector3(-152, -1, -152), Vector3(304, 3.4, 304))
	var src := NavigationMeshSourceGeometryData3D.new()
	var e := 150.0
	src.add_faces(PackedVector3Array([Vector3(-e, 0, -e), Vector3(e, 0, -e), Vector3(e, 0, e), Vector3(-e, 0, -e), Vector3(e, 0, e), Vector3(-e, 0, e)]), Transform3D.IDENTITY)
	var box := BoxMesh.new().get_faces()
	for i in main.walls.size():
		var q: Rect2 = main.walls[i]
		src.add_faces(box, Transform3D(Basis.from_scale(Vector3(q.size.x, 6, q.size.y)), Vector3(q.get_center().x, 2.5, q.get_center().y)))
	for p: Vector3 in main.posts:
		if absf(p.x) < e and absf(p.y) < e: src.add_faces(box, Transform3D(Basis.from_scale(Vector3(p.z * 2, 6, p.z * 2)), Vector3(p.x, 2.5, p.y)))
	NavigationServer3D.bake_from_source_geometry_data(nm, src)
	map = NavigationServer3D.map_create()
	NavigationServer3D.map_set_cell_size(map, .4)
	NavigationServer3D.map_set_cell_height(map, .25)
	NavigationServer3D.map_set_active(map, true)
	region = NavigationServer3D.region_create()
	NavigationServer3D.region_set_navigation_mesh(region, nm)
	NavigationServer3D.region_set_map(region, map)
	baked = Time.get_ticks_msec() - t

func way(a: Vector3, b: Vector3) -> PackedVector3Array:
	if not map.is_valid() or NavigationServer3D.map_get_iteration_id(map) == 0: return PackedVector3Array()
	return NavigationServer3D.map_get_path(map, Vector3(a.x, 0, a.z), Vector3(b.x, 0, b.z), true)

func _exit_tree() -> void:
	if region.is_valid(): NavigationServer3D.free_rid(region)
	if map.is_valid(): NavigationServer3D.free_rid(map)
