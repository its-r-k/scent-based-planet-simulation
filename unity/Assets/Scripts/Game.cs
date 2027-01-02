using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using static UnityEngine.Mathf;

// You, the people round you, the traffic, and what happens between you. The buttons are in the page (WebGLTemplates)
public class Game : MonoBehaviour
{
    public static Game I; public Camera Cam; public Person Me; public Ride On; Eye eye; Sky sky; CharacterController cc; Transform crowd; AudioSource au;
#if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")] static extern void MivangTell(string k, string v);
#else
    static void MivangTell(string k, string v) => Debug.Log(k + ": " + v);
#endif
    readonly List<Person> folk = new(); readonly List<Walk> walks = new(); readonly List<Ride> rides = new(); readonly int[] scent = new int[9]; readonly HashSet<Vector3> picked = new(); readonly List<(Transform t, Vector3 a, Vector3 b, float s, float n)> shots = new(); Part_ parts;
    class Walk { public Person p; public int bi, bj; public float s, sgn, pause; }
    class Part_ { public Mesh arrow; }
    Vector2 move; bool gas, brake, run; float yaw = 0, pitch = 12, dist = 4.6f, vy, shake, kick, hpv = 10, want, cool, spawn, hudT, saveT, frames, slowT, regen; int money = 120, quality = 2, kills; string hero = ""; bool swimming, ready; Vector3 vel; string lastHud = "";
    public Vector3 Here => On ? On.transform.position : Me ? Me.transform.position : new Vector3(9, 0, 9);

    void Awake()
    {
        I = this; Application.targetFrameRate = -1; QualitySettings.vSyncCount = 1; Time.fixedDeltaTime = 1f / 50; Time.maximumDeltaTime = .1f; Physics.IgnoreLayerCollision(8, 9); Physics.IgnoreLayerCollision(8, 8);
        new GameObject("world").AddComponent<World>(); crowd = new GameObject("crowd").transform;
        var c = new GameObject("camera"); Cam = c.AddComponent<Camera>(); Cam.nearClipPlane = .15f; Cam.farClipPlane = 1500; Cam.allowHDR = true; Cam.allowMSAA = true; eye = c.AddComponent<Eye>(); c.AddComponent<AudioListener>(); au = gameObject.AddComponent<AudioSource>(); au.spatialBlend = 0;
        sky = gameObject.AddComponent<Sky>(); sky.Begin(); Quality(2);
        money = PlayerPrefs.GetInt("money", 120); hero = PlayerPrefs.GetString("hero", "d"); for (int i = 0; i < 9; i++) scent[i] = PlayerPrefs.GetInt("s" + i, i == 0 ? 2 : 0);
        Vector3 at = new(8.6f, .2f, 20); Become(hero, at); World.I.Around(at, true); parts = new Part_(); var b = new Bag(); b.Add("arrow", Vector3.zero, Quaternion.identity, Vector3.one * 1.6f, Color.white); parts.arrow = b.Make("arrow");
        Park("car", new(4.2f, .1f, 30), 0, Data.colours[3]); Park("scooter", new(5.1f, .1f, 22), 0, Data.colours[2]); Park("horse", new(4.6f, .1f, 15), 0, new(.62f, .42f, .28f)); Park("heli", new(-24, .3f, 60), 20, new(.72f, .12f, .12f)); ready = true; Sounds();
        var l = new List<string>(); foreach (var h in Data.heroes) l.Add(h.k + ":" + h.role); MivangTell("ready", string.Join("|", l)); Note("Welcome to " + World.TownAt(at.x, at.z).name + ". Pick scents, sell them, ride anything.");
    }
    Ride Park(string k, Vector3 p, float y, Color c) { var r = Ride.Make(k, p, y, c, crowd); rides.Add(r); return r; }

    void Become(string k, Vector3 at)
    {
        float y = Me ? Me.transform.eulerAngles.y : 0; if (Me) DestroyImmediate(Me.gameObject); hero = Data.heroes.Exists(q => q.k == k) ? k : "d"; Me = Person.Make(transform, 7, hero, null); Me.transform.SetPositionAndRotation(at, Quaternion.Euler(0, y, 0)); Me.h = 1.12f;
        cc = Me.gameObject.AddComponent<CharacterController>(); float s = Me.transform.localScale.x; cc.height = 1.02f; cc.radius = .17f; cc.center = new(0, .53f, 0); cc.stepOffset = .28f; cc.slopeLimit = 52; cc.skinWidth = .03f; PlayerPrefs.SetString("hero", hero);
    }

    // ---- what the page tells us
    public void In(string s)
    {
        var q = s.Split(' '); float f(int i) => float.Parse(q[i], System.Globalization.CultureInfo.InvariantCulture);
        switch (q[0])
        {
            case "move": move = Vector2.ClampMagnitude(new(f(1), f(2)), 1); run = q.Length > 3 && q[3] == "1"; break;
            case "look": yaw += f(1); pitch = Clamp(pitch - f(2), -28, 70); idle = 0; break;
            case "zoom": dist = Clamp(dist * f(1), 2.2f, 12); break;
            case "gas": gas = q[1] == "1"; break;
            case "lift": if (On) On.lift = f(1); break;
            case "brake": brake = q[1] == "1"; break;
            case "jump": if (!On) { if (swimming) vy = 3; else if (cc.isGrounded || vy > -.6f && vy <= 0) { vy = 6.4f; Play("step", .5f); } } break;
            case "hit": Hit(); break;
            case "act": Act(); break;
            case "ride": Mount(); break;
            case "hero": if (!On) Become(q[1], Me.transform.position); break;
            case "time": sky.hour = f(1); break;
            case "quality": Quality((int)f(1)); auto = false; break;
            case "sell": Sell(); break;
            case "at": Warp(new(f(1), 1, f(2))); break;      // only used by the tests
            case "yaw": yaw = f(1); pitch = f(2); break;
            case "state": var p = Here; MivangTell("state", $"{p.x:0.0} {p.y:0.0} {p.z:0.0} v {(On ? On.v : Me.speed):0.0} on {(On ? On.k : "-")} money {money} folk {folk.Count} rides {rides.Count} blocks {World.I.blocks.Count} want {want:0.0} hp {hpv:0.0} kills {kills} quality {quality} fps {1 / Max(.001f, smooth):0}"); break;
        }
    }
    void Warp(Vector3 p) { if (On) { On.rb.position = p; On.transform.position = p; } else { cc.enabled = false; Me.transform.position = p; cc.enabled = true; vy = 0; } World.I.Around(p, true); }

    void Quality(int q)
    {
        quality = q = Clamp(q, 0, 2); QualitySettings.shadows = q == 0 ? ShadowQuality.HardOnly : ShadowQuality.All; QualitySettings.shadowResolution = q == 2 ? ShadowResolution.High : ShadowResolution.Medium; QualitySettings.shadowDistance = new[] { 38, 70, 110 }[q]; QualitySettings.shadowCascades = q == 2 ? 2 : 1; QualitySettings.antiAliasing = q == 2 ? 2 : 0; QualitySettings.pixelLightCount = q; QualitySettings.anisotropicFiltering = AnisotropicFiltering.Enable; QualitySettings.skinWeights = SkinWeights.TwoBones; eye.steps = q == 0 ? 0 : 4; More.Mips(q == 0 ? 1 : 0); MivangTell("quality", q.ToString());
    }
    bool auto = true; float smooth = .016f, idle;

    // ---- things you can do here
    (string label, System.Action go) Near()
    {
        var p = Here; if (On) return (null, null); Person b = null; float bd = 3.2f; foreach (var q in folk) { if (!q || q.gone || q.warden) continue; float d = (q.transform.position - p).magnitude; if (d < bd) { bd = d; b = q; } }
        var k = World.I.At(p); if (k != null) { foreach (var (at, n) in k.shops) if ((at - p).sqrMagnitude < 9) return (Count() > 0 ? "Sell scents" : "Ask the price", Sell); foreach (var (at, n) in k.flowers) if (!picked.Contains(at) && (at - p).sqrMagnitude < 4) { var a = at; int m = n; return ("Pick " + Data.scents[m], () => Pick(a, m)); } }
        if (b) return ("Talk to " + b.who, () => Talk(b)); return (null, null);
    }
    int Count() { int n = 0; foreach (var x in scent) n += x; return n; }
    int Price(int k, Vector3 p) => 4 + (int)(World.Hash(World.TownI(p.x), World.TownI(p.z), k) * 26) + k;
    void Act() { var (_, go) = Near(); go?.Invoke(); Hud(true); }
    void Pick(Vector3 at, int k) { picked.Add(at); scent[k]++; Play("pick", .5f); Note("You picked " + Data.scents[k] + ". It sells for " + Price(k, at) + " here."); }
    void Sell()
    {
        var p = Here; var c = World.TownAt(p.x, p.z); if (Count() == 0) { int b = 0; for (int i = 1; i < 9; i++) if (Price(i, p) > Price(b, p)) b = i; Note("In " + c.name + " they pay most for " + Data.scents[b] + ": " + Price(b, p) + " pearls."); return; }
        int sum = 0, n = Count(); for (int i = 0; i < 9; i++) { sum += scent[i] * Price(i, p); scent[i] = 0; } money += sum; Play("coin", .6f); Note($"Sold {n} {(n == 1 ? "scent" : "scents")} for {sum} pearls.");
    }
    void Talk(Person q)
    {
        q.talk = 4.5f; q.transform.rotation = Quaternion.LookRotation(Flat(Here - q.transform.position)); var w = walks.Find(x => x.p == q); if (w != null) w.pause = 5; var l = q.angry > 0 ? q.city.curses : q.city.lines; var x = l[Random.Range(0, l.Count)]; MivangTell("say", q.who + ", " + q.role + "\t" + x[1] + "\t" + x[2]);
    }
    static Vector3 Flat(Vector3 v) { v.y = 0; return v.sqrMagnitude < .0001f ? Vector3.forward : v.normalized; }
    void Note(string s) => MivangTell("note", s);

    void Mount()
    {
        if (On) { var r = On; if (Abs(r.v) > 6) { Note("Slow down first."); return; } if (r.k == "heli" && r.high > 1.5f) { Note("Hold Down and land first."); return; } Show(true); r.lift = 0; r.driven = false; r.v = 0; On = null; Me.seat = null; Me.transform.SetParent(transform); Vector3 a = r.transform.position, side = -r.transform.right * (r.k == "heli" ? 2.2f : r.k == "car" ? 1.6f : 1.1f); if (Physics.CheckCapsule(a + side + Vector3.up * .6f, a + side + Vector3.up * 1.5f, .25f, 1 | 1 << 9)) side = -side; Me.transform.SetPositionAndRotation(a + side + Vector3.up * .15f, Quaternion.Euler(0, r.Yaw, 0)); cc.enabled = true; vy = 0; return; }
        var b = Close(); if (!b) return; if (b.traffic) { b.traffic = false; Wanted(1, "You took somebody's car."); } On = b; b.driven = true; b.v = 0; b.rb.isKinematic = false; cc.enabled = false; Me.seat = b.k; yaw = b.Yaw; Me.speed = 0; Me.swim = false; swimming = false; Show(b.k is not ("car" or "heli")); if (b.k == "heli") Note("Hold Up until the blades bite. Then Forward."); Play("door", .5f); Hud(true);
    }
    Ride Close() { Ride b = null; float bd = 4.2f; foreach (var r in rides) if (r && Abs(r.v) < 5) { float d = (r.transform.position - Here).magnitude - (r.k == "heli" ? 2 : 0); if (d < bd) { bd = d; b = r; } } return b; }
    void Show(bool o) { foreach (var q in Me.GetComponentsInChildren<Renderer>()) q.enabled = o; }
    public void Lost() { Show(true); On = null; Me.seat = null; Me.transform.SetParent(transform); cc.enabled = true; Warp(new(8.6f, 1, 20)); }
    public void Crash(float v) { shake = Max(shake, Min(1, v / 18)); Play("crash", Min(1, v / 15)); if (v > 9) Hurt((v - 8) * .25f); }

    void Hit()
    {
        if (On || Me.swing >= 0 || swimming) return; Me.swing = 0; Me.transform.rotation = Quaternion.Euler(0, yaw, 0); Play("swing", .5f); bool far = hero is "c" or "e" or "f"; var f = Quaternion.Euler(0, yaw, 0) * Vector3.forward; var at = Here + Vector3.up * 1.2f;
        if (far) { Person best = null; float bs = .965f; foreach (var q in folk) { if (!q || q.gone) continue; var d = q.transform.position + Vector3.up - at; float m = d.magnitude; if (m < (hero == "e" ? 60 : 42)) { float c = Vector3.Dot(d / m, f); if (c > bs && !Physics.Raycast(at, d / m, m - .5f, 1)) { bs = c; best = q; } } } Shoot(at + f * .5f, best ? best.transform.position + Vector3.up * 1.2f : at + f * 40); if (best) Struck(best, f * 3, hero == "e" ? 2 : 1, true); return; }
        float r = hero == "a" ? 3.4f : hero == "b" ? 2.7f : 2.1f; var c0 = at + f * (hero == "a" ? 3.5f : 1.1f); foreach (var q in folk.ToArray()) if (q && !q.gone && (q.transform.position + Vector3.up - c0).magnitude < r) Struck(q, f * 4, hero == "b" ? 2 : 1, true); if (hero == "a") shake = .3f;
        foreach (var k in Physics.OverlapSphere(c0, 1.1f, ~(1 << 8))) if (k.attachedRigidbody && !k.attachedRigidbody.GetComponent<Ride>()) k.attachedRigidbody.AddForce(f * 60 + Vector3.up * 30, ForceMode.Impulse);
    }
    void Shoot(Vector3 a, Vector3 b) { var g = new GameObject("arrow"); g.AddComponent<MeshFilter>().sharedMesh = parts.arrow; g.AddComponent<MeshRenderer>().sharedMaterial = World.I.Thing; g.transform.SetPositionAndRotation(a, Quaternion.LookRotation(b - a)); shots.Add((g.transform, a, b, Time.time, (b - a).magnitude / 70)); }

    public void Struck(Person q, Vector3 push, int dmg, bool mine)
    {
        if (q.gone) return; q.hp -= dmg; q.hurt = .45f; q.angry = 60; Play("thud", .7f); if (mine) shake = Max(shake, .18f); foreach (var w in walks) if (w.p && w.p != q && !w.p.warden && (w.p.transform.position - q.transform.position).sqrMagnitude < 400) w.p.flee = 9;
        if (q.hp > 0) { q.flee = 8; if (mine) { Wanted(.5f, null); var l = q.city.curses[Random.Range(0, q.city.curses.Count)]; MivangTell("say", q.who + "\t" + l[1] + "\t" + l[2]); } return; }
        folk.Remove(q); walks.RemoveAll(w => w.p == q); q.Die(push); if (!mine) return; kills++; int m = Random.Range(6, 45), n = Random.Range(1, 4); money += m; var got = new List<string>(); for (int i = 0; i < n; i++) { int k = Random.Range(0, 9); scent[k]++; if (!got.Contains(Data.scents[k])) got.Add(Data.scents[k]); } Play("coin", .4f); Note($"{q.who} is dead. You took {m} pearls and {string.Join(", ", got)}."); Wanted(1, null); Hud(true);
    }
    void Wanted(float n, string why) { int was = CeilToInt(want); want = Min(5, want + n); cool = 26; if (why != null) Note(why); if (was == 0) Play("whistle", .6f); }
    void Hurt(float n)
    {
        hpv -= n; regen = 6; shake = Max(shake, .4f); if (hpv > 0) return; int fine = Min(money, 60 + money / 5); money -= fine; hpv = 10; want = 0; foreach (var q in folk.ToArray()) if (q.warden) Remove(q); if (On) { On.v = 0; Mount(); } Note($"You fell. Somebody carried you back, and kept {fine} pearls."); Warp(new(World.TownI(Here.x) * World.TOWN + 8.6f, 1, World.TownI(Here.z) * World.TOWN + 20));
    }

    // ---- people
    static Vector3 Ring(float s, out Vector3 dir) { const float L = 103.2f; s = Repeat(s, L * 4); int f = (int)(s / L); float u = s - f * L - L / 2; var r = Quaternion.Euler(0, f * 90, 0); dir = r * Vector3.right; return new Vector3(60, .15f, 60) + r * new Vector3(u, 0, 51.6f); }
    void Folk(float dt)
    {
        var p = Here; int cap = new[] { 12, 18, 24 }[quality];
        for (int i = folk.Count - 1; i >= 0; i--) { var q = folk[i]; if (!q) folk.RemoveAt(i); else if ((q.transform.position - p).sqrMagnitude > (q.warden ? 140 * 140 : 105 * 105)) Remove(q); }
        if ((spawn -= dt) < 0)
        {
            spawn = .12f; int ward = 0; foreach (var q in folk) if (q.warden) ward++;
            if (folk.Count - ward < cap) for (int t = 0; t < 4; t++) if (Spawn(p, false)) break; if (want >= 1 && ward < Min(6, CeilToInt(want) + 1)) Spawn(p, true);
        }
        foreach (var w in walks)
        {
            var q = w.p; if (!q || q.warden) continue; if (w.pause > 0) { w.pause -= dt; q.speed = 0; continue; } q.flee -= dt; q.angry -= dt; var o = new Vector3(w.bi, 0, w.bj) * World.B; float v = q.flee > 0 ? 4.6f : 1.35f; if (q.flee > 0) { Ring(w.s, out var dd); if (Vector3.Dot(dd * w.sgn, q.transform.position - p) < -2) w.sgn = -w.sgn; }
            q.speed = MoveTowards(q.speed, v, 6 * dt); w.s += q.speed * w.sgn * dt; var at = o + Ring(w.s, out var d); var to = at + Vector3.Cross(Vector3.up, d) * (w.sgn * .55f); q.transform.SetPositionAndRotation(Vector3.Lerp(q.transform.position, to, 1 - Exp(-dt * 7)), Quaternion.Slerp(q.transform.rotation, Quaternion.LookRotation(d * w.sgn), 1 - Exp(-dt * 7))); if (Random.value < dt * .02f && q.flee <= 0) w.pause = 2 + Random.value * 6;
        }
        for (int i = folk.Count - 1; i >= 0; i--) { if (i >= folk.Count) continue; var q = folk[i]; if (q.warden) Chase(q, dt); }
    }
    bool Spawn(Vector3 p, bool warden)
    {
        float a = Random.value * 2 * PI, r = warden ? 38 : ready ? 45 + Random.value * 40 : 10 + Random.value * 60; var at = p + new Vector3(Cos(a) * r, 0, Sin(a) * r); int i = FloorToInt(at.x / World.B), j = FloorToInt(at.z / World.B); if (!World.I.blocks.TryGetValue((i, j), out var b) || !b.town) return false;
        var o = new Vector3(i, 0, j) * World.B; var l = at - o - new Vector3(60, 0, 60); int f = Abs(l.x) > Abs(l.z) ? l.x > 0 ? 1 : 3 : l.z > 0 ? 0 : 2; float along = f == 0 ? l.x : f == 1 ? -l.z : f == 2 ? -l.x : l.z; var s = f * 103.2f + Clamp(along, -50, 50) + 51.6f; var c = World.TownAt(at.x, at.z); var q = Person.Make(crowd, Random.Range(1, 99999), null, c, warden); var who = c.persons[Random.Range(0, c.persons.Count)]; q.who = warden ? "A warden" : who[1]; q.role = warden ? "warden" : who[2];
        q.transform.position = o + Ring(s, out _); var k = q.gameObject.AddComponent<CapsuleCollider>(); k.radius = .2f; k.height = 1.05f; k.center = new(0, .53f, 0); var rb = q.gameObject.AddComponent<Rigidbody>(); rb.isKinematic = true; folk.Add(q); walks.Add(new Walk { p = q, bi = i, bj = j, s = s, sgn = Random.value < .5f ? 1 : -1 }); return true;
    }
    void Remove(Person q) { folk.Remove(q); walks.RemoveAll(w => w.p == q); Destroy(q.gameObject); }
    void Chase(Person q, float dt)
    {
        if (want <= 0) { Remove(q); return; } var d = Here - q.transform.position; float m = new Vector2(d.x, d.z).magnitude; var f = Flat(d); var a = q.transform.position; if (m < 40) cool = Max(cool, 8); if (q.hurt > 0) return; if (Physics.SphereCast(a + Vector3.up, .3f, f, out var h, 2.2f, 1)) f = Flat(Vector3.Cross(Vector3.up, h.normal) * ((q.GetInstanceID() & 2) == 0 ? 1 : -1)); q.speed = m > 1.5f ? 5.6f : 0; a += f * q.speed * dt; float y = a.y; if (Physics.Raycast(a + Vector3.up * 1.2f, Vector3.down, out var g, 5, 1)) y = g.point.y; a.y = Lerp(a.y, y, 1 - Exp(-dt * 12)); q.transform.SetPositionAndRotation(a, Quaternion.Slerp(q.transform.rotation, Quaternion.LookRotation(f), 1 - Exp(-dt * 9)));
        if (m < 1.7f && q.swing < 0 && Abs(d.y) < 2 && (On == null || Abs(On.v) < 4)) { q.swing = 0; Hurt(1.1f); Play("thud", .6f); }
    }

    void Traffic()
    {
        var p = Here; rides.RemoveAll(r => !r); int n = 0; for (int i = rides.Count - 1; i >= 0; i--) { var r = rides[i]; float d = (r.transform.position - p).magnitude; if (r.traffic) { n++; if (d > 230) { Destroy(r.gameObject); rides.RemoveAt(i); } } else if (d > 420 && r != On) { Destroy(r.gameObject); rides.RemoveAt(i); } }
        // a helicopter waits on the lawn in the middle of every town
        { float T = World.TOWN; var pad = new Vector3(Round(p.x / T) * T - 24, .3f, Round(p.z / T) * T + 60); float d = (pad - p).magnitude; if (d is > 60 and < 230 && !rides.Exists(r => r && r.k == "heli" && (r.transform.position - pad).sqrMagnitude < 900)) Park("heli", pad, 20, Data.colours[Random.Range(0, 9)]); }
        if (n >= new[] { 6, 9, 13 }[quality]) return; int bi = RoundToInt(p.x / World.B), bj = RoundToInt(p.z / World.B), a = bi + Random.Range(-1, 2), b = bj + Random.Range(-1, 2); bool z = Random.value < .5f; if (z ? !World.OnX(a, b) : !World.OnZ(a, b)) return; (int, int) A = (a, b), Z = z ? (a, b + 1) : (a + 1, b); if (Random.value < .5f) (A, Z) = (Z, A); var A_ = new Vector3(A.Item1, 0, A.Item2) * World.B; var Z_ = new Vector3(Z.Item1, 0, Z.Item2) * World.B; var dir = (Z_ - A_).normalized; var at = Vector3.Lerp(A_, Z_, .15f + Random.value * .6f) + new Vector3(dir.z, 0, -dir.x) * 2.9f + Vector3.up * .05f; if ((at - p).magnitude < 55 && started > 1 || Physics.CheckSphere(at + Vector3.up, 4, 1 << 9 | 1 << 8)) return;
        var r_ = Park(Random.value < .25f ? "scooter" : "car", at, Atan2(dir.x, dir.z) * Rad2Deg, Random.value < .4f ? Color.HSVToRGB(0, 0, .25f + Random.value * .7f) : Data.colours[Random.Range(0, 9)]); r_.traffic = true; r_.from = A; r_.to = Z; r_.v = 7; if (r_.k == "scooter") { var q = Person.Make(r_.transform, Random.Range(1, 99999), null, null); q.seat = "scooter"; q.gameObject.AddComponent<Sit>().r = r_; }
    }
    public class Sit : MonoBehaviour { public Ride r; void LateUpdate() { if (!r.traffic) { Destroy(gameObject); return; } transform.SetPositionAndRotation(r.Seat, r.Lie); } }
    float started, trafficT;

    void Update()
    {
        float dt = Time.deltaTime; started += dt; idle += dt; smooth = Lerp(smooth, Time.unscaledDeltaTime, .04f); if (auto && started > 8) { slowT = smooth > 1f / 32 ? slowT + dt : 0; if (slowT > 4 && quality > 0) { Quality(quality - 1); slowT = -4; } }
        if (On) Driving(dt); else Walking(dt); Folk(dt); if ((trafficT -= dt) < 0) { trafficT = .25f; Traffic(); }
        for (int i = shots.Count - 1; i >= 0; i--) { var (t, a, b, s, n) = shots[i]; float u = (Time.time - s) / n; if (u > 1) { Destroy(t.gameObject); shots.RemoveAt(i); } else t.position = Vector3.Lerp(a, b, u); }
        if (want > 0 && (cool -= dt) < 0) { want = Max(0, want - dt * .25f); if (want <= 0) Note("They have stopped looking for you."); } if ((regen -= dt) < 0) hpv = Min(10, hpv + dt * .5f); eye.hurt = Lerp(eye.hurt, hpv < 4 ? 1 : 0, dt * 3);
        if ((hudT -= dt) < 0) { hudT = .2f; Hud(false); } if ((saveT -= dt) < 0) { saveT = 8; PlayerPrefs.SetInt("money", money); for (int i = 0; i < 9; i++) PlayerPrefs.SetInt("s" + i, scent[i]); PlayerPrefs.Save(); } Noise(dt);
    }
    void Driving(float dt)
    {
        float go = gas ? 1 : brake ? -1 : Abs(move.y) > .25f ? move.y : 0; On.Push(go, move.x, dt); if (On.k != "horse" || Abs(On.v) > 1) { float back = On.v < -1 ? 0 : 1; if (idle > 1.2f) { yaw = LerpAngle(yaw, On.Yaw, (1 - Exp(-dt * 2.6f)) * back); pitch = Lerp(pitch, 11, 1 - Exp(-dt * 1.5f)); } } Me.speed = 0; if (On.v > 7) foreach (var w in walks) if (w.p && !w.p.warden && w.p.flee < 1) { var d = w.p.transform.position - Here; if (d.sqrMagnitude < 80 && Vector3.Dot(Flat(d), On.transform.forward) > .8f) w.p.flee = 3; }
    }
    void LateUpdate()
    {
        if (!Me) return; float dt = Time.deltaTime; if (On) Me.transform.SetPositionAndRotation(On.Seat, On.Lie); float v = On ? Abs(On.v) : Me.speed; var at = Here + Vector3.up * (On ? On.k == "heli" ? 2.6f : On.k == "horse" ? 2.1f : 1.5f : swimming ? 1.5f : 1.55f); var q = Quaternion.Euler(pitch, yaw, 0); float D = dist * (On ? On.k == "heli" ? 2.7f : On.k == "car" ? 1.5f : 1.2f : 1) + (On ? v * .05f : 0); var side = q * Vector3.right * (On ? 0 : .38f); float d = D; if (Physics.SphereCast(at, .22f, (q * Vector3.back * D + side).normalized, out var h, D, 1)) d = Max(.5f, h.distance); near = d < near ? d : Lerp(near, d, 1 - Exp(-dt * 5)); var c = at + (q * Vector3.back * D + side).normalized * near; shake = Max(0, shake - dt * 1.8f); float s = shake * shake; c += new Vector3(Sin(Time.time * 61), Sin(Time.time * 53 + 1), 0) * (.14f * s); Cam.transform.SetPositionAndRotation(c, q * Quaternion.Euler(Sin(Time.time * 47) * 1.6f * s, Sin(Time.time * 43) * 1.6f * s, 0));
        kick = Lerp(kick, On ? Clamp01((v - 7) / 20) * 17 : v > 4 ? 5 : 0, 1 - Exp(-dt * 4)); Cam.fieldOfView = (Cam.aspect < 1 ? 66 : 56) + kick;
    }
    float near = 4, stepT;
    void Walking(float dt)
    {
        var f = Quaternion.Euler(0, yaw, 0) * new Vector3(move.x, 0, move.y); float m = Min(1, move.magnitude); var p = Me.transform.position; bool deep = p.y < -2.9f && !World.InTown(p.x, p.z); swimming = deep || swimming && p.y < -2.6f && !cc.isGrounded; float top = swimming ? 2.3f : run || m > .92f ? 5.8f : 2.4f; vel = Vector3.Lerp(vel, f * (top * (m > .1f ? Max(.45f, m) : 0)), 1 - Exp(-dt * (cc.isGrounded ? 11 : 3)));
        if (swimming) { vy = Lerp(vy, (-3.35f - p.y) * 2.5f, 1 - Exp(-dt * 4)); if (vy < 0 && p.y < -3.3f) vy = Max(vy, 0); } else if (cc.isGrounded && vy < 0) { if (vy < -13) Hurt((-vy - 12) * .9f); vy = -2; } else vy -= 17 * dt; cc.Move((vel + Vector3.up * vy) * dt); Me.swim = swimming; Me.speed = new Vector2(vel.x, vel.z).magnitude; if (Me.speed > .25f && Me.swing < 0) Me.transform.rotation = Quaternion.Slerp(Me.transform.rotation, Quaternion.LookRotation(new(vel.x, 0, vel.z)), 1 - Exp(-dt * 12)); if (p.y < -40) Warp(new(8.6f, 1, 20));
        if (cc.isGrounded && Me.speed > .8f && (stepT -= dt * Me.speed) < 0) { stepT = Me.speed > 4 ? 2 : 1.15f; Play("step", .16f + Me.speed * .03f); }
    }

    void Hud(bool now)
    {
        if (!ready) return; var p = Here; int w = money; for (int i = 0; i < 9; i++) w += scent[i] * Price(i, p); var (l, _) = Near(); var r = On ? null : Close(); var c = World.TownAt(p.x, p.z); int hh = (int)sky.hour, mm = (int)((sky.hour - hh) * 60); var s = $"{money}\t{w}\t{CeilToInt(want)}\t{hpv / 10:0.00}\t{l}\t{(On ? "Get off" : r ? r.k == "horse" ? "Ride horse" : r.k == "scooter" ? "Ride scooter" : r.k == "heli" ? "Fly helicopter" : r.traffic ? "Take car" : "Drive car" : "")}\t{(World.InTown(p.x, p.z) ? c.name : "Country near " + c.name)}\t{hh:00}:{mm / 5 * 5:00}\t{(On ? On.k : "")}\t{(On ? RoundToInt(Abs(On.v) * 3.6f) : 0)}\t{string.Join(",", scent)}"; if (s != lastHud || now) { lastHud = s; MivangTell("hud", s); }
    }

    // ---- sounds, all of them made here from numbers
    readonly Dictionary<string, AudioClip> clips = new(); AudioSource wind, engine;
    void Sounds()
    {
        const int R = 22050; AudioClip C(string n, float sec, System.Func<float, float> f) { var d = new float[(int)(R * sec)]; for (int i = 0; i < d.Length; i++) d[i] = Clamp(f(i / (float)R), -1, 1); var c = AudioClip.Create(n, d.Length, 1, R, false); c.SetData(d, 0); return clips[n] = c; }
        var r = new System.Random(4); float low = 0; float N(float k) => low += ((float)r.NextDouble() * 2 - 1 - low) * k; const float T = 2 * PI;
        C("step", .12f, t => N(.35f) * Exp(-t * 42) * 1.5f); C("thud", .3f, t => (Sin(T * (95 - 120 * t) * t) * .8f + N(.3f) * .6f) * Exp(-t * 16)); C("swing", .3f, t => N(.5f) * Sin(PI * Min(1, t / .3f)) * .5f); C("coin", .5f, t => (Sin(T * 1318 * t) * Exp(-t * 9) + (t > .09f ? Sin(T * 1760 * t) * Exp(-(t - .09f) * 8) : 0)) * .3f); C("pick", .35f, t => Sin(T * (620 + 500 * t) * t) * Exp(-t * 12) * .4f); C("door", .22f, t => N(.2f) * Exp(-t * 22) * 2); C("crash", .8f, t => (N(.7f) * Exp(-t * 7) + Sin(T * 61 * t) * Exp(-t * 9)) * .9f); C("whistle", .8f, t => Sin(T * 2300 * t + 9 * Sin(T * 28 * t)) * .25f * Min(1, t * 30) * Clamp01((.8f - t) * 8));
        AudioSource Loop(AudioClip c) { var s = gameObject.AddComponent<AudioSource>(); s.clip = c; s.loop = true; s.volume = 0; s.spatialBlend = 0; s.Play(); return s; } wind = Loop(C("wind", 4, t => N(.03f) * (1.6f + Sin(T * t / 4) * .8f) * Min(1, Min(t, 4 - t) * 6))); engine = Loop(C("engine", 1, t => (Sin(T * 55 * t) * .5f + Sin(T * 110 * t) * .3f + Sin(T * 165 * t) * .2f) * .6f));
    }
    void Play(string n, float v) { if (clips.TryGetValue(n, out var c)) au.PlayOneShot(c, v); }
    void Noise(float dt) { if (!wind) return; float v = On ? Abs(On.v) : Me.speed; wind.volume = Lerp(wind.volume, .10f + Clamp01(v / 28) * .5f, dt * 3); bool e = On && On.k != "horse"; engine.volume = Lerp(engine.volume, e ? .12f + Clamp01(v / 25) * .14f : 0, dt * 5); engine.pitch = e && On.k == "heli" ? .5f + On.rpm * 1.5f + Sin(Time.time * 68) * .12f * On.rpm : .7f + v / 14 % 1.1f + v * .012f; if (On && On.k == "horse" && Abs(v) > 1 && (stepT -= dt * v) < 0) { stepT = v > 6 ? 1.5f : .9f; Play("step", .5f); } }
}
public static class More
{
#if UNITY_6000_0_OR_NEWER
    public static void Mips(int n) => QualitySettings.globalTextureMipmapLimit = n;
#else
    public static void Mips(int n) => QualitySettings.masterTextureLimit = n;
#endif
}
