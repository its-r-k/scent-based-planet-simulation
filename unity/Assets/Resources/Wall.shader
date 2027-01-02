// a building: windows from photographs of real walls, and lit shops along the street
Shader "Mivang/Wall" {
Properties { _W0("Glass", 2D) = "grey" {} _W1("Brick", 2D) = "grey" {} _W2("Dark", 2D) = "grey" {} _W3("Ribs", 2D) = "grey" {} _N0("n", 2D) = "bump" {} _N1("n", 2D) = "bump" {} _N2("n", 2D) = "bump" {} _N3("n", 2D) = "bump" {} _Plain("Plaster", 2D) = "grey" {} }
SubShader { Tags { "RenderType"="Opaque" }
CGPROGRAM
#pragma surface surf Standard fullforwardshadows vertex:vert
#pragma target 3.5
sampler2D _W0, _W1, _W2, _W3, _N0, _N1, _N2, _N3, _Plain; float _Night;
struct Input { float4 col; float4 a; float4 b; float3 worldPos; INTERNAL_DATA };
void vert(inout appdata_full v, out Input o) { UNITY_INITIALIZE_OUTPUT(Input, o); o.col = v.color; o.a = v.texcoord; o.b = v.texcoord1; }
float hs(float2 p) { return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5); }
void surf(Input i, inout SurfaceOutputStandard o) {
 float3 tint = GammaToLinearSpace(i.col.rgb); float x = i.a.x, y = i.a.y, st = floor(i.b.x + .5), ch = floor(i.b.y * 61 + .5) / 61; o.Metallic = 0;
 if (i.b.x < -.5) { float3 t = tex2D(_Plain, i.a.xy * .25).rgb; o.Albedo = tint * lerp(.75, 1.25, t.g); o.Smoothness = .15; return; }
 float2 d = st < .5 ? float2(14, 8) : float2(6, 6), uv = (st < .5 ? float2(x * 2, (y - 4.3) / 3) : float2(x + .5, (y - 4.3) / 3 + .5)) / d, dx = ddx(uv), dy = ddy(uv); float3 t, n;
 if (st < .5) { t = tex2Dgrad(_W0, uv, dx, dy).rgb; n = tex2Dgrad(_N0, uv, dx, dy).rgb; } else if (st < 1.5) { t = tex2Dgrad(_W1, uv, dx, dy).rgb; n = tex2Dgrad(_N1, uv, dx, dy).rgb; } else if (st < 2.5) { t = tex2Dgrad(_W2, uv, dx, dy).rgb; n = tex2Dgrad(_N2, uv, dx, dy).rgb; } else { t = tex2Dgrad(_W3, uv, dx, dy).rgb; n = tex2Dgrad(_N3, uv, dx, dy).rgb; }
 float2 id = float2(floor(x), floor((y - 4.3) / 3)); float g = smoothstep(.34, .14, n.b), h = hs(id + 3 + ch * 17);
 if (y > 4.3) { float3 w = lerp(t, t * (.5 + .9 * tint / max(.15, dot(tint, .333)) * .5), step(.5, st)); o.Albedo = lerp(w, t * .55, g); o.Smoothness = lerp(.2, .93, g); o.Metallic = g * .35; o.Normal = normalize(float3((n.xy * 2 - 1), 1));
  o.Emission = lerp(float3(1, .5, .16), float3(1, .78, .45), h) * g * step(.55, hs(id + ch * 91)) * _Night * (.25 + .9 * h) * (.4 + t.g); }
 else { float f = frac(x), p = step(abs(f - .5), .44), q = step(.55, y) * step(y, 3.25), s = step(3.4, y) * step(y, 4.05) * step(.3, hs(float2(id.x, ch * 7))), bar = saturate(step(.415, abs(f - .5)) + step(abs(f - .5), .012) + step(abs(y - 2.7), .03));
  g = p * q * (1 - bar); float3 sg = .5 + .45 * cos(6.283 * (hs(float2(id.x, ch * 31)) + float3(0, .33, .67))), wall = lerp(tint, float3(.34, .32, .29), .5); float it = step(.45, hs(floor(float2(x * 9, y * 3)) + ch)) * step(y, 2.1);
  float3 c = lerp(wall, float3(.02, .022, .03), p * q); c = lerp(c, sg * sg, p * s); c = lerp(c, lerp(float3(.03, .025, .02), sg.zxy * .25, it), g); o.Albedo = c; o.Smoothness = lerp(.25, .92, g); o.Metallic = g * .2;
  o.Emission = (float3(1, .7, .38) * (.35 + .8 * it) * g + sg * sg * p * s * 1.6) * _Night + float3(1, .75, .45) * g * it * .04; } }
ENDCG } Fallback "Diffuse" }
