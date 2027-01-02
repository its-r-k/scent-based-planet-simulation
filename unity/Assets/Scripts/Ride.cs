using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

// A horse, a scooter or a car. Either a driver in the traffic moves it, or you do
public class Ride : MonoBehaviour
{
    public string k; public float v, steer, seatH; public bool driven, traffic; public Rigidbody rb; Transform look; readonly Transform[] up = new Transform[4], lo = new Transform[4]; Transform tail; float ph, yaw; Vector3 normal = Vector3.up; public bool air; Mesh mesh;
    public (int, int) from, to; public float top; float wait; public Light[] lamps; static PhysicsMaterial_ slip;
    public static readonly string[] Kinds = { "horse", "scooter", "car" };
    static readonly Vector3[] LEG = { new(-.17f, 1.13f, .42f), new(.17f, 1.13f, .42f), new(-.19f, 1.14f, -.66f), new(.19f, 1.14f, -.66f) }; static readonly float[] OFF = { 0, .5f, .45f, .95f };

    public static Ride Make(string k, Vector3 at, float yaw, Color c, Transform under)
    {
        var g = new GameObject(k) { layer = 9 }; g.transform.SetParent(under, false); g.transform.SetPositionAndRotation(at, Quaternion.Euler(0, yaw, 0)); var r = g.AddComponent<Ride>(); r.k = k; r.yaw = yaw; r.top = k == "car" ? 27 : k == "scooter" ? 19 : 13; r.seatH = k == "car" ? .28f : k == "scooter" ? .02f : .62f;
        r.look = new GameObject("look").transform; r.look.SetParent(g.transform, false); var b = new Bag(); var I = Quaternion.identity;
        if (k == "horse")
        {
            var bones = new List<Transform> { r.look }; Transform Bone(Transform p, Vector3 a) { var q = new GameObject("bone").transform; q.SetParent(p, false); q.localPosition = a; bones.Add(q); return q; }
            for (int i = 0; i < 4; i++) { float j = i < 2 ? .5f : .52f; r.up[i] = Bone(r.look, LEG[i]); r.lo[i] = Bone(r.up[i], new(0, -j, 0)); }
            r.tail = Bone(r.look, new(0, 1.45f, -.86f)); b.Add("horse", Vector3.zero, I, Vector3.one, c, 0, 0); for (int i = 0; i < 4; i++) b.Add(i < 2 ? "hfore" : "hhind", LEG[i], I, Vector3.one, c, 0, 1 + i * 2, 2 + i * 2, i < 2 ? .5f : .52f); b.Add("htail", new(0, 1.45f, -.86f), I, Vector3.one, Color.white, 0, 9);
            r.mesh = b.Make(k); var bp = new Matrix4x4[bones.Count]; for (int i = 0; i < bp.Length; i++) bp[i] = bones[i].worldToLocalMatrix * r.look.localToWorldMatrix; r.mesh.bindposes = bp; var s = r.look.gameObject.AddComponent<SkinnedMeshRenderer>(); s.sharedMesh = r.mesh; s.bones = bones.ToArray(); s.sharedMaterial = World.I.Thing; s.localBounds = new Bounds(new(0, 1.2f, .3f), new(2, 3, 4));
        }
        else { b.Add(k, Vector3.zero, Quaternion.Euler(0, 90, 0), Vector3.one, c); r.mesh = b.Make(k); r.look.gameObject.AddComponent<MeshFilter>().sharedMesh = r.mesh; r.look.gameObject.AddComponent<MeshRenderer>().sharedMaterial = World.I.Thing; }
        var col = g.AddComponent<BoxCollider>(); col.size = k == "car" ? new(1.9f, 1.05f, 4.3f) : k == "scooter" ? new(.6f, .9f, 1.7f) : new(.7f, 1.5f, 2.3f); col.center = new(0, .36f + col.size.y / 2, k == "horse" ? .2f : 0);
        slip ??= new PhysicsMaterial_(); col.sharedMaterial = slip.m; r.rb = g.AddComponent<Rigidbody>(); r.rb.mass = k == "car" ? 1100 : k == "scooter" ? 130 : 450; r.rb.useGravity = false; r.rb.constraints = RigidbodyConstraints.FreezeRotation; r.rb.interpolation = RigidbodyInterpolation.Interpolate; r.rb.collisionDetectionMode = CollisionDetectionMode.ContinuousSpeculative; return r;
    }
    void OnDestroy() { Destroy(mesh); }
    public float Yaw { get => yaw; set => yaw = value; }

    const int GROUND = 1;
    void FixedUpdate()
    {
        float dt = Time.fixedDeltaTime; if (traffic) Drive(dt); else if (!driven) v = MoveTowards(v, 0, 6 * dt);
        var p = rb.position; var f = Quaternion.Euler(0, yaw, 0) * Vector3.forward; var was = rb.Vel(); float real = Vector3.Dot(was, f); if (Abs(real) < Abs(v) - 2.5f) { if (driven && Abs(v) > 8) Game.I.Crash(Abs(v - real)); v = real; }
        float turn = k == "horse" ? 130 : k == "scooter" ? 105 : 78; if (!traffic) yaw += steer * turn * dt * Clamp(v / 5, -1, 1) * (1 - .45f * Clamp01(Abs(v) / top)) + (k == "horse" && Abs(v) < 1 ? steer * 90 * dt : 0);
        float y = was.y; air = true; var n = Vector3.up; if (Physics.Raycast(p + Vector3.up * 1.6f, Vector3.down, out var hit, 6, GROUND)) { float gap = p.y - hit.point.y; n = hit.normal; if (gap < .12f + Max(0, -y) * dt) { y = Clamp(-gap / dt * .35f, -6, 7); air = false; } }
        if (air) y -= 18 * dt; if (p.y < -2.4f && !Physics.Raycast(p + Vector3.up * 1.6f, Vector3.down, 1.9f, GROUND)) { y = Max(y, -1); v *= .97f; }
        normal = Vector3.Slerp(normal, air ? Vector3.up : n, 9 * dt); var along = air ? f : Vector3.ProjectOnPlane(f, n).normalized; rb.Vel(new Vector3(along.x * v, y, along.z * v)); rb.MoveRotation(Quaternion.Euler(0, yaw, 0)); if (p.y < -40) { Destroy(gameObject); if (driven) Game.I.Lost(); }
        if (Abs(v) > 4) foreach (var c in Physics.OverlapSphere(p + f * (k == "car" ? 2.3f : 1) * Sign(v) + Vector3.up, k == "car" ? 1.05f : .7f, 1 << 8)) { var q = c.GetComponentInParent<Person>(); if (q && q != Game.I.Me && !q.gone) Game.I.Struck(q, along * v * .8f + Vector3.up * 2, 9, driven); }
    }

    public void Push(float go, float turn, float dt)
    {
        steer = MoveTowards(steer, turn, dt * 4); if (go > 0) v = Min(top * go, v + (v < 0 ? 22 : k == "horse" ? 7 : 8.5f - v * .22f) * dt); else if (go < 0) v = Max(-5, v - (v > 0 ? 20 : 5) * dt); else v = MoveTowards(v, 0, (k == "horse" ? 5 : 2.4f) * dt);
    }

    void Drive(float dt)
    {
        var A = new Vector3(from.Item1, 0, from.Item2) * World.B; var Z = new Vector3(to.Item1, 0, to.Item2) * World.B; var d = (Z - A).normalized; var side = new Vector3(d.z, 0, -d.x) * 2.9f; var p = rb.position; float left = Vector3.Dot(Z - p, d);
        if (left < 9)
        {
            var back = from; from = to; var o = new List<(int, int)>(); int i = from.Item1, j = from.Item2; if (World.OnX(i, j)) o.Add((i, j + 1)); if (World.OnX(i, j - 1)) o.Add((i, j - 1)); if (World.OnZ(i, j)) o.Add((i + 1, j)); if (World.OnZ(i - 1, j)) o.Add((i - 1, j)); if (o.Count > 1) o.Remove(back); to = o.Count > 0 ? o[Random.Range(0, o.Count)] : back; return;
        }
        float s = Vector3.Dot(p - A, d); var aim = A + d * Max(s + 7, 9) + side; var q = aim - p; yaw = MoveTowardsAngle(yaw, Atan2(q.x, q.z) * Rad2Deg, 95 * dt); bool stop = false; var f = Quaternion.Euler(0, yaw, 0) * Vector3.forward;
        if (Physics.SphereCast(p + Vector3.up * .9f + f * 2.3f, .85f, f, out var hit, 4 + v * .7f, 1 << 8 | 1 << 9) && hit.rigidbody != rb) stop = true; wait = stop ? wait + dt : 0; if (wait > 9) stop = false; if (wait > 11) wait = 0;
        v = MoveTowards(v, stop ? 0 : Abs(DeltaAngle(yaw, Atan2(d.x, d.z) * Rad2Deg)) > 20 ? 4 : 10.5f, (stop ? 14 : 4) * dt);
    }

    void Update()
    {
        float dt = Time.deltaTime; var t = Quaternion.FromToRotation(Vector3.up, normal) * transform.rotation; look.rotation = Quaternion.Slerp(look.rotation, t * Quaternion.Euler(0, 0, k == "scooter" ? -steer * 16 * Clamp01(v / 9) : k == "car" ? steer * 2.4f * Clamp01(v / 9) : 0), 1 - Exp(-dt * 14));
        if (k != "horse") return; float a = Abs(v), g = Clamp01(a / 2.5f), G = Clamp01((a - 5) / 6); ph = Repeat(ph + dt * (a < .3f ? 0 : 3.2f + a * .62f), 628.3185f); look.localPosition = new(0, a > .3f ? Abs(Sin(ph)) * .012f * Min(a, 8) : 0, 0);
        for (int i = 0; i < 4; i++) { bool fo = i < 2; float q = ph + (G > .5f ? fo ? OFF[i] * .5f : 3.1f + OFF[i] * .4f : OFF[i] * 6.283f), s = Sin(q), l = Max(0, Cos(q)); up[i].localRotation = Quaternion.Euler((-s * g * (.38f + .35f * G) + (air ? -.5f : 0)) * Rad2Deg, 0, 0); lo[i].localRotation = Quaternion.Euler((fo ? l * g * (.8f + .7f * G) : -l * g * (.5f + .45f * G)) * Rad2Deg, 0, 0); }
        tail.localRotation = Quaternion.Euler((.1f + G * .7f + Sin(Time.time * 1.7f) * .07f) * Rad2Deg, 0, 0);
    }
    public Vector3 Seat => look.TransformPoint(new Vector3(k == "car" ? -.38f : 0, seatH, k == "car" ? -.1f : k == "scooter" ? -.25f : .05f));
    public Quaternion Lie => look.rotation;
}

// this, too, has a new name in Unity 6
public class PhysicsMaterial_
{
#if UNITY_6000_0_OR_NEWER
    public readonly PhysicsMaterial m = new() { dynamicFriction = 0, staticFriction = 0, bounciness = .1f, frictionCombine = PhysicsMaterialCombine.Minimum };
#else
    public readonly PhysicMaterial m = new() { dynamicFriction = 0, staticFriction = 0, bounciness = .1f, frictionCombine = PhysicMaterialCombine.Minimum };
#endif
}
