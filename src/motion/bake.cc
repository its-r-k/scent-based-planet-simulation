// Turns recorded human movement into a few small tables the game can read. Uses ozz-animation.
// The people here have stiff limbs, so a whole arm or leg becomes one angle: where the hand or foot is, seen from the
// shoulder or hip. Negative is forwards. Out: for each clip, seconds and frames of [legL, legR, armL, armR, lean, nod, lift].
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include "ozz/animation/runtime/animation.h"
#include "ozz/animation/runtime/local_to_model_job.h"
#include "ozz/animation/runtime/sampling_job.h"
#include "ozz/animation/runtime/skeleton.h"
#include "ozz/base/containers/vector.h"
#include "ozz/base/io/archive.h"
#include "ozz/base/io/stream.h"
#include "ozz/base/maths/simd_math.h"
#include "ozz/base/maths/soa_transform.h"
#include "ozz/base/span.h"
using namespace ozz;
template <class T> bool load(const std::string& f, T* t) {
  io::File file(f.c_str(), "rb");
  if (!file.opened()) return false;
  io::IArchive a(&file);
  if (!a.TestTag<T>()) return false;
  a >> *t;
  return true;
}
struct V { float x, y, z; };
int main(int n, char** v) {  // bake FOLDER clip:frames ...
  const std::string dir = std::string(v[1]) + "/";
  animation::Skeleton sk;
  if (!load(dir + "skeleton.ozz", &sk)) return 1;
  auto id = [&](const char* name) { for (int i = 0; i < sk.num_joints(); i++) if (!strcmp(sk.joint_names()[i], name)) return i; fprintf(stderr, "no %s\n", name); exit(2); };
  const int hip = id("DEF-hips"), neck = id("DEF-neck"), head = id("DEF-head"), tl = id("DEF-thigh.L"), tr = id("DEF-thigh.R"), fl = id("DEF-foot.L"), fr = id("DEF-foot.R"), toe = id("DEF-toe.L"), al = id("DEF-upper_arm.L"), ar = id("DEF-upper_arm.R"), hl = id("DEF-hand.L"), hr = id("DEF-hand.R");
  ozz::vector<math::SoaTransform> loc(sk.num_soa_joints());
  ozz::vector<math::Float4x4> mod(sk.num_joints());
  auto pose = [&](const animation::Animation& a, float r) {
    animation::SamplingJob::Context c(sk.num_joints());
    animation::SamplingJob s; s.animation = &a; s.context = &c; s.ratio = r; s.output = make_span(loc);
    animation::LocalToModelJob m; m.skeleton = &sk; m.input = make_span(loc); m.output = make_span(mod);
    if (!s.Run() || !m.Run()) exit(3);
  };
  auto at = [&](int j) { float f[4]; math::StorePtrU(mod[j].cols[3], f); return V{f[0], f[1], f[2]}; };
  animation::Animation rest;
  if (!load(dir + "Rig_A_TPose.ozz", &rest)) return 1;
  pose(rest, 0);
  const float tall = at(head).y, fw = at(toe).z > at(fl).z ? 1.f : -1.f, hip0 = at(hip).y, nod0 = atan2f((at(head).z - at(neck).z) * fw, at(head).y - at(neck).y);
  printf("{");
  for (int i = 2; i < n; i++) {
    std::string arg = v[i]; const size_t k = arg.find(':'); const std::string name = arg.substr(0, k); const int N = atoi(arg.c_str() + k + 1);
    animation::Animation a;
    if (!load(dir + "Rig_" + name + ".ozz", &a)) { fprintf(stderr, "no clip %s\n", name.c_str()); return 1; }
    const bool loop = name.find("Loop") != std::string::npos;
    printf("%s\"%s\":{\"s\":%.2f,\"f\":[", i > 2 ? "," : "", name.c_str(), a.duration());
    for (int q = 0; q < N; q++) {
      pose(a, loop ? float(q) / N : float(q) / (N - 1));
      auto swing = [&](int from, int to) { const V p = at(from), e = at(to); return -atan2f((e.z - p.z) * fw, p.y - e.y); };
      const V h = at(hip), c = at(neck), d = at(head);
      printf("%s[%.2f,%.2f,%.2f,%.2f,%.2f,%.2f,%.3f]", q ? "," : "", swing(tl, fl), swing(tr, fr), swing(al, hl), swing(ar, hr), atan2f((c.z - h.z) * fw, c.y - h.y), atan2f((d.z - c.z) * fw, d.y - c.y) - nod0, (h.y - hip0) / tall);
    }
    printf("]}");
  }
  printf("}\n");
}
