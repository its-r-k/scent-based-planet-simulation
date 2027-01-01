extends Node3D
# A capital city on Mivang that you can walk about in. The models and textures come from Blender,
# the people, their names and what they say come from the simulation (see prepare.js).

const GRID := 46.0
const HALF := 138.0
const SEA := -1.2
const WHITE := Color(1, 1, 1, 0)
const HAIR := [Color(.12, .08, .09, 0), Color(.2, .12, .08, 0), Color(.35, .33, .33, 0), Color(.08, .06, .1, 0)]
const SKIN := [Color(.36, .23, .18, 0), Color(.52, .35, .26, 0), Color(.68, .48, .36, 0), Color(.44, .29, .22, 0)]
const CLOTH := [Color(.62, .40, .30, 0), Color(.36, .46, .38, 0), Color(.80, .74, .64, 0), Color(.48, .30, .38, 0), Color(.72, .56, .30, 0), Color(.34, .42, .6, 0), Color(.7, .3, .36, 0)]
const LEGS := [Color(.2, .22, .3, 0), Color(.34, .28, .24, 0), Color(.5, .46, .4, 0)]
const PARTS := ["leg", "coat", "jacket", "arm", "hand", "head", "hair", "bun", "cap"]

class Person:
	var pos := Vector3.ZERO
	var yaw := 0.0
	var ph := 0.0
	var h := 1.0
	var info := {}
	var style := 0
	var cloth := WHITE
	var legs := WHITE
	var skin := WHITE
	var hair := WHITE
	var node := Vector4i.ZERO
	var goal := Vector3.ZERO
	var speed := 1.3
	var moving := false
	var running := false
	var wait := 0.0
	var down := 0.0
	var fall := 0.0
	var hurt := 0.0
	var dead := 0.0
	var push := Vector3.ZERO
	var mad := 0.0
	var flee := 0.0
	var fist := 0.0
	var talk := 0.0
	var hp := 3.0
	var line := []
	var said := 0
	var warden := false
	var swim := 0.0
	var hero := ""
	var perk := 0.0
	var rag: RigidBody3D
	var way := PackedVector3Array()
	var way_to := Vector3.ZERO
	var way_t := 0.0
	var w := PackedFloat32Array([0, 0, 0, 0])
	var gait := -1.0

var rng := RandomNumberGenerator.new()
var noise := FastNoiseLite.new()
var world := {}
var city := {}
var ci := 0
var mat: ShaderMaterial
var meshes := {}
var live := {}
var count := {}
var stage: Node3D
var walls: Array[Rect2] = []
var tops: Array[float] = []
# posts are round: x, z and how thick. Both kinds are looked up by 12 m squares
var posts: Array[Vector3] = []
var near_walls := {}
var near_posts := {}
var heights := PackedFloat32Array()
var blow_t := 0.0
var cdist := 5.0
const SOLID := {"lamp": .16, "oak": .07, "acacia": .06, "pine": .05, "bench": .6, "bin": .4, "kiosk": .9, "pot": .45, "tent": 1.5, "rock": .5, "turbine": .9}
var people: Array[Person] = []
var cars := []
var me := Person.new()
var vel := Vector3.ZERO
var ground := true
var hp := 100.0
var curse := 0.0
var level := 0
var dive := false
var breath := 1.0
var scents := []
var found := 0
var cam: Camera3D
var sun: DirectionalLight3D
var env: Environment
var sky: ProceduralSkyMaterial
var lights: Array[OmniLight3D] = []
var lamps: Array[Vector3] = []
var water: ShaderMaterial
var clock := 0.32
var sky_t := 0.0
var lamp_due := true
var was_wet := false
var cyaw := 0.0
var cpitch := -0.16
var stick := Vector2.ZERO
var stick_id := -1
var stick_at := Vector2.ZERO
var look_id := -1
var look_moved := 0.0
var ui: Control
var buttons := {}
var status: Label
var note: Label
var note_t := 0.0
var bubble: PanelContainer
var b_word: Label
var b_text: Label
var b_who: Label
var speaker: Person
var pad: Panel
var knob: Panel
var tint_red: ColorRect
var swing := 0.0
var slow := 0.0
var strong := true
var who := "a"
var picking := false
var picks := {}
var aim_to: Person
var shots := []
var puffs := []
var drone := Vector3.ZERO
var drone_to: Person
var torch: OmniLight3D
var spring := 0.0
var quick := 0.0
var air: Node3D
var glass: ShaderMaterial
var pane: ColorRect
var shake := 0.0
var tread := 0.0
var last_look := Vector2.ZERO
var smear := Vector2.ZERO
var night_now := 0.0
var calm := false
var hushed := false
var solids: Node3D
var eye := Vector3.ZERO
var moves := {}
const PLAY := ["a", "b", "c", "d", "e", "f", ""]

func _ready() -> void:
	noise.seed = 7
	noise.frequency = .008
	world = JSON.parse_string(FileAccess.get_file_as_string("res://data/cities.json"))
	moves = JSON.parse_string(FileAccess.get_file_as_string("res://data/motion.json"))
	_load_models()
	if OS.has_feature("web"):
		var q = JavaScriptBridge.eval("new URLSearchParams(location.search).get('city')||''")
		if q is String and q != "":
			for i in world.cities.size():
				if world.cities[i].name.to_lower() == q.to_lower() or str(i) == q: ci = i
	_light()
	_glass()
	_hud()
	air = Node3D.new()
	air.set_script(load("res://air.gd"))
	add_child(air)
	if OS.has_feature("web"):
		calm = bool(JavaScriptBridge.eval("matchMedia('(prefers-reduced-motion: reduce)').matches"))
		hushed = bool(JavaScriptBridge.eval("(()=>{try{return localStorage.getItem('mv_snd')==='0'}catch(e){return false}})()"))
		air.sound(not hushed)
	var saved = JavaScriptBridge.eval("(()=>{try{return new URLSearchParams(location.search).get('me')||localStorage.getItem('mv3d-me')||''}catch(e){return ''}})()") if OS.has_feature("web") else "a"
	if saved is String and saved in PLAY + ["plain"] and saved != "": who = "" if saved == "plain" else saved
	else: picking = true
	cam = Camera3D.new()
	cam.fov = 62
	cam.far = 900
	add_child(cam)
	_city()
	# ?city=2&at=x,z,degrees,hour starts somewhere else
	if OS.has_feature("web"):
		var a = JavaScriptBridge.eval("new URLSearchParams(location.search).get('at')||''")
		if a is String and a != "":
			var f: PackedFloat64Array = a.split_floats(",")
			if f.size() > 3:
				me.pos = Vector3(f[0], maxf(H(f[0], f[1]), SEA - .4), f[1])
				cyaw = deg_to_rad(f[2])
				me.yaw = cyaw
				clock = fposmod((f[3] - 6) / 24, 1)

# ---------- models
func _load_models() -> void:
	var img := Image.new()
	img.load_webp_from_buffer(FileAccess.get_file_as_bytes("res://data/surfaces.bin"))
	img.convert(Image.FORMAT_RGB8)
	var layers: Array[Image] = []
	var bump := Image.new()
	bump.load_webp_from_buffer(FileAccess.get_file_as_bytes("res://data/relief2.bin"))
	bump.convert(Image.FORMAT_RGB8)
	var wide := img.get_width()
	var bumps: Array[Image] = []
	for i in img.get_height() / wide:
		for q in [[img, layers], [bump, bumps]]:
			var t: Image = q[0].get_region(Rect2i(0, i * wide, wide, wide))
			t.generate_mipmaps()
			q[1].append(t)
	var arr := Texture2DArray.new()
	arr.create_from_images(layers)
	var arr2 := Texture2DArray.new()
	arr2.create_from_images(bumps)
	mat = ShaderMaterial.new()
	mat.shader = load("res://surface.gdshader")
	mat.set_shader_parameter("surf", arr)
	mat.set_shader_parameter("relief", arr2)
	var M: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/models.json"))
	M.merge(JSON.parse_string(FileAccess.get_file_as_bytes("res://data/heroes.bin").decompress_dynamic(-1, FileAccess.COMPRESSION_GZIP).get_string_from_utf8()))
	for k in M:
		var q: Dictionary = M[k]
		var p := Marshalls.base64_to_raw(q.p)
		var n := Marshalls.base64_to_raw(q.k)
		var c := Marshalls.base64_to_raw(q.c)
		var m := Marshalls.base64_to_raw(q.m)
		var N := int(q.n)
		var V := PackedVector3Array()
		var O := PackedVector3Array()
		var C := PackedColorArray()
		var U := PackedVector2Array()
		V.resize(N); O.resize(N); C.resize(N); U.resize(N)
		var s := float(q.s) / 32767.0
		var lift := .72 if String(k).substr(1, 1) == "_" else 1.0 # dark cloth needs help in hard sunlight
		for i in N:
			V[i] = Vector3(p.decode_s16(i * 6), p.decode_s16(i * 6 + 2), p.decode_s16(i * 6 + 4)) * s
			O[i] = Vector3(n.decode_s8(i * 3), n.decode_s8(i * 3 + 1), n.decode_s8(i * 3 + 2)).normalized()
			C[i] = Color(pow(c[i * 3] / 255.0, lift), pow(c[i * 3 + 1] / 255.0, lift), pow(c[i * 3 + 2] / 255.0, lift))
			U[i] = Vector2(m.decode_s8(i), 0)
		# the model, then the plainer copy that meshoptimizer made for further off
		for l in mini(2, q.i.size()):
			var raw := Marshalls.base64_to_raw(q.i[l])
			var I := PackedInt32Array()
			I.resize(raw.size() / 2)
			for t in range(0, I.size(), 3): # Godot winds its triangles the other way round
				I[t] = raw.decode_u16(t * 2)
				I[t + 1] = raw.decode_u16(t * 2 + 4)
				I[t + 2] = raw.decode_u16(t * 2 + 2)
			meshes[k + ("~" if l else "")] = _mesh(V, O, C, U, I)
	var bx := BoxMesh.new().get_mesh_arrays()
	var v: PackedVector3Array = bx[Mesh.ARRAY_VERTEX]
	var no: PackedVector3Array = bx[Mesh.ARRAY_NORMAL]
	var V2 := PackedVector3Array()
	var N2 := PackedVector3Array()
	for i in bx[Mesh.ARRAY_INDEX]:
		V2.append(v[i] + Vector3(0, .5, 0))
		N2.append(no[i])
	var w := PackedColorArray()
	w.resize(V2.size())
	w.fill(Color.WHITE)
	var z := PackedVector2Array()
	z.resize(V2.size())
	meshes["box"] = _mesh(V2, N2, w, z)
	var sp := SphereMesh.new()
	sp.radial_segments = 10
	sp.rings = 5
	var sa := sp.get_mesh_arrays()
	V2 = PackedVector3Array()
	N2 = PackedVector3Array()
	for i in sa[Mesh.ARRAY_INDEX]:
		V2.append(sa[Mesh.ARRAY_VERTEX][i])
		N2.append(sa[Mesh.ARRAY_NORMAL][i])
	w.resize(V2.size())
	w.fill(Color.WHITE)
	z.resize(V2.size())
	meshes["ball"] = _mesh(V2, N2, w, z)

func _mesh(v: PackedVector3Array, n: PackedVector3Array, c: PackedColorArray, u: PackedVector2Array, x := PackedInt32Array()) -> ArrayMesh:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = v
	a[Mesh.ARRAY_NORMAL] = n
	a[Mesh.ARRAY_COLOR] = c
	a[Mesh.ARRAY_TEX_UV] = u
	if x.size(): a[Mesh.ARRAY_INDEX] = x
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	m.surface_set_material(0, mat)
	return m

func _multi(kind: String, n: int, shadow := true) -> MultiMeshInstance3D:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.use_custom_data = true
	mm.mesh = meshes[kind]
	mm.instance_count = n
	for i in n: mm.set_instance_color(i, Color.WHITE)
	var i := MultiMeshInstance3D.new()
	i.multimesh = mm
	i.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return i

# ---------- light and sky
func _light() -> void:
	sun = DirectionalLight3D.new()
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 95
	sun.shadow_normal_bias = 1.6
	add_child(sun)
	sky = ProceduralSkyMaterial.new()
	sky.sun_angle_max = 4
	var s := Sky.new()
	s.sky_material = sky
	s.radiance_size = Sky.RADIANCE_SIZE_32
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = s
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.reflected_light_source = Environment.REFLECTION_SOURCE_DISABLED
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_DEPTH
	env.fog_depth_begin = 60
	env.fog_depth_end = 640
	env.fog_density = .85
	env.fog_sky_affect = 0
	env.fog_sun_scatter = .18
	env.glow_enabled = true
	env.glow_intensity = .55
	env.glow_strength = 1.0
	env.glow_bloom = .04
	env.glow_hdr_threshold = .95
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	torch = OmniLight3D.new()
	torch.omni_range = 11
	torch.light_color = Color(1, .74, .42)
	add_child(torch)
	for i in 5:
		var o := OmniLight3D.new()
		o.omni_range = 13
		o.light_color = Color(1, .78, .5)
		add_child(o)
		lights.append(o)

# the picture goes through this last of all, under the buttons
func _glass() -> void:
	var l := CanvasLayer.new()
	l.layer = -1
	add_child(l)
	pane = ColorRect.new()
	pane.set_anchors_preset(Control.PRESET_FULL_RECT)
	pane.mouse_filter = Control.MOUSE_FILTER_IGNORE
	glass = ShaderMaterial.new()
	glass.shader = load("res://glass.gdshader")
	pane.material = glass
	l.add_child(pane)

# what is under your feet
func _under(p: Vector3) -> String:
	if p.y > .4 and p.y > H(p.x, p.z) + .3: return "pave"
	if p.z > 147 and H(p.x, p.z) < .8: return "sand"
	if maxf(absf(p.x), absf(p.z)) > HALF + 8.4: return "grass"
	var d := minf(absf(fposmod(p.x / GRID + .5, 1.0) - .5), absf(fposmod(p.z / GRID + .5, 1.0) - .5)) * GRID
	if d < 5: return "road"
	return "pave" if d < 8.4 or p.x > 5 and p.x < 41 and p.z > 5 and p.z < 41 else "grass"

func _sky(dt: float) -> void:
	clock = fmod(clock + dt / 300.0, 1.0)
	sky_t -= dt
	if sky_t > 0: return
	sky_t = .5
	lamp_due = true
	var a := clock * TAU
	var up := sin(a)
	var day := smoothstep(-.08, .3, up)
	var dusk := clampf(1.0 - absf(up) * 3.2, 0, 1)
	var night := 1.0 - smoothstep(-.12, .16, up)
	var under := cam and cam.position.y < SEA
	sun.look_at_from_position(Vector3.ZERO, -Vector3(cos(a) * .8, maxf(.16, absf(up)), .45 + .2 * cos(a)), Vector3.UP)
	sun.light_energy = lerpf(.4, 1.25, day)
	sun.light_color = Color(.55, .65, 1).lerp(Color(1, .96, .88).lerp(Color(1, .62, .38), dusk), day)
	var air := Color(world.colours[int(city.people[0].love)]) if city else Color.WHITE
	var top := Color(.03, .04, .1).lerp(Color(.22, .42, .74), day).lerp(air, .10)
	var hor := Color(.09, .08, .18).lerp(Color(.72, .8, .86), day).lerp(Color(.98, .52, .4), dusk * .6).lerp(air, .16)
	sky.sky_top_color = top
	sky.sky_horizon_color = hor
	sky.ground_horizon_color = hor
	sky.ground_bottom_color = hor.darkened(.3)
	env.ambient_light_color = hor.lerp(Color(.8, .85, 1), .2 + .3 * day)
	env.ambient_light_energy = lerpf(1.7, 1.3, day)
	env.fog_light_color = Color(.04, .3, .36) if under else hor
	env.fog_depth_begin = 0.0 if under else 60.0
	env.fog_depth_end = 38.0 if under else 640.0
	env.fog_density = 1.0 if under else .85
	env.fog_sky_affect = 1.0 if under else 0.0
	mat.set_shader_parameter("night", night)
	glass.set_shader_parameter("night", night)
	night_now = night
	water.set_shader_parameter("sky", hor)
	for l in lights: l.light_energy = 8.0 * night
	torch.light_energy = 7.0 * night

# ---------- land
# the ground as it is drawn: flat triangles six metres wide
func H(x: float, z: float) -> float:
	if heights.is_empty(): return _land(x, z)
	var a := clampf(x / 6.0 + 70, 0, 139.99)
	var b := clampf(z / 6.0 + 70, 0, 139.99)
	var i := int(a)
	var j := int(b)
	var u := a - i
	var v := b - j
	var q := j * 141 + i
	if u + v <= 1: return heights[q] + u * (heights[q + 1] - heights[q]) + v * (heights[q + 141] - heights[q])
	return heights[q + 142] + (1 - u) * (heights[q + 141] - heights[q + 142]) + (1 - v) * (heights[q + 1] - heights[q + 142])

func _land(x: float, z: float) -> float:
	var d := maxf(absf(x), absf(z)) - 152.0
	var k := smoothstep(0.0, 110.0, d)
	var hill := (noise.get_noise_2d(x + ci * 900, z) * .9 + .32) * 46.0 + noise.get_noise_2d(x * 4, z * 4 + ci * 300) * 5.0
	var coast := smoothstep(158.0, 236.0, z + noise.get_noise_2d(x * 1.5, ci * 77.0) * 16.0)
	return lerpf(maxf(hill, .4) * k, -11.0 + noise.get_noise_2d(x * 3, z * 3) * 3.0, coast)

func _city() -> void:
	if stage: stage.queue_free()
	stage = Node3D.new()
	add_child(stage)
	city = world.cities[ci]
	rng.seed = int(city.cap) * 31 + 5
	heights.clear(); posts.clear(); near_walls.clear(); near_posts.clear()
	walls.clear(); tops.clear(); lamps.clear(); people.clear(); cars.clear(); scents.clear(); live.clear()
	found = 0; curse = 0; level = 0; hp = 100; speaker = null; aim_to = null; drone_to = null; shots.clear(); puffs.clear(); spring = 0; quick = 0
	var warm: bool = city.biome in ["rainforest", "savanna", "desert", "monsoon forest"]
	mat.set_shader_parameter("grass_tint", Vector3(.36, .62, .28) if city.biome == "rainforest" else Vector3(.62, .58, .32) if warm else Vector3(.44, .6, .32))
	# the ground
	var V := PackedVector3Array(); var N := PackedVector3Array(); var I := PackedInt32Array(); var C := PackedColorArray(); var U := PackedVector2Array()
	var n := 141
	var st := 6.0
	for j in n:
		for i in n:
			var x := (i - n / 2) * st
			var z := (j - n / 2) * st
			V.append(Vector3(x, H(x, z), z))
			N.append(Vector3(H(x - 2, z) - H(x + 2, z), 4, H(x, z - 2) - H(x, z + 2)).normalized())
			C.append(Color.WHITE)
			U.append(Vector2(20, 0))
			if i < n - 1 and j < n - 1:
				var q := j * n + i
				I.append_array([q, q + 1, q + n, q + 1, q + n + 1, q + n])
	var a := []
	for v in V: heights.append(v.y)
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = V; a[Mesh.ARRAY_NORMAL] = N; a[Mesh.ARRAY_COLOR] = C; a[Mesh.ARRAY_TEX_UV] = U; a[Mesh.ARRAY_INDEX] = I
	var gm := ArrayMesh.new()
	gm.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	gm.surface_set_material(0, mat)
	var g := MeshInstance3D.new()
	g.mesh = gm
	g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	stage.add_child(g)
	if not water:
		water = ShaderMaterial.new()
		water.shader = load("res://water.gdshader")
	var pm := PlaneMesh.new()
	pm.size = Vector2(1600, 1000)
	pm.material = water
	var wm := MeshInstance3D.new()
	wm.mesh = pm
	wm.position = Vector3(0, SEA, 640)
	stage.add_child(wm)
	# everything that stands still, gathered by kind and drawn in one go
	var S := {}
	var put := func(k: String, p: Vector3, yaw: float, sc: Vector3, col := WHITE) -> void:
		if not S.has(k): S[k] = []
		S[k].append([Transform3D(Basis(Vector3.UP, yaw).scaled_local(sc), p), col])
		if SOLID.has(k) and p.y < 60: posts.append(Vector3(p.x, p.z, SOLID[k] * sc.x))
	var one := Vector3.ONE
	var roof := Color(city.roof)
	roof.a = 0
	for bi in range(-3, 3):
		for bj in range(-3, 3):
			if bi == 0 and bj == 0: continue
			var o := Vector3(bi * GRID, 0, bj * GRID)
			var core := clampf(1.25 - Vector2(bi + .5, bj + .5).length() / 3.6, 0, 1)
			if bi == -3 and bj == 1 or bi == 2 and bj == -2: # a small park
				for q in 7: put.call("oak" if not warm else "acacia", o + Vector3(rng.randf_range(12, 34), 0, rng.randf_range(12, 34)), rng.randf() * TAU, one * rng.randf_range(4.5, 7))
				for q in 2: put.call("bench", o + Vector3(15 + q * 14, 0, 22), 0, one)
				continue
			for li in 2:
				for lj in 2:
					var w := rng.randf_range(9.5, 13.6)
					var dp := rng.randf_range(9.5, 13.6)
					var tower := rng.randf() < core * .85
					var fl := 4 + int(core * rng.randf_range(4, 17)) if tower else rng.randi_range(2, 4)
					var x := o.x + (8.8 + w / 2 if li == 0 else 37.2 - w / 2)
					var z := o.z + (8.8 + dp / 2 if lj == 0 else 37.2 - dp / 2)
					var hh := fl * (3.3 if tower else 3.1) + .4
					var c := Color(city.walls[rng.randi() % 3]).lightened(rng.randf() * .12)
					c.a = 12.0 if tower else 13.0 if rng.randf() < .6 else 14.0
					put.call("box", Vector3(x, 0, z), 0, Vector3(w, hh, dp), c)
					walls.append(Rect2(x - w / 2, z - dp / 2, w, dp))
					tops.append(hh)
					var y := hh
					if tower and rng.randf() < .7:
						var f2 := rng.randi_range(2, 6) * 3.3
						put.call("box", Vector3(x, hh, z), 0, Vector3(w * .68, f2, dp * .68), c)
						y += f2
					var rc := roof
					put.call("box", Vector3(x, y, z), 0, Vector3(w * (.72 if y > hh else 1.03), .5, dp * (.72 if y > hh else 1.03)), rc)
					if rng.randf() < .6: put.call("rooftop", Vector3(x, y + .5, z), rng.randi() % 4 * PI / 2, one)
					elif rng.randf() < .7:
						for q in 3: put.call("panel", Vector3(x - 2.5 + q * 2.3, y + .5, z), 0, one)
					# doors face the street
					var face := Vector3(0, 0, -1 if lj == 0 else 1)
					var dz := z + face.z * dp / 2
					var ry := PI if lj == 0 else 0.0
					var cc := Color(world.colours[rng.randi() % 9])
					cc.a = 0
					put.call("door", Vector3(x, 0, dz), ry, one, cc.darkened(.4) * Color(1, 1, 1, 0))
					if rng.randf() < .55: put.call("awning", Vector3(x, 2.85, dz), ry, Vector3(1.1, 1, 1), cc)
					if rng.randf() < .4: put.call("pot", Vector3(x + 1.6, 0, dz + face.z * .7), rng.randf() * TAU, one, Color(.45, .62, .35, 0))
	# along the streets
	for k in range(-3, 4):
		for s in [-1, 1]:
			for m in range(-9, 10):
				var u := m * 15.0 + 4
				if absf(fposmod(u / GRID + .5, 1.0) - .5) * GRID < 10.5: continue
				for ax in 2:
					var off: float = k * GRID + s * 5.75
					var p := Vector3(off, 0, u) if ax == 0 else Vector3(u, 0, off)
					var inward := (0.0 if s < 0 else PI) if ax == 0 else (-PI / 2 if s < 0 else PI / 2)
					if posmod(m + k, 2) == 0:
						put.call("lamp", p, inward, one)
						lamps.append(p + Vector3(0, 4.6, 0))
					elif posmod(m, 3) == 0: put.call("acacia" if warm else "oak", p, rng.randf() * TAU, one * rng.randf_range(3.6, 5))
					elif posmod(m, 5) == 0: put.call(["bench", "bin", "kiosk"][rng.randi() % 3], p + (Vector3(s * .6, 0, 0) if ax == 0 else Vector3(0, 0, s * .6)), inward + PI / 2, one, Color(world.colours[rng.randi() % 9]) * Color(1, 1, 1, 0))
	# the square, with its fountain of scent and the fair
	var mid := Vector3(23, 0, 23)
	put.call("censer", mid, 0, one)
	walls.append(Rect2(20.6, 20.6, 4.8, 4.8)); tops.append(1.1)
	for q in 8:
		var an := q * TAU / 8 + .39
		var tp := mid + Vector3(cos(an), 0, sin(an)) * 13.5
		var tc := Color(world.colours[q])
		tc.a = 0
		if q % 2 == 0: put.call("tent", tp, PI / 2 - an + PI, one, tc)
		else: put.call("bench", tp * Vector3(1, 0, 1), PI / 2 - an + PI, one)
		for e in 5:
			var b := an + e * TAU / 40
			put.call("lantern", mid + Vector3(cos(b) * 11, 3.9 - sin(e / 5.0 * PI) * .7, sin(b) * 11), 0, one * 1.2, Color(world.colours[(q + e) % 9]) * Color(1, 1, 1, 0))
	# out of town
	var tree := "acacia" if warm else "pine"
	var made := 0
	for t in 900:
		if made > 170: break
		var x := rng.randf_range(-400, 400)
		var z := rng.randf_range(-400, 300)
		if maxf(absf(x), absf(z)) < 158: continue
		var y := H(x, z)
		if y < .3: continue
		made += 1
		put.call(tree if rng.randf() < .7 else "oak", Vector3(x, y - .1, z), rng.randf() * TAU, one * rng.randf_range(4.5, 9))
	for t in 260:
		var x := rng.randf_range(-230, 230)
		var z := rng.randf_range(-230, 175)
		if maxf(absf(x), absf(z)) < 150: continue
		var y := H(x, z)
		if y > .2: put.call("grass" if t % 5 else "rock", Vector3(x, y, z), rng.randf() * TAU, one * rng.randf_range(.7, 1.6), Color(.45, .6, .3, 0) if t % 5 else Color(.8, .8, .8, 0))
	for t in 4: put.call("turbine", Vector3(-150 + t * 95, H(-150 + t * 95, -230) - .5, -230), .5, one)
	for t in 7: put.call("boat", Vector3(-110 + t * 38, SEA, 200 + t % 3 * 14), t * .9, one, Color(world.colours[t]) * Color(1, 1, 1, 0))
	for k in S:
		var mi := _multi(k, S[k].size(), k != "grass")
		for i in S[k].size():
			mi.multimesh.set_instance_transform(i, S[k][i][0])
			mi.multimesh.set_instance_custom_data(i, S[k][i][1])
		stage.add_child(mi)
	air.town(lamps)
	for i in walls.size():
		var w := walls[i].grow(1)
		for a2 in range(floori(w.position.x / 12), floori(w.end.x / 12) + 1):
			for b2 in range(floori(w.position.y / 12), floori(w.end.y / 12) + 1): near_walls.get_or_add(Vector2i(a2, b2), []).append(i)
	for i in posts.size():
		for a2 in range(floori((posts[i].x - 2) / 12), floori((posts[i].x + 2) / 12) + 1):
			for b2 in range(floori((posts[i].y - 2) / 12), floori((posts[i].y + 2) / 12) + 1): near_posts.get_or_add(Vector2i(a2, b2), []).append(i)
	# everything that moves
	for k in PARTS + ["car", "blades", "ball", "flower", "box", "bin"]:
		var mi := _multi(k, 90 if k in ["leg", "arm", "hand"] else 64)
		mi.custom_aabb = AABB(Vector3(-500, -50, -500), Vector3(1000, 200, 1000))
		mi.multimesh.visible_instance_count = 0
		live[k] = mi.multimesh
		stage.add_child(mi)
		if meshes.has(k + "~"): _far(k, mi.multimesh.instance_count)
	for k: String in meshes:
		if k.ends_with("~") or k.substr(1, 1) != "_" and k not in ["blade", "arrow"]: continue
		var mi := _multi(k, 16 if k in ["blade", "arrow"] else 2)
		mi.custom_aabb = AABB(Vector3(-500, -50, -500), Vector3(1000, 200, 1000))
		mi.multimesh.visible_instance_count = 0
		live[k] = mi.multimesh
		stage.add_child(mi)
		if meshes.has(k + "~"): _far(k, mi.multimesh.instance_count)
	for i in 24: people.append(_person(city.people[i % city.people.size()]))
	for i in 18:
		cars.append({"ax": i % 2, "k": (i * 5) % 7 - 3, "d": 1 if i % 4 < 2 else -1, "u": rng.randf_range(-130, 130), "v": 0.0, "top": rng.randf_range(7, 11), "c": Color(world.colours[rng.randi() % 9]) * Color(.8, .8, .8, 0), "p": Vector3.ZERO})
	# nine scents, hidden where a person might actually look
	var spots := [Vector3(23, 0, 31), Vector3(-115, 0, 69), Vector3(115, 0, -69), Vector3(-92, 0, 170), Vector3(60, 0, 226), Vector3(-40, 0, 238), Vector3(-190, 0, -60), Vector3(196, 0, 40), Vector3(30, 0, -196)]
	for i in 9:
		var p: Vector3 = spots[i]
		p.y = H(p.x, p.z)
		scents.append({"p": p, "k": (i + ci) % 9, "got": false})
	solids = Node3D.new()
	solids.set_script(load("res://solids.gd"))
	stage.add_child(solids)
	solids.build(self)
	solids.chart()
	me = _person({"n": "You", "role": "", "love": 3})
	me.pos = Vector3(23, 0, 38)
	me.yaw = PI
	me.style = 4
	me.h = 1.12
	me.cloth = Color(.93, .24, .53, 0)
	me.legs = Color(.2, .2, .32, 0)
	me.hair = Color(.95, .7, .2, 0)
	_become(who)
	cyaw = PI
	drone = me.pos + Vector3(0, 2, 0)
	vel = Vector3.ZERO
	clock = [.32, .08, .44, .25, .47, .2, .55, .38][ci % 8]
	sky_t = 0
	say_note("%s, in %s. %s%s" % [city.name, city.people_of, ("Led by " + city.leader + ". ") if city.leader else "", "Nine scents are hidden here."])
	if picking: _pick(true)

func _far(k: String, n: int) -> void:
	var mi := _multi(k + "~", n)
	mi.custom_aabb = AABB(Vector3(-500, -50, -500), Vector3(1000, 200, 1000))
	mi.multimesh.visible_instance_count = 0
	live[k + "~"] = mi.multimesh
	stage.add_child(mi)

# the one you play as; everyone else from the nine is out walking
func _become(k: String) -> void:
	who = k
	me.hero = k
	for q in people: if q.hero != "" and q.rag: solids.bury(q)
	people = people.filter(func(q): return q.hero == "")
	var i := 0
	for c: String in city.nine:
		i += 1
		if c == k: continue
		var T: Dictionary = world.nine[c]
		var p := _person({"n": city.nine[c].n, "role": T.role, "love": 0})
		p.hero = c
		p.h = 1.1
		p.node = Vector4i([0, 1, 0, 1, 0, 1, 0, 1, 0][i % 9], [0, 1, 1, 0, 0, 0, 1, 1, 0][i % 9], 1 if i % 2 else -1, 1 if i % 4 < 2 else -1)
		p.pos = _corner(p.node)
		if T.get("town"):
			p.pos = _solve(Vector3(23, 0, 23) + Vector3(sin(i * 1.3), 0, cos(i * 1.3)) * 8.5)
			p.wait = 8
		p.goal = p.pos
		people.append(p)
	speaker = null
	bubble.visible = false
	buttons.hit.get_child(0).text = world.nine[k].act if k else "Hit"

func _pick(on: bool) -> void:
	picking = on
	if on:
		_hush()
		stick = Vector2.ZERO
		stick_id = -1
		_told()
	else:
		note_t = 3
		if OS.has_feature("web"): JavaScriptBridge.eval("try{localStorage.setItem('mv3d-me','%s')}catch(e){}" % (who if who else "plain"))

func _told() -> void:
	say_note("The %s %s" % [world.nine[who].role, world.nine[who].how] if who else "Yourself, in a yellow cap. You hit with your hands.")

func _person(info: Dictionary) -> Person:
	var p := Person.new()
	p.info = info
	p.ph = rng.randf() * 9
	p.h = rng.randf_range(.98, 1.16)
	p.style = rng.randi() % 5
	p.cloth = CLOTH[rng.randi() % CLOTH.size()]
	p.legs = LEGS[rng.randi() % 3]
	p.skin = SKIN[rng.randi() % 4]
	p.hair = HAIR[rng.randi() % 4]
	p.speed = rng.randf_range(1.1, 1.7)
	p.said = rng.randi() % 20
	p.node = Vector4i(rng.randi_range(-2, 2), rng.randi_range(-2, 2), 1 if rng.randf() < .5 else -1, 1 if rng.randf() < .5 else -1)
	p.pos = _corner(p.node)
	p.goal = p.pos
	return p

# ---------- moving about
func _corner(n: Vector4i) -> Vector3: return Vector3(n.x * GRID + n.z * 6.9, 0, n.y * GRID + n.w * 6.9)

func _cell(x: float, z: float) -> Vector2i: return Vector2i(floori(x / 12), floori(z / 12))

func _solve(p: Vector3, r := .45) -> Vector3:
	for i in near_walls.get(_cell(p.x, p.z), []):
		if p.y > tops[i] - .4: continue
		var q := walls[i].grow(r)
		if not q.has_point(Vector2(p.x, p.z)): continue
		var l := p.x - q.position.x
		var ri := q.end.x - p.x
		var t := p.z - q.position.y
		var b := q.end.y - p.z
		var m := minf(minf(l, ri), minf(t, b))
		if m == l: p.x = q.position.x
		elif m == ri: p.x = q.end.x
		elif m == t: p.z = q.position.y
		else: p.z = q.end.y
	if p.y < H(p.x, p.z) + 2.5:
		for i in near_posts.get(_cell(p.x, p.z), []):
			var o := Vector2(p.x - posts[i].x, p.z - posts[i].y)
			var m := posts[i].z + r * .8
			if o.length_squared() >= m * m: continue
			o = o.normalized() * m if o.length() > .001 else Vector2(m, 0)
			p.x = posts[i].x + o.x
			p.z = posts[i].y + o.y
	return p

func _floor(p: Vector3) -> float:
	var y := H(p.x, p.z)
	for i in near_walls.get(_cell(p.x, p.z), []):
		if p.y > tops[i] - .5 and walls[i].grow(.2).has_point(Vector2(p.x, p.z)): y = maxf(y, tops[i])
	return y

# is there a house or a post on the straight line?
func _open(a: Vector3, b: Vector3) -> bool:
	var d := b - a
	d.y = 0
	var n := ceili(d.length() / .8)
	for i in range(1, n):
		var p := a + d * (float(i) / n)
		p.y = .2
		for j in near_walls.get(_cell(p.x, p.z), []): if tops[j] > .6 and walls[j].grow(.3).has_point(Vector2(p.x, p.z)): return false
		for j in near_posts.get(_cell(p.x, p.z), []): if Vector2(p.x - posts[j].x, p.z - posts[j].y).length() < posts[j].z + .2: return false
	return true

func _go(f: Person, to: Vector3, v: float, dt: float) -> bool:
	if Vector2(to.x - f.pos.x, to.z - f.pos.z).length() < .25: return false
	# round the corner if something is in the way: Recast knows the streets
	f.way_t -= dt
	if f.way_t <= 0 or f.way_to.distance_squared_to(to) > 9:
		f.way_t = .45 + f.ph * .03
		f.way_to = to
		f.way = PackedVector3Array() if _open(f.pos, to) else solids.way(f.pos, to)
	while f.way.size() > 0 and Vector2(f.way[0].x - f.pos.x, f.way[0].z - f.pos.z).length() < .5: f.way.remove_at(0)
	if f.way.size() > 0: to = f.way[0]
	var d := Vector2(to.x - f.pos.x, to.z - f.pos.z)
	f.yaw = lerp_angle(f.yaw, atan2(d.x, d.y), minf(1, dt * 8))
	d = d.normalized() * minf(v * dt, d.length())
	f.pos = _solve(f.pos + Vector3(d.x, 0, d.y))
	f.pos.y = maxf(H(f.pos.x, f.pos.z), SEA - 1.0)
	f.moving = true
	return true

func _folk(dt: float) -> void:
	var gone: Array[Person] = []
	for f in people:
		f.moving = false
		f.running = false
		f.fist = 0
		f.talk = maxf(0, f.talk - dt)
		f.perk = maxf(0, f.perk - dt)
		var to := me.pos - f.pos
		to.y = 0
		var d := to.length()
		if f.push.length() > .1:
			f.pos = _solve(f.pos + f.push * dt)
			f.pos.y = maxf(H(f.pos.x, f.pos.z), SEA - 1.0)
			f.push *= exp(-dt * 6)
		f.hurt = maxf(0, f.hurt - dt)
		if f.dead > 0:
			f.dead += dt
			if f.rag:
				f.pos = f.rag.position - Vector3(0, .25, 0)
				f.push = Vector3.ZERO
			else: f.fall = minf(1, f.fall + dt * 3.5)
			if f.dead > 40 and d > 30: gone.append(f)
			continue
		if f.hurt > 0:
			if f.hurt <= dt and curse > 0:
				if f.ph > 4 or f.warden: f.mad = 14
				else: f.flee = 8
			continue
		# nobody stands inside anybody else
		if d < .8 and d > .01 and absf(me.pos.y - f.pos.y) < 1.6 and f != speaker:
			f.pos = _solve(f.pos - to / d * (.8 - d) * .5)
			me.pos = _solve(me.pos + to / d * (.8 - d) * .5)
		for o in people:
			if o == f or o.dead > 0: continue
			var e := o.pos - f.pos
			if absf(e.x) < .7 and absf(e.z) < .7 and e.length() > .01: f.pos = _solve(f.pos - e.normalized() * (.7 - minf(.7, e.length())) * minf(1, dt * 8))
		if f.down > 0:
			f.down -= dt
			f.fall = minf(1, f.fall + dt * 4) if f.down > .5 else maxf(0, f.fall - dt * 2.5)
			if f.down <= 0 and curse > 0:
				if f.ph > 4: f.mad = 14
				else: f.flee = 8
			continue
		f.fall = 0
		if f.mad > 0:
			f.mad -= dt
			f.running = true
			if curse <= 0 or d > 80: f.mad = 0
			if d > 1.5:
				_go(f, me.pos, 5.2 if f.warden else 4.3, dt)
			else:
				f.yaw = atan2(to.x, to.z)
				f.fist = 1
				f.wait -= dt
				if f.wait <= 0 and me.swim <= 0:
					f.wait = rng.randf_range(1.1, 1.9)
					_hurt(8 if f.warden else 5)
			continue
		if f.flee > 0:
			f.flee -= dt
			f.running = true
			_go(f, f.pos - to.normalized() * 6 + Vector3(sin(f.ph), 0, cos(f.ph)), 4.4, dt)
			f.goal = f.pos
			continue
		if f == speaker:
			f.yaw = lerp_angle(f.yaw, atan2(to.x, to.z), minf(1, dt * 7))
			f.talk = maxf(f.talk, .1)
			if d > 7: _hush()
			continue
		if f.wait > 0:
			f.wait -= dt
			continue
		if not _go(f, f.goal, f.speed, dt):
			var n := f.node
			var r := rng.randi() % 5
			if r == 0: n.z = -n.z
			elif r == 1: n.w = -n.w
			elif r < 4 and absi(n.x + n.z) <= 3: n = Vector4i(n.x + n.z, n.y, -n.z, n.w)
			elif absi(n.y + n.w) <= 3: n = Vector4i(n.x, n.y + n.w, n.z, -n.w)
			f.node = n
			f.goal = _corner(n) + Vector3(rng.randf_range(-.8, .8), 0, rng.randf_range(-.8, .8))
			if rng.randf() < .3: f.wait = rng.randf_range(1, 5)

	for f in gone:
		solids.bury(f)
		people.erase(f)
		# somebody else walks in from the edge of the city
		if not f.warden and not f.hero:
			var n := _person(city.people[rng.randi() % city.people.size()])
			people.append(n)

func _cars(dt: float) -> void:
	for i in cars.size():
		var c: Dictionary = cars[i]
		var dir := Vector3(0, 0, c.d) if c.ax == 0 else Vector3(c.d, 0, 0)
		var side := Vector3(-c.d * 2.5, 0, 0) if c.ax == 0 else Vector3(0, 0, c.d * 2.5)
		var line := Vector3(c.k * GRID, 0, 0) if c.ax == 0 else Vector3(0, 0, c.k * GRID)
		c.p = line + side + dir * (c.u * c.d)
		var stop := false
		var ahead := func(p: Vector3) -> bool:
			var r: Vector3 = p - c.p
			var f := r.dot(dir)
			return f > 0 and f < 7.5 and absf(r.dot(Vector3(dir.z, 0, -dir.x))) < 1.7
		if ahead.call(me.pos): stop = true
		for f in people: if ahead.call(f.pos): stop = true
		for j in cars.size(): if j != i and (cars[j].ax == c.ax or j < i) and ahead.call(cars[j].p): stop = true
		c.v = move_toward(c.v, 0.0 if stop else c.top, dt * (16 if stop else 4))
		c.u += c.v * dt
		if c.u > HALF + 8: c.u = -HALF - 8
		var r: Vector3 = me.pos - c.p
		var fwd := r.dot(dir)
		var lat := r.dot(Vector3(dir.z, 0, -dir.x))
		c.rock = c.get("rock", 0.0) * exp(-dt * 3)
		if absf(fwd) < 2.5 and absf(lat) < 1.4 and me.pos.y < 1.4:
			# solid: out by the nearest side, and if it was moving you go with it
			var cross := Vector3(dir.z, 0, -dir.x)
			if 2.5 - absf(fwd) < 1.4 - absf(lat):
				me.pos += dir * (2.5 * signf(fwd) - fwd)
				if fwd > 0 and c.v > 3:
					vel = dir * c.v * 1.3 + Vector3.UP * minf(6, 2 + c.v * .4)
					ground = false
					_hurt(c.v * 3)
					say_note("A cart hits you.")
					c.v *= .2
					c.rock = 1.0
			else:
				me.pos += cross * (1.4 * signf(lat) - lat)
				if c.v > 3:
					vel += cross * signf(lat) * 4
					_hurt(4)
			me.pos = _solve(me.pos)
		for f in people:
			var e: Vector3 = f.pos - c.p
			var a: float = e.dot(dir)
			var b: float = e.dot(Vector3(dir.z, 0, -dir.x))
			if f.dead <= 0 and absf(a) < 2.4 and absf(b) < 1.3: f.pos = _solve(f.pos + Vector3(dir.z, 0, -dir.x) * (1.3 * signf(b) - b))

func _me(dt: float) -> void:
	var k := Vector2(int(Input.is_physical_key_pressed(KEY_D)) - int(Input.is_physical_key_pressed(KEY_A)) + int(Input.is_physical_key_pressed(KEY_RIGHT)) - int(Input.is_physical_key_pressed(KEY_LEFT)), int(Input.is_physical_key_pressed(KEY_S)) - int(Input.is_physical_key_pressed(KEY_W)) + int(Input.is_physical_key_pressed(KEY_DOWN)) - int(Input.is_physical_key_pressed(KEY_UP)))
	var s := stick if stick.length() > .08 else k.limit_length(1) * (1.0 if Input.is_physical_key_pressed(KEY_SHIFT) else .62)
	var fwd := Vector3(sin(cyaw), 0, cos(cyaw))
	if swing > 0: s = Vector2.ZERO
	var want := (fwd * -s.y + Vector3(-fwd.z, 0, fwd.x) * s.x)
	var h := H(me.pos.x, me.pos.z)
	var deep := h < SEA - 1.15
	var v := want * (3.4 if deep and me.pos.y < SEA else 7.4) * (1.35 if quick > 0 else 1.0)
	vel.x = lerpf(vel.x, v.x, minf(1, dt * (9 if ground or deep else 2.5)))
	vel.z = lerpf(vel.z, v.z, minf(1, dt * (9 if ground or deep else 2.5)))
	if want.length() > .05: me.yaw = lerp_angle(me.yaw, atan2(want.x, want.z), minf(1, dt * 11))
	var wish := me.pos + Vector3(vel.x, 0, vel.z) * dt
	me.pos = _solve(wish)
	var wall := me.hero == "d" and want.length() > .3 and wish.distance_to(me.pos) > dt * 2.0 and not deep
	me.pos.x = clampf(me.pos.x, -395, 395)
	me.pos.z = clampf(me.pos.z, -395, 330)
	me.moving = Vector2(vel.x, vel.z).length() > .4
	me.running = Vector2(vel.x, vel.z).length() > 4.6
	if deep and me.pos.y < SEA - .2:
		me.swim = minf(1, me.swim + dt * 4)
		var goal := maxf(h + .7, SEA - 7.0) if dive else SEA - .34 + sin(Time.get_ticks_msec() * .002) * .07
		me.pos.y = move_toward(me.pos.y, goal, dt * 3)
		vel.y = 0
		ground = false
		if me.pos.y < SEA - 1.6:
			breath = maxf(0, breath - dt / 25)
			if breath <= 0: _hurt(dt * 14)
		else: breath = minf(1, breath + dt / 2)
	else:
		me.swim = maxf(0, me.swim - dt * 4)
		dive = false
		breath = minf(1, breath + dt / 2)
		vel.y = 4.6 if wall else vel.y - 19 * dt
		if wall: ground = false
		me.pos.y += vel.y * dt
		var fl := _floor(me.pos)
		if deep and me.pos.y < SEA and vel.y < 0: vel.y = -1
		if me.pos.y <= fl or ground and vel.y <= 0 and me.pos.y - fl < .5:
			if not ground and vel.y < -4:
				air.step(_under(me.pos), me.pos, 1.4)
				shake = maxf(shake, minf(.3, -vel.y * .018))
			me.pos.y = fl
			vel.y = 0
			ground = true
		else: ground = false
	if ground and me.moving:
		tread += Vector2(vel.x, vel.z).length() * dt
		if tread > (1.75 if me.running else 1.05):
			tread = 0
			air.step(_under(me.pos), me.pos, 1.0 if me.running else .3)
	if curse > 0:
		curse -= dt
		if curse <= 0:
			level = 0
			say_note("The curse has worn off.")
			people = people.filter(func(q): return not q.warden)
	elif hp < 100: hp = minf(100, hp + dt * 5)
	swing = maxf(0, swing - dt)
	spring = maxf(0, spring - dt)
	quick = maxf(0, quick - dt)
	me.fist = 1.0 if swing > 0 else 0.0
	for q in scents:
		if not q.got and me.pos.distance_to(q.p) < 2.4:
			q.got = true
			found += 1
			say_note("%s. %s" % [String(world.scents[q.k]).capitalize(), "%d of 9." % found if found < 9 else "That is all nine. People on this street can already tell."])

func _jump() -> void:
	if me.swim > .5: dive = not dive
	elif ground:
		vel.y = 12.5 if spring > 0 else 8.2
		ground = false

func _target(far: float, tight: float) -> Person:
	var best: Person = null
	var bd := far
	var f := Vector3(sin(cyaw), 0, cos(cyaw))
	for q in people:
		var r := q.pos - me.pos
		r.y = 0
		if q.down <= 0 and r.length() < bd and f.dot(r.normalized()) > tight:
			bd = r.length()
			best = q
	return best

func _shoot(k: String, speed: float, far: float, lift := 0.0) -> void:
	me.yaw = cyaw
	var from := me.pos + Vector3(sin(cyaw) * .7, 1.35 * me.h, cos(cyaw) * .7)
	var q := _target(far, .9)
	var dir := Vector3(sin(cyaw) * cos(cpitch * .5), sin(cpitch * .5), cos(cyaw) * cos(cpitch * .5))
	if q: dir = (q.pos + Vector3(0, 1.1, 0) - from).normalized()
	shots.append({"k": k, "p": from, "v": dir * speed + Vector3(0, lift, 0), "t": far / speed * 1.3, "g": 11.0 if k == "flask" else 0.0})

func _hit() -> void:
	if swing > 0 or me.swim > .5: return
	match me.hero:
		"a":
			swing = .5
			_shoot("flask", 13, 14, 3.5)
		"c":
			swing = .45
			_shoot("arrow", 38, 45)
		"e":
			swing = .35
			_shoot("dart", 70, 70)
		"f":
			swing = .4
			if not drone_to: drone_to = _target(26, .8)
			if not drone_to: say_note("The drone looks round and finds nobody in front of you.")
		_:
			var wide := me.hero == "b"
			swing = .55 if wide else .4
			blow_t = .18 if wide else .13

# a blow lands part of the way through the swing
func _land_blow() -> void:
	var wide := me.hero == "b"
	var got: Array[Person] = []
	for f in people:
		var r := f.pos - me.pos
		if f.down <= 0 and r.length() < (3.4 if wide else 2.3) and Vector3(sin(me.yaw), 0, cos(me.yaw)).dot(r.normalized()) > (-.1 if wide else .3): got.append(f)
	got.sort_custom(func(a, b): return a.pos.distance_squared_to(me.pos) < b.pos.distance_squared_to(me.pos))
	solids.punt(me.pos + Vector3(0, .8, 0), Vector3(sin(me.yaw), 0, cos(me.yaw)), 3.6 if wide else 3.1, 9.0)
	for i in got.size(): if i == 0 or wide: _strike(got[i], i == 0, 2.0 if wide else 1.0)

# things in the air
func _fly(dt: float) -> void:
	for s in shots:
		s.t -= dt
		s.v.y -= s.g * dt
		var step: Vector3 = s.v * dt
		var hit := false
		for n in ceili(step.length() / .5):
			s.p += step / ceili(step.length() / .5)
			for i in walls.size(): if s.p.y < tops[i] and walls[i].has_point(Vector2(s.p.x, s.p.z)): hit = true
			if s.p.y < maxf(H(s.p.x, s.p.z), SEA): hit = true
			for f in people:
				if f.down > 0 or hit: continue
				if Vector2(f.pos.x - s.p.x, f.pos.z - s.p.z).length() < .6 and s.p.y < f.pos.y + 2 and s.p.y > f.pos.y:
					hit = true
					if s.k != "flask": _strike(f, true, 3.0 if s.k == "dart" else 2.0)
			if solids.meets(s.p): hit = true
			if hit: break
		if hit:
			s.t = -1
			solids.punt(s.p, Vector3.ZERO if s.k == "flask" else s.v.normalized(), 5.0 if s.k == "flask" else 1.2, 11.0 if s.k == "flask" else 8.0)
			if s.k == "flask":
				var first := true
				for f in people.duplicate():
					if f.down <= 0 and f.pos.distance_to(s.p) < 3.6:
						_strike(f, first, 2.0)
						first = false
				for i in 14: puffs.append({"p": s.p + Vector3(rng.randf_range(-1, 1), .3, rng.randf_range(-1, 1)), "v": Vector3(rng.randf_range(-1.5, 1.5), rng.randf_range(.3, 1.6), rng.randf_range(-1.5, 1.5)), "t": 1.6, "c": Color(world.colours[i % 9])})
	shots = shots.filter(func(s): return s.t > 0)
	for q in puffs:
		q.t -= dt
		q.p += q.v * dt
	puffs = puffs.filter(func(q): return q.t > 0)
	# the drone keeps near you, a little towards the next scent
	if me.hero == "f":
		var to := me.pos + Vector3(0, 2.15, 0) + Vector3(cos(cyaw), 0, -sin(cyaw)) * .9
		var near := 1e9
		for q in scents:
			if not q.got and q.p.distance_to(me.pos) < near:
				near = q.p.distance_to(me.pos)
				to = me.pos + Vector3(0, 2.2, 0) + ((q.p - me.pos) * Vector3(1, 0, 1)).normalized() * 1.5
		if picking: to = me.pos + Vector3(0, 1.75, 0) + Vector3(cos(me.yaw), 0, -sin(me.yaw)) * .8 + Vector3(sin(me.yaw), 0, cos(me.yaw)) * .5
		if drone_to:
			to = drone_to.pos + Vector3(0, 1.5, 0)
			if drone_to.down > 0 or to.distance_to(me.pos) > 45: drone_to = null
			elif drone.distance_to(to) < .9:
				_strike(drone_to, true, 1.5)
				drone_to = null
			drone = drone.move_toward(to, dt * 19)
		else: drone = drone.lerp(to, minf(1, dt * 4))

func _strike(best: Person, first: bool, pow := 1.0) -> void:
	if best.dead > 0: return
	if best == speaker: _hush()
	best.hp -= pow
	shake = maxf(shake, .42 if best.hp <= 0 else .25)
	air.play("blade" if me.hero in ["b", "c", "e"] else "punch", best.pos + Vector3(0, 1.2, 0), 2)
	air.play("thud" if best.hp <= 0 else "slap", best.pos, 0)
	best.flee = 0
	best.hurt = .45
	var away := (best.pos - me.pos) * Vector3(1, 0, 1)
	away = away.normalized() if away.length() > .01 else Vector3(sin(me.yaw), 0, cos(me.yaw))
	best.yaw = atan2(-away.x, -away.z)
	best.push = away * (5.5 if best.hp <= 0 else 3.6)
	for i in (14 if best.hp <= 0 else 5): puffs.append({"p": best.pos + Vector3(rng.randf_range(-.3, .3), 1.2, rng.randf_range(-.3, .3)), "v": Vector3(rng.randf_range(-1, 1), rng.randf_range(.3, 1.5), rng.randf_range(-1, 1)) + away, "t": .9, "c": Color(world.colours[int(best.info.get("love", 0)) % 9])})
	# dead is dead
	if best.hp <= 0:
		best.dead = .01
		best.down = 1e6
		best.talk = 0
		solids.fall(best, best.push)
	best.mad = 0
	if curse <= 0: say_note("You are cursed. The people who saw it are coming.")
	elif best.dead > 0: say_note("%s is dead." % best.info.n)
	if first: level = mini(5, level + 1)
	curse = 18.0 + level * 9
	var n := 0
	for f in people:
		if f == best or f.down > 0 or f.pos.distance_to(me.pos) > 30: continue
		if f.ph > 4 and n < 2 + level:
			f.mad = curse
			n += 1
		else: f.flee = 7
	if first and best.dead <= 0: _shout(best)
	if first and level >= 3 and people.filter(func(q): return q.warden).size() < level - 1:
		var w := _person({"n": "A warden", "role": "warden", "love": 0})
		w.warden = true
		w.style = 4
		w.cloth = Color(.16, .2, .36, 0)
		w.hair = Color(.2, .25, .45, 0)
		w.pos = _solve(me.pos - Vector3(sin(cyaw), 0, cos(cyaw)) * 16)
		w.mad = curse
		w.hp = 5
		people.append(w)
		say_note("The wardens are out.")

func _hurt(n: float) -> void:
	if n > 2:
		shake = maxf(shake, minf(.5, .15 + n * .012))
		air.play("thud", me.pos + Vector3(0, 1, 0), -2)
	hp -= n
	tint_red.color.a = .4
	if hp > 0: return
	hp = 100
	curse = 0
	level = 0
	breath = 1
	dive = false
	people = people.filter(func(q): return not q.warden)
	for f in people:
		f.mad = 0
		f.flee = 0
	me.pos = Vector3(23, 0, 33)
	vel = Vector3.ZERO
	_hush()
	say_note("You wake up by the fountain. Somebody has put a coat under your head.")

# ---------- talking
func _near() -> Person:
	var best: Person = null
	var bd := 4.5
	for f in people:
		if f.down > 0 or f.mad > 0 or f.flee > 0: continue
		var d := f.pos.distance_to(me.pos)
		if d < bd:
			bd = d
			best = f
	return best

func _talk() -> void:
	var f := speaker if speaker and speaker.pos.distance_to(me.pos) < 5 else _near()
	if not f:
		say_note("Nobody is close enough.")
		return
	if curse > 0 and f.hero == "h" and f.perk <= 0:
		f.perk = 90
		curse = 0
		level = 0
		people = people.filter(func(q): return not q.warden)
		for q in people:
			q.mad = 0
			q.flee = 0
		speaker = f
		f.line = ["", "I have written down what you did, and that you were sorry. They will read it. Go home."]
		f.talk = 5
		_bubble(f)
		say_note("The inspector has lifted the curse.")
		return
	if curse > 0:
		_shout(f)
		return
	speaker = f
	var L: Array = city.nine[f.hero].lines if f.hero else city.lines
	f.said = (f.said + 1) % L.size()
	f.line = L[f.said]
	if f.perk <= 0:
		if f.hero == "i":
			f.perk = 60
			hp = 100
			quick = 60
			say_note("Coffee. You run faster for a minute.")
		elif f.hero == "g":
			f.perk = 60
			spring = 60
			say_note("The mechanic puts springs in your boots. You jump higher for a minute.")
	f.talk = 5
	me.yaw = atan2(f.pos.x - me.pos.x, f.pos.z - me.pos.z)
	_bubble(f)

func _shout(f: Person) -> void:
	f.line = city.curses[rng.randi() % city.curses.size()]
	f.talk = 4
	speaker = f
	_bubble(f)
	get_tree().create_timer(3.5).timeout.connect(func(): if speaker == f and curse > 0: _hush())

func _bubble(f: Person) -> void:
	b_who.text = f.info.n + (", " + f.info.role if f.info.role else "")
	b_word.text = f.line[0]
	b_word.visible = f.line[0] != ""
	b_text.text = f.line[1]
	bubble.visible = true
	bubble.reset_size()

func _hush() -> void:
	speaker = null
	bubble.visible = false

# ---------- drawing the things that move
func _add(k: String, t: Transform3D, c: Color) -> void:
	if t.origin.distance_squared_to(eye) > 150 and live.has(k + "~"): k += "~"
	var mm: MultiMesh = live[k]
	var i: int = count.get(k, 0)
	if i >= mm.instance_count: return
	mm.set_instance_transform(i, t)
	mm.set_instance_custom_data(i, c)
	count[k] = i + 1

# a frame of recorded movement: [left leg, right leg, left arm, right arm, lean, nod, lift]
func _clip(k: String, u: float) -> Array:
	var F: Array = moves[k].f
	var n := F.size()
	var loop := k.ends_with("Loop")
	var x := (u - floorf(u)) * n if loop else clampf(u, 0, 1) * (n - 1)
	var i := int(x)
	var v := x - i
	var a: Array = F[i % n]
	var b: Array = F[(i + 1) % n] if loop else F[mini(i + 1, n - 1)]
	return [lerpf(a[0], b[0], v), lerpf(a[1], b[1], v), lerpf(a[2], b[2], v), lerpf(a[3], b[3], v), lerpf(a[4], b[4], v), lerpf(a[5], b[5], v), 0.0]

func _blend(a: Array, b: Array, w: float) -> Array:
	for e in 6: a[e] = lerpf(a[e], b[e], w)
	return a

# the same rules as site/motion.js
func _pose(f: Person, t: float, dt: float) -> Array:
	var ease := func(i: int, v: float, r: float) -> void: f.w[i] += (v - f.w[i]) * (1 - exp(-dt * r))
	ease.call(0, 1.0 if f.moving else 0.0, 10.0)
	ease.call(1, 1.0 if f.running else 0.0, 6.0)
	ease.call(2, 1.0 if f.talk > 0 else 0.0, 6.0)
	ease.call(3, 1.0 if f.swim > .5 else 0.0, 8.0)
	if f.gait < 0: f.gait = f.ph
	f.gait = fmod(f.gait + dt * (minf(10.5, 3 + 1.05 * Vector2(vel.x, vel.z).length()) if f == me else 4.9 + 4.4 * f.w[1]), TAU * 100)
	var u := f.gait / TAU
	var a := _clip("Idle_Loop", t / 2.5 + f.ph)
	a[0] *= .3; a[1] *= .3
	if f.w[2] > .01:
		var b := _clip("Idle_Talking_Loop", t / 2.93 + f.ph)
		b[0] *= .3; b[1] *= .3; b[2] = -.62 + (b[2] + .78) * 2.4; b[3] = -.5 + (b[3] + .92) * 2.6
		_blend(a, b, f.w[2])
	if f.w[0] > .01:
		var b := _clip("Walk_Loop", u)
		if f.w[1] > .01: _blend(b, _clip("Sprint_Loop", u), f.w[1])
		if f.w[2] > .3: b[2] = a[2]
		_blend(a, b, f.w[0])
	for e in 2: if a[e] > 0: a[e] *= .78
	a[4] *= .55 * f.w[0] * (.35 + .65 * f.w[1])
	a[5] *= .3
	a[6] = -(1 - maxf(cos(a[0]), cos(a[1])))
	for e in 4: a[e] -= a[4]
	if f.w[3] > .01:
		var b := _clip("Swim_Fwd_Loop", t / 1.33 + f.ph)
		for e in 4: b[e] -= 1.5
		b[4] = 0.0; b[5] = -.55
		_blend(a, b, f.w[3])
	return a

func _body(f: Person, t: float) -> void:
	var U := 1.52 * f.h
	var mo := _pose(f, t, get_process_delta_time())
	var flinch := sin(minf(1, f.hurt / .45) * PI) if f.dead <= 0 else 0.0
	var pitch: float = -f.fall * 1.5 - flinch * .5 + f.swim * 1.25 + mo[4]
	var bob: float = mo[6] * .49 * U + sin(t * 1.6 + f.ph) * .003 if f.dead <= 0 else 0.0
	var base := Transform3D(Basis(Vector3.UP, f.yaw) * Basis(Vector3.RIGHT, pitch) * Basis.from_scale(Vector3.ONE * U), f.pos + Vector3(0, f.fall * .18 + bob, 0))
	if f.swim > 0: base = base.translated_local(Vector3(0, -.45 * f.swim, 0))
	if f.rag: base = Transform3D(f.rag.basis * Basis.from_scale(Vector3.ONE * U), f.rag.position - f.rag.basis.y * .88 * f.h)
	var pt := func(k: String, x: float, y: float, z: float, tilt: float, c: Color) -> void:
		_add(k, base * Transform3D(Basis(Vector3.RIGHT, tilt), Vector3(x, y, z)), c)
	if f.hero:
		_nine(f, t, mo, base, pt)
		return
	for e in [-1, 1]:
		pt.call("leg", e * .052, .49, 0, mo[0 if e > 0 else 1] if f.dead <= 0 else e * .12, f.legs)
		var a: float = mo[2 if e > 0 else 3] if f.dead <= 0 else -.5 * e - .3
		if f.fist > 0: a = -1.5 + sin(t * 14 + e) * .5
		elif not ground and f == me: a = -2.2
		if flinch > .05: a = -flinch * (1.9 + e * .3)
		pt.call("arm", e * .152, .805, 0, a, f.cloth)
		pt.call("hand", e * .152, .805 - cos(a) * .28, -sin(a) * .28, a, f.skin)
	pt.call("coat" if f.style in [1, 3] else "jacket", 0, .49, 0, 0, f.cloth)
	var nod: float = mo[5] + (sin(t * 4 + f.ph) * .06 if f.talk > 0 else 0.0) - flinch * .35
	pt.call("head", 0, .865, 0, nod, f.skin)
	pt.call("cap" if f.style == 4 else "bun" if f.style % 2 else "hair", 0, .865, 0, nod, f.hair)

func _nine(f: Person, t: float, mo: Array, base: Transform3D, pt: Callable) -> void:
	var T: Dictionary = world.nine[f.hero]
	var k := f.hero + "_"
	var sk := Color(T.skin[0], T.skin[1], T.skin[2], 0)
	var mine := f == me
	var u := clampf(1.0 - swing / .5, 0, 1) if mine and swing > 0 else -1.0
	var wet := f.swim > .5
	var climb := mine and not ground and f.hero == "d" and vel.y > 4 and f.moving
	var back := true
	var lunge := _clip("Sword_Attack", .12 + u * .55) if u >= 0 and f.w[0] < .4 and not wet else []
	for e in [-1, 1]:
		pt.call(k + "leg", e * .058, .49, 0, (sin(t * 9 + e * 1.57) * .5 - .5) if climb else lunge[0 if e > 0 else 1] * .6 if lunge.size() else mo[0 if e > 0 else 1], WHITE)
		var hold: float = T.l if e > 0 else T.r
		var a: float = mo[2 if e > 0 else 3]
		if hold != 0 and not wet: a = hold + a * .15 + sin(t * 1.3 + f.ph) * .02
		if wet: pass
		elif climb: a = -2.6 + sin(t * 9 - e * 1.57) * .5
		elif u >= 0:
			match f.hero:
				"a": if e < 0: a = lerpf(-2.9, -.5, smoothstep(.1, .7, u))
				"b": a = lerpf(-2.8, -.35, smoothstep(.15, .6, u)) if e < 0 else -.9
				"c": a = -1.5
				"e": a = -1.42
				"f": if e > 0: a = -1.5
				_: a = -1.5 + sin(t * 14 + e) * .5
		elif f.fist > 0: a = -1.5 + sin(t * 14 + e) * .5
		elif not ground and mine and hold == 0: a = -2.0
		pt.call(k + "arm", e * .165, .805, 0, a, sk)
		var y := .805 - cos(a) * .3
		var z := -sin(a) * .3
		if not wet and String(T.at).contains("L" if e > 0 else "R"): pt.call("i_item2" if e < 0 and f.hero == "i" else k + "item", e * .165, y, z, a if f.hero in ["g", "h"] else 0.0, WHITE)
		if u >= 0 and e < 0 and f.hero in ["b", "e"] and not wet:
			back = false
			if f.hero == "b": pt.call("b_item", -.165, y, z, a + 3.0, WHITE)
			else: pt.call("e_item", -.06, .82, .2, 1.5, WHITE)
	pt.call(k + "body", 0, .49, 0, 0, WHITE)
	var nod: float = mo[5] + (sin(t * 4 + f.ph) * .06 if f.talk > 0 else 0.0)
	pt.call("head", 0, .865, 0, nod, sk)
	pt.call(k + "hood", 0, .865, 0, nod, sk)
	if T.at == "B" and back: pt.call(k + "back", 0, 0, 0, 0, WHITE)
	if live.has(k + "cape"): pt.call(k + "cape", 0, .845, -.07, .1 + (.55 if f.running else .22 if f.moving else 0.0) + sin(t * (9.0 if f.running else 2.2) + f.ph) * .05, WHITE)
	if f.hero == "f":
		var d := Transform3D(Basis(Vector3.UP, f.yaw) * Basis(Vector3.RIGHT, .12 if f.moving else 0.0) * Basis.from_scale(Vector3.ONE * 1.6), drone + Vector3(0, sin(t * 2.1) * .05, 0) if mine else f.pos + Basis(Vector3.UP, f.yaw + sin(t * .7)) * Vector3(.5, 2.0, .5))
		_add("f_item", d, WHITE)
		for x in [-1, 1]: for z in [-1, 1]: _add("blade", d * Transform3D(Basis(Vector3.UP, t * 40 + x + z), Vector3(x * .125, .033, z * .088)), WHITE)

func _draw_live(t: float) -> void:
	count.clear()
	eye = cam.position
	for q in solids.loose:
		var b: RigidBody3D = q.b
		if b.position.distance_squared_to(eye) > 12000: continue
		_add({"crate": "box"}.get(q.k, q.k), Transform3D(b.basis * Basis.from_scale(q.z if q.k != "bin" else Vector3.ONE), b.position - b.basis.y * (q.z.y / 2 if q.k != "ball" else 0.0)), q.c)
	for s in shots:
		var v: Vector3 = s.v.normalized()
		if s.k == "flask": _add("ball", Transform3D(Basis.from_scale(Vector3.ONE * .24), s.p), Color(1, .58, .16, 11))
		else: _add("arrow", Transform3D(Basis.looking_at(-v, Vector3.UP if absf(v.y) < .95 else Vector3.RIGHT).scaled_local(Vector3.ONE * (1.7 if s.k == "arrow" else .7)), s.p), WHITE)
	for q in puffs: _add("ball", Transform3D(Basis.from_scale(Vector3.ONE * (.25 + (1.6 - q.t) * .5) * minf(1, q.t * 2)), q.p), Color(q.c.r, q.c.g, q.c.b, 11))
	_body(me, t)
	for f in people: if f.pos.distance_squared_to(cam.position) < 32000: _body(f, t)
	for c in cars:
		var a: float = (-PI / 2 * c.d) if c.ax == 0 else (0.0 if c.d > 0 else PI)
		if c.p.distance_squared_to(eye) < 60000: _add("car", Transform3D(Basis(Vector3.UP, a), c.p), c.c)
	for i in 4:
		var x := -150 + i * 95
		var b := Basis(Vector3.UP, .5)
		_add("blades", Transform3D(b * Basis(Vector3.BACK, t * .9 + i), Vector3(x, H(x, -230) + 34, -230) + b.z * 1.6), WHITE)
	for q in scents:
		if q.got: continue
		var c := Color(world.colours[q.k])
		var g := c
		g.a = 11
		_add("flower", Transform3D(Basis(Vector3.UP, t * .4).scaled(Vector3.ONE * 1.5), q.p), Color(c.r, c.g, c.b, 0))
		for i in 4: _add("ball", Transform3D(Basis.from_scale(Vector3.ONE * .16), q.p + Vector3(cos(t + i * 1.57) * .8, 1.3 + fmod(t * .6 + i * .5, 2.0), sin(t + i * 1.57) * .8)), g)
	for k in live: live[k].visible_instance_count = count.get(k, 0)

func _camera(dt: float) -> void:
	var bearer: Person = me if me.hero == "a" else null
	if not bearer: for q in people: if q.hero == "a": bearer = q
	torch.visible = bearer != null and torch.light_energy > .1 and bearer.pos.distance_to(me.pos) < 60
	if torch.visible: torch.position = bearer.pos + Basis(Vector3.UP, bearer.yaw) * Vector3(.35, 1.9, .9)
	if picking:
		torch.visible = true
		torch.light_energy = maxf(torch.light_energy, 5)
		torch.position = me.pos + Vector3(sin(me.yaw - .5), 0, cos(me.yaw - .5)) * 3 + Vector3(0, 2.6, 0)
		var q := Vector3(sin(me.yaw + .25), 0, cos(me.yaw + .25))
		var tall := ui.size.y > ui.size.x
		cam.position = me.pos + q * (4.3 if tall else 3.3) + Vector3(0, 1.5, 0)
		cam.look_at(me.pos + Vector3(0, .35 if tall else .85, 0))
		return
	var at := me.pos + Vector3(0, 1.62 * me.h - me.swim * .5, 0)
	var f := Vector3(sin(cyaw) * cos(cpitch), sin(cpitch), cos(cyaw) * cos(cpitch))
	var far := 5.0
	var d := .8
	while d < far:
		var p := at - f * (d + .35)
		var bad := p.y < H(p.x, p.z) + .3
		for i in walls.size(): if p.y < tops[i] and walls[i].has_point(Vector2(p.x, p.z)): bad = true
		if bad: break
		d += .2
	# quickly in when something is behind you, slowly out again
	cdist = lerpf(cdist, d, 1 - exp(-dt * (40.0 if d < cdist else 3.5)))
	d = cdist
	cam.position = at - f * d + Vector3(-f.z, 0, f.x).normalized() * .35
	var wet := me.swim > .5 and me.pos.y < SEA - .9
	if wet: cam.position.y = minf(cam.position.y, SEA - .3)
	if wet != was_wet:
		was_wet = wet
		sky_t = 0
	cam.look_at(at + f * 6)
	# it leans into speed, feels a blow, and smears a fast turn
	var go := Vector2(vel.x, vel.z).length()
	cam.fov = lerpf(cam.fov, 62.0 + (0.0 if calm else clampf((go - 4.0) * 1.9, 0, 9)), 1 - exp(-dt * 5))
	shake = maxf(0, shake - dt * 1.1)
	var look := Vector2(cyaw, cpitch)
	var turned := Vector2(angle_difference(last_look.x, look.x), look.y - last_look.y)
	last_look = look
	if not calm:
		var t := Time.get_ticks_msec() * .001
		var k := shake * shake
		var bob := clampf(go / 7.4, 0, 1) if ground else 0.0
		cam.rotate_object_local(Vector3.RIGHT, k * .22 * sin(t * 61) + bob * .0035 * sin(t * 15))
		cam.rotate_object_local(Vector3.BACK, k * .26 * sin(t * 47 + 1) + bob * .003 * sin(t * 7.5))
		cam.position += cam.basis.x * k * .3 * sin(t * 53)
		var fps := 1.0 / maxf(dt, .008)
		smear = smear.lerp(Vector2(turned.x / deg_to_rad(cam.fov) * ui.size.y / maxf(1, ui.size.x), turned.y / deg_to_rad(cam.fov)) * minf(1, fps / 60) * .6, .6).limit_length(.05)
		glass.set_shader_parameter("smear", smear)
		glass.set_shader_parameter("rush", clampf((go - 5.5) * .006, 0, .03))
	# the nearest street lamps are the ones that really shine
	if lights[0].light_energy > .05 and lamp_due:
		var l := lamps.duplicate()
		l.sort_custom(func(a, b): return a.distance_squared_to(at + f * 8) < b.distance_squared_to(at + f * 8))
		for i in lights.size(): if i < l.size(): lights[i].position = l[i]
	lamp_due = false
	for l in lights: l.visible = l.light_energy > .05

func _process(dt: float) -> void:
	dt = minf(dt, .05)
	var t := Time.get_ticks_msec() / 1000.0
	_me(dt)
	if blow_t > 0:
		blow_t -= dt
		if blow_t <= 0: _land_blow()
	_fly(dt)
	_folk(dt)
	_cars(dt)
	_camera(dt)
	_sky(dt)
	var c: Color = world.colours[int(city.people[0].love)]
	air.frame(dt, cam.position, me.pos, cars, night_now, me.swim > .5 and me.pos.y < SEA - .9, c.lerp(Color(1, .95, .85), .6), ground and me.running, 1.0 if _under(me.pos) in ["sand", "grass"] else .45)
	_draw_live(t)
	_hud_step(dt)
	# a slow phone gets a softer picture, then no shadows, and keeps its speed
	slow = lerpf(slow, 1.0 if Performance.get_monitor(Performance.TIME_FPS) < 50 else 0.0, dt * .35)
	if slow > .8 and t > 8:
		slow = 0
		if get_viewport().scaling_3d_scale > .6: get_viewport().scaling_3d_scale -= .2
		elif strong:
			strong = false
			sun.shadow_enabled = false
		elif pane.visible:
			pane.visible = false
			env.glow_enabled = false

# ---------- what is on the glass
func _box(c: Color, r := 22) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = c
	s.set_corner_radius_all(r)
	s.anti_aliasing = true
	s.content_margin_left = 14; s.content_margin_right = 14; s.content_margin_top = 9; s.content_margin_bottom = 9
	return s

func _label(size: int, c := Color.WHITE) -> Label:
	var l := Label.new()
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", c)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l

func _hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	ui = Control.new()
	ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(ui)
	tint_red = ColorRect.new()
	tint_red.color = Color(.7, .05, .25, 0)
	tint_red.set_anchors_preset(Control.PRESET_FULL_RECT)
	tint_red.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui.add_child(tint_red)
	for b in [["back", "Planet"], ["who", "Character"], ["next", "Next city"], ["sound", "Sound"], ["talk", "Talk"], ["hit", "Hit"], ["jump", "Jump"]]:
		var p := Panel.new()
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var dark: bool = b[0] in ["back", "next", "who", "sound"]
		p.add_theme_stylebox_override("panel", _box(Color(.11, .06, .1, .8) if dark else Color(1, 1, 1, .92), 26 if dark else 36))
		p.size = Vector2(96, 46) if dark else Vector2(74, 74)
		var l := _label(16, Color.WHITE if dark else Color(.11, .06, .1))
		l.text = b[1]
		l.set_anchors_preset(Control.PRESET_FULL_RECT)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		p.add_child(l)
		ui.add_child(p)
		buttons[b[0]] = p
	for k in PLAY + ["ok"]:
		var p := Panel.new()
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var l := _label(16, Color(.11, .06, .1))
		l.text = "Play" if k == "ok" else String(world.nine[k].role).capitalize().replace("Of", "of") if k else "Yourself"
		l.set_anchors_preset(Control.PRESET_FULL_RECT)
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		p.add_child(l)
		ui.add_child(p)
		picks[k] = p
	status = _label(15)
	status.add_theme_stylebox_override("normal", _box(Color(.11, .06, .1, .62), 16))
	status.position = Vector2(12, 66)
	ui.add_child(status)
	note = _label(16)
	note.add_theme_stylebox_override("normal", _box(Color(.11, .06, .1, .88), 16))
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note.position = Vector2(12, 112)
	ui.add_child(note)
	bubble = PanelContainer.new()
	bubble.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bubble.add_theme_stylebox_override("panel", _box(Color(1, .95, .92, .97), 18))
	var v := VBoxContainer.new()
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_theme_constant_override("separation", 2)
	bubble.add_child(v)
	b_who = _label(14, Color(.42, .3, .38))
	b_word = _label(20, Color(.11, .06, .1))
	b_text = _label(16, Color(.11, .06, .1))
	for l in [b_who, b_word, b_text]:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = 262
		v.add_child(l)
	bubble.visible = false
	ui.add_child(bubble)
	pad = Panel.new()
	knob = Panel.new()
	for p in [[pad, 116, Color(1, 1, 1, .18)], [knob, 54, Color(1, 1, 1, .75)]]:
		p[0].size = Vector2(p[1], p[1])
		p[0].mouse_filter = Control.MOUSE_FILTER_IGNORE
		p[0].add_theme_stylebox_override("panel", _box(p[2], 60))
		ui.add_child(p[0])

func say_note(x: String) -> void:
	note.text = x
	note_t = 6
	note.visible = true

func _hud_step(dt: float) -> void:
	var s := ui.size
	buttons.back.position = Vector2(12, 12)
	buttons.next.position = Vector2(s.x - 108, 12)
	buttons.who.position = Vector2(s.x / 2 - 48, 12)
	buttons.sound.position = Vector2(s.x - 108, s.y - 248)
	buttons.sound.get_child(0).text = "Sound off" if hushed else "Sound on"
	for k in buttons: buttons[k].visible = not picking
	pad.visible = not picking
	knob.visible = not picking
	status.visible = not picking
	var pw := minf((s.x - 34) / 2, 200)
	var px := s.x / 2 - pw - 5
	var i := 0
	for k in picks:
		var q: Panel = picks[k]
		q.visible = picking
		if picking:
			q.size = Vector2(pw, 46)
			q.position = Vector2(px + (i % 2) * (pw + 10), s.y - 228 + i / 2 * 54)
			var on: bool = k == who or k == "ok"
			if q.get_meta("on", -1) != int(on):
				q.set_meta("on", int(on))
				q.add_theme_stylebox_override("panel", _box(Color(.93, .24, .53) if k == "ok" else Color(1, .86, .5) if on else Color(1, 1, 1, .92), 23))
				q.get_child(0).add_theme_color_override("font_color", Color.WHITE if k == "ok" else Color(.11, .06, .1))
		i += 1
	buttons.jump.position = Vector2(s.x - 90, s.y - 108)
	buttons.hit.position = Vector2(s.x - 172, s.y - 92)
	buttons.talk.position = Vector2(s.x - 90, s.y - 192)
	buttons.jump.get_child(0).text = ("Come up" if dive else "Dive") if me.swim > .5 else "Jump"
	buttons.talk.modulate.a = 1.0 if speaker or _near() else .45
	var home := Vector2(76, s.y - 92)
	var c := stick_at if stick_id >= 0 else home
	pad.position = c - pad.size / 2
	knob.position = c + stick * 44 - knob.size / 2
	pad.modulate.a = 1.0 if stick_id >= 0 else .7
	knob.modulate.a = pad.modulate.a
	note.size = Vector2(minf(s.x - 24, 420), 0)
	note.position = Vector2(12, 14 if picking else 112)
	if not picking: note_t -= dt
	if note_t < 0: note.visible = false
	tint_red.color.a = maxf(0, tint_red.color.a - dt)
	var near := 1e9
	for q in scents: if not q.got: near = minf(near, me.pos.distance_to(q.p))
	var x := "%d of 9 scents" % found
	if found < 9: x += ", next %d m" % int(near)
	if hp < 100: x += "   Health %d" % int(hp)
	if breath < 1: x += "   Breath %d" % int(breath * 100)
	if curse > 0: x += "   Cursed %d s" % int(curse)
	if status.text != x:
		status.text = x
		status.reset_size()
	if speaker:
		var p := speaker.pos + Vector3(0, 2.05 * speaker.h, 0)
		if cam.is_position_behind(p): bubble.position = Vector2(12, s.y * .3)
		else:
			var q := cam.unproject_position(p)
			bubble.position = Vector2(clampf(q.x - bubble.size.x / 2, 12, maxf(12, s.x - bubble.size.x - 12)), clampf(q.y - bubble.size.y, 160, s.y - 330))

func _press(k: String) -> void:
	match k:
		"jump": _jump()
		"hit": _hit()
		"talk": _talk()
		"who": _pick(true)
		"sound":
			hushed = not hushed
			air.sound(not hushed)
			if OS.has_feature("web"): JavaScriptBridge.eval("try{localStorage.setItem('mv_snd','%s')}catch(e){}" % ("0" if hushed else "1"))
		"next":
			ci = (ci + 1) % world.cities.size()
			_hush()
			_city()
		"back":
			if OS.has_feature("web"): JavaScriptBridge.eval("location.href='../'")

func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if picking:
			if e.pressed:
				for k in picks:
					if Rect2(picks[k].position, picks[k].size).grow(3).has_point(e.position):
						if k == "ok": _pick(false)
						else:
							_become(k)
							_told()
						return
				look_id = e.index
			elif e.index == look_id: look_id = -1
			return
		if e.pressed:
			for k in buttons:
				if Rect2(buttons[k].position, buttons[k].size).grow(5).has_point(e.position):
					_press(k)
					return
			if e.position.x < ui.size.x * .45 and e.position.y > ui.size.y * .35 and stick_id < 0:
				stick_id = e.index
				stick_at = e.position
				stick = Vector2.ZERO
			elif look_id < 0:
				look_id = e.index
				look_moved = 0
		elif e.index == stick_id:
			stick_id = -1
			stick = Vector2.ZERO
		elif e.index == look_id:
			look_id = -1
			if look_moved < 8 and speaker and curse <= 0: _hush()
	elif e is InputEventScreenDrag:
		if e.index == stick_id: stick = ((e.position - stick_at) / 48.0).limit_length(1)
		elif e.index == look_id:
			if picking:
				me.yaw += e.relative.x * .012
				return
			look_moved += e.relative.length()
			cyaw -= e.relative.x * .0062
			cpitch = clampf(cpitch - e.relative.y * .0045, -1.1, .7)
	elif picking: return
	elif e is InputEventKey and e.pressed and not e.echo:
		match e.physical_keycode:
			KEY_SPACE: _jump()
			KEY_F: _hit()
			KEY_E: _talk()
