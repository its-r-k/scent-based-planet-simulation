using UnityEngine;
using static UnityEngine.Mathf;

// sun, moon, fog, street lamps, and the light that comes from everywhere
public class Sky : MonoBehaviour
{
    public float hour = 16.4f; public float Night; Light sun; Material m; ReflectionProbe probe; readonly Light[] lamps = new Light[5]; float next, nextLamp; ParticleSystem dust;
    static Color L(Color a, Color b, float t) => Color.Lerp(a, b, t);
    public void Begin()
    {
        sun = new GameObject("sun").AddComponent<Light>(); sun.type = LightType.Directional; sun.shadows = LightShadows.Soft; sun.shadowStrength = .88f; sun.shadowBias = .04f; sun.shadowNormalBias = .5f; RenderSettings.sun = sun;
        m = new Material(Resources.Load<Shader>("Sky")); RenderSettings.skybox = m; RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight; RenderSettings.fog = true; RenderSettings.fogMode = FogMode.ExponentialSquared;
        probe = new GameObject("probe").AddComponent<ReflectionProbe>(); probe.mode = UnityEngine.Rendering.ReflectionProbeMode.Realtime; probe.refreshMode = UnityEngine.Rendering.ReflectionProbeRefreshMode.ViaScripting; probe.resolution = 128; probe.hdr = true; probe.cullingMask = 0; probe.size = Vector3.one * 9000; probe.timeSlicingMode = UnityEngine.Rendering.ReflectionProbeTimeSlicingMode.IndividualFaces;
        for (int i = 0; i < lamps.Length; i++) { var l = lamps[i] = new GameObject("lamp light").AddComponent<Light>(); l.type = LightType.Point; l.range = 17; l.color = new(1, .72f, .42f); l.shadows = LightShadows.None; l.renderMode = i < 3 ? LightRenderMode.ForcePixel : LightRenderMode.ForceVertex; }
        var g = new GameObject("dust"); dust = g.AddComponent<ParticleSystem>(); var a = dust.main; a.simulationSpace = ParticleSystemSimulationSpace.World; a.startLifetime = 9; a.startSpeed = .12f; a.startSize = new ParticleSystem.MinMaxCurve(.012f, .045f); a.maxParticles = 260; a.startColor = new Color(1, .93f, .78f, .5f); var e = dust.emission; e.rateOverTime = 28; var s = dust.shape; s.shapeType = ParticleSystemShapeType.Box; s.scale = new(26, 8, 26); g.GetComponent<ParticleSystemRenderer>().material = new Material(Resources.Load<Shader>("Dust"));
        Set(); probe.RenderProbe();
    }
    public void Set()
    {
        float a = (hour - 6) / 24 * 2 * PI, y = Sin(a); var d = new Vector3(Cos(a) * .9f, y, .42f).normalized; Night = Clamp01(.25f - y * 2.6f); float low = Clamp01(1 - Abs(y) * 2.6f) * Clamp01(y * 5 + 1.1f); bool moon = y < -.04f; var at = moon ? -d : d; if (moon) at.y = Max(.35f, at.y);
        sun.transform.rotation = Quaternion.LookRotation(-at); sun.color = moon ? new(.55f, .68f, 1) : L(new(1, .95f, .86f), new(1, .55f, .26f), low); sun.intensity = moon ? .28f * Clamp01(-y * 6) : 1.55f * Clamp01(y * 6 + .1f) * (1 - .35f * low);
        Color top = L(new(.10f, .26f, .56f), new(.006f, .010f, .028f), Night), hor = L(L(new(.56f, .68f, .80f), new(.88f, .50f, .30f), low), new(.020f, .028f, .055f), Night); var glow = (moon ? new Color(.05f, .07f, .11f) : sun.color * (.35f + .5f * low)) * (1 - .3f * Night);
        m.SetVector("_Sun", at); m.SetVector("_Top", top); m.SetVector("_Low", hor); m.SetVector("_Glow", glow); m.SetFloat("_Night", Night); Shader.SetGlobalFloat("_Night", Night); RenderSettings.fogColor = hor.gamma; RenderSettings.fogDensity = Lerp(.0021f, .0032f, low);
        RenderSettings.ambientSkyColor = (L(top, hor, .5f) * 1.25f + new Color(.02f, .024f, .035f)).gamma; RenderSettings.ambientEquatorColor = (hor * .62f + new Color(.016f, .018f, .024f)).gamma; RenderSettings.ambientGroundColor = (L(new(.17f, .15f, .12f), new(.012f, .012f, .014f), Night)).gamma; RenderSettings.reflectionIntensity = 1;
    }
    void Update()
    {
        hour = Repeat(hour + Time.deltaTime / 40, 24); Set(); var p = Game.I.Here; dust.transform.position = p + Vector3.up * 3; probe.transform.position = p;
        if ((next -= Time.deltaTime) < 0) { next = 6; probe.RenderProbe(); }
        if ((nextLamp -= Time.deltaTime) < 0) { nextLamp = .5f; var best = new System.Collections.Generic.List<(float, Vector3)>(); if (Night > .1f) foreach (var b in World.I.blocks.Values) if (Abs(b.go.transform.position.x + 60 - p.x) < 130 && Abs(b.go.transform.position.z + 60 - p.z) < 130) foreach (var q in b.lamps) best.Add(((q - p).sqrMagnitude, q)); best.Sort((x, z) => x.Item1.CompareTo(z.Item1)); for (int i = 0; i < lamps.Length; i++) { lamps[i].enabled = i < best.Count; if (i < best.Count) { lamps[i].transform.position = best[i].Item2 - Vector3.up * .2f; lamps[i].intensity = 2.3f * Night; } } }
    }
}
