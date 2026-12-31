// The receiver. Pictures repeat themselves from one row to the next, so a signal lines up with
// a copy of itself shifted by exactly one row. score() measures how well it does at each width.
#include <stdint.h>
static uint8_t tape[8192];
static float rate[128];
extern "C" {
uint8_t *buffer() { return tape; }
float *rates() { return rate; }
// Fills rates()[lo..hi] and returns the best width.
int search(int len, int lo, int hi) {
  if (len > 8192) len = 8192;
  if (lo < 2) lo = 2;
  if (hi > 127) hi = 127;
  float mean = 0;
  for (int i = 0; i < len; i++) mean += tape[i];
  mean /= len > 0 ? len : 1;
  const float var = mean * (1 - mean) + 1e-6f;
  int best = lo;
  for (int w = lo; w <= hi; w++) {
    float s = 0;
    int n = 0;
    // straight down, plus the two diagonals, because strokes lean
    for (int i = 0; i + w + 1 < len; i++, n++)
      s += (tape[i] - mean) * ((tape[i + w] - mean) + .5f * (tape[i + w - 1] - mean) + .5f * (tape[i + w + 1] - mean));
    rate[w] = n ? s / n / var : 0;
    if (rate[w] > rate[best]) best = w;
  }
  return best;
}
}
