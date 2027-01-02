using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEngine;

// What unity/prepare.js wrote: models, movements, and who lives where
public class Part
{
    public Vector3[] v, n; public Color32[] c; public sbyte[] m; public int[][] lod;
}

public class City
{
    public string name, people, leader; public Color roof; public Color[] walls;
    public List<string[]> persons = new(), lines = new(), curses = new();
}

public static class Data
{
    public static readonly Dictionary<string, Part> parts = new();
    public static readonly Dictionary<string, (float s, float[][] f)> moves = new();
    public static readonly List<City> cities = new();
    public static string[] scents; public static Color[] colours;

    public static Color Hex(string h) => ColorUtility.TryParseHtmlString("#" + h, out var c) ? c : Color.magenta;
    static string Str(BinaryReader r) => Encoding.UTF8.GetString(r.ReadBytes(r.ReadInt32()));

    public class Hero { public string k, role, at; public float l, r; public Color skin; }
    public static readonly List<Hero> heroes = new();
    static float F(string s) => float.Parse(s, System.Globalization.CultureInfo.InvariantCulture);

    static void Models(string file)
    {
        using (var r = new BinaryReader(new MemoryStream(Resources.Load<TextAsset>(file).bytes)))
            for (int k = r.ReadInt32(); k > 0; k--)
            {
                var name = Str(r); float s = r.ReadSingle() / 32767f; int n = r.ReadInt32();
                var p = new Part { v = new Vector3[n], n = new Vector3[n], c = new Color32[n], m = new sbyte[n] };
                // the web world is right-handed and Unity is not, so left and right change places
                for (int i = 0; i < n; i++) p.v[i] = new Vector3(-r.ReadInt16() * s, r.ReadInt16() * s, r.ReadInt16() * s);
                for (int i = 0; i < n; i++) p.n[i] = new Vector3(-r.ReadSByte(), r.ReadSByte(), r.ReadSByte()).normalized;
                for (int i = 0; i < n; i++) p.c[i] = new Color32(r.ReadByte(), r.ReadByte(), r.ReadByte(), 255);
                for (int i = 0; i < n; i++) p.m[i] = r.ReadSByte();
                p.lod = new int[r.ReadInt32()][];
                for (int l = 0; l < p.lod.Length; l++)
                {
                    var t = new int[r.ReadInt32()]; for (int i = 0; i < t.Length; i++) t[i] = r.ReadUInt16();
                    for (int i = 0; i < t.Length; i += 3) (t[i + 1], t[i + 2]) = (t[i + 2], t[i + 1]);
                    p.lod[l] = t;
                }
                parts[name] = p;
            }
    }

    public static void Load()
    {
        Models("models"); Models("heroes");
        using (var r = new BinaryReader(new MemoryStream(Resources.Load<TextAsset>("motion").bytes)))
            for (int k = r.ReadInt32(); k > 0; k--)
            {
                var name = Str(r); float s = r.ReadSingle(); var f = new float[r.ReadInt32()][];
                for (int i = 0; i < f.Length; i++) { f[i] = new float[11]; for (int e = 0; e < 11; e++) f[i][e] = r.ReadSingle(); }
                moves[name] = (s, f);
            }
        City c = null;
        foreach (var l in Resources.Load<TextAsset>("cities").text.Split('\n'))
        {
            var q = l.Split('\t');
            if (q[0] == "scents") { scents = new string[9]; System.Array.Copy(q, 1, scents, 0, 9); }
            else if (q[0] == "colours") { colours = new Color[9]; for (int i = 0; i < 9; i++) colours[i] = Hex(q[i + 1]); }
            else if (q[0] == "city") cities.Add(c = new City { name = q[1], people = q[2], leader = q[3], roof = Hex(q[4]), walls = new[] { Hex(q[5]), Hex(q[6]), Hex(q[7]) } });
            else if (q[0] == "hero") heroes.Add(new Hero { k = q[1], role = q[2], at = q[3], l = F(q[4]), r = F(q[5]), skin = new Color(F(q[6]), F(q[7]), F(q[8])) });
            else if (q[0] == "person") c.persons.Add(q);
            else if (q[0] == "line") c.lines.Add(q);
            else if (q[0] == "curse") c.curses.Add(q);
        }
    }

    // a movement at part u of itself, 0 to 1
    public static void At(string k, float u, float[] o)
    {
        var F = moves[k].f; bool loop = k.EndsWith("Loop"); int n = F.Length;
        float x = loop ? Mathf.Repeat(u, 1) * n : Mathf.Clamp01(u) * (n - 1); int i = (int)x; float t = x - i;
        var a = F[loop ? i % n : Mathf.Min(i, n - 1)]; var b = F[loop ? (i + 1) % n : Mathf.Min(i + 1, n - 1)];
        for (int e = 0; e < 11; e++) o[e] = a[e] + (b[e] - a[e]) * t;
    }
}

// gathers many small shapes into one mesh, so that a whole street is drawn in a few calls
public class Bag
{
    public readonly List<Vector3> v = new(), n = new(); public readonly List<Vector4> uv = new(), uw = new(); public readonly List<Color32> c = new(); public readonly List<int> t = new();
    public readonly List<BoneWeight> w = new();

    public static Color32 Mul(Color32 a, Color b) => new((byte)Mathf.Min(255, a.r * b.r), (byte)Mathf.Min(255, a.g * b.g), (byte)Mathf.Min(255, a.b * b.b), 255);

    public void Add(string k, Vector3 at, Quaternion q, Vector3 s, Color tint, int lod = 0, int bone = -1, int bone2 = 0, float joint = 0)
    {
        var p = Data.parts[k]; int o = v.Count; var idx = p.lod[Mathf.Min(lod, p.lod.Length - 1)]; var map = new int[p.v.Length]; bool flip = s.x * s.y * s.z < 0;
        for (int i = 0; i < idx.Length; i++)
        {
            int j = idx[flip ? i - i % 3 + 2 - i % 3 : i];
            if (map[j] == 0)
            {
                v.Add(at + q * Vector3.Scale(p.v[j], s)); n.Add((q * new Vector3(p.n[j].x / s.x, p.n[j].y / s.y, p.n[j].z / s.z)).normalized);
                c.Add(p.m[j] < 0 ? p.c[j] : Mul(p.c[j], tint)); uv.Add(new Vector4(Mathf.Abs(p.m[j]), 0, 0, 0)); uw.Add(Vector4.zero); map[j] = v.Count - o;
                if (bone >= 0) { float h = joint > 0 ? Mathf.SmoothStep(0, 1, Mathf.InverseLerp(-.03f, .03f, -p.v[j].y - joint)) : 0; w.Add(new BoneWeight { boneIndex0 = bone, weight0 = 1 - h, boneIndex1 = bone2, weight1 = h }); }
            }
            t.Add(o + map[j] - 1);
        }
    }

    public void Quad(Vector3 a, Vector3 b, Vector3 d, Vector3 e, Vector3 nn, Vector2 ua, Vector2 ub, Vector2 ud, Vector2 ue, Color32 col, Vector4 extra)
    {
        int o = v.Count; v.Add(a); v.Add(b); v.Add(d); v.Add(e); for (int i = 0; i < 4; i++) { n.Add(nn); c.Add(col); uw.Add(extra); }
        uv.Add(ua); uv.Add(ub); uv.Add(ud); uv.Add(ue);
        bool ok = Vector3.Dot(Vector3.Cross(b - a, d - a), nn) > 0;
        if (ok) { t.Add(o); t.Add(o + 1); t.Add(o + 2); t.Add(o); t.Add(o + 2); t.Add(o + 3); } else { t.Add(o); t.Add(o + 2); t.Add(o + 1); t.Add(o); t.Add(o + 3); t.Add(o + 2); }
    }

    // a flat piece whose picture is laid out in metres
    public void Flat(float x0, float z0, float x1, float z1, float y, Color32 col) =>
        Quad(new(x0, y, z0), new(x0, y, z1), new(x1, y, z1), new(x1, y, z0), Vector3.up, new(x0, z0), new(x0, z1), new(x1, z1), new(x1, z0), col, Vector4.zero);

    // four walls. uv is in bays and metres; extra is style, chance, width, height
    public void Walls(Vector3 c0, float w_, float h, float d, float bay, Color32 col, float style, float chance)
    {
        for (int f = 0; f < 4; f++)
        {
            float L = f % 2 == 0 ? w_ : d, D = f % 2 == 0 ? d : w_; var nn = Quaternion.Euler(0, f * 90, 0) * Vector3.forward; var r = Quaternion.Euler(0, f * 90, 0) * Vector3.right;
            float b = bay > 0 ? Mathf.Max(2, Mathf.Round(L / bay)) : L; var p = c0 + nn * (D / 2); var x = r * (L / 2); var y = Vector3.up * h;
            Quad(p + x, p - x, p - x + y, p + x + y, nn, new(0, 0), new(b, 0), new(b, h), new(0, h), col, new Vector4(style, chance + f * .17f, L, h));
        }
    }

    public void Box(Vector3 c0, Vector3 s, Color32 col, float style = -1)
    {
        Walls(c0, s.x, s.y, s.z, 0, col, style, 0);
        var a = c0 + new Vector3(-s.x / 2, s.y, -s.z / 2); Quad(a, a + new Vector3(0, 0, s.z), a + new Vector3(s.x, 0, s.z), a + new Vector3(s.x, 0, 0), Vector3.up, new(0, 0), new(0, s.z), new(s.x, s.z), new(s.x, 0), col, new Vector4(-1, 0, s.x, s.y));
    }

    public Mesh Make(string name, bool tangents = false)
    {
        var m = new Mesh { name = name, indexFormat = v.Count > 65000 ? UnityEngine.Rendering.IndexFormat.UInt32 : UnityEngine.Rendering.IndexFormat.UInt16 };
        m.SetVertices(v); m.SetNormals(n); m.SetColors(c); m.SetUVs(0, uv); m.SetUVs(1, uw); m.SetTriangles(t, 0); if (w.Count == v.Count && v.Count > 0) m.boneWeights = w.ToArray(); if (tangents) m.RecalculateTangents(); m.RecalculateBounds(); return m;
    }
}
