shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;
uniform vec3 deep = vec3(.03, .2, .27);
uniform vec3 sky = vec3(.6, .7, .85);
varying vec3 wp;
float w(vec2 p, float t) { return sin(p.x * .31 + t) * .5 + sin(p.y * .47 - t * 1.3 + p.x * .2) * .3 + sin((p.x + p.y) * 1.3 + t * 2.1) * .1 + sin((p.x * .7 - p.y) * 2.3 - t * 2.7) * .06; }
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float t = TIME, e = .25; vec2 p = wp.xz; float h = w(p, t);
	vec3 n = normalize(vec3((h - w(p + vec2(e, 0), t)) * .16, e, (h - w(p + vec2(0, e), t)) * .16));
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	float f = pow(1.0 - clamp(abs(dot(NORMAL, VIEW)), 0.0, 1.0), 4.0);
	ALBEDO = mix(deep, sky, f * .75); ROUGHNESS = .12; SPECULAR = .6; ALPHA = mix(.78, .97, f);
}
