// light that spills over bright things, the colour of film, and darker corners
Shader "Hidden/Mivang/Post" {
Properties { _MainTex("", 2D) = "white" {} }
CGINCLUDE
#include "UnityCG.cginc"
sampler2D _MainTex, _Bloom; float4 _MainTex_TexelSize; float _Spread, _Hurt;
half4 box(float2 u, float s) { float4 o = _MainTex_TexelSize.xyxy * float4(-s, -s, s, s); return (tex2D(_MainTex, u + o.xy) + tex2D(_MainTex, u + o.zy) + tex2D(_MainTex, u + o.xw) + tex2D(_MainTex, u + o.zw)) * .25; }
half4 pre(v2f_img i) : SV_Target { half3 c = box(i.uv, 1).rgb; float b = max(c.r, max(c.g, c.b)); return half4(min(c, 12) * max(0, b - .9) / max(b, .001), 1); }
half4 down(v2f_img i) : SV_Target { return box(i.uv, 1); }
half4 up(v2f_img i) : SV_Target { return box(i.uv, .75) + tex2D(_Bloom, i.uv); }
half4 end(v2f_img i) : SV_Target { float3 c = tex2D(_MainTex, i.uv).rgb + tex2D(_Bloom, i.uv).rgb * .22; c *= 1.08; c = saturate((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14)); float2 d = i.uv - .5; c *= 1 - dot(d, d) * .55; c = lerp(dot(c, float3(.3, .59, .11)), c, 1.1); c = lerp(c, float3(.5, .02, .01), _Hurt * dot(d, d) * 1.6); return half4(c, 1); }
ENDCG
SubShader { Cull Off ZWrite Off ZTest Always
Pass { CGPROGRAM
#pragma vertex vert_img
#pragma fragment pre
ENDCG }
Pass { CGPROGRAM
#pragma vertex vert_img
#pragma fragment down
ENDCG }
Pass { CGPROGRAM
#pragma vertex vert_img
#pragma fragment up
ENDCG }
Pass { CGPROGRAM
#pragma vertex vert_img
#pragma fragment end
ENDCG } } }
