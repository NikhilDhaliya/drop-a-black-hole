// For the graphics chip: how something light goes round something heavy. Used by the asteroids (swarm.ts) and by Saturn's ring (ringlets.ts).
/** Along the exact orbit round one body for `h` years, however close or long: universal variables, solved the way of Laguerre and Conway (1986). */
export const KEPLER = /* glsl */ `
void orbitOn(inout vec3 r, inout vec3 v, float mu, float h){
  float d = length(r), sm = sqrt(mu), rv = dot(r, v) / sm, al = 2. / d - dot(v, v) / mu, k = 1. - al * d; if (al > 0.) { float T = 6.2831853 / (al * sqrt(al) * sm); if (h > T) h -= T * floor(h / T); }
  float m = sm * h, x = al > 0. && m * al * sqrt(al) > .3 ? m * al : m / d, c, s, y; // c, s: the functions of Stumpff
  for (int i = 0; i < 9; i++) {
    y = al * x * x; if (abs(y) < 1.) { c = .5 - y * (1. / 24. - y * (1. / 720. - y * (1. / 40320. - y / 3628800.))); s = 1. / 6. - y * (1. / 120. - y * (1. / 5040. - y * (1. / 362880. - y / 39916800.))); }
    else if (y > 0.) { float q = sqrt(y); c = (1. - cos(q)) / y; s = (q - sin(q)) / (y * q); } else { float q = min(sqrt(-y), 40.); c = (1. - cosh(q)) / y; s = (sinh(q) - q) / (-y * q); }
    float F = rv * x * x * c + k * x * x * x * s + d * x - m, F1 = rv * x * (1. - y * s) + k * x * x * c + d, F2 = rv * (1. - y * c) + k * x * (1. - y * s), e = 5. * F / (F1 + (F1 < 0. ? -1. : 1.) * sqrt(abs(16. * F1 * F1 - 20. * F * F2)));
    x -= e; if (abs(e) < 2e-7 * abs(x)) break; }
  y = al * x * x; if (abs(y) < 1.) { c = .5 - y * (1. / 24. - y * (1. / 720. - y * (1. / 40320. - y / 3628800.))); s = 1. / 6. - y * (1. / 120. - y * (1. / 5040. - y * (1. / 362880. - y / 39916800.))); }
  else if (y > 0.) { float q = sqrt(y); c = (1. - cos(q)) / y; s = (q - sin(q)) / (y * q); } else { float q = min(sqrt(-y), 40.); c = (1. - cosh(q)) / y; s = (sinh(q) - q) / (-y * q); }
  vec3 a = r + r * (-x * x * c / d) + v * (h - x * x * x * s / sm); float l = length(a); v = r * (sm * x * (y * s - 1.) / (l * d)) + v * (1. - x * x * c / l); r = a; }`;
