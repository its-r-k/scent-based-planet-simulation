// anything you walk on. Two of these pictures at two sizes, so that it does not look tiled
Shader "Mivang/Ground" {
Properties { _MainTex("Colour", 2D) = "grey" {} _Bump("Relief", 2D) = "bump" {} _Rock("Steep", 2D) = "grey" {} _Size("Size", Float) = .25 _Gain("Gain", Float) = 2 _Land("Land", Float) = 0 }
SubShader { Tags { "RenderType"="Opaque" }
CGPROGRAM
#pragma surface surf Standard fullforwardshadows vertex:vert
#pragma target 3.0
sampler2D _MainTex, _Bump, _Rock; float _Size, _Gain, _Land, _Wet;
struct Input { float4 col; float3 worldPos; float2 at; float up; INTERNAL_DATA };
void vert(inout appdata_full v, out Input o) { UNITY_INITIALIZE_OUTPUT(Input, o); o.col = v.color; o.at = v.texcoord.xy; o.up = v.normal.y; v.tangent = float4(1, 0, 0, -1); }
void surf(Input i, inout SurfaceOutputStandard o) {
 float2 u = i.at * _Size; float3 t = tex2D(_MainTex, u).rgb, r = tex2D(_Bump, u).rgb; float far = tex2D(_MainTex, u * .137).g;
 float3 c = GammaToLinearSpace(saturate(i.col.rgb * t * _Gain)) * lerp(.72, 1.28, far);
 if (_Land > 0) { float3 q = GammaToLinearSpace(float3(.52,.49,.45) * tex2D(_Rock, i.at * .11).rgb * 2); c = lerp(c, q, smoothstep(.86, .70, i.up)); c = lerp(c, GammaToLinearSpace(float3(.78,.70,.52)) * lerp(.8, 1.1, t.g), smoothstep(-.4, -1.3, i.worldPos.y)); }
 o.Albedo = c; o.Normal = normalize(float3((r.xy * 2 - 1) * float2(1, 1) * .9, 1)); o.Smoothness = (1 - r.b) * .8; o.Metallic = 0; }
ENDCG } Fallback "Diffuse" }
