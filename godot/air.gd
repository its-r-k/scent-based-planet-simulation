# What you hear, and what you can see in the air.
extends Node3D
const SLOT := .95
const K := {"carpet": [0, 5], "concrete": [5, 5], "grass": [10, 5], "snow": [15, 5], "wood": [20, 5], "punch": [25, 3], "slap": [28, 3], "blade": [31, 3], "metal": [34, 2], "bell": [36, 2], "thud": [38, 3]}
const FOOT := {"road": ["concrete", -9.0, 1.0], "pave": ["concrete", -7.0, 1.14], "grass": ["grass", -8.0, 1.0], "sand": ["snow", -11.0, .8]}
var pool: Array[AudioStreamPlayer3D] = []
var left := PackedFloat32Array()
var turn := 0
var wind: AudioStreamPlayer
var sea: AudioStreamPlayer3D
var engines: Array[AudioStreamPlayer3D] = []
var motes: CPUParticles3D
var kick: CPUParticles3D
var halos: MultiMeshInstance3D
var glow_mat: StandardMaterial3D
var on := true

func _loop(f: Callable, n: int) -> AudioStreamWAV:
	var b := PackedByteArray()
	b.resize(n * 2)
	for i in n: b.encode_s16(i * 2, int(clampf(f.call(i), -1, 1) * 30000))
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = 11025
	w.data = b
	w.loop_mode = AudioStreamWAV.LOOP_FORWARD
	w.loop_end = n
	return w

func _ready() -> void:
	var m := AudioStreamMP3.new()
	m.data = FileAccess.get_file_as_bytes("res://data/sounds.bin")
	for i in 8:
		var p := AudioStreamPlayer3D.new()
		p.stream = m
		p.unit_size = 7
		p.max_distance = 60
		add_child(p)
		pool.append(p)
		left.append(0)
	# wind is noise with the top taken off, and its end folded into its beginning so that the join cannot be heard
	var r := RandomNumberGenerator.new()
	r.seed = 5
	var n := 33000
	var raw := PackedFloat32Array()
	var a := 0.0
	var b := 0.0
	for i in n + 4000:
		a = lerpf(a, r.randf_range(-1, 1), .09)
		b = lerpf(b, a, .25)
		raw.append(b * 3.2)
	for i in 4000: raw[i] = lerpf(raw[n + i], raw[i], i / 4000.0)
	var noise := _loop(func(i): return raw[i], n)
	wind = AudioStreamPlayer.new()
	wind.stream = noise
	wind.volume_db = -26
	add_child(wind)
	sea = AudioStreamPlayer3D.new()
	sea.stream = noise
	sea.pitch_scale = 1.5
	sea.unit_size = 12
	sea.max_distance = 130
	sea.volume_db = -6
	add_child(sea)
	var hum := _loop(func(i): return .5 * sin(i * TAU * 4 / 1000.0) + .25 * sin(i * TAU * 8 / 1000.0 + .5) + .16 * sin(i * TAU * 15 / 1000.0) + .06 * sin(i * TAU * 31 / 1000.0), 1000)
	for i in 3:
		var p := AudioStreamPlayer3D.new()
		p.stream = hum
		p.unit_size = 4
		p.max_distance = 45
		p.volume_db = -8
		add_child(p)
		engines.append(p)
	var g := Gradient.new()
	g.colors = PackedColorArray([Color.WHITE, Color(1, 1, 1, .22), Color(1, 1, 1, 0)])
	g.offsets = PackedFloat32Array([0, .28, 1])
	var t := GradientTexture2D.new()
	t.gradient = g
	t.fill = GradientTexture2D.FILL_RADIAL
	t.fill_from = Vector2(.5, .5)
	t.fill_to = Vector2(.5, 0)
	t.width = 64
	t.height = 64
	glow_mat = _soft(t, BaseMaterial3D.BILLBOARD_ENABLED, true)
	var q := QuadMesh.new()
	q.size = Vector2(9, 9)
	q.material = glow_mat
	halos = MultiMeshInstance3D.new()
	halos.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	halos.multimesh = MultiMesh.new()
	halos.multimesh.transform_format = MultiMesh.TRANSFORM_3D
	halos.multimesh.mesh = q
	add_child(halos)
	motes = _dust(t, 70, .045, 9, true)
	motes.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	motes.emission_box_extents = Vector3(8, 3, 8)
	motes.initial_velocity_min = .1
	motes.initial_velocity_max = .35
	motes.preprocess = 6
	kick = _dust(t, 14, .9, .8, false)
	kick.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	kick.emission_sphere_radius = .22
	kick.direction = Vector3.UP
	kick.spread = 70
	kick.initial_velocity_min = .2
	kick.initial_velocity_max = .9
	kick.emitting = false

func _soft(t: Texture2D, mode: int, add: bool) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD if add else BaseMaterial3D.BLEND_MODE_MIX
	m.billboard_mode = mode
	m.albedo_texture = t
	m.vertex_color_use_as_albedo = true
	m.disable_receive_shadows = true
	m.disable_fog = true
	return m

func _dust(t: Texture2D, n: int, size: float, life: float, add: bool) -> CPUParticles3D:
	var p := CPUParticles3D.new()
	var q := QuadMesh.new()
	q.size = Vector2(size, size)
	q.material = _soft(t, BaseMaterial3D.BILLBOARD_PARTICLES, add)
	p.mesh = q
	p.amount = n
	p.lifetime = life
	p.local_coords = false
	p.gravity = Vector3.ZERO
	p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	var g := Gradient.new()
	g.colors = PackedColorArray([Color(1, 1, 1, 0), Color(1, 1, 1, 1), Color(1, 1, 1, 0)])
	g.offsets = PackedFloat32Array([0, .25, 1])
	p.color_ramp = g
	add_child(p)
	return p

func town(lamps: Array[Vector3]) -> void:
	halos.multimesh.instance_count = lamps.size()
	for i in lamps.size(): halos.multimesh.set_instance_transform(i, Transform3D(Basis.IDENTITY, lamps[i]))

func play(k: String, at: Vector3, db := 0.0, pitch := 1.0) -> void:
	if not on: return
	turn = (turn + 1) % pool.size()
	var p := pool[turn]
	p.position = at
	p.volume_db = db + randf_range(-1.5, 1.0)
	p.pitch_scale = pitch * randf_range(.94, 1.07)
	p.play((K[k][0] + randi() % int(K[k][1])) * SLOT)
	left[turn] = (SLOT - .06) / p.pitch_scale

func step(on_what: String, at: Vector3, hard: float) -> void:
	var f: Array = FOOT[on_what]
	play(f[0], at, f[1] + hard * 5, f[2])

func sound(v: bool) -> void:
	on = v
	if not v:
		for p in pool + engines: p.stop()
		wind.stop()
		sea.stop()

func frame(dt: float, eye: Vector3, me: Vector3, cars: Array, night: float, under: bool, tint: Color, running: bool, dusty: float) -> void:
	for i in pool.size():
		if left[i] > 0:
			left[i] -= dt
			if left[i] <= 0: pool[i].stop()
	motes.position = eye
	motes.emitting = not under
	motes.color = Color(tint.r, tint.g, tint.b, lerpf(.55, .3, night))
	kick.position = me + Vector3(0, .08, 0)
	kick.emitting = running
	kick.color = Color(.62, .55, .46, .2 * dusty * (1.0 - night * .7))
	halos.visible = night > .05
	glow_mat.albedo_color = Color(1, .7, .38, .8 * night)
	if not on: return
	if not wind.playing: wind.play()
	wind.volume_db = -34.0 if under else -27.0 + sin(Time.get_ticks_msec() * .0004) * 3
	if not sea.playing: sea.play()
	sea.position = Vector3(eye.x, -1, maxf(eye.z, 176))
	var near := cars.filter(func(c): return c.has("p") and c.p.distance_squared_to(eye) < 2000)
	near.sort_custom(func(a, b): return a.p.distance_squared_to(eye) < b.p.distance_squared_to(eye))
	for i in engines.size():
		if i < near.size():
			engines[i].position = near[i].p
			engines[i].pitch_scale = lerpf(engines[i].pitch_scale, .8 + near[i].v * .09, minf(1, dt * 6))
			if not engines[i].playing: engines[i].play()
		elif engines[i].playing: engines[i].stop()
