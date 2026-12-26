// A point mass falls through the Earth: smoothed particle hydrodynamics with self-gravity.
//   gcc -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp sph.c -o sph -lm
//   ./sph new N DIR          an Earth of N equal pieces from the hydrostatic profile, settled to rest; DIR/earth.bin
//   ./sph rest DIR HOURS     the same Earth left alone, to see that it stays as it is
//   ./sph run DIR SECONDS_OF_WORK [eps_km=200] [miss_km=11] [name=run]     the fall; goes on from its last checkpoint
// Units inside: 1e6 m, km/s, so 1000 s; 1e24 kg; energy a kilogram 1e6 J; pressure 1e12 Pa; density 1e6 kg/m3.
#include <math.h>
#include <omp.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#define G 66.743
#define ME 5.9722
#define MCORE (0.325 * ME)          // iron: core mass, PREM 32.5%
#define RE 6.371
#define MH (1.127 * ME)
#define GMMAX 1e30
#define HMAX 3.0                    // a piece this lonely (1e6 m) feels no pressure any more
#define ETA 1.4                     // smoothing length in particle spacings: about 92 neighbours, Wendland C2
#define ALPHA 1.5                   // artificial viscosity, usual for giant impacts (alpha 1.5, beta 3)
#define BETA 3.0
typedef double d;
static const d PI = 3.14159265358979323846;
static inline d min(d a, d b) { return a < b ? a : b; }
static inline d max(d a, d b) { return a > b ? a : b; }

// ---- Tillotson (1962). [0] iron: Benz and others 1987; [1] olivine: Marinova and others 2011; both as in Reinhardt and Stadel 2017, table A1.
typedef struct { d r0, a, b, A, B, u0, us, uc, al, be, cv; } Til; // in the units inside
static const Til TIL[2] = {{7.86e-3, .5, 1.5, .128, .105, 9.5, 1.42, 8.45, 5, 5, 4.49e-4},   // cv: J/kg/K / 1e6
                           {3.5e-3, .5, 1.4, .131, .049, 550, 4.5, 15.0, 5, 5, 1.19e-3}};  // cv: Dulong and Petit, 3R for a mean atom of 21 g/mol
static inline d eos(const Til *t, d rho, d u, d *cs) {
  d eta = rho / t->r0, mu = eta - 1, w = u / (t->u0 * eta * eta) + 1, P, c2, Pc, c2c, Ph, c2h;
  if (u < 0) u = 0;
  Pc = (t->a + t->b / w) * rho * u + t->A * mu + t->B * mu * mu; if (eta < 1) Pc = (t->a + t->b / w) * rho * u + t->A * mu + t->B * mu * mu;
  // c2 = dP/drho at fixed u + P / rho2 dP/du
  { d dw_r = -2 * (w - 1) / rho, dw_u = 1 / (t->u0 * eta * eta); d q = t->b * rho * u;
    d Pr = (t->a + t->b / w) * u - q / (w * w) * dw_r + (t->A + 2 * t->B * mu) / t->r0, Pu = (t->a + t->b / w) * rho - q / (w * w) * dw_u; c2c = Pr + max(Pc, 0) / (rho * rho) * Pu; }
  if (eta >= 1 || u <= t->us) { P = Pc; c2 = c2c; }
  else {
    d x = 1 / eta - 1, eb = exp(-t->be * x), ea = exp(-t->al * x * x), q = t->b * rho * u / w + t->A * mu * eb;
    Ph = t->a * rho * u + q * ea;
    d dx = -t->r0 / (rho * rho), dw_r = -2 * (w - 1) / rho, dw_u = 1 / (t->u0 * eta * eta);
    d q_r = t->b * u / w - t->b * rho * u / (w * w) * dw_r + t->A * eb * (1 / t->r0 - mu * t->be * dx), q_u = t->b * rho / w - t->b * rho * u / (w * w) * dw_u;
    c2h = t->a * u + q_r * ea - 2 * t->al * x * dx * q * ea + max(Ph, 0) / (rho * rho) * (t->a * rho + q_u * ea);
    if (u >= t->uc) { P = Ph; c2 = c2h; } else { d f = (u - t->us) / (t->uc - t->us); P = f * Ph + (1 - f) * Pc; c2 = f * c2h + (1 - f) * c2c; }
  }
  if (P < 0 && eta < 1) P = 0; // rock broken by the tide holds no pull
  *cs = sqrt(max(c2, eta < 1 ? 1e-1 * t->A / t->r0 * 1e-2 + t->a * 1.5 * u : 1e-3));
  return P;
}
// Energy of the cold rock at this density, by going along dU = P / rho2 drho from the reference density
#define NC 4000
#define RCMAX 4.0
static d COLD[2][NC + 1];
static void coldTable(void) {
  for (int m = 0; m < 2; m++) { const Til *t = &TIL[m]; int i0 = NC / 4; COLD[m][i0] = 0; d c, h = RCMAX * t->r0 / NC;
    for (int i = i0; i < NC; i++) { d u = COLD[m][i], r = i * h; for (int k = 0; k < 8; k++) { d q = h / 8, a = eos(t, r, u, &c) / (r * r), r2 = r + q, b = eos(t, r2, u + a * q, &c) / (r2 * r2); u += .5 * q * (a + b); r = r2; } COLD[m][i + 1] = u; }
    for (int i = 0; i < i0; i++) COLD[m][i] = 0; } // spread out: no tension, so nothing stored
}
static inline d ucold(int m, d rho) { d x = rho / TIL[m].r0 * NC / RCMAX; if (x >= NC) return COLD[m][NC] * (x / NC); int i = (int)x; return COLD[m][i] + (COLD[m][i + 1] - COLD[m][i]) * (x - i); }

// ---- particles
static int N; static d mp, t_now, epsH = .2, epsS;
static d (*x)[3], (*v)[3], (*a)[3], *u, *du, *rho, *h, *P, *cs, *bal, *om, *vsig, *T0; static unsigned char *mat; static int *id;
static d hx[3], hv[3], ha[3]; static int hole = 0;
static void *al(size_t n) { void *p; if (posix_memalign(&p, 64, n + 64)) exit(1); memset(p, 0, n + 64); return p; }
static void room(int n) { N = n; x = al(n * 24); v = al(n * 24); a = al(n * 24); u = al(n * 8); du = al(n * 8); rho = al(n * 8); h = al(n * 8); P = al(n * 8); cs = al(n * 8); bal = al(n * 8); om = al(n * 8); vsig = al(n * 8); T0 = al(n * 8); mat = al(n); id = al(n * 4); epsS = .5 * cbrt(1083.2 / n); }

// ---- tree: cut in halves along the longest side down to about ten pieces; the pieces are put in its order
typedef struct { d lo[3], hi[3], c[3], m, q[6], hm, size; int a, b; } Node;
static Node *nd; static int LEV, NL, *ord; static d (*ox)[3];
static void split(int n, int lo, int hi, int lev) {
  Node *q = &nd[n]; q->a = lo; q->b = hi; for (int k = 0; k < 3; k++) { q->lo[k] = 1e30; q->hi[k] = -1e30; }
  for (int i = lo; i < hi; i++) for (int k = 0; k < 3; k++) { d z = x[ord[i]][k]; q->lo[k] = min(q->lo[k], z); q->hi[k] = max(q->hi[k], z); }
  if (lev == LEV) return;
  int ax = 0; for (int k = 1; k < 3; k++) if (q->hi[k] - q->lo[k] > q->hi[ax] - q->lo[ax]) ax = k;
  int mid = (lo + hi) / 2, l = lo, r = hi - 1; // quickselect
  while (l < r) { d pv = x[ord[(l + r) / 2]][ax]; int i = l, j = r; while (i <= j) { while (x[ord[i]][ax] < pv) i++; while (x[ord[j]][ax] > pv) j--; if (i <= j) { int t = ord[i]; ord[i] = ord[j]; ord[j] = t; i++; j--; } } if (mid <= j) r = j; else if (mid >= i) l = i; else break; }
  if (lev < 5) {
#pragma omp task
    split(2 * n + 1, lo, mid, lev + 1);
#pragma omp task
    split(2 * n + 2, mid, hi, lev + 1);
#pragma omp taskwait
  } else { split(2 * n + 1, lo, mid, lev + 1); split(2 * n + 2, mid, hi, lev + 1); }
}
static void *tmpb;
#define PERM(arr, ty) { ty *t = tmpb; _Pragma("omp parallel for") for (int i = 0; i < N; i++) t[i] = arr[ord[i]]; memcpy(arr, t, N * sizeof(ty)); }
typedef struct { d q[3]; } V3;
static void tree(void) {
  if (!nd) { LEV = 0; while ((N >> LEV) > 14) LEV++; NL = 1 << LEV; nd = al(sizeof(Node) * 2 * NL); ord = al(N * 4); tmpb = al(N * 24); }
  for (int i = 0; i < N; i++) ord[i] = i;
#pragma omp parallel
#pragma omp single
  split(0, 0, N, 0);
#define P3(arr) { V3 *t = tmpb; _Pragma("omp parallel for") for (int i = 0; i < N; i++) memcpy(&t[i], arr[ord[i]], 24); memcpy(arr, t, N * 24); }
  P3(x) P3(v) P3(a) PERM(u, d) PERM(du, d) PERM(h, d) PERM(rho, d) PERM(T0, d) PERM(mat, unsigned char) PERM(id, int)
  for (int n = 2 * NL - 2; n >= 0; n--) { Node *q = &nd[n]; memset(q->c, 0, 24); memset(q->q, 0, 48); q->m = mp * (q->b - q->a);
    if (n >= NL - 1) { for (int i = q->a; i < q->b; i++) for (int k = 0; k < 3; k++) q->c[k] += x[i][k]; for (int k = 0; k < 3; k++) q->c[k] /= (q->b - q->a);
      for (int i = q->a; i < q->b; i++) { d z[3] = {x[i][0] - q->c[0], x[i][1] - q->c[1], x[i][2] - q->c[2]}; q->q[0] += mp * z[0] * z[0]; q->q[1] += mp * z[1] * z[1]; q->q[2] += mp * z[2] * z[2]; q->q[3] += mp * z[0] * z[1]; q->q[4] += mp * z[0] * z[2]; q->q[5] += mp * z[1] * z[2]; } }
    else { Node *l = &nd[2 * n + 1], *r = &nd[2 * n + 2]; for (int k = 0; k < 3; k++) q->c[k] = (l->m * l->c[k] + r->m * r->c[k]) / q->m;
      for (int s = 0; s < 2; s++) { Node *c = s ? r : l; d z[3] = {c->c[0] - q->c[0], c->c[1] - q->c[1], c->c[2] - q->c[2]}; q->q[0] += c->q[0] + c->m * z[0] * z[0]; q->q[1] += c->q[1] + c->m * z[1] * z[1]; q->q[2] += c->q[2] + c->m * z[2] * z[2]; q->q[3] += c->q[3] + c->m * z[0] * z[1]; q->q[4] += c->q[4] + c->m * z[0] * z[2]; q->q[5] += c->q[5] + c->m * z[1] * z[2]; } }
    q->size = max(q->hi[0] - q->lo[0], max(q->hi[1] - q->lo[1], q->hi[2] - q->lo[2])); }
}
static void hmaxes(void) { for (int n = 2 * NL - 2; n >= 0; n--) { Node *q = &nd[n]; if (n >= NL - 1) { q->hm = 0; for (int i = q->a; i < q->b; i++) q->hm = max(q->hm, h[i]); } else q->hm = max(nd[2 * n + 1].hm, nd[2 * n + 2].hm); } }
static inline d gap2(const Node *p, const Node *q) { d s = 0; for (int k = 0; k < 3; k++) { d z = max(0, max(p->lo[k] - q->hi[k], q->lo[k] - p->hi[k])); s += z * z; } return s; }

// ---- kernel: Wendland C2 on 2h
#define CW (21 / (16 * PI))
static int near(int leaf, d reach, int both, int *out) { // pieces that may lie within `reach` of this leaf, or have it within their own
  const Node *p = &nd[leaf]; int st[96], ns = 0, c = 0; st[ns++] = 0;
  while (ns) { int n = st[--ns]; const Node *q = &nd[n]; d r = both ? max(reach, 2 * q->hm) : reach; if (gap2(p, q) > r * r) continue; if (n >= NL - 1) { for (int i = q->a; i < q->b; i++) out[c++] = i; } else { st[ns++] = 2 * n + 1; st[ns++] = 2 * n + 2; } }
  return c;
}
#define CAP (N + 16)
static int take(const int *nb, int c, const d *o, float *S[], int press_) { // the candidates side by side, seen from the middle of the leaf
  if (c > CAP) c = CAP;
  for (int k = 0; k < c; k++) { int j = nb[k]; for (int e = 0; e < 3; e++) { S[e][k] = x[j][e] - o[e]; S[3 + e][k] = v[j][e]; } if (press_) { S[6][k] = 1 / h[j]; S[7][k] = P[j] / (om[j] * rho[j] * rho[j]); S[8][k] = cs[j]; S[9][k] = rho[j]; S[10][k] = bal[j]; } }
  return c; }
static void density(void) {
#pragma omp parallel
  { int *nb = malloc(N * 4); float *S[11]; for (int k = 0; k < 11; k++) S[k] = al(CAP * 4);
#pragma omp for schedule(dynamic, 16)
    for (int L = NL - 1; L < 2 * NL - 1; L++) { Node *p = &nd[L]; const d *o = p->c; d hm = 0; for (int i = p->a; i < p->b; i++) hm = max(hm, h[i]); d reach = 2 * hm * 1.05; int c = take(nb, near(L, reach, 0, nb), o, S, 0);
      for (int i = p->a; i < p->b; i++) { d hh = h[i], r = 0, dr = 0; float X0 = x[i][0] - o[0], Y0 = x[i][1] - o[1], Z0 = x[i][2] - o[2];
        for (int it = 0; it < 30; it++) {
          if (2 * hh > reach) { reach = 2 * hh * 1.1; c = take(nb, near(L, reach, 0, nb), o, S, 0); }
          float ih = 1 / hh, rs = 0, ds = 0;
#pragma omp simd reduction(+ : rs, ds)
          for (int k = 0; k < c; k++) { float X = X0 - S[0][k], Y = Y0 - S[1][k], Z = Z0 - S[2][k], q = sqrtf(X * X + Y * Y + Z * Z) * ih, z = 1.f - .5f * q; z = z > 0.f ? z : 0.f; float z3 = z * z * z, w = z3 * z * (2.f * q + 1.f); rs += w; ds -= 3.f * w - 5.f * q * q * z3; }
          d i3 = (d)ih * ih * ih; r = CW * rs * i3; dr = CW * ds * i3 * ih; // number density and its change with h
          d want = ETA * ETA * ETA / (hh * hh * hh), f = r - want, df = dr + 3 * want / hh, nh = hh - f / df; if (!(nh > .8 * hh)) nh = .8 * hh; if (nh > 1.25 * hh) nh = 1.25 * hh;
          if (nh > HMAX) nh = HMAX; int ok = fabs(nh - hh) < 1e-3 * hh || (hh >= HMAX && nh >= HMAX); if (ok) break; hh = nh;
        }
        h[i] = hh; rho[i] = mp * r; om[i] = 1 + hh / (3 * r) * dr; if (hh >= HMAX || !(om[i] > .2)) om[i] = 1;
        float dv = 0, c0 = 0, c1 = 0, c2 = 0, ih = 1 / hh, A0 = v[i][0], B0 = v[i][1], C0 = v[i][2];
#pragma omp simd reduction(+ : dv, c0, c1, c2)
        for (int k = 0; k < c; k++) { float X = X0 - S[0][k], Y = Y0 - S[1][k], Z = Z0 - S[2][k], q = sqrtf(X * X + Y * Y + Z * Z) * ih, z = 1.f - .5f * q; z = z > 0.f ? z : 0.f; float g = -5.f * z * z * z, A = A0 - S[3][k], B = B0 - S[4][k], C = C0 - S[5][k]; dv -= g * (A * X + B * Y + C * Z); c0 += g * (B * Z - C * Y); c1 += g * (C * X - A * Z); c2 += g * (A * Y - B * X); }
        d s = CW * mp * pow(ih, 5) / rho[i], D = fabs(dv * s), K = s * sqrt(c0 * c0 + c1 * c1 + c2 * c2);
        P[i] = eos(&TIL[mat[i]], rho[i], u[i], &cs[i]); bal[i] = D / (D + K + 1e-4 * cs[i] * ih);
      } }
    free(nb); for (int k = 0; k < 11; k++) free(S[k]); }
  hmaxes();
}
static void press(void) {
#pragma omp parallel
  { int *nb = malloc(N * 4); float *S[11]; for (int k = 0; k < 11; k++) S[k] = al(CAP * 4);
#pragma omp for schedule(dynamic, 16)
    for (int L = NL - 1; L < 2 * NL - 1; L++) { Node *p = &nd[L]; const d *o = p->c; int c = take(nb, near(L, 2 * p->hm, 1, nb), o, S, 1);
      for (int i = p->a; i < p->b; i++) { float ax = 0, ay = 0, az = 0, e = 0, vs = 0, hi = h[i], ih = 1 / hi, i5 = ih * ih * ih * ih * ih, Pi = P[i] / (om[i] * rho[i] * rho[i]), X0 = x[i][0] - o[0], Y0 = x[i][1] - o[1], Z0 = x[i][2] - o[2], A0 = v[i][0], B0 = v[i][1], C0 = v[i][2], ci = cs[i], ri = rho[i], bi = bal[i];
#pragma omp simd reduction(+ : ax, ay, az, e) reduction(max : vs)
        for (int k = 0; k < c; k++) { float X = X0 - S[0][k], Y = Y0 - S[1][k], Z = Z0 - S[2][k], r2 = X * X + Y * Y + Z * Z, r = sqrtf(r2), jh = S[6][k], zi = 1.f - .5f * r * ih, zj = 1.f - .5f * r * jh; zi = zi > 0.f ? zi : 0.f; zj = zj > 0.f ? zj : 0.f;
          float gi = -5.f * zi * zi * zi * i5, j2 = jh * jh, gj = -5.f * zj * zj * zj * j2 * j2 * jh, A = A0 - S[3][k], B = B0 - S[4][k], C = C0 - S[5][k], vd = A * X + B * Y + C * Z, hb = .5f * (hi + 1.f / jh), mu = hb * vd / (r2 + .01f * hb * hb), cb = .5f * (ci + S[8][k]); mu = mu < 0.f ? mu : 0.f;
          float Q = (float)(-ALPHA) * cb * mu + (float)BETA * mu * mu; Q *= (bi + S[10][k]) / (ri + S[9][k]); float m2 = zi + zj > 0.f ? -mu : 0.f; vs = vs > m2 ? vs : m2;
          float g = .5f * (gi + gj), f = Pi * gi + S[7][k] * gj + Q * g; ax -= f * X; ay -= f * Y; az -= f * Z; e += (Pi * gi + .5f * Q * g) * vd; }
        d K = CW * mp; a[i][0] = K * ax; a[i][1] = K * ay; a[i][2] = K * az; du[i] = K * e; vsig[i] = cs[i] + .6 * (ALPHA * cs[i] + BETA * vs); } }
    free(nb); for (int k = 0; k < 11; k++) free(S[k]); }
}
// The pull of the hole, softened by a spline: exact outside 2.8 eps (as in Gadget-2)
static inline d soft(d r, d H) { d w = r / H, i3 = 1 / (H * H * H); if (w >= 1) return 1 / (r * r * r); if (w < .5) return i3 * (32 / 3. + w * w * (32 * w - 38.4)); return i3 * (64 / 3. - 48 * w + 38.4 * w * w - 32 / 3. * w * w * w - 1 / (15 * w * w * w)); }
static inline d softp(d r, d H) { d w = r / H; if (w >= 1) return -1 / r; if (w < .5) return 1 / H * (-2.8 + w * w * (16 / 3. + w * w * (6.4 * w - 9.6))); return 1 / H * (-3.2 + 1 / (15 * w) + w * w * (32 / 3. + w * (-16 + w * (9.6 - 32 / 15. * w)))); }
static d gravity(int pot) { // adds to a; gives the potential energy if asked
  d E = 0; const d th2 = .55 * .55, e2 = epsS * epsS;
#pragma omp parallel reduction(+ : E)
  { int cn = 0, cp = 0, cap = 40000; float *f = al(cap * 4 * 10), *g = al((N + 64) * 4 * 3); float *F[10], *Q[3]; for (int k = 0; k < 10; k++) F[k] = f + k * cap; for (int k = 0; k < 3; k++) Q[k] = g + k * (N + 16);
#pragma omp for schedule(dynamic, 16)
    for (int L = NL - 1; L < 2 * NL - 1; L++) { const Node *p = &nd[L]; cn = cp = 0; int st[96], ns = 0; st[ns++] = 0; const d *o = p->c;
      while (ns) { int n = st[--ns]; const Node *q = &nd[n]; d s = 0; for (int k = 0; k < 3; k++) { d z = max(0, max(p->lo[k] - q->c[k], q->c[k] - p->hi[k])); s += z * z; }
        if (s * th2 > q->size * q->size && cn < cap) { for (int k = 0; k < 3; k++) F[k][cn] = q->c[k] - o[k]; F[3][cn] = q->m; for (int k = 0; k < 6; k++) F[4 + k][cn] = q->q[k]; cn++; }
        else if (n >= NL - 1) { for (int i = q->a; i < q->b; i++) { for (int k = 0; k < 3; k++) Q[k][cp] = x[i][k] - o[k]; cp++; } }
        else { st[ns++] = 2 * n + 1; st[ns++] = 2 * n + 2; } }
      for (int i = p->a; i < p->b; i++) { float X = x[i][0] - o[0], Y = x[i][1] - o[1], Z = x[i][2] - o[2], ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, ph = 0, pp = 0; const float fe = e2, fm = mp;
#pragma omp simd reduction(+ : ax, ay, az, pp)
        for (int k = 0; k < cp; k++) { float A = Q[0][k] - X, B = Q[1][k] - Y, C = Q[2][k] - Z, r2 = A * A + B * B + C * C + fe, ir = 1.f / sqrtf(r2), w = ir * ir * ir; ax += A * w; ay += B * w; az += C * w; pp -= ir; }
#pragma omp simd reduction(+ : bx, by, bz, ph)
        for (int k = 0; k < cn; k++) { float A = F[0][k] - X, B = F[1][k] - Y, C = F[2][k] - Z, r2 = A * A + B * B + C * C + fe, i2 = 1.f / r2, ir = sqrtf(i2), i3 = ir * i2, i5 = i3 * i2;
          float qx = F[4][k] * A + F[7][k] * B + F[8][k] * C, qy = F[7][k] * A + F[5][k] * B + F[9][k] * C, qz = F[8][k] * A + F[9][k] * B + F[6][k] * C, tr = F[4][k] + F[5][k] + F[6][k], qq = qx * A + qy * B + qz * C;
          float w = F[3][k] * i3 - 1.5f * tr * i5 + 7.5f * qq * i5 * i2; bx += A * w - 3.f * qx * i5; by += B * w - 3.f * qy * i5; bz += C * w - 3.f * qz * i5; ph -= F[3][k] * ir - .5f * tr * i3 + 1.5f * qq * i5; }
        a[i][0] += G * (fm * ax + bx); a[i][1] += G * (fm * ay + by); a[i][2] += G * (fm * az + bz); if (pot) E += .5 * mp * G * (fm * (pp + 1. / epsS) + ph); } }
    free(f); free(g); }
  return E;
}
static d pull(int pot) { ha[0] = ha[1] = ha[2] = 0; if (!hole) return 0; d E = 0, H = 2.8 * epsH, sx = 0, sy = 0, sz = 0;
#pragma omp parallel for reduction(+ : sx, sy, sz, E)
  for (int i = 0; i < N; i++) { d z[3] = {hx[0] - x[i][0], hx[1] - x[i][1], hx[2] - x[i][2]}, r = sqrt(z[0] * z[0] + z[1] * z[1] + z[2] * z[2]) + 1e-12, w = G * soft(r, H); a[i][0] += MH * w * z[0]; a[i][1] += MH * w * z[1]; a[i][2] += MH * w * z[2]; sx -= mp * w * z[0]; sy -= mp * w * z[1]; sz -= mp * w * z[2]; if (pot) E += G * MH * mp * softp(r, H); }
  ha[0] = sx; ha[1] = sy; ha[2] = sz; return E; }
static void sane2(void) { for (int i = 0; i < N; i++) { d z = om[i] + bal[i] + rho[i] + h[i] + cs[i] + P[i] + 1 / rho[i] + 1 / om[i]; if (!isfinite(z)) { fprintf(stderr, "density: piece %d at %.1f s: rho %g h %g cs %g P %g u %g om %g bal %g v %g x %g %g %g\n", id[i], t_now * 1e3, rho[i], h[i], cs[i], P[i], u[i], om[i], bal[i], v[i][0], x[i][0], x[i][1], x[i][2]); exit(2); } } }
static void sane(const char *w) { for (int i = 0; i < N; i++) { d z = a[i][0] + a[i][1] + a[i][2] + du[i] + rho[i] + h[i] + cs[i] + P[i] + u[i]; if (!isfinite(z)) { fprintf(stderr, "%s: piece %d at %.1f s: a %g %g %g du %g rho %g h %g cs %g P %g u %g om %g bal %g mat %d x %g %g %g\n", w, id[i], t_now * 1e3, a[i][0], a[i][1], a[i][2], du[i], rho[i], h[i], cs[i], P[i], u[i], om[i], bal[i], mat[i], x[i][0], x[i][1], x[i][2]); exit(2); } } }
static d Eg; static void forces(int pot) { density(); sane2(); press(); sane("press"); Eg = gravity(pot); Eg += pull(pot); }
static d step_size(void) { d dt = 1;
#pragma omp parallel for reduction(min : dt)
  for (int i = 0; i < N; i++) { d A = sqrt(a[i][0] * a[i][0] + a[i][1] * a[i][1] + a[i][2] * a[i][2]); dt = min(dt, min(.3 * h[i] / vsig[i], .25 * sqrt(min(h[i], epsH) / A))); if (hole) { d r2 = 0, w2 = 0; for (int k = 0; k < 3; k++) { d z = x[i][k] - hx[k], w = v[i][k] - hv[k]; r2 += z * z; w2 += w * w; } dt = min(dt, .12 * sqrt((r2 + epsH * epsH) / w2)); } }
  return dt; }
/** One step, kick - drift - kick, with speed and heat guessed ahead for the forces. */
static void step(d dt) {
  static d (*vh)[3], *uh; if (!vh) { vh = al(N * 24); uh = al(N * 8); }
#pragma omp parallel for
  for (int i = 0; i < N; i++) { for (int k = 0; k < 3; k++) { v[i][k] += .5 * dt * a[i][k]; x[i][k] += dt * v[i][k]; } u[i] = max(0, u[i] + .5 * dt * du[i]); }
  if (hole) for (int k = 0; k < 3; k++) { hv[k] += .5 * dt * ha[k]; hx[k] += dt * hv[k]; }
  tree(); // puts the pieces in a new order: everything kept goes along
#pragma omp parallel for
  for (int i = 0; i < N; i++) { for (int k = 0; k < 3; k++) { vh[i][k] = v[i][k]; v[i][k] += .5 * dt * a[i][k]; } uh[i] = u[i]; u[i] = max(0, u[i] + .5 * dt * du[i]); }
  forces(0);
#pragma omp parallel for
  for (int i = 0; i < N; i++) { for (int k = 0; k < 3; k++) v[i][k] = vh[i][k] + .5 * dt * a[i][k]; u[i] = max(0, uh[i] + .5 * dt * du[i]); }
  if (hole) for (int k = 0; k < 3; k++) hv[k] += .5 * dt * ha[k];
  t_now += dt;
}
static void begin(void) { tree(); for (int i = 0; i < N; i++) if (!(h[i] > 0)) h[i] = ETA * cbrt(1083.2 / N); density(); forces(0); }

// ---- the Earth of the start: hydrostatic, with the Earth's own temperatures
static d heatAt(d r, int m) { // K. Mantle: 1600 K below the plates to 2700 K (Katsura and others 2010); core 4050 K at its top, 6230 K at the inner core (Anzellini and others 2013)
  if (m) { d z = RE - r; return z < .1 ? 300 + 13000 * z : 1600 + 1100 * (z - .1) / 2.79; } d y = 1 - r / 3.48; return 4050 + 2300 * max(0, y) * (1.3 - .3 * y); }
static d rhoAt(int m, d p, d T) { d lo = TIL[m].r0 * .9, hi = TIL[m].r0 * 3.9, c; for (int i = 0; i < 60; i++) { d r = .5 * (lo + hi); if (eos(&TIL[m], r, ucold(m, r) + TIL[m].cv * T, &c) > p) hi = r; else lo = r; } return .5 * (lo + hi); }
#define NP 20000
static d pr[NP], pm[NP], prho[NP], pp_[NP]; static int np_; static d Rprof, Pc;
static d shoot(d pc) { d r = 1e-4, m = 0, p = pc, dr = 5e-4; int n = 0; while (p > 0 && n < NP) { int k = m > MCORE; d q = rhoAt(k, p, heatAt(r, k)); if (!(n % 1)) { pr[n] = r; pm[n] = m; prho[n] = q; pp_[n] = p; n++; } m += 4 * PI * r * r * q * dr; p -= G * m * q / (r * r) * dr; r += dr; } np_ = n; Rprof = r; return m; }
static double rnd(void) { return drand48(); }
static void make(void) {
  d lo = .2, hi = .7; for (int i = 0; i < 30; i++) { d c = .5 * (lo + hi); if (shoot(c) > ME) hi = c; else lo = c; } Pc = .5 * (lo + hi); shoot(Pc);
  d pcmb = 0, rc = 0; for (int i = 0; i < np_; i++) if (pm[i] < MCORE) { pcmb = pp_[i]; rc = pr[i]; }
  printf("profile: radius %.0f km, centre %.0f GPa and %.0f kg/m3, core %.0f km, %.0f GPa at its edge\n", Rprof * 1e3, Pc * 1e3, prho[0] * 1e6, rc * 1e3, pcmb * 1e3);
  int nc = (int)round(N * MCORE / ME), n = 0; srand48(7);
  for (int layer = 0; layer < 2; layer++) { int left = layer ? N - nc : nc; d m = layer ? nc * mp : 0; int i = 0;
    while (left > 0) { while (i < np_ - 1 && pm[i] < m) i++; d r = max(pr[i], .05), s = cbrt(mp / prho[i]); int k = (int)round(4 * PI * (r + .5 * s) * (r + .5 * s) * s * prho[i] / mp); if (n == 0) k = 13; if (k < 1) k = 1; if (left - k < k / 2) k = left; int j = i; while (j < np_ - 1 && pm[j] < m + .5 * k * mp) j++; r = pr[j];
      d q[4] = {rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5}, l = 0; for (int e = 0; e < 4; e++) l += q[e] * q[e]; l = 1 / sqrt(l); for (int e = 0; e < 4; e++) q[e] *= l; // each shell turned at random
      for (int e = 0; e < k; e++) { d z = 1 - (2 * e + 1.) / k, w = sqrt(1 - z * z), f = e * PI * (3 - sqrt(5)), c[3] = {w * cos(f), w * sin(f), z}, X = q[1], Y = q[2], Z = q[3], S = q[0], t[3] = {2 * (Y * c[2] - Z * c[1]), 2 * (Z * c[0] - X * c[2]), 2 * (X * c[1] - Y * c[0])};
        x[n][0] = r * (c[0] + S * t[0] + Y * t[2] - Z * t[1]); x[n][1] = r * (c[1] + S * t[1] + Z * t[0] - X * t[2]); x[n][2] = r * (c[2] + S * t[2] + X * t[1] - Y * t[0]); mat[n] = layer; id[n] = n; T0[n] = heatAt(r, layer); u[n] = ucold(layer, prho[j]) + TIL[layer].cv * T0[n]; h[n] = ETA * s; n++; }
      m += k * mp; left -= k; } }
}
static void save(const char *f) { char q[300]; sprintf(q, "%s.part", f); FILE *o = fopen(q, "wb"); fwrite(&N, 4, 1, o); fwrite(&hole, 4, 1, o); fwrite(&t_now, 8, 1, o); fwrite(hx, 24, 1, o); fwrite(hv, 24, 1, o); fwrite(id, 4, N, o); fwrite(mat, 1, N, o); fwrite(x, 24, N, o); fwrite(v, 24, N, o); fwrite(u, 8, N, o); fwrite(h, 8, N, o); fwrite(T0, 8, N, o); fclose(o); rename(q, f); }
static int load(const char *f) { FILE *o = fopen(f, "rb"); if (!o) return 0; int n; if (fread(&n, 4, 1, o) != 1) return 0; room(n); mp = ME / n; size_t z = fread(&hole, 4, 1, o); z += fread(&t_now, 8, 1, o); z += fread(hx, 24, 1, o); z += fread(hv, 24, 1, o); z += fread(id, 4, N, o); z += fread(mat, 1, N, o); z += fread(x, 24, N, o); z += fread(v, 24, N, o); z += fread(u, 8, N, o); z += fread(h, 8, N, o); z += fread(T0, 8, N, o); fclose(o); return z > 0; }
/** A picture for later: time, hole, then for each piece in its first order: place, speed, heat, density, smoothing length (floats). */
static void snap(FILE *o) { static float *b; if (!b) b = al(N * 36); for (int i = 0; i < N; i++) { float *q = b + 9 * id[i]; for (int k = 0; k < 3; k++) { q[k] = x[i][k]; q[3 + k] = v[i][k]; } q[6] = u[i]; q[7] = rho[i]; q[8] = h[i]; } d s[7] = {t_now, hx[0], hx[1], hx[2], hv[0], hv[1], hv[2]}; fwrite(s, 8, 7, o); fwrite(b, 36, N, o); fflush(o); }
static void tell(FILE *o, d dt, int n) { // energy, momentum
  d e = Eg, k = 0, th = 0, p[3] = {0, 0, 0}, um = 0, rm = 0, cm[3] = {0, 0, 0}; for (int i = 0; i < N; i++) { th += mp * u[i]; for (int c = 0; c < 3; c++) { k += .5 * mp * v[i][c] * v[i][c]; p[c] += mp * v[i][c]; cm[c] += mp * x[i][c]; } um = max(um, u[i]); rm = max(rm, rho[i]); }
  if (hole) for (int c = 0; c < 3; c++) { k += .5 * MH * hv[c] * hv[c]; p[c] += MH * hv[c]; cm[c] += MH * hx[c]; }
  d M = ME + (hole ? MH : 0), D = 0; for (int c = 0; c < 3; c++) D += (hx[c] - 0) * (hx[c] - 0);
  fprintf(o, "%9.1f s step %6d dt %5.2f s  E %10.4f (kin %9.4f heat %9.4f pot %9.4f)e30 J  p %7.4f %7.4f %7.4f  mid %6.1f %6.1f %6.1f km  hole %7.3f %7.3f %7.3f Mm  rho< %6.0f  u< %7.1f MJ/kg\n", t_now * 1e3, n, dt * 1e3, k + th + e, k, th, e, p[0], p[1], p[2], cm[0] / M * 1e3, cm[1] / M * 1e3, cm[2] / M * 1e3, hx[0], hx[1], hx[2], rm * 1e6, um); fflush(o); }

int main(int c, char **q) {
  coldTable(); char f[300], g[300]; if (c < 3) return 1; if (getenv("OMP_NUM_THREADS") == 0) omp_set_num_threads(6); d t0 = omp_get_wtime();
  if (!strcmp(q[1], "new")) { room(atoi(q[2])); mp = ME / N; make(); mkdir(q[3], 0755); begin(); int n = 0; d end = 7.0;
    while (t_now < end) { d dt = min(step_size(), .02); step(dt); d k = exp(-dt / (t_now < 4 ? .15 : .6)); if (t_now < 6.5) for (int i = 0; i < N; i++) { for (int e = 0; e < 3; e++) v[i][e] *= k; u[i] = ucold(mat[i], rho[i]) + TIL[mat[i]].cv * T0[i]; } if (!(n++ % 100)) { d dtt = dt; tree(); forces(1); tell(stdout, dtt, n); } }
    t_now = 0; sprintf(f, "%s/earth.bin", q[3]); save(f); printf("%d pieces, %d steps, %.0f s of work\n", N, n, omp_get_wtime() - t0); return 0; }
  if (!strcmp(q[1], "rest")) { sprintf(f, "%s/earth.bin", q[2]); load(f); begin(); d end = atof(q[3]) * 3.6; int n = 0; sprintf(g, "%s/rest.snap", q[2]); FILE *o = fopen(g, "wb"); fwrite(&N, 4, 1, o); snap(o); while (t_now < end) { d dt = min(step_size(), .02); step(dt); if (!(n++ % 100)) { tree(); forces(1); tell(stdout, dt, n); } } snap(o); fclose(o); return 0; }
  // run
  d work = atof(q[3]); epsH = c > 4 ? atof(q[4]) * 1e-3 : .2; d miss = (c > 5 ? atof(q[5]) : 11) * 1e-3; const char *name = c > 6 ? q[6] : "run"; char ck[300], sn[300], lg[300]; sprintf(ck, "%s/%s.ck", q[2], name); sprintf(sn, "%s/%s.snap", q[2], name); sprintf(lg, "%s/%s.log", q[2], name);
  FILE *o, *l;
  if (load(ck)) { o = fopen(sn, "ab"); l = fopen(lg, "a"); begin(); }
  else { sprintf(f, "%s/earth.bin", q[2]); if (!load(f)) return 1; o = fopen(sn, "wb"); l = fopen(lg, "w"); fwrite(&N, 4, 1, o); fwrite(mat, 0, 0, o);
    // The two fall from rest 192,200 km apart: speed at 6 Earth radii from the energy, the small miss from the turning. Hole at -x, moving along +x; Earth turns once a day round z.
    d M = ME + MH, r = 6 * RE, r0 = 192.2, V = sqrt(2 * G * M * (1 / r - 1 / r0)), Vc = sqrt(2 * G * M * (1 / RE - 1 / r0)), turn = miss * Vc, vy = turn / r, vx = sqrt(V * V - vy * vy); hole = 1; hx[0] = -r; hx[1] = 0; hx[2] = 0; hv[0] = vx; hv[1] = vy; hv[2] = 0;
    d cx = MH * hx[0] / M, w = 2 * PI / 86.1641, mvx = MH * vx / M, mvy = MH * vy / M; d s[3] = {0, 0, 0}, sv[3] = {0, 0, 0}; for (int i = 0; i < N; i++) for (int k = 0; k < 3; k++) { s[k] += x[i][k] / N; sv[k] += v[i][k] / N; }
    for (int i = 0; i < N; i++) { for (int k = 0; k < 3; k++) { x[i][k] -= s[k]; v[i][k] -= sv[k]; } v[i][0] -= w * x[i][1] + mvx; v[i][1] += w * x[i][0] - mvy; x[i][0] -= cx; } hx[0] -= cx; hv[0] -= mvx; hv[1] -= mvy; t_now = 0; begin(); snap(o); }
  int n = 0; d next = (floor(t_now / .02 + 1e-6) + 1) * .02, end = 3.62 + 10.9; // the ground is reached after about 3600 s
  while (t_now < end && omp_get_wtime() - t0 < work) { d dt = min(step_size(), .02); int out = t_now + dt >= next - 1e-9; if (out) dt = next - t_now; step(dt); if (out) { snap(o); next += .02; } if (!(n++ % 50)) { tree(); forces(1); tell(l, dt, n); } }
  save(ck); fclose(o); fclose(l); printf("%s: at %.0f s after %d steps, %.0f s of work%s\n", name, t_now * 1e3, n, omp_get_wtime() - t0, t_now >= end ? ", DONE" : ""); return 0;
}
