using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

// A body with bones, moved by the same recorded movements as in the main world
public class Person : MonoBehaviour
{
    public string who = "", role = ""; public City city; public int hp = 2; public bool warden, gone; public float speed, talk, angry, hurt, swing = -1, flee; public string seat; public bool swim;
    public string hero; public float h = 1.1f; float ph, gait, swimW, walkW, runW, talkW, bob; Data.Hero T;
    Transform lean, body, head, cape; readonly Transform[] th = new Transform[2], sh = new Transform[2], ar = new Transform[2], fo = new Transform[2]; readonly float[] A = new float[11], C = new float[11], D = new float[11];
    static readonly Color[] skins = { new(.45f, .29f, .20f), new(.58f, .39f, .28f), new(.72f, .51f, .38f), new(.83f, .62f, .49f), new(.90f, .72f, .60f) }, hairs = { new(.07f, .05f, .05f), new(.16f, .10f, .07f), new(.30f, .18f, .10f), new(.45f, .43f, .41f) };
    SkinnedMeshRenderer smr; readonly Mesh[] lods = new Mesh[2]; int shown = -1;

    Transform Bone(string n, Transform p, Vector3 at) { var g = new GameObject(n).transform; g.SetParent(p, false); g.localPosition = at; return g; }

    // e is -1 for one side and 1 for the other; the left hand of the model sits at minus x here
    public static Person Make(Transform at, int seed, string hero, City city, bool warden = false)
    {
        var R = new System.Random(seed); float rnd() => (float)R.NextDouble();
        var g = new GameObject(hero != null ? "traveller" : "person"); g.transform.SetParent(at, false); g.layer = 8; var p = g.AddComponent<Person>(); p.hero = hero; p.city = city; p.warden = warden; p.ph = rnd() * 6.28f; p.h = 1.04f + rnd() * .14f; p.hp = warden ? 4 : 2;
        bool b2 = rnd() < .5f; string s2 = b2 ? "2" : ""; float ax = hero != null ? .165f : b2 ? .104f : .118f, lx = hero != null ? .058f : .052f, knee = hero != null ? .245f : .235f, elbow = hero != null ? .155f : .152f;
        p.lean = p.Bone("lean", g.transform, Vector3.zero); p.body = p.Bone("body", p.lean, new(0, .49f, 0)); p.head = p.Bone("head", p.lean, new(0, .865f, 0)); p.cape = p.Bone("cape", p.lean, new(0, .845f, -.07f));
        var bones = new List<Transform> { p.body, p.head, p.cape }; for (int i = 0; i < 2; i++) { float e = i == 0 ? -1 : 1; p.th[i] = p.Bone("thigh", p.lean, new(e * lx, .49f, 0)); p.sh[i] = p.Bone("shin", p.th[i], new(0, -knee, 0)); p.ar[i] = p.Bone("arm", p.lean, new(e * ax, .805f, 0)); p.fo[i] = p.Bone("forearm", p.ar[i], new(0, -elbow, 0)); bones.AddRange(new[] { p.th[i], p.sh[i], p.ar[i], p.fo[i] }); }
        Color skin = skins[(int)(rnd() * 4.99f)], hair = hairs[(int)(rnd() * 3.99f)], top = warden ? new(.16f, .20f, .34f) : Color.HSVToRGB(rnd(), .2f + rnd() * .4f, .35f + rnd() * .5f), low = warden ? new(.10f, .11f, .16f) : Color.HSVToRGB(.58f + rnd() * .1f, .15f + rnd() * .3f, .18f + rnd() * .3f); int style = (int)(rnd() * 4.99f);
        for (int l = 0; l < 2; l++)
        {
            var b = new Bag(); var I = Quaternion.identity; Vector3 S(float e) => new(e < 0 ? 1 : -1, 1, 1);
            void Put(string k, Vector3 at_, Vector3 s, Color c, int bone, int bone2 = 0, float j = 0) { if (Data.parts.ContainsKey(k)) b.Add(k, at_, I, s, c, l, bone, bone2, j); }
            if (hero != null)
            {
                p.T = Data.heroes.Find(q => q.k == hero); var k = hero + "_"; var W = Color.white;
                for (int i = 0; i < 2; i++) { float e = i == 0 ? -1 : 1; Put(k + "leg", new(e * lx, .49f, 0), S(e), W, 3 + i * 4, 4 + i * 4, knee); Put(k + "arm", new(e * ax, .805f, 0), S(e), p.T.skin, 5 + i * 4, 6 + i * 4, elbow); if (p.T.at.Contains(i == 0 ? "L" : "R")) Put(i == 1 && hero == "i" ? "i_item2" : k + "item", new(e * ax, .505f, 0), Vector3.one, W, 6 + i * 4); }
                Put(k + "body", new(0, .49f, 0), Vector3.one, W, 0); Put("head", new(0, .865f, 0), Vector3.one * 1.34f, p.T.skin, 1); Put(k + "hood", new(0, .865f, 0), Vector3.one * .77f, p.T.skin, 1); if (p.T.at == "B") Put(k + "back", Vector3.zero, Vector3.one, W, 0); Put(k + "cape", new(0, .845f, -.07f), Vector3.one, W, 2);
            }
            else
            {
                for (int i = 0; i < 2; i++) { float e = i == 0 ? -1 : 1; Put("leg" + s2, new(e * lx, .49f, 0), S(e), low, 3 + i * 4, 4 + i * 4, knee); Put("arm" + s2, new(e * ax, .805f, 0), S(e), top, 5 + i * 4, 6 + i * 4, elbow); Put("hand" + s2, new(e * ax, .805f, 0), S(e), skin, 6 + i * 4); }
                Put((style == 1 || style == 3 ? "coat" : "jacket") + s2, new(0, .49f, 0), Vector3.one, top, 0); Put("head" + s2, new(0, .865f, 0), Vector3.one, skin, 1); string hat = warden || style == 4 ? "cap" : b2 ? new[] { "bun2", "long2", "hair2" }[style % 3] : style == 3 ? "bun" : "hair"; Put(hat, new(0, .865f, 0), Vector3.one, hat == "cap" ? warden ? new(.12f, .15f, .28f) : Data.colours[(int)(rnd() * 8.99f)] : hair, 1);
            }
            var m = b.Make("person"); var bp = new Matrix4x4[bones.Count]; for (int i = 0; i < bp.Length; i++) bp[i] = bones[i].worldToLocalMatrix * g.transform.localToWorldMatrix; m.bindposes = bp; p.lods[l] = m;
        }
        p.smr = g.AddComponent<SkinnedMeshRenderer>(); p.smr.sharedMaterial = World.I.Thing; p.smr.bones = bones.ToArray(); p.smr.localBounds = new Bounds(new(0, .55f, 0), new(1.8f, 1.8f, 1.8f)); p.Lod(0);
        g.transform.localScale = Vector3.one * (1.52f * p.h); return p;
    }
    void Lod(int l) { if (l == shown) return; shown = l; smr.sharedMesh = lods[l]; }
    void OnDestroy() { foreach (var m in lods) Destroy(m); }

    static float To(float a, float b, float r) => a + (b - a) * (1 - Exp(-Time.deltaTime * r));
    static void Mix(float[] a, float[] b, float w) { if (w > .001f) for (int e = 0; e < 11; e++) a[e] += (b[e] - a[e]) * w; }
    public Vector3 Hand => fo[1].position;

    void LateUpdate()
    {
        var c = Game.I.Cam.transform.position; float far = (c - transform.position).sqrMagnitude; Lod(far > 160 ? 1 : 0); if (far > 2500 && (Time.frameCount + GetInstanceID()) % 3 != 0) return;
        float t = Time.time; walkW = To(walkW, speed > .2f ? 1 : 0, 10); runW = To(runW, Clamp01((speed - 2.2f) / 3), 7); talkW = To(talkW, talk > 0 ? 1 : 0, 6); swimW = To(swimW, swim ? 1 : 0, 8);
        gait = Repeat(gait + Time.deltaTime * (far > 2500 ? 3 : 1) * (speed > .2f ? 2.6f + speed * 1.45f : 0), 628.3185f); float u = gait / 6.28318f;
        Data.At("Idle_Loop", t / 2.5f + ph, A); A[0] = A[1] = -.02f; A[7] = A[8] = .04f; A[2] *= .5f; A[3] *= .5f;
        if (talkW > .01f) { Data.At("Idle_Talking_Loop", t / 2.93f + ph, C); C[0] = C[1] = -.02f; C[7] = C[8] = .04f; Mix(A, C, talkW); }
        if (walkW > .01f) { Data.At("Walk_Loop", u, C); Data.At("Sprint_Loop", u, D); Mix(C, D, runW); Mix(A, C, walkW); }
        A[4] *= .3f + .55f * walkW * (.35f + .65f * runW); A[5] *= .3f;
        float up(int e) => Cos(A[e]) + Cos(A[e] + A[7 + e]); A[6] = Min(0, Max(up(0), up(1)) / 2 - 1) + .05f * runW * Abs(Sin(u * 6.2832f)); for (int e = 0; e < 4; e++) A[e] -= A[4];
        if (swimW > .01f) { Data.At("Swim_Fwd_Loop", t / 1.33f + ph, C); for (int e = 0; e < 4; e++) C[e] -= 1.5f; C[4] = C[6] = 0; C[5] = -.55f; Mix(A, C, swimW); }
        float lr = 1.2f * swimW + A[4], hit = hurt > 0 ? Sin(Min(1, hurt / .45f) * 3.14f) : 0; hurt -= Time.deltaTime; talk -= Time.deltaTime; lr -= hit * .5f;
        if (swing >= 0)
        {
            swing += Time.deltaTime / .55f; if (swing > 1) swing = -1;
            else { float s = Sin(swing * PI); if (hero == "c" || hero == "e" || hero == "f") { A[3] = Lerp(A[3], -1.5f, s * 1.4f); A[10] = Lerp(A[10], -.1f, s); if (hero == "c") A[2] = Lerp(A[2], -1.45f, s * 1.4f); } else { A[3] = swing < .35f ? Lerp(A[3], -2.8f, swing / .35f) : Lerp(-2.8f, -.3f, (swing - .35f) / .4f); A[10] = -.35f; lr += .22f * s; } }
        }
        else if (T != null && swimW < .5f) { if (T.l != 0) { A[2] = T.l + A[2] * .14f; A[9] = Max(-.7f, A[9] * .6f); } if (T.r != 0) { A[3] = T.r + A[3] * .14f; A[10] = Max(-.7f, A[10] * .6f); } }
        if (hit > 0) { A[2] = A[3] = -hit * 1.8f; A[9] = A[10] = -.5f; }
        if (seat != null) { float a = seat == "horse" ? -1.05f : -1.35f, k = seat == "horse" ? 1.15f : 1.35f; A[0] = A[1] = a; A[7] = A[8] = k; A[2] = A[3] = -.8f; A[9] = A[10] = -.5f; A[6] = 0; lr = seat == "scooter" ? .08f : .03f; }
        lean.localPosition = new(0, A[6] * .49f, 0); lean.localRotation = Rot(lr); float cs = T != null ? .1f + .2f * walkW * (1 + .8f * runW) + Sin(t * 2 + ph) * .04f : 0; cape.localRotation = Rot(cs); head.localRotation = Rot(A[5] + (talk > 0 ? Sin(t * 4 + ph) * .06f : 0));
        for (int i = 0; i < 2; i++) { float sp = seat == "horse" ? (i == 0 ? -14 : 14) : 0; th[i].localRotation = Quaternion.Euler(A[i] * Rad2Deg, 0, sp); sh[i].localRotation = Rot(A[7 + i]); ar[i].localRotation = Rot(A[2 + i]); fo[i].localRotation = Rot(A[9 + i]); }
    }
    static Quaternion Rot(float a) => Quaternion.Euler(a * Rad2Deg, 0, 0);

    // the body stops being moved by us and is left to Unity's physics
    public void Die(Vector3 push)
    {
        if (gone) return; gone = true; talk = 0; speed = 0; var rb = GetComponent<Rigidbody>(); if (!rb) rb = gameObject.AddComponent<Rigidbody>(); rb.isKinematic = false; rb.useGravity = true; rb.mass = 60; rb.constraints = RigidbodyConstraints.None; var cap = GetComponent<CapsuleCollider>(); if (cap) { cap.radius = .12f; cap.isTrigger = false; }
        rb.angularDamp(2.5f); rb.Vel(push + Vector3.up * 1.5f); rb.angularVelocity = Vector3.Cross(Vector3.up, push.normalized) * 4; Destroy(gameObject, 20); enabled = false;
        foreach (var x in ar) x.localRotation = Quaternion.Euler(-35, 0, x.localPosition.x > 0 ? 40 : -40); th[0].localRotation = Rot(-.5f); sh[0].localRotation = Rot(.7f);
    }
}

// Unity 6 gave these new names
public static class Names
{
#if UNITY_6000_0_OR_NEWER
    public static Vector3 Vel(this Rigidbody r) => r.linearVelocity; public static void Vel(this Rigidbody r, Vector3 v) => r.linearVelocity = v; public static void angularDamp(this Rigidbody r, float v) => r.angularDamping = v;
#else
    public static Vector3 Vel(this Rigidbody r) => r.velocity; public static void Vel(this Rigidbody r, Vector3 v) => r.velocity = v; public static void angularDamp(this Rigidbody r, float v) => r.angularDrag = v;
#endif
}
