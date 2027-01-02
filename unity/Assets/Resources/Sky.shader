Shader "Mivang/Sky" {
SubShader { Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" } Cull Off ZWrite Off
Pass { CGPROGRAM
#pragma vertex v
#pragma fragment f
#pragma target 3.0
#include "UnityCG.cginc"
float3 _Sun, _Top, _Low, _Glow; float _Night;
struct o { float4 p : SV_POSITION; float3 d : TEXCOORD0; };
o v(float4 p : POSITION) { o r; r.p = UnityObjectToClipPos(p); r.d = p.xyz; return r; }
float h(float2 p) { return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5); }
float n(float2 p) { float2 i = floor(p), f = frac(p); f = f * f * (3 - 2 * f); return lerp(lerp(h(i), h(i + float2(1, 0)), f.x), lerp(h(i + float2(0, 1)), h(i + 1), f.x), f.y); }
float b(float2 p) { return n(p) * .5 + n(p * 2.1 + 7) * .27 + n(p * 4.3 + 3) * .15 + n(p * 8.9) * .08; }
half4 f(o i) : SV_Target { float3 d = normalize(i.d); float y = d.y, s = saturate(dot(d, _Sun)); float3 c = lerp(_Low, _Top, pow(saturate(y), .45)); c += _Glow * (pow(s, 6) * .35 + pow(s, 90) * .6) + _Glow * 22 * smoothstep(.9994, .9998, s);
 if (y > .01) { float2 u = d.xz / (y + .12) * 1.1 + _Time.y * .004; float k = smoothstep(.48, .78, b(u)), l = b(u + _Sun.xz * .12); c = lerp(c, lerp(_Low * .85 + _Glow * .25, _Low * 1.25 + _Glow * .5, saturate(.9 - l + .3)), k * smoothstep(.01, .2, y) * .85);
  float2 g = floor(d.xz / (y + .3) * 130); c += _Night * step(.9975, h(g)) * h(g + 5) * (1 - k) * smoothstep(.05, .3, y) * .9; }
 return half4(c, 1); }
ENDCG } } }
