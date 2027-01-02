Shader "Mivang/Water" {
SubShader { Tags { "RenderType"="Transparent" "Queue"="Transparent" } 
CGPROGRAM
#pragma surface surf Standard alpha:fade vertex:vert
#pragma target 3.0
sampler2D _Noise;
struct Input { float3 worldPos; float3 viewDir; INTERNAL_DATA };
void vert(inout appdata_full v, out Input o) { UNITY_INITIALIZE_OUTPUT(Input, o); v.tangent = float4(1, 0, 0, -1); }
float w(float2 p) { return sin(p.x * .9 + _Time.y * 1.3) * .35 + sin(p.y * 1.3 - _Time.y * 1.7 + p.x * .4) * .3 + sin((p.x + p.y) * 2.7 + _Time.y * 2.3) * .16 + sin((p.x * 1.7 - p.y * 3.9) + _Time.y * 3.1) * .1; }
void surf(Input i, inout SurfaceOutputStandard o) { float2 p = i.worldPos.xz; float e = .12, a = w(p); float3 n = normalize(float3(a - w(p + float2(e, 0)), a - w(p + float2(0, e)), e * 5)); o.Normal = n;
 float f = pow(1 - saturate(dot(normalize(i.viewDir), n)), 3); o.Albedo = float3(.012, .07, .085); o.Smoothness = .95; o.Metallic = 0; o.Alpha = lerp(.72, .97, f); }
ENDCG } Fallback "Diffuse" }
