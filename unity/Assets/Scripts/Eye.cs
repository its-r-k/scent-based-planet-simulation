using UnityEngine;

// what the camera does to a picture before you see it
[RequireComponent(typeof(Camera))]
public class Eye : MonoBehaviour
{
    Material m; public int steps = 4; public float hurt;
    void Awake() { m = new Material(Resources.Load<Shader>("Post")); }
    void OnRenderImage(RenderTexture a, RenderTexture b)
    {
        m.SetFloat("_Hurt", hurt); if (steps == 0) { m.SetTexture("_Bloom", Texture2D.blackTexture); Graphics.Blit(a, b, m, 3); return; }
        var r = new RenderTexture[steps]; int w = a.width / 2, h = a.height / 2;
        for (int i = 0; i < steps; i++) { r[i] = RenderTexture.GetTemporary(Mathf.Max(2, w >> i), Mathf.Max(2, h >> i), 0, a.format); r[i].filterMode = FilterMode.Bilinear; Graphics.Blit(i == 0 ? a : r[i - 1], r[i], m, i == 0 ? 0 : 1); }
        var last = r[steps - 1]; for (int i = steps - 2; i >= 0; i--) { m.SetTexture("_Bloom", r[i]); var t = RenderTexture.GetTemporary(r[i].width, r[i].height, 0, a.format); t.filterMode = FilterMode.Bilinear; Graphics.Blit(last, t, m, 2); if (last != r[steps - 1]) RenderTexture.ReleaseTemporary(last); last = t; }
        m.SetTexture("_Bloom", last); Graphics.Blit(a, b, m, 3); if (last != r[steps - 1]) RenderTexture.ReleaseTemporary(last); foreach (var x in r) RenderTexture.ReleaseTemporary(x);
    }
}
