Shader "Mivang/Dust" { SubShader { Tags { "Queue"="Transparent" "RenderType"="Transparent" } Blend SrcAlpha OneMinusSrcAlpha ZWrite Off Cull Off
Pass { CGPROGRAM
#pragma vertex v
#pragma fragment f
#include "UnityCG.cginc"
struct a { float4 p : POSITION; float4 c : COLOR; float2 u : TEXCOORD0; }; struct o { float4 p : SV_POSITION; float4 c : COLOR; float2 u : TEXCOORD0; };
o v(a i) { o r; r.p = UnityObjectToClipPos(i.p); r.c = i.c; r.u = i.u * 2 - 1; return r; }
half4 f(o i) : SV_Target { float d = saturate(1 - dot(i.u, i.u)); return half4(i.c.rgb, i.c.a * d * d); }
ENDCG } } }
