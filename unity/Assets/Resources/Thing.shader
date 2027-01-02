// people, trees, cars, lamps: colour from the model, and how it shines from what it is made of
Shader "Mivang/Thing" {
Properties { _Tint("Tint", Color) = (1,1,1,1) }
SubShader { Tags { "RenderType"="Opaque" } Cull Off
CGPROGRAM
#pragma surface surf Standard fullforwardshadows vertex:vert addshadow
#pragma target 3.0
fixed4 _Tint; float _Night;
struct Input { float4 col; float3 worldPos; float kind; float ny; float face : VFACE; };
void vert(inout appdata_full v, out Input o) { UNITY_INITIALIZE_OUTPUT(Input, o); o.col = v.color; o.kind = v.texcoord.x; o.ny = v.normal.y;
 if (v.texcoord.x > 8.5 && v.texcoord.x < 9.5) { float3 w = mul(unity_ObjectToWorld, v.vertex).xyz; v.vertex.xz += sin(_Time.y * 1.7 + w.x * .4 + w.z * .3 + w.y) * .05; } }
void surf(Input i, inout SurfaceOutputStandard o) {
 float k = floor(i.kind + .5); float3 c = GammaToLinearSpace(i.col.rgb) * _Tint.rgb; o.Albedo = c; o.Smoothness = .25; o.Metallic = 0;
 if (k == 10) { o.Smoothness = .72; o.Metallic = .15; } if (k == 8) o.Smoothness = .12; if (k == 9) { o.Smoothness = .15; o.Emission = c * .10 * (1 - _Night); }
 if (k == 20) { o.Smoothness = .84; o.Metallic = .12; } if (k == 21) { o.Smoothness = .95; o.Metallic = .25; } if (k == 24) { o.Smoothness = .74; o.Metallic = .85; }
 if (k > 19 && i.ny < -.15) { o.Albedo = .015; o.Smoothness = 0; o.Metallic = 0; }
 if (k == 22) { o.Smoothness = .9; o.Emission = float3(1, .93, .78) * (.05 + 3 * _Night); } if (k == 23) { o.Smoothness = .85; o.Emission = float3(.9, .03, .02) * (.05 + 1.5 * _Night); }
 if (k == 11) o.Emission = c * (.15 + 5 * _Night);
 o.Normal = float3(0, 0, i.face > 0 ? 1 : -1); }
ENDCG } Fallback "Diffuse" }
