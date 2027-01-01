shader_type canvas_item;
// the last touch on the picture: a smear when you turn fast, cool shadows and warm lights, darker corners, a little grain
uniform sampler2D screen : hint_screen_texture, filter_linear, repeat_disable;
uniform vec2 smear = vec2(0.0);
uniform float rush = 0.0;
uniform float night = 0.0;
void fragment() {
	vec2 q = SCREEN_UV, v = smear + (q - .5) * rush;
	// the middle of the picture, where you are, stays sharp
	v *= smoothstep(.04, .3, length((q - vec2(.5, .55)) * vec2(.8, 1.0)));
	vec3 c = texture(screen, q).rgb;
	if (dot(v, v) > 1e-6) {
		float j = fract(52.9829189 * fract(dot(FRAGCOORD.xy, vec2(.06711056, .00583715)))) - .5;
		for (int i = 1; i < 6; i++) c += texture(screen, q - v * ((float(i) + j) / 5.0 - .5)).rgb;
		c /= 6.0;
	}
	float l = dot(c, vec3(.3, .59, .11));
	c = mix(vec3(l), c, 1.0);
	c += vec3(-.012, .002, .02) * (1.0 - smoothstep(0.0, .5, l)) + vec3(.02, .008, -.018) * smoothstep(.45, 1.0, l);
	c = mix(c, c * c * (3.0 - 2.0 * c), .08);
	vec2 e = (q - .5) * vec2(1.0, 1.12);
	c *= 1.0 - .34 * smoothstep(.12, .72, dot(e, e));
	c += (fract(sin(dot(FRAGCOORD.xy + fract(TIME) * 61.0, vec2(12.9898, 78.233))) * 43758.5) - .5) * .014;
	COLOR = vec4(c, 1.0);
}
