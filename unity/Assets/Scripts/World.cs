using System.Collections.Generic;
using UnityEngine;

// The ground, the roads, the towns and the country between them, made a block at a time as you come near
public class World : MonoBehaviour
{
    public const float B = 120, TOWN = 1440; const int REACH = 5;
    public static World I;
    public class Block { public GameObject go, near; public int i, j; public bool town; public List<Vector3> lamps = new(); public List<(Vector3 p, int k)> flowers = new(); public List<(Vector3 p, int k)> shops = new(); }
    public readonly Dictionary<(int, int), Block> blocks = new();
    Material road, pave, grass, wall, thing, paint, water; readonly Queue<(int, int)> todo = new();

    public static float Hash(float a, float b, float c = 0) { float s = Mathf.Sin(a * 127.1f + b * 311.7f + c * 74.7f) * 43758.55f; return s - Mathf.Floor(s); }
    public static int TownI(float x) => Mathf.RoundToInt(x / TOWN);
    public static City TownAt(float x, float z) { int a = TownI(x), b = TownI(z); return Data.cities[((a * 3 + b * 5) % 8 + 8) % 8]; }
    static float FromTown(float x, float z) => Mathf.Max(Mathf.Abs(x - TownI(x) * TOWN), Mathf.Abs(z - TownI(z) * TOWN));
    public static bool InTown(float x, float z) => FromTown(x, z) < 360;
    static bool Town(int i, int j) => InTown((i + .5f) * B, (j + .5f) * B);
    static bool Mod12(int i) => ((i % 12) + 12) % 12 == 0;
    // does a street run along the left side of block i, j? and along its bottom?
    static bool StreetX(int i, int j) => Town(i, j) || Town(i - 1, j) || Mod12(i);
    static bool StreetZ(int i, int j) => Town(i, j) || Town(i, j - 1) || Mod12(j);
    static float S(float a, float b, float x) { x = Mathf.Clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); }

    public static float River(float x, float z) { float k = Mathf.Floor(z / TOWN); return Mathf.Abs(z - (k + .5f) * TOWN - 70 * Mathf.Sin(x * .005f + k * 2)); }

    // how high the land is. Streets and towns stay level; the hills begin where they end
    public static float H(float x, float z)
    {
        float tr = Mathf.Min(Mathf.Abs(x - TownI(x) * TOWN), Mathf.Abs(z - TownI(z) * TOWN)), d = River(x, z), m = S(390, 640, FromTown(x, z)) * S(12, 120, tr);
        float h = m < .001f ? 0 : m * (Mathf.PerlinNoise(x * .0042f + 91, z * .0042f + 37) * 62 - 17 + Mathf.PerlinNoise(x * .017f + 9, z * .017f + 51) * 9) * S(20, 190, d);
        return h - .06f - 6.5f * S(30, 9, d);
    }

    Material Mat(string shader, string tex = null, float size = .25f, float gain = 2)
    {
        var m = new Material(Resources.Load<Shader>(shader)); if (tex != null) { m.SetTexture("_MainTex", T("c_" + tex)); m.SetTexture("_Bump", T("n_" + tex)); m.SetFloat("_Size", size); m.SetFloat("_Gain", gain); }
        return m;
    }
    static Texture2D T(string n) => Resources.Load<Texture2D>("tex/" + n);

    public Material Thing => thing;

    void Awake()
    {
        I = this; road = Mat("Ground", "road", .14f, 1.25f); pave = Mat("Ground", "pave", .34f); grass = Mat("Ground", "grass", .22f); grass.SetFloat("_Land", 1); grass.SetTexture("_Rock", T("c_rock")); paint = Mat("Ground", "road", .3f, 1.9f); thing = Mat("Thing"); water = Mat("Water"); wall = Mat("Wall");
        for (int i = 0; i < 4; i++) { wall.SetTexture("_W" + i, T("c_wall" + i)); wall.SetTexture("_N" + i, T("n_wall" + i)); }
        wall.SetTexture("_Plain", T("c_plaster"));
    }

    public void Around(Vector3 p, bool now)
    {
        int ci = Mathf.FloorToInt(p.x / B), cj = Mathf.FloorToInt(p.z / B); var gone = new List<(int, int)>();
        foreach (var (k, b) in blocks) { int d = Mathf.Max(Mathf.Abs(k.Item1 - ci), Mathf.Abs(k.Item2 - cj)); if (d > REACH + 1) gone.Add(k); else if (b.near && b.near.activeSelf != d < 2) b.near.SetActive(d < 2); }
        foreach (var k in gone) { foreach (var f in blocks[k].go.GetComponentsInChildren<MeshFilter>(true)) Destroy(f.sharedMesh); Destroy(blocks[k].go); blocks.Remove(k); }
        todo.Clear(); for (int r = 0; r <= REACH; r++) for (int a = -r; a <= r; a++) for (int b = -r; b <= r; b++) if (Mathf.Max(Mathf.Abs(a), Mathf.Abs(b)) == r && !blocks.ContainsKey((ci + a, cj + b))) { if (now && r < 2) Make(ci + a, cj + b, r < 2); else todo.Enqueue((ci + a, cj + b)); }
        here = (ci, cj);
    }
    (int, int) here; float t;
    void Update()
    {
        var p = Game.I.Here; var k = (Mathf.FloorToInt(p.x / B), Mathf.FloorToInt(p.z / B)); if (k != here) Around(p, false);
        if (todo.Count > 0 && (t += Time.deltaTime) > .03f) { t = 0; var q = todo.Dequeue(); if (!blocks.ContainsKey(q)) Make(q.Item1, q.Item2, Mathf.Max(Mathf.Abs(q.Item1 - here.Item1), Mathf.Abs(q.Item2 - here.Item2)) < 2); }
    }

    GameObject Put(Transform at, string name, Bag b, Material m, bool solid, bool tangents = false)
    {
        if (b.v.Count == 0) return null; var g = new GameObject(name); g.transform.SetParent(at, false); var mesh = b.Make(name, tangents); g.AddComponent<MeshFilter>().sharedMesh = mesh; var r = g.AddComponent<MeshRenderer>(); r.sharedMaterial = m;
        if (solid) g.AddComponent<MeshCollider>().sharedMesh = mesh; return g;
    }

    void Make(int i, int j, bool near)
    {
        float x0 = i * B, z0 = j * B; bool town = Town(i, j); var city = TownAt(x0 + 60, z0 + 60); var R = new System.Random(i * 73856093 ^ j * 19349663); float rnd() => (float)R.NextDouble();
        var b = new Block { i = i, j = j, town = town, go = new GameObject($"block {i} {j}"), near = new GameObject("near") }; var T_ = b.go.transform; T_.SetParent(transform); T_.position = new Vector3(x0, 0, z0); b.near.transform.SetParent(T_, false); blocks[(i, j)] = b;
        Bag ro = new(), pv = new(), gr = new(), wa = new(), th = new(), sm = new(), ln = new(); var W = new Color32(255, 255, 255, 255); var grey = new Color32(150, 150, 152, 255); var col = new Color32(196, 190, 182, 255);
        // streets: this block owns the ones on its left and its bottom, and the crossing at that corner
        bool sx = StreetX(i, j), sz = StreetZ(i, j), wideX = Town(i, j) || Town(i - 1, j), wideZ = Town(i, j) || Town(i, j - 1);
        if (sx) { float w = wideX ? 6 : 4.5f; ro.Flat(-w, 6, w, B - 6, 0, grey); Lines(ln, w, true); if (!wideX) Bridge(wa, x0, z0); }
        if (sz) { float w = wideZ ? 6 : 4.5f; ro.Flat(6, -w, B - 6, w, 0, grey); Lines(ln, w, false); }
        if (sx || sz || StreetX(i, j - 1) || StreetZ(i - 1, j)) ro.Flat(-6, -6, 6, 6, 0, grey);
        if (wideX && wideZ) for (int k = 0; k < 8; k++) { float u = -5 + k * 1.3f; ln.Flat(u, 6.4f, u + .6f, 8.8f, .012f, W); ln.Flat(6.4f, u, 8.8f, u + .6f, .012f, W); }

        if (town) Blocks(b, city, rnd, pv, gr, wa, th, sm, W, col);
        else
        {
            const int N = 24; float q = B / N; var green = Color.Lerp(new Color(.34f, .46f, .20f), new Color(.52f, .50f, .24f), Hash(TownI(x0), TownI(z0)) * .7f);
            for (int a = 0; a <= N; a++) for (int c = 0; c <= N; c++)
                {
                    float x = c * q, z = a * q, h = H(x0 + x, z0 + z); var nn = new Vector3(H(x0 + x - 2, z0 + z) - H(x0 + x + 2, z0 + z), 4, H(x0 + x, z0 + z - 2) - H(x0 + x, z0 + z + 2)).normalized;
                    gr.v.Add(new Vector3(x, h, z)); gr.n.Add(nn); gr.uv.Add(new Vector4(x0 % 100 + x, z0 % 100 + z, 0, 0)); gr.uw.Add(Vector4.zero); gr.c.Add(Color.Lerp(green, new Color(.55f, .56f, .30f), Mathf.PerlinNoise((x0 + x) * .03f + 5, (z0 + z) * .03f + 5) * .6f));
                    if (a < N && c < N) { int o = a * (N + 1) + c; gr.t.AddRange(new[] { o, o + N + 1, o + 1, o + 1, o + N + 1, o + N + 2 }); }
                }
            Wild(b, rnd, x0, z0, th, sm);
            if (River(x0 + 60, z0 + 60) < 170) { var w = new Bag(); w.Flat(0, 0, B, B, -2, W); Put(T_, "water", w, water, false).GetComponent<MeshRenderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off; }
        }
        Put(T_, "road", ro, road, true); var l_ = Put(T_, "lines", ln, paint, false); if (l_) l_.GetComponent<MeshRenderer>().shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        Put(T_, "pavement", pv, pave, true); Put(T_, "land", gr, grass, true); Put(T_, "walls", wa, wall, false, true); Put(T_, "things", th, thing, false); Put(b.near.transform, "small", sm, thing, false); b.near.SetActive(near);
    }

    static void Lines(Bag b, float w, bool alongZ)
    {
        void L(float a0, float u0, float a1, float u1, Color32 c) { if (alongZ) b.Flat(a0, u0, a1, u1, .012f, c); else b.Flat(u0, a0, u1, a1, .012f, c); }
        var W = new Color32(255, 255, 255, 255); var Y = new Color32(255, 196, 60, 255); for (float u = 10; u < B - 10; u += 7) L(-.08f, u, .08f, u + 3, Y); L(-w + .35f, 9, -w + .47f, B - 9, W); L(w - .47f, 9, w - .35f, B - 9, W);
    }

    // where the river runs under the road there is a deck, rails and legs
    static void Bridge(Bag b, float x0, float z0)
    {
        var c = new Color32(168, 166, 160, 255); for (float z = 0; z < B; z += 6)
        {
            if (H(x0 + 12, z0 + z + 3) > -1f) continue; b.Box(new Vector3(0, -.72f, z + 3), new Vector3(10.4f, .68f, 6.02f), c); foreach (float s in new[] { -5.1f, 5.1f }) { b.Box(new Vector3(s, 0, z + 3), new Vector3(.28f, .34f, 6.02f), c); b.Box(new Vector3(s, .95f, z + 3), new Vector3(.12f, .1f, 6.02f), c); b.Box(new Vector3(s, .3f, z + 3), new Vector3(.12f, .7f, .12f), c); }
            if ((int)(z0 + z) % 18 == 0) foreach (float s in new[] { -3.4f, 3.4f }) b.Box(new Vector3(s, -8, z + 3), new Vector3(1.1f, 7.4f, 1.1f), c);
        }
    }

    void Solid(Transform at, Vector3 c, Vector3 s) { var k = at.gameObject.AddComponent<BoxCollider>(); k.center = c; k.size = s; }

    void Blocks(Block b, City city, System.Func<float> rnd, Bag pv, Bag gr, Bag wa, Bag th, Bag sm, Color32 W, Color32 stone)
    {
        const float K = .15f, lo = 6, hi = B - 6; var T_ = b.go.transform; float x0 = T_.position.x, z0 = T_.position.z;
        pv.Flat(lo, lo, hi, hi, K, stone); foreach (var (p, q, n) in new[] { (new Vector3(lo, 0, lo), new Vector3(hi, 0, lo), Vector3.back), (new Vector3(lo, 0, hi), new Vector3(hi, 0, hi), Vector3.forward), (new Vector3(lo, 0, lo), new Vector3(lo, 0, hi), Vector3.left), (new Vector3(hi, 0, lo), new Vector3(hi, 0, hi), Vector3.right) }) pv.Quad(p, q, q + Vector3.up * K, p + Vector3.up * K, n, new(0, 0), new(108, 0), new(108, K), new(0, K), stone, Vector4.zero);
        var c0 = new Vector2(TownI(x0 + 60) * TOWN, TownI(z0 + 60) * TOWN); float d = Mathf.Max(Mathf.Abs(x0 + 60 - c0.x), Mathf.Abs(z0 + 60 - c0.y)); bool pad = b.i == Mathf.RoundToInt(c0.x / B) - 1 && b.j == Mathf.RoundToInt(c0.y / B), park = pad || Hash(b.i, b.j, 3) > .86f && d > 100;
        var green = new Color32(112, 140, 70, 255); float g0 = park ? 11 : 29; gr.Flat(g0, g0, B - g0, B - g0, K + .01f, green);
        int trees = park ? 26 : 9; for (int k = 0; k < trees; k++) { float x = Mathf.Lerp(g0 + 2, B - g0 - 2, rnd()), z = Mathf.Lerp(g0 + 2, B - g0 - 2, rnd()); if (pad && (new Vector2(x, z) - new Vector2(96, 60)).sqrMagnitude < 260) continue; th.Add(rnd() < .7f ? "oak" : "acacia", new(x, K, z), Quaternion.Euler(0, rnd() * 360, 0), Vector3.one * (6 + rnd() * 4), Tree(rnd()), 1); if (park) Solid(T_, new(x, 2, z), new(.6f, 4, .6f)); }
        for (int k = 0; k < (park ? 160 : 40); k++) { float x = Mathf.Lerp(g0, B - g0, rnd()), z = Mathf.Lerp(g0, B - g0, rnd()); sm.Add("grass", new(x, K, z), Quaternion.Euler(0, rnd() * 360, 0), Vector3.one * (.5f + rnd() * .5f), new Color(.5f, .72f, .3f)); }
        if (pad) { th.Add("pad", new(96, K + .02f, 60), Quaternion.identity, Vector3.one, Color.white); }
        if (park) { for (int k = 0; k < 18; k++) Flower(b, sm, new(Mathf.Lerp(14, 106, rnd()), K, Mathf.Lerp(14, 106, rnd())), (int)(rnd() * 9)); th.Add("censer", new(60, K, 60), Quaternion.identity, Vector3.one * 1.4f, Color.white); Solid(T_, new(60, 2, 60), new(4, 4, 4)); }
        else
            for (int f = 0; f < 4; f++) // houses shoulder to shoulder round the block
            {
                var rot = Quaternion.Euler(0, f * 90, 0); float from = f % 2 == 0 ? -49 : -32, to = -from;
                while (to - from > 9)
                {
                    float w = Mathf.Min(to - from, 14 + rnd() * 13); if (to - from - w < 9) w = to - from; float dp = 15 + rnd() * 2.5f; int fl = Mathf.Max(2, Mathf.RoundToInt(Mathf.Lerp(20, 3, d / 330) * (.35f + rnd() * .95f))); float h = 4.3f + fl * 3; int st = fl > 9 && rnd() < .55f ? 0 : 1 + (int)(rnd() * 2.99f);
                    var tint = city.walls[(int)(rnd() * 2.99f)] * (.82f + rnd() * .3f); tint.a = 1; var at = new Vector3(60, K - .3f, 60) + rot * new Vector3(from + w / 2, 0, 50 - dp / 2); wa.Walls(at, f % 2 == 0 ? w : dp, h + .3f, f % 2 == 0 ? dp : w, 3.1f, tint, st, Mathf.Floor(rnd() * 60) / 61);
                    var top = at + Vector3.up * (h + .25f); var sz = f % 2 == 0 ? new Vector3(w, .7f, dp) : new Vector3(dp, .7f, w); wa.Box(top, sz, Color.Lerp(tint, city.roof, .55f)); wa.Box(top + new Vector3((rnd() - .5f) * 5, .6f, (rnd() - .5f) * 5), new Vector3(3 + rnd() * 2, 2.4f, 3 + rnd() * 2), Color.Lerp(tint, Color.grey, .5f)); if (fl > 12) wa.Box(top + Vector3.up * .6f, new Vector3(.16f, 8 + rnd() * 8, .16f), Color.grey);
                    if (rnd() < .7f) th.Add("rooftop", top + new Vector3(2, .7f, -2), rot, Vector3.one, Color.white, 2);
                    Solid(T_, at + Vector3.up * (h / 2), new Vector3(sz.x, h + .6f, sz.z));
                    int n = Mathf.Max(2, Mathf.RoundToInt(w / 3.1f)); float bw = w / n; bool balc = st > 0 && rnd() < .5f; for (int y = 1; y < Mathf.Min(fl, 8); y++) for (int k = 0; k < n; k++) { float u = from + (k + .5f) * bw; var p = new Vector3(60, K + 4.3f + (y - 1) * 3, 60) + rot * new Vector3(u, 0, 50.02f); if (balc && (k + f) % 2 == 0) sm.Add("balcony", p + Vector3.up * .1f, rot, Vector3.one, new Color(.75f, .75f, .77f), 1); else if (rnd() < .09f) sm.Add("cooler", p + Vector3.up * .25f, rot, Vector3.one, Color.white, 1); }
                    if (rnd() < .5f) { var p = new Vector3(60, K + 2.9f, 60) + rot * new Vector3(from + w / 2, 0, 50.02f); sm.Add("awning", p, rot, new Vector3(1.3f, 1, 1.1f), Data.colours[(int)(rnd() * 8.99f)], 0); }
                    if (rnd() < .22f) b.shops.Add((T_.position + new Vector3(60, K, 60) + rot * new Vector3(from + w / 2, 0, 51.5f), (int)(rnd() * 2.99f)));
                    from += w;
                }
            }
        // along the kerb
        for (int f = 0; f < 4; f++)
        {
            var rot = Quaternion.Euler(0, f * 90, 0); for (int k = 0; k < 13; k++)
            {
                var p = new Vector3(60, K, 60) + rot * new Vector3(-48 + k * 8, 0, 53.1f); float u = rnd();
                if (k % 3 == 0) { th.Add("lamp", p, rot * Quaternion.Euler(0, 90, 0), Vector3.one * 1.1f, Color.white, 1); b.lamps.Add(T_.position + p + rot * new Vector3(0, 5.2f, 1.1f)); Solid(T_, p + Vector3.up * 2.5f, new(.24f, 5, .24f)); }
                else if (k % 3 == 1) { th.Add("oak", p, Quaternion.Euler(0, u * 360, 0), Vector3.one * (4.6f + u * 1.6f), Tree(u), 1); Solid(T_, p + Vector3.up * 1.5f, new(.4f, 3, .4f)); }
                else if (u < .35f) { sm.Add("bench", p + rot * Vector3.back * .4f, rot, Vector3.one, Color.white); Solid(T_, p + rot * Vector3.back * .4f + Vector3.up * .3f, f % 2 == 0 ? new(1.8f, .6f, .6f) : new(.6f, .6f, 1.8f)); }
                else if (u < .6f) Loose(b, "bin", T_.position + p, .28f, .95f, 9); else if (u < .8f) Loose(b, "pot", T_.position + p, .34f, .7f, 16);
            }
        }
    }

    static Color Tree(float u) => Color.Lerp(new Color(.72f, .95f, .55f), new Color(1.25f, .9f, .45f), u > .82f ? 1 : u * .5f);

    // something you can knock over. Unity's own physics does the rest
    void Loose(Block b, string k, Vector3 p, float r, float h, float mass)
    {
        var g = new GameObject(k); g.transform.SetParent(b.near.transform); g.transform.position = p; var q = new Bag(); q.Add(k, Vector3.zero, Quaternion.identity, Vector3.one * (k == "pot" ? 1.2f : 1), k == "pot" ? new Color(.45f, .65f, .35f) : Color.white); g.AddComponent<MeshFilter>().sharedMesh = q.Make(k); g.AddComponent<MeshRenderer>().sharedMaterial = thing;
        var c = g.AddComponent<CapsuleCollider>(); c.radius = r; c.height = h; c.center = Vector3.up * h / 2; var box = g.AddComponent<BoxCollider>(); box.center = new(0, .1f, 0); box.size = new(r * 1.7f, .2f, r * 1.7f); var rb = g.AddComponent<Rigidbody>(); rb.mass = mass; rb.Sleep();
    }

    static void Flower(Block b, Bag sm, Vector3 p, int k) { sm.Add("flower", p, Quaternion.Euler(0, p.x * 50, 0), Vector3.one * .8f, Data.colours[k]); b.flowers.Add((b.go.transform.position + p, k)); }

    void Wild(Block b, System.Func<float> rnd, float x0, float z0, Bag th, Bag sm)
    {
        bool Free(float x, float z, float m) => !(StreetX(b.i, b.j) && x < 7 + m || StreetZ(b.i, b.j) && z < 7 + m || StreetX(b.i + 1, b.j) && x > B - 7 - m || StreetZ(b.i, b.j + 1) && z > B - 7 - m) && H(x0 + x, z0 + z) > -1.2f;
        float wood = Mathf.PerlinNoise(x0 * .0021f + 3, z0 * .0021f + 8); int n = (int)(wood * wood * 90); for (int k = 0; k < n; k++)
        {
            float x = rnd() * B, z = rnd() * B, u = rnd(); if (!Free(x, z, 4)) continue; float h = H(x0 + x, z0 + z); string kind = wood > .55f && u < .5f ? "pine" : u < .85f ? "oak" : "acacia"; float s = 7 + rnd() * 6; th.Add(kind, new(x, h - .15f, z), Quaternion.Euler(0, u * 999, 0), Vector3.one * s, Tree(rnd()), 1); Solid(b.go.transform, new(x, h + 2, z), new(.06f * s, 5, .06f * s));
        }
        for (int k = 0; k < 7; k++) { float x = rnd() * B, z = rnd() * B; if (Free(x, z, 1)) th.Add(k < 3 ? "rock" : "shrub", new(x, H(x0 + x, z0 + z) - .1f, z), Quaternion.Euler(0, rnd() * 360, 0), Vector3.one * (.8f + rnd() * 1.6f), k < 3 ? new Color(.8f, .78f, .74f) : Tree(rnd())); }
        for (int k = 0; k < 420; k++) { float x = rnd() * B, z = rnd() * B; if (Free(x, z, 0)) sm.Add("grass", new(x, H(x0 + x, z0 + z) - .02f, z), Quaternion.Euler(0, rnd() * 360, 0), Vector3.one * (.6f + rnd() * .8f), new Color(.55f + rnd() * .2f, .74f, .3f)); }
        int scent = (int)(Hash(TownI(x0), TownI(z0), 7) * 8.99f); for (int k = 0; k < 14; k++) { float x = rnd() * B, z = rnd() * B; if (Free(x, z, 1)) Flower(b, sm, new(x, H(x0 + x, z0 + z), z), k < 10 ? scent : (int)(rnd() * 8.99f)); }
        if (rnd() < .14f && Free(70, 64, 10)) { th.Add("tent", new(70, H(x0 + 70, z0 + 64), 64), Quaternion.Euler(0, rnd() * 360, 0), Vector3.one, new Color(.85f, .7f, .5f), 1); Solid(b.go.transform, new(70, H(x0 + 70, z0 + 64) + 1, 64), new(3, 2, 3)); }
    }

    public Block At(Vector3 p) => blocks.TryGetValue((Mathf.FloorToInt(p.x / B), Mathf.FloorToInt(p.z / B)), out var b) ? b : null;
    // the nearest place on a street, and which way it runs
    public static (Vector3 p, bool alongZ) Street(Vector3 p)
    {
        int i = Mathf.RoundToInt(p.x / B), j = Mathf.RoundToInt(p.z / B), bi = Mathf.FloorToInt(p.x / B), bj = Mathf.FloorToInt(p.z / B); bool x = StreetX(i, bj), z = StreetZ(bi, j); float dx = Mathf.Abs(p.x - i * B), dz = Mathf.Abs(p.z - j * B);
        if (x && (!z || dx <= dz)) return (new Vector3(i * B, 0, p.z), true); if (z) return (new Vector3(p.x, 0, j * B), false);
        float tx = TownI(p.x) * TOWN, tz = TownI(p.z) * TOWN; return Mathf.Abs(p.x - tx) < Mathf.Abs(p.z - tz) ? (new Vector3(tx, 0, p.z), true) : (new Vector3(p.x, 0, tz), false);
    }
    public static bool OnX(int i, int j) => StreetX(i, j); public static bool OnZ(int i, int j) => StreetZ(i, j);
}
