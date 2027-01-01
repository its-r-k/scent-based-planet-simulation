shader_type spatial;
render_mode cull_back, diffuse_lambert, specular_schlick_ggx;
// One material for everything. UV.x says which texture a corner wears; the instance says which colour.
uniform sampler2DArray surf : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2DArray relief : filter_linear_mipmap, repeat_enable;
uniform float night = 0.0;
uniform vec3 grass_tint = vec3(.42, .6, .3);
uniform float half_city = 138.0;
varying vec3 wp; varying vec3 wn; varying vec3 lp; varying flat float mt; varying flat vec4 tint; varying flat float fixedc;
void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wn = normalize(mat3(MODEL_MATRIX) * NORMAL);
	lp = VERTEX * vec3(length(MODEL_MATRIX[0].xyz), length(MODEL_MATRIX[1].xyz), length(MODEL_MATRIX[2].xyz));
	tint = INSTANCE_CUSTOM;
	mt = tint.a > 0.5 ? tint.a : abs(UV.x);
	fixedc = UV.x < -.5 ? 1.0 : 0.0;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 tri(float layer, vec3 p, vec3 n, float s) {
	vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
	return texture(surf, vec3(vec2(p.z, -p.y) * s, layer)).rgb * w.x + texture(surf, vec3(p.xz * s, layer)).rgb * w.y + texture(surf, vec3(vec2(p.x, -p.y) * s, layer)).rgb * w.z;
}
// bumps, and how rough each grain is: read from whichever side faces you most
vec3 bump(float layer, vec3 p, vec3 n, float s, float k, inout float rough) {
	vec3 a = abs(n), t;
	if (a.y > a.x && a.y > a.z) { t = texture(relief, vec3(p.xz * s, layer)).rgb; n += vec3(t.r * 2.0 - 1.0, 0.0, t.g * 2.0 - 1.0) * k; }
	else if (a.x > a.z) { t = texture(relief, vec3(vec2(p.z, -p.y) * s, layer)).rgb; n += vec3(0.0, 1.0 - t.g * 2.0, t.r * 2.0 - 1.0) * k; }
	else { t = texture(relief, vec3(vec2(p.x, -p.y) * s, layer)).rgb; n += vec3(t.r * 2.0 - 1.0, 1.0 - t.g * 2.0, 0.0) * k; }
	rough = clamp(t.b, .25, 1.0);
	return normalize(n);
}
void fragment() {
	vec3 n = normalize(wn), c = COLOR.rgb;
	if (fixedc < .5) c *= tint.rgb;
	float m = floor(mt + .5), rough = .92;
	vec3 em = vec3(0.0), b = n;
	if (m == 20.0) {
		// the ground: roads, pavements and grass come from where you are, not from a mesh
		vec3 g = tri(0.0, wp, n, .22) * 2.1 * mix(grass_tint, vec3(dot(grass_tint, vec3(.34))), .3) * (.82 + .3 * tri(1.0, wp, vec3(0, 1, 0), .013).r);
		vec2 q = abs(fract(wp.xz / 46.0 + .5) - .5) * 46.0;
		float d = min(q.x, q.y), along = q.x < q.y ? wp.z : wp.x, inside = step(max(abs(wp.x), abs(wp.z)), half_city + 8.4);
		float lay = 0.0, ls = .22;
		bool square_ = wp.x > 5.0 && wp.x < 41.0 && wp.z > 5.0 && wp.z < 41.0;
		if (inside > .5) {
			vec3 road = tri(6.0, wp, vec3(0, 1, 0), .16) * vec3(1.06, 1.04, 1.1);
			float far_cross = max(q.x, q.y);
			if (d < 5.0) {
				c = road; lay = 6.0; ls = .16;
				if (d < .12 && far_cross > 9.0 && fract(along / 6.0) < .5) c = vec3(.85, .8, .68);
				if (far_cross > 6.2 && far_cross < 8.6 && fract(d / 1.3) < .55) c = vec3(.74, .72, .68);
			} else if (d < 8.4 || square_) {
				c = tri(12.0, wp, vec3(0, 1, 0), .3) * vec3(1.0, .96, .9) * 1.35; lay = 12.0; ls = .3;
				if (d < 5.25) c *= .8;
				// the floor of nine scents
				float ring = length(wp.xz - vec2(23.0));
				if (ring < 9.5) { lay = 13.0; ls = .19; c = pow(texture(surf, vec3(wp.xz * .19, 13.0)).rgb, vec3(1.0)) * .97; if (ring > 9.1) c *= .55; }
			} else c = g;
		} else c = g;
		float beach = (1.0 - smoothstep(-.4, 1.6, wp.y)) * smoothstep(147.0, 158.0, wp.z); c = mix(c, tri(10.0, wp, n, .2) * vec3(1.5, 1.34, 1.02), beach); if (beach > .5) lay = 10.0;
		c = mix(c, tri(9.0, wp, n, .1) * vec3(1.2, 1.14, 1.06), smoothstep(.86, .7, n.y));
		b = bump(lay, wp, n, ls, .8, rough);
	} else if (m >= 12.0 && m <= 14.0) {
		// walls with windows, counted in whole panes from the ground up
		c = tint.rgb;
		if (abs(n.y) > .6) c *= tri(6.0, wp, n, .2) * 1.2;
		else {
			float u = abs(n.x) > abs(n.z) ? lp.z : lp.x, tall = m == 12.0 ? 3.3 : 3.1, wide = m == 12.0 ? 2.1 : 2.9; vec2 k = vec2(u / wide + 40.0, lp.y / tall), f = fract(k), id = floor(k);
			float st = m == 13.0 && hash(floor(wp.xz / 46.0) + 3.0) > .55 ? 14.0 : 3.0;
			vec3 wall = m == 14.0 ? tri(2.0, wp, n, .28) * 1.75 * c : tri(st, wp, n, st > 4.0 ? .33 : .22) * 1.8 * c;
			vec2 lo = m == 12.0 ? vec2(.07, .16) : vec2(.27, .3), hi = m == 12.0 ? vec2(.93, .93) : vec2(.73, .8);
			if (id.y > .5 && f.x > lo.x && f.x < hi.x && f.y > lo.y && f.y < hi.y) {
				float h = hash(id + floor(wp.xz / 40.0) + n.xz * 7.0), bars = min(abs(f.x - .5), 1.0) < .02 ? .5 : 1.0;
				c = mix(vec3(.24, .33, .42), vec3(.46, .58, .68), clamp(f.y * .5 + lp.y / 90.0 + h * .15, 0.0, 1.0)) * (1.0 - night * .7) * bars; rough = .12;
				if (h > .42) em = mix(vec3(1.0, .72, .38), vec3(.95, .85, .7), fract(h * 9.0)) * night * (.28 + h * .42) * bars * smoothstep(0.0, .25, f.y - lo.y + .08);
			} else { c = wall * (m == 12.0 ? .8 : 1.0); b = bump(m == 14.0 ? 2.0 : st, wp, n, m == 14.0 ? .28 : st > 4.0 ? .33 : .22, .8, rough); }
			c *= mix(.62, 1.0, smoothstep(0.0, 3.0, lp.y));
		}
	} else if (m == 11.0) { em = c * (.25 + night * 1.6); }
	else if (m >= 1.0 && m <= 9.0) {
		float s = m == 8.0 ? 6.0 : m == 9.0 ? .7 : m == 5.0 ? .6 : .35;
		c *= tri(m - 1.0, m == 8.0 ? lp : wp, n, s) * 2.1; b = bump(m - 1.0, m == 8.0 ? lp : wp, n, s, .7, rough); if (m == 8.0) rough = 1.0;
	} else rough = m == 10.0 ? .28 : .6;
	ALBEDO = pow(clamp(c, 0.0, 1.0), vec3(1.75)) * .92; EMISSION = em; ROUGHNESS = rough; SPECULAR = .4;
	NORMAL = normalize((VIEW_MATRIX * vec4(b, 0.0)).xyz);
}
