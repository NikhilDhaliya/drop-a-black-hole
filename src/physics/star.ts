// The life of any star, from published science. Nothing here is made up; where we had to choose or smooth, it says so.
//
// Main source: Hurley, Pols & Tout 2000, MNRAS 315, 543 (arXiv astro-ph/0001295), "HPT" below. Every coefficient in A and B was
// read from the TeX of that paper by a script, and the ones in ZAMS from Tout et al. 1996, MNRAS 281, 257, tables 1 and 2.
// Death of massive stars: Fryer et al. 2012 (arXiv 1110.1726), rapid engine. White dwarf cooling: Hurley & Shara 2003
// (arXiv astro-ph/0302119). Stars too small to become giants: Laughlin, Bodenheimer & Adams 1997 as told in Adams & Laughlin 1997
// (arXiv astro-ph/9701131). All sources, choices and differences: docs/credits-star.md
//
// Inside this file: mass, L and R in solar units; `Myr` clocks inside HPT, years everywhere else.
import type { Death, Phase, Stage, StarState, StarTrack } from '../types.ts';
import { SUN_KG, SUN_R, YEAR_S, rs } from '../types.ts';

const T_SUN = 5772; // K, IAU 2015
const Z_SUN = 0.02;
const R_KM = 695_700;
const { min, max, exp, log, log10, sqrt, abs, pow } = Math;
const clamp = (x: number, a: number, b: number): number => min(b, max(a, x));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const teff = (L: number, R: number): number => (L > 0 && R > 0 ? T_SUN * sqrt(sqrt(L / (R * R))) : 0);

// ------------------------------------------------------------------ coefficients
// Rows are the terms in powers of log10(Z / 0.02). HPT appendix.
const A: Record<number, number[]> = {
  1: [1593.89, 2053.038, 1231.226, 232.7785], 2: [2706.708, 1483.131, 577.2723, 74.1123], 3: [146.6143, -104.8442, -67.95374, -13.91127],
  4: [0.0414196, 0.04564888, 0.02958542, 0.005571483], 5: [0.3426349], 6: [19.49814, 1.758178, -6.008212, -4.470533], 7: [4.90383],
  8: [0.05212154, 0.03166411, -0.002750074, -0.002271549], 9: [1.312179, -0.3294936, 0.0923186, 0.02610989], 10: [0.8073972],
  11: [1.031538, -0.243448, 7.732821, 6.460705, 1.374484], 12: [1.043715, -1.577474, -5.168234, -5.596506, -1.299394],
  13: [785.9573, -8.542048, -26.42511, -9.585707], 14: [3858.911, 2459.681, -76.30093, -348.6057, -48.61703],
  15: [288.872, 295.2979, 185.0341, 37.97254], 16: [7.19658, 0.5613746, 0.3805871, 0.08398728],
  18: [0.2187715, -2.154437, -3.768678, -1.975518, -0.3021475], 19: [1.46644, 1.839725, 6.442199, 4.023635, 0.6957529],
  20: [26.52091, 81.78458, 115.6058, 76.33811, 19.50698], 21: [1.472103, -2.947609, -3.312828, -0.9945065],
  22: [3.071048, -5.679941, -9.745523, -3.594543], 23: [2.61789, 1.019135, -0.03292551, -0.07445123],
  24: [0.01075567, 0.01773287, 0.009610479, 0.001732469], 25: [1.476246, 1.899331, 1.19501, 0.3035051],
  26: [5.502535, -0.06601663, 0.09968707, 0.03599801], 27: [95.11033, 68.19618, -10.45625, -14.74939],
  28: [31.13458, 10.12033, -4.650511, -2.463185], 29: [1.413057, 0.4578814, -0.06850581, -0.05588658], 30: [39.10862, 51.96646, 22.6497, 2.87368],
  31: [4.597479, -0.2855179, 0.2709724], 32: [6.682518, 0.2827718, -0.07294429], 34: [0.1910302, 0.1158624, 0.0334899, 0.002599706],
  35: [0.3931056, 0.07277637, -0.1366593, -0.04508946], 36: [0.3267776, 0.1204424, 0.09988332, 0.02455361],
  37: [0.5990212, 0.05570264, 0.06207626, 0.01777283], 38: [0.7330122, 0.5192827, 0.2316416, 0.008346941],
  39: [1.172768, -0.1209262, -0.1193023, -0.02859837], 40: [0.3982622, -0.2296279, -0.2262539, -0.05219837],
  41: [3.571038, -0.02223625, -0.02611794, -0.006359648], 42: [1.9848, 1.1386, 0.3564], 43: [0.063, 0.0481, 0.00984], 44: [1.2, 2.45],
  45: [0.23214, 0.001828075, -0.02232007, -0.003378734], 46: [0.01163659, 0.003427682, 0.001421393, -0.003710666],
  47: [0.0104802, -0.01231921, -0.0168686, -0.004234354], 48: [1.55559, -0.3223927, -0.5197429, -0.1066441], 49: [0.0977, -0.231, -0.0753],
  50: [0.24, 0.18, 0.595], 51: [0.33, 0.132, 0.218], 52: [1.1064, 0.415, 0.18], 53: [1.19, 0.377, 0.176],
  54: [0.3855707, -0.6104166, 5.676742, 10.60894, 5.284014], 55: [0.3579064, -0.6442936, 5.494644, 10.54952, 5.280991],
  56: [0.9587587, 0.8777464, 0.2017321], 57: [1.5135, 0.3769], 58: [0.4907546, -0.1683928, -0.3108742, -0.07202918],
  59: [4.53707, -4.465455, -1.61269, -1.623246], 60: [1.79622, 0.281402, 1.423325, 0.3421036], 61: [2.256216, 0.37734, 1.537867, 0.4396373],
  62: [0.0843, -0.0475, -0.0352], 63: [0.0736, 0.0749, 0.04426], 64: [0.136, 0.0352],
  65: [0.001564231, 0.001653042, -0.004439786, -0.004951011, -0.00121653], 66: [1.477, 0.296], 67: [5.210157, -4.143695, -2.12087],
  68: [1.116, 0.166], 69: [1.071489, -0.1164852, -0.08623831, -0.01582349], 70: [0.7108492, 0.7935927, 0.3926983, 0.03622146],
  71: [3.478514, -0.02585474, -0.01512955, -0.002833691], 72: [0.9132108, -0.1653695, 0, 0.03636784],
  73: [0.003969331, 0.004539076, 0.001720906, 0.0001897857], 74: [1.6, 0.764, 0.3322], 75: [0.8109, -0.6282],
  76: [0.01192334, 0.01083057, 1.230969, 1.551656], 77: [-0.1668868, 0.5818123, -11.05027, -16.6807],
  78: [0.7615495, 0.1068243, -0.2011333, -0.09371415], 79: [9.409838, 1.522928], 80: [-0.2711, -0.5756, -0.0838], 81: [2.493, 1.1475],
};
const B: Record<number, number[]> = {
  1: [0.397, 0.28826, 0.5293], 4: [0.9960283, 0.8164393, 2.38383, 2.223436, 0.8638115],
  5: [0.2561062, 0.07072646, -0.05444596, -0.05798167, -0.01349129], 6: [1.157338, 1.467883, 4.299661, 3.1305, 0.699208],
  7: [0.4022765, 0.305001, 0.9962137, 0.7914079, 0.1728098], 9: [2751.631, 355.7098], 10: [-0.03820831, 0.05872664],
  11: [107.1738, -89.70339, -39.49739], 12: [734.8793, -153.102, -37.937], 13: [9.219293, -2.005865, -0.5561309], 14: [2.917412, 1.57529, 0.5751814],
  15: [3.629118, -0.9112722, 1.042291], 16: [4.916389, 2.862149, 0.784485], 18: [54.96045, -12.89968, 6.385758],
  19: [1.832694, -0.05766608, 0.05696128], 20: [121.1104], 21: [221.4088, 218.7113, 11.70177, -26.3534],
  22: [2.063983, 0.7363827, 0.2654323, -0.06140719], 23: [2.00316, 0.9388871, 0.965645, 0.2362266], 24: [16.09901, 7.391573, 22.7701, 8.334227],
  25: [0.17475, 0.06271202, -0.02324229, -0.01844559], 27: [2.752869, 0.02729201, 0.4996927, 0.2496551],
  28: [3.518506, 1.11244, -0.4556216, -0.2179426], 29: [162.6062, -11.68838, -5.498343], 30: [0.3336833, -0.1458043, -0.02011751],
  31: [74.25137, 17.90236, 30.3391, 10.18259], 32: [926.8325, -97.39859, -77.02152, -31.58268], 33: [2.474401, 0.3892972],
  34: [11.27018, 1.622158, -1.443664, -0.9474699], 36: [0.1445216, -0.06180219, 0.03093878, 0.0156709],
  37: [1.304129, 0.1395919, 0.004142455, -0.009732503], 38: [0.5114149, -0.0116085], 39: [131.4955, 20.09258, -0.5143082, -1.37914],
  40: [18.23973, -3.074559, -4.307878], 41: [2.327037, 2.403445, 1.208407, 0.2087263], 42: [1.997378, -0.8126205],
  43: [0.1079113, 0.01762409, 0.01096601, 0.003058818], 44: [2.327409, 0.6901582, -0.2158431, -0.1084117], 46: [2.214315, -1.975747],
  48: [5.072525, 11.46189, 6.961724, 1.316965], 49: [5.13974], 51: [1.125124, 1.306486, 3.622359, 2.601976, 0.303127],
  52: [0.3349489, 0.004531269, 0.1131793, 0.2300156, 0.07632745], 53: [1.467794, 2.798142, 9.45558, 8.963904, 3.339719],
  54: [0.4658512, 0.2597451, 0.9048179, 0.7394505, 0.1607092], 55: [1.0422, 0.13156, 0.045],
  56: [1.110866, 0.9623856, 2.735487, 2.445602, 0.8826352], 57: [-0.1584333, -0.1728865, -0.4461431, -0.3925259, -0.1276203],
};
// Tout et al. 1996: seven for the luminosity (alpha to eta), nine for the radius (theta to pi).
const ZAMS: number[][] = [
  [0.39704170, -0.32913574, 0.34776688, 0.37470851, 0.09011915], [8.52762600, -24.41225973, 56.43597107, 37.06152575, 5.45624060],
  [0.00025546, -0.00123461, -0.00023246, 0.00045519, 0.00016176], [5.43288900, -8.62157806, 13.44202049, 14.51584135, 3.39793084],
  [5.56357900, -10.32345224, 19.44322980, 18.97361347, 4.16903097], [0.78866060, -2.90870942, 6.54713531, 4.05606657, 0.53287322],
  [0.00586685, -0.01704237, 0.03872348, 0.02570041, 0.00383376],
  [1.71535900, 0.62246212, -0.92557761, -1.16996966, -0.30631491], [6.59778800, -0.42450044, -12.13339427, -10.73509484, -2.51487077],
  [10.08855000, -7.11727086, -31.67119479, -24.24848322, -5.33608972], [1.01249500, 0.32699690, -0.00923418, -0.03876858, -0.00412750],
  [0.07490166, 0.02410413, 0.07233664, 0.03040467, 0.00197741], [0.01077422],
  [3.08223400, 0.94472050, -2.15200882, -2.49219496, -0.63848738], [17.84778000, -7.45345690, -48.96066856, -40.05386135, -9.09331816],
  [0.00022582, -0.00186899, 0.00388783, 0.00142402, -0.00007671],
];

const poly = (c: number[], x: number): number => {
  let s = 0;
  for (let i = c.length - 1; i >= 0; i--) s = s * x + c[i];
  return s;
};

// ------------------------------------------------------------------ HPT formulas at one metallicity
const lzhe = (m: number): number => (15262 * pow(m, 10.25)) / (pow(m, 9) + 29.54 * pow(m, 7.5) + 31.18 * pow(m, 6) + 0.0469);
const rzhe = (m: number): number => (0.2391 * pow(m, 4.6)) / (pow(m, 4) + 0.162 * m * m * m + 0.0065);
const thems = (m: number): number => (0.4129 + 18.81 * pow(m, 4) + 1.853 * pow(m, 6)) / pow(m, 6.5);

const A_HE = 7.66e-5; // Suns per solar luminosity per Myr, helium burning (HPT section 5.4)
const A_BOTH = 1.27e-5; // hydrogen and helium shells together (same section)
const M_CH = 1.44; // Suns, where a carbon core gives way
const M_EC = 1.38; // Suns, where an oxygen-neon core gives way as electrons are pressed into its nuclei (Nomoto; Fryer et al. 2012, section 4.4)

/** Core mass and luminosity of a giant: L = min(B Mc^q, D Mc^p), and how fast the core grows (HPT sections 5.2 and 5.4). */
interface Law { B: number; D: number; p: number; q: number; Mx: number }
const law = (B: number, D: number, p: number, q: number): Law => ({ B, D, p, q, Mx: pow(B / D, 1 / (p - q)) });
const lOf = (g: Law, mc: number): number => min(g.B * pow(mc, g.q), g.D * pow(mc, g.p));
const mcOf = (g: Law, L: number): number => max(pow(L / g.D, 1 / g.p), pow(L / g.B, 1 / g.q));

interface Clock { g: Law; kD: number; kB: number; t1: number; t2: number; tx: number }
function clock(g: Law, rate: number, t0: number, mc0: number): Clock {
  const kD = (g.p - 1) * rate * g.D, kB = (g.q - 1) * rate * g.B;
  if (mc0 >= g.Mx) return { g, kD, kB, t1: -Infinity, tx: -Infinity, t2: t0 + pow(mc0, 1 - g.q) / kB };
  const t1 = t0 + pow(mc0, 1 - g.p) / kD;
  const tx = t1 - pow(g.Mx, 1 - g.p) / kD;
  return { g, kD, kB, t1, tx, t2: tx + pow(g.Mx, 1 - g.q) / kB };
}
const coreAt = (c: Clock, t: number): number => t <= c.tx ? pow(c.kD * (c.t1 - t), 1 / (1 - c.g.p)) : pow(max(1e-12, c.kB * (c.t2 - t)), 1 / (1 - c.g.q));
const timeAt = (c: Clock, mc: number): number => mc <= c.g.Mx && c.t1 > -Infinity ? c.t1 - pow(mc, 1 - c.g.p) / c.kD : c.t2 - pow(mc, 1 - c.g.q) / c.kB;

class Fits {
  z: number;
  a = new Float64Array(82);
  b = new Float64Array(58);
  s: number[]; // ZAMS
  Mhook: number; Mhef: number; Mfgb: number;
  xms: number; logD0: number; wdZ: number; xh: number;
  dLb = 0; dRb = 0; aLb = 0; aRb = 0; aRc = 0; bRb = 0; bRc = 0; gb = 0;
  cBgb = 0; cHei = 0; a1 = 0; a3 = 0; a4 = 0; lmhf = 0; rmhf = 1; lheHf = 0; lbHf = 0; cmin = 0; abl = 0; fblf = 1;

  constructor(z: number) {
    this.z = z;
    const a = this.a, b = this.b;
    const x = log10(z / 0.02), sg = log10(z), rho = x + 1;
    for (const k in A) a[+k] = poly(A[+k], x);
    for (const k in B) b[+k] = poly(B[+k], x);
    this.s = ZAMS.map((c) => poly(c, x));
    this.Mhook = 1.0185 + 0.16015 * x + 0.0892 * x * x;
    this.Mhef = 1.995 + 0.25 * x + 0.087 * x * x;
    this.Mfgb = (13.048 * pow(z / 0.02, 0.06)) / (1 + 0.0012 * pow(0.02 / z, 1.27));
    this.xms = max(0.95, min(0.95 - 0.03 * (x + 0.30103), 0.99));
    this.logD0 = 5.37 + 0.135 * x;
    this.wdZ = pow(z, 0.4);
    this.xh = max(0, 0.76 - 3 * z); // hydrogen, from Y = 0.24 + 2 Z

    a[11] *= a[14]; a[12] *= a[14];
    a[17] = pow(10, max(0.097 - 0.1072 * (sg + 3), max(0.097, min(0.1461, 0.1461 + 0.1237 * (sg + 2)))));
    a[18] *= a[20]; a[19] *= a[20];
    a[29] = pow(a[29], a[32]);
    a[33] = max(0.6355 - 0.4192 * x, max(1.25, min(1.4, 1.5135 + 0.3769 * x)));
    a[42] = min(1.25, max(1.1, a[42]));
    a[44] = min(1.3, max(0.45, a[44]));
    a[49] = max(a[49], 0.145);
    a[50] = min(a[50], 0.306 + 0.053 * x);
    a[51] = min(a[51], 0.3625 + 0.062 * x);
    a[52] = max(a[52], 0.9); if (z > 0.01) a[52] = min(a[52], 1);
    a[53] = max(a[53], 1); if (z > 0.01) a[53] = min(a[53], 1.1);
    a[57] = max(0.6355 - 0.4192 * x, max(1.25, min(1.4, a[57])));
    a[62] = max(0.065, a[62]);
    if (z < 0.004) a[63] = min(0.055, a[63]);
    a[64] = max(0.091, min(0.121, a[64]));
    a[66] = max(a[66], min(1.6, -0.308 - 1.046 * x));
    a[66] = max(0.8, min(0.8 - 2 * x, a[66]));
    a[68] = max(0.9, min(a[68], 1));
    if (a[68] > a[66]) a[64] = this.aRfit(a[66]);
    a[68] = min(a[68], a[66]);
    if (z > 0.01) a[72] = max(a[72], 0.95);
    a[74] = max(1.4, min(a[74], 1.6));
    a[75] = max(max(1, min(a[75], 1.27)), 0.6355 - 0.4192 * x);
    a[76] = max(a[76], -0.1015564 - 0.2161264 * x - 0.05182516 * x * x);
    a[77] = max(-0.3868776 - 0.5457078 * x - 0.1463472 * x * x, min(0, a[77]));
    a[78] = max(0, min(a[78], 7.454 + 9.046 * x));
    a[79] = min(a[79], max(2, -13.3 - 18.6 * x));
    a[80] = max(0.0585542, a[80]);
    a[81] = min(1.5, max(0.4, a[81]));

    b[1] = min(0.54, b[1]);
    b[2] = min(max(pow(10, -4.6739 - 0.9394 * sg), -0.04167 + 55.67 * z), 0.4771 - 9329.21 * pow(z, 2.94));
    b[3] = pow(10, max(-0.1451, -2.2794 - 1.5175 * sg - 0.254 * sg * sg));
    if (z > 0.004) b[3] = max(b[3], 0.7307 + 14265.1 * pow(z, 3.395));
    const x5 = pow(x, 5);
    b[4] += 0.1231572 * x5; b[6] += 0.01640687 * x5;
    b[11] *= b[11]; b[13] *= b[13];
    b[14] = pow(b[14], b[15]); b[16] = pow(b[16], b[15]);
    b[17] = x > -1 ? 1 - 0.3880523 * pow(x + 1, 2.862149) : 1;
    b[24] = pow(b[24], b[28]);
    b[26] = 5 - 0.09138012 * pow(z, -0.3671407);
    b[27] = pow(b[27], 2 * b[28]);
    b[31] = pow(b[31], b[33]); b[34] = pow(b[34], b[33]);
    b[36] = pow(b[36], 4); b[37] *= 4; b[38] = pow(b[38], 4);
    b[40] = max(b[40], 1);
    b[41] = pow(b[41], b[42]); b[44] = pow(b[44], 5);
    b[45] = rho <= 0 ? 1 : 1 - (2.47162 * rho - 5.401682 * rho * rho + 3.247361 * rho * rho * rho);
    b[46] = -b[46] * log10(this.Mhef / this.Mfgb);
    b[47] = 1.127733 * rho + 0.2344416 * rho * rho - 0.3793726 * rho * rho * rho;
    b[51] -= 0.1343798 * x5; b[53] += 0.4426929 * x5;
    b[55] = min(0.99164 - 743.123 * pow(z, 2.83), b[55]);
    b[56] += 0.1140142 * x5; b[57] -= 0.01308728 * x5;

    // values at the joints between mass ranges
    this.dLb = min(a[34] / pow(a[33], a[35]), a[36] / pow(a[33], a[37]));
    this.dRb = this.dRfit(2);
    this.aLb = this.aLfit(2);
    this.aRb = this.aRfit(a[66]); this.aRc = this.aRfit(a[67]);
    this.bRb = this.bRfit(2); this.bRc = this.bRfit(16);
    this.gb = max(0, a[76] + a[77] * pow(abs(1 - a[78]), a[79]));
    const hf = this.Mhef;
    this.lheHf = (b[11] + b[12] * pow(hf, 3.8)) / (b[13] + hf * hf);
    this.a1 = (b[9] * pow(hf, b[10]) - this.lheHf) / this.lheHf;
    this.cmin = b[17] / pow(this.Mfgb, 0.1) + (b[16] * b[17] - b[14]) / pow(this.Mfgb, b[15] + 0.1);
    this.lmhf = this.lminHe(hf);
    this.lbHf = this.lbagb(hf);
    this.a3 = (b[29] * pow(hf, b[30]) - this.lbHf) / this.lbHf;
    this.a4 = (this.tHeIM(hf) * this.tbgb(hf) - b[39]) / b[39];
    const g = this.giant(hf), k = 9.20925e-5 * pow(hf, 5.402216);
    this.cBgb = pow(mcOf(g, this.lbgb(hf)), 4) - k;
    this.cHei = pow(mcOf(g, this.lheHf), 4) - k;
    this.rmhf = this.rmHeIM(hf) / this.rgb(hf, this.lmhf);
    this.abl = (1 - b[45] * pow(hf / this.Mfgb, 0.414)) * pow(abs(log10(hf / this.Mfgb)), -b[46]);
    this.fblf = this.fbl(this.Mfgb);
  }

  lzams(m: number): number {
    const s = this.s, r = sqrt(m), m3 = m * m * m, m5 = m3 * m * m;
    return (s[0] * m5 * r + s[1] * m5 * m5 * m) / (s[2] + m3 + s[3] * m5 + s[4] * m5 * m * m + s[5] * m5 * m3 + s[6] * m5 * m3 * m * r);
  }
  rzams(m: number): number {
    const s = this.s, m2 = m * m, r = sqrt(m), m18 = pow(m, 18.5);
    return (s[7] * m2 * r + s[8] * m2 * m2 * m2 * r + s[9] * pow(m, 11) + s[10] * m18 * r + s[11] * m18 * m)
      / (s[12] + s[13] * m2 + s[14] * pow(m, 8.5) + m18 + s[15] * m18 * m);
  }
  tbgb(m: number): number {
    const a = this.a, m4 = m * m * m * m, m7 = m4 * m * m * m;
    return (a[1] + a[2] * m4 + a[3] * pow(m, 5.5) + m7) / (a[4] * m * m + a[5] * m7);
  }
  hook(m: number): number { // t_hook / t_BGB
    const a = this.a;
    return max(0.5, 1 - 0.01 * max(a[6] / pow(m, a[7]), a[8] + a[9] / pow(m, a[10])));
  }
  ltms(m: number): number {
    const a = this.a, m3 = m * m * m, p = pow(m, a[16]);
    return (a[11] * m3 + a[12] * m3 * m + a[13] * p * pow(m, 1.8)) / (a[14] + a[15] * m3 * m * m + p);
  }
  rtms(m: number): number {
    const a = this.a, c1 = -8.672073e-2;
    const lo = (v: number): number => (a[18] + a[19] * pow(v, a[21])) / (a[20] + pow(v, a[22]));
    const hi = (v: number): number => (c1 * v * v * v + a[23] * pow(v, a[26]) + a[24] * pow(v, a[26] + 1.5)) / (a[25] + pow(v, 5));
    if (m <= a[17]) {
      if (m >= 0.5) return lo(m);
      // HPT stretch their formula below 0.5 Suns and let the star grow by half or more. Real models of the smallest stars hardly swell
      // (Laughlin et al. 1997), so from 0.5 down to 0.23 Suns we slide over to that.
      const rz = this.rzams(m);
      return mix(1.05 * rz, max(lo(m), 1.5 * rz), smooth((m - 0.23) / 0.27));
    }
    const m2 = a[17] + 0.1;
    return m >= m2 ? hi(m) : mix(lo(a[17]), hi(m2), (m - a[17]) / 0.1);
  }
  lbgb(m: number): number {
    const a = this.a;
    return (a[27] * pow(m, a[31]) + a[28] * pow(m, 9.301992)) / (a[29] + a[30] * pow(m, 4.637345) + pow(m, a[32]));
  }
  dL(m: number): number {
    const a = this.a;
    if (m <= this.Mhook) return 0;
    if (m < a[33]) return this.dLb * pow((m - this.Mhook) / (a[33] - this.Mhook), 0.4);
    return min(a[34] / pow(m, a[35]), a[36] / pow(m, a[37]));
  }
  dRfit(m: number): number { const a = this.a; return (a[38] + a[39] * pow(m, 3.5)) / (a[40] * m * m * m + pow(m, a[41])) - 1; }
  dR(m: number): number {
    const a = this.a;
    if (m <= this.Mhook) return 0;
    if (m <= a[42]) return a[43] * sqrt((m - this.Mhook) / (a[42] - this.Mhook));
    if (m < 2) return a[43] + (this.dRb - a[43]) * pow((m - a[42]) / (2 - a[42]), a[44]);
    return this.dRfit(m);
  }
  aLfit(m: number): number { const a = this.a; return (a[45] + a[46] * pow(m, a[48])) / (pow(m, 0.4) + a[47] * pow(m, 1.9)); }
  aL(m: number): number {
    const a = this.a;
    if (m >= 2) return this.aLfit(m);
    if (m < 0.5) return a[49];
    if (m < 0.7) return a[49] + 5 * (0.3 - a[49]) * (m - 0.5);
    if (m < a[52]) return 0.3 + ((a[50] - 0.3) * (m - 0.7)) / (a[52] - 0.7);
    if (m < a[53]) return a[50] + ((a[51] - a[50]) * (m - a[52])) / (a[53] - a[52]);
    return a[51] + ((this.aLb - a[51]) * (m - a[53])) / (2 - a[53]);
  }
  bL(m: number): number {
    const a = this.a, f = (v: number): number => max(0, a[54] - a[55] * pow(v, a[56]));
    const v = f(m);
    if (m <= a[57] || v <= 0) return v;
    const e = f(a[57]);
    return max(0, e - 10 * (m - a[57]) * e);
  }
  // The arXiv text prints a59 * M^a61 below the line; a sum is meant (only then do the pieces join).
  aRfit(m: number): number { const a = this.a; return (a[58] * pow(m, a[60])) / (a[59] + pow(m, a[61])); }
  aR(m: number): number {
    const a = this.a;
    if (m < 0.5) return a[62];
    if (m < 0.65) return a[62] + ((a[63] - a[62]) * (m - 0.5)) / 0.15;
    if (m < a[68]) return a[63] + ((a[64] - a[63]) * (m - 0.65)) / (a[68] - 0.65);
    if (m < a[66]) return a[64] + ((this.aRb - a[64]) * (m - a[68])) / (a[66] - a[68]);
    if (m <= a[67]) return this.aRfit(m);
    return this.aRc + a[65] * (m - a[67]);
  }
  bRfit(m: number): number { const a = this.a; return (a[69] * pow(m, 3.5)) / (a[70] + pow(m, a[71])); }
  bR(m: number): number { // (a74 - 1), not the printed (a74 - 1.06), so that the pieces join
    const a = this.a;
    if (m <= 1) return 0.06;
    if (m < a[74]) return 0.06 + ((a[72] - 1.06) * (m - 1)) / (a[74] - 1);
    if (m < 2) return a[72] + ((this.bRb - a[72]) * (m - a[74])) / (2 - a[74]) - 1;
    if (m <= 16) return this.bRfit(m) - 1;
    return this.bRc + a[73] * (m - 16) - 1;
  }
  gamma(m: number): number {
    const a = this.a;
    if (m > a[75] + 0.1) return 0;
    if (m <= 1) return max(0, a[76] + a[77] * pow(abs(m - a[78]), a[79]));
    if (m <= a[75]) return max(0, this.gb + (a[80] - this.gb) * pow((m - 1) / (a[75] - 1), a[81]));
    const c = a[75] > 1 ? a[80] : this.gb;
    return max(0, c - 10 * (m - a[75]) * c);
  }
  eta(m: number): number { return this.z > 0.0009 ? 10 : clamp(10 + 100 * (m - 1), 10, 20); }

  giant(m: number): Law {
    const hf = this.Mhef;
    const D5 = (v: number): number => max(-1, 0.975 * this.logD0 - 0.18 * v, 0.5 * this.logD0 - 0.06 * v);
    const f = clamp((m - hf) / (2.5 - hf), 0, 1);
    const logD = m <= hf ? this.logD0 : m >= 2.5 ? D5(m) : mix(this.logD0, D5(2.5), f);
    return law(max(3e4, 500 + 1.75e4 * pow(m, 0.6)), pow(10, logD), 6 - f, 3 - f);
  }
  rateH(m: number): number { return pow(10, max(-4.8, min(-5.7 + 0.8 * m, -4.1 + 0.14 * m))); }

  rgb(m: number, L: number): number {
    const b = this.b;
    return min(b[4] * pow(m, -b[5]), b[6] * pow(m, -b[7])) * (pow(L, b[1]) + b[2] * pow(L, b[3]));
  }
  ragb(m: number, L: number): number {
    const b = this.b, hf = this.Mhef;
    const hiA = (v: number): number => min(b[51] * pow(v, -b[52]), b[53] * pow(v, -b[54]));
    let k: number, e: number;
    if (m >= hf) { k = hiA(m); e = b[55] * b[3]; }
    else if (m <= hf - 0.2) { k = b[56] + b[57] * m; e = b[3]; }
    else {
      const f = (m - hf + 0.2) / 0.2;
      k = mix(b[56] + b[57] * (hf - 0.2), hiA(hf), f); e = b[3] * mix(1, b[55], f);
    }
    return k * (pow(L, b[1]) + b[2] * pow(L, e));
  }
  lhei(m: number): number {
    const b = this.b;
    return m < this.Mhef ? (b[9] * pow(m, b[10])) / (1 + this.a1 * exp(15 * (m - this.Mhef))) : (b[11] + b[12] * pow(m, 3.8)) / (b[13] + m * m);
  }
  lminHe(m: number): number {
    const b = this.b, p = pow(m, b[15]);
    return (this.lhei(m) * (b[14] + this.cmin * p * pow(m, 0.1))) / (b[16] + p);
  }
  rmHeIM(m: number): number { const b = this.b, p = pow(m, b[28]); return (b[24] * m + pow(b[25] * m, b[26]) * p) / (b[27] + p); }
  lzahb(m: number, mc: number): number {
    const b = this.b, hf = this.Mhef, mu = clamp((m - mc) / (hf - mc), 0, 1), lz = lzhe(mc);
    const a2 = (b[18] + lz - this.lmhf) / (this.lmhf - lz);
    return lz + ((1 + b[20]) / (1 + b[20] * pow(mu, 1.6479))) * ((b[18] * pow(mu, b[19])) / (1 + a2 * exp(15 * (m - hf))));
  }
  rzahb(m: number, mc: number, L: number): number {
    const b = this.b, mu = clamp((m - mc) / (this.Mhef - mc), 0, 1);
    const f = ((1 + b[21]) * pow(mu, b[22])) / (1 + b[21] * pow(mu, b[23]));
    return (1 - f) * rzhe(mc) + f * this.rgb(m, L);
  }
  lbagb(m: number): number {
    const b = this.b;
    if (m < this.Mhef) return (b[29] * pow(m, b[30])) / (1 + this.a3 * exp(15 * (m - this.Mhef)));
    const p = pow(m, b[33]);
    return (b[31] + b[32] * p * pow(m, 1.8)) / (b[34] + p);
  }
  tHeIM(m: number): number { const b = this.b, m5 = pow(m, 5); return (b[41] * pow(m, b[42]) + b[43] * m5) / (b[44] + m5); }
  tHe(m: number, mc: number): number {
    const b = this.b, hf = this.Mhef;
    if (m >= hf) return this.tbgb(m) * this.tHeIM(m);
    const mu = clamp((m - mc) / (hf - mc), 0, 1);
    return (b[39] + (thems(mc) - b[39]) * pow(1 - mu, b[40])) * (1 + this.a4 * exp(15 * (m - hf)));
  }
  fbl(m: number): number { const b = this.b; return pow(m, b[48]) * pow(max(0, 1 - this.rmHeIM(m) / this.ragb(m, this.lhei(m))), b[49]); }
  blue(m: number): number { // share of helium burning spent in the blue
    const b = this.b;
    if (m < this.Mhef) return 1;
    if (m <= this.Mfgb) return clamp(b[45] * pow(m / this.Mfgb, 0.414) + this.abl * pow(abs(log10(m / this.Mfgb)), b[46]), 0, 1);
    return clamp(((1 - b[47]) * this.fbl(m)) / this.fblf, 0, 1);
  }
  mcbagb(m: number): number { const b = this.b; return pow(b[36] * pow(m, b[37]) + b[38], 0.25); }
  mcIM(m: number, c: number): number { return min(0.95 * this.mcbagb(m), pow(c + 9.20925e-5 * pow(m, 5.402216), 0.25)); }
  mcEHG(m: number): number { return m < this.Mhef ? mcOf(this.giant(m), this.lbgb(m)) : this.mcIM(m, m < this.Mfgb ? this.cBgb : this.cHei); }
  mcHei(m: number): number { return m < this.Mhef ? mcOf(this.giant(m), this.lhei(m)) : this.mcIM(m, this.cHei); }
  rhei(m0: number, m: number): number { // size when helium lights in a star too heavy for a red giant branch
    const L = this.lhei(m0), rm = min(this.rmHeIM(m0), this.ragb(m, L));
    if (m0 >= max(this.Mfgb, 12)) return this.blue(m0) < 1e-9 ? this.ragb(m, L) : rm;
    return rm * pow(this.rgb(m, L) / rm, log(m0 / 12) / log(this.Mfgb / 12));
  }
}

// ------------------------------------------------------------------ remnants
const wdRadius = (m: number): number => 0.0115 * sqrt(max(1.5e-6, pow(M_CH / m, 2 / 3) - pow(m / M_CH, 2 / 3)));

// Hurley & Shara 2003, eq. 1 and the text after it: slower than plain Mestel cooling at first (neutrinos, crystals giving off heat), then
// from 9 billion years, with the core a cold crystal (Debye regime), much faster.
const WD_TURN = 9000; // Myr
function wdLum(m: number, zf: number, A0: number, t: number): number { // t in Myr, counted from the paper's zero minus 0.1
  if (t <= WD_TURN) return (300 * m * zf) / pow(A0 * t, 1.18);
  return ((300 * m * zf) / pow(A0 * WD_TURN, 1.18)) * pow(WD_TURN / t, 6.48);
}
const COLD = 2.725; // K. Nothing cools below the glow of the sky.

// Neutron star surface: about ten million degrees after the first day, a million at 100,000 years (Page et al. 2004; Yakovlev & Pethick 2004),
// then HPT section 6.2.2, light carrying the heat away: T falls as 1 / sqrt(t).
const NS_T: [number, number][] = [[-3, 7.3], [0, 6.6], [2, 6.35], [4, 6.12], [5, 5.98], [6, 5.68]]; // log years, log K
function nsTemp(years: number): number {
  const x = log10(max(years, 1e-3));
  if (x >= 6) return max(COLD, pow(10, 5.68 - 0.5 * (x - 6)));
  let i = 1;
  while (NS_T[i][0] < x) i++;
  const [x0, y0] = NS_T[i - 1], [x1, y1] = NS_T[i];
  return pow(10, mix(y0, y1, (x - x0) / (x1 - x0)));
}
/** 12.3 km for the lightest, shrinking to about 11 for the heaviest (NICER: Riley 2021, Miller 2021; Capano et al. 2020). */
const nsRadiusKm = (m: number): number => clamp(12.3 - 0.9 * (m - 1.1), 11, 12.5);

/** Fryer et al. 2012, rapid engine (their section 4.2), from the carbon-oxygen core and the whole star just before collapse. */
function collapse(mco: number, m: number): { bary: number; fall: number; remnant: number; hole: boolean } {
  let fall = 0, bary: number;
  const rest = max(0, m - 1);
  if (mco < 2.5) bary = 1.2;
  else if (mco < 6) bary = 1 + 0.286 * mco - 0.514;
  else {
    const a1 = 0.25 - 1.275 / max(rest, 1e-6);
    fall = mco < 7 || mco >= 11 ? 1 : clamp(1 - a1 * (11 - mco), 0, 1);
    bary = 1 + fall * rest;
  }
  bary = min(bary, m);
  const hole = mco >= 6;
  // energy lost as neutrinos: a tenth for holes, m + 0.075 m^2 = baryons for neutron stars (their section on StarTrack)
  return { bary, fall, hole, remnant: hole ? 0.9 * bary : (sqrt(1 + 0.3 * bary) - 1) / 0.15 };
}

// ------------------------------------------------------------------ winds, Suns per year (HPT section 7.1)
const muEnv = (L: number, M: number, Mc: number): number => ((M - Mc) / M) * min(5, max(1.2, 1 / sqrt(L / 7e4)));
/** The Sun loses about 2e-14 Suns a year today. Shown on screen for small stars, too little to change their mass. */
const calmWind = (L: number, R: number, M: number): number => (2e-14 * L * R) / M;
function hotWind(L: number, R: number, M: number, z: number): number { // Nieuwenhuijzen & de Jager 1990
  if (L <= 4000) return 0;
  return 9.6e-15 * min(1, (L - 4000) / 500) * pow(R, 0.81) * pow(L, 1.24) * pow(M, 0.16) * sqrt(z / Z_SUN);
}
const reimers = (L: number, R: number, M: number): number => (0.5 * 4e-13 * L * R) / M;
function giantWind(L: number, R: number, M: number, mu: number, z: number, agb: boolean): number {
  let w = max(reimers(L, R, M), hotWind(L, R, M, z));
  if (agb) { // Vassiliadis & Wood 1993
    const P = pow(10, min(3.3, -2.07 - 0.9 * log10(M) + 1.94 * log10(R)));
    w = max(w, min(pow(10, -11.4 + 0.0125 * (P - 100 * max(M - 2.5, 0))), 1.36e-9 * L));
  }
  if (mu < 1) w = max(w, 1e-13 * pow(L, 1.5) * (1 - mu)); // Wolf-Rayet-like
  const hd = 1e-5 * R * sqrt(L); // beyond the Humphreys-Davidson limit: like the great eruptions of eta Carinae
  if (L > 6e5 && hd > 1) w += 0.1 * pow(hd - 1, 3) * (L / 6e5 - 1); // (hd - 1)^3 as in the authors' code: starts from zero at the limit
  return w;
}

// ------------------------------------------------------------------ building a life
const fitsCache = new Map<number, Fits>();
function fitsFor(z: number): Fits {
  let f = fitsCache.get(z);
  if (!f) { f = new Fits(z); fitsCache.set(z, f); if (fitsCache.size > 8) fitsCache.delete(fitsCache.keys().next().value as number); }
  return f;
}

const LABEL: Record<Phase, string> = {
  main: 'Burning hydrogen', hertzsprung: 'Starting to swell', redgiant: 'Red giant', heliumcore: 'Burning helium', agb: 'Second red giant',
  naked: 'Bare hot core', whitedwarf: 'White dwarf', neutron: 'Neutron star', hole: 'Black hole', gone: 'Nothing left',
};
const FULLY_MIXED = 0.23; // Suns; lighter stars never become red giants (Adams & Laughlin 1997)
const FUEL = (0.007 * SUN_KG * 299_792_458 ** 2) / (3.828e26 * YEAR_S); // solar luminosities x years in one Sun of hydrogen burnt to helium
/** HPT's lifetimes were fitted down to 0.5 Suns. Below 0.2 they fall short of Laughlin, Bodenheimer & Adams 1997, who find 1e13 years for 0.08
 *  Suns and a little over 6e12 for 0.1, because those stars stir themselves and burn nearly everything. */
const slowBurn = (m: number): number => (m < 0.2 ? pow(0.2 / m, 2 / 3) : 1);
const GIANT_ENOUGH = 8; // Suns; from here on "supergiant"

function label(p: Phase, birth: number): string {
  if (birth < FULLY_MIXED && p === 'hertzsprung') return 'Getting hotter';
  if (birth >= GIANT_ENOUGH) {
    if (p === 'hertzsprung') return 'Swelling into a supergiant';
    if (p === 'heliumcore') return 'Supergiant';
    if (p === 'agb') return 'Red supergiant';
    if (p === 'naked') return 'Without its outer layers';
  }
  return LABEL[p];
}

/** The table a life is read from: rows of age, ln L, ln R, mass, core, wind. */
class Rows {
  stages: Stage[] = [];
  first: number[] = []; // first row of each stage
  t: number[] = []; l: number[] = []; r: number[] = []; m: number[] = []; c: number[] = []; w: number[] = [];
  birth: number;
  constructor(birth: number) { this.birth = birth; }
  add(p: Phase, t: number, L: number, R: number, M: number, core: number, wind: number): void {
    const s = this.stages, n = this.t.length;
    if (!s.length || s[s.length - 1].phase !== p) {
      if (s.length && this.first[s.length - 1] === n - 1) { // a stage that never lasted: drop it
        s.pop(); this.first.pop(); this.pop();
        if (s.length && s[s.length - 1].phase === p) { this.row(t, L, R, M, core, wind); s[s.length - 1].to = t; return; }
      }
      const from = s.length ? s[s.length - 1].to : 0;
      s.push({ phase: p, from, to: t, label: label(p, this.birth) });
      this.first.push(this.t.length);
    } else if (t <= this.t[n - 1]) { // same moment again: the newer values win
      if (n - 1 > this.first[s.length - 1]) this.pop(); else return;
    }
    this.row(t, L, R, M, core, wind);
    s[s.length - 1].to = t;
  }
  /** Drops a last stage that never lasted. */
  close(): void {
    const s = this.stages, k = s.length - 1;
    if (k > 0 && this.first[k] === this.t.length - 1) { s.pop(); this.first.pop(); this.pop(); }
  }
  private row(t: number, L: number, R: number, M: number, c: number, w: number): void {
    this.t.push(t); this.l.push(log(L)); this.r.push(log(R)); this.m.push(M); this.c.push(c); this.w.push(w);
  }
  private pop(): void { this.t.pop(); this.l.pop(); this.r.pop(); this.m.pop(); this.c.pop(); this.w.pop(); }
}

// Moments of the main sequence to write down, as shares of it: even, and close together at the hook near the end.
const MS_STEPS: number[] = (() => {
  const v: number[] = [];
  for (let i = 0; i < 80; i++) v.push((i / 80) * 0.94);
  for (let i = 0; i <= 100; i++) v.push(0.94 + 0.06 * (i / 100));
  return v;
})();

type End = { how: 'wd'; heavy: boolean; helium: boolean } | { how: 'collapse'; mco: number } | { how: 'capture' } | { how: 'burst' };

class Life {
  f: Fits; z: number; birth: number; rows: Rows;
  t = 0; // years
  M: number; L = 1; R = 1; Mc = 0;
  end: End = { how: 'wd', heavy: false, helium: true };
  steps = 0;

  constructor(birth: number, z: number) {
    this.f = fitsFor(z); this.z = z; this.birth = birth; this.M = birth; this.rows = new Rows(birth);
    this.main(); this.rows.close();
  }

  put(p: Phase, wind: number, core = this.Mc): void { this.rows.add(p, this.t, this.L, this.R, this.M, core, wind); this.steps++; }

  /** Small envelopes: the star slides towards the bare core it is about to become (HPT section 6.3). */
  thin(mu: number, Lc: number, Rc: number): void {
    if (mu >= 1) return;
    mu = max(mu, 0);
    const M = this.M, b = 0.002 * max(1, 2.5 / M), c = 0.006 * max(1, 2.5 / M);
    const x = pow(mu / b, 3), y = pow(mu / c, 3);
    this.L = Lc * pow(this.L / Lc, ((1 + b * b * b) * x) / (1 + x));
    if (this.R > Rc) this.R = Rc * pow(this.R / Rc, ((1 + c * c * c) * y * pow(mu, 0.1 / log(this.R / Rc))) / (1 + y));
  }
  wd0(m: number, A0: number): number { return min(wdLum(m, this.f.wdZ, A0, 0.1), 0.7 * this.L); }

  // ---- hydrogen in the core
  main(): void {
    const f = this.f, b = this.birth;
    // HPT put the Sun of today at 0.957 L and 0.985 R. A nudge that is zero at birth and at the end of the main sequence, and only for stars
    // within a few hundredths of one Sun, puts it at 1 and 1. It is smaller than the 5% the formulas claim.
    const sun = exp(-pow(log(b) / 0.08, 2)) * exp(-pow(log10(this.z / Z_SUN) / 0.1, 2));
    let tms = 0;
    for (let i = 0; i < MS_STEPS.length; i++) {
      const m = this.M, tau = MS_STEPS[i];
      const tb = f.tbgb(m), hk = f.hook(m);
      tms = max(hk, f.xms) * tb;
      const x = (tau * tms) / (hk * tb), pace = slowBurn(m), t1 = min(1, x), t2 = clamp((x - 0.99) / 0.01, 0, 1);
      const aL = f.aL(m), bL = f.bL(m), aR = f.aR(m), bR = f.bR(m), g = f.gamma(m), lz = f.lzams(m), rz = f.rzams(m);
      const t10 = pow(tau, 10), bump = sun * 4 * tau * (1 - tau);
      this.L = lz * pow(10, aL * tau + bL * (f.eta(m) === 10 ? t10 : pow(tau, f.eta(m))) + (log10(f.ltms(m) / lz) - aL - bL) * tau * tau
        - f.dL(m) * (t1 * t1 - t2 * t2) + 0.01981 * bump);
      this.R = rz * pow(10, aR * tau + bR * t10 + g * t10 * t10 * t10 * t10 + (log10(f.rtms(m) / rz) - aR - bR - g) * tau * tau * tau
        - f.dR(m) * (t1 * t1 * t1 - t2 * t2 * t2) + 0.0067 * bump);
      // The size of a cold ball of gas held up by its electrons. HPT print 0.0258, which makes 0.09 Suns 17% larger than TRAPPIST-1 is.
      this.R = max(this.R, 0.0128 * pow(1 + f.xh, 5 / 3) * pow(m, -1 / 3));
      const hot = hotWind(this.L, this.R, m, this.z);
      this.put('main', max(hot, calmWind(this.L, this.R, m)), 0);
      if (i + 1 < MS_STEPS.length) {
        const dt = (MS_STEPS[i + 1] - tau) * tms * pace * 1e6;
        this.t += dt; this.M -= min(hot * dt, 0.02 * m);
      }
    }
    if (b < FULLY_MIXED) this.fade(); else this.gap();
  }

  /** The smallest stars burn nearly all they have, turn blue for a while and shrink into helium white dwarfs. */
  fade(): void {
    const f = this.f, M = this.M, L0 = this.L, R0 = this.R, t0 = this.t;
    // At its brightest: ten times its birth light and twice its temperature at 0.08 Suns, about the Sun's light and size at 0.2.
    const k = clamp(log(M / 0.08) / log(0.2 / 0.08), 0, 1.2);
    const Lp = exp(mix(log(10 * f.lzams(M)), 0, min(k, 1))), Rp = exp(mix(log(0.8 * f.rzams(M)), 0, min(k, 1)));
    const Rw = wdRadius(M), Lw = min(0.3 * Lp, Lp * pow((mix(1, 3, min(k, 1)) * Rw) / Rp, 2)); // the heavier, the hotter it gets while shrinking
    const light = (u: number): number => exp(mix(mix(log(L0), log(Lp), smooth(u / 0.7)), log(Lw), smooth((u - 0.7) / 0.3)));
    // It lasts as long as the hydrogen that is left can pay for: 95% of all the star had, in the end.
    let spent = 0, mean = 0;
    const { t, l } = this.rows;
    for (let i = 1; i < t.length; i++) spent += ((t[i] - t[i - 1]) * (exp(l[i]) + exp(l[i - 1]))) / 2;
    for (let i = 0; i < 60; i++) mean += light((i + 0.5) / 60) / 60;
    const all = FUEL * f.xh * M, span = max(0.02 * all, 0.95 * all - spent) / mean;
    for (let i = 0; i <= 60; i++) {
      const u = i / 60, a = smooth(u / 0.7), c = smooth((u - 0.7) / 0.3);
      this.t = t0 + u * span;
      this.L = light(u);
      this.R = exp(mix(mix(log(R0), log(Rp), a), log(Rw), c));
      this.put('hertzsprung', calmWind(this.L, this.R, M), M * mix(0.5, 1, u));
    }
    this.Mc = M;
    this.end = { how: 'wd', heavy: false, helium: true };
  }

  // ---- crossing to the giants
  gap(): void {
    const f = this.f;
    let m0 = this.M, tau = 0;
    this.Mc = 0;
    let frozen = m0 > f.Mfgb;
    for (;;) {
      const M = this.M, heavy = m0 >= f.Mfgb;
      const m5 = pow(m0, 5.25), rho = (1.586 + m5) / (2.434 + 1.02 * m5);
      this.Mc = max(this.Mc, (rho + (1 - rho) * tau) * f.mcEHG(m0));
      const Le = heavy ? f.lhei(m0) : f.lbgb(m0), Re = heavy ? f.rhei(m0, M) : f.rgb(M, Le);
      this.L = f.ltms(m0) * pow(Le / f.ltms(m0), tau);
      this.R = f.rtms(m0) * pow(Re / f.rtms(m0), tau);
      const mu = muEnv(this.L, M, this.Mc);
      this.coreGiant(mu, m0);
      const w = giantWind(this.L, this.R, M, mu, this.z, false);
      this.put('hertzsprung', w);
      if (this.Mc >= M * (1 - 1e-5)) return this.stripped(m0, 0);
      if (tau >= 1) break;
      const tb = f.tbgb(m0), span = tb * (1 - max(f.hook(m0), f.xms)) * 1e6;
      const dt = min(0.025 * span, (1 - tau) * span, this.gentle(w));
      this.t += dt; tau = min(1, tau + dt / span); if (1 - tau < 1e-9) tau = 1;
      this.M -= w * dt;
      if (!frozen) { // the star answers to its new mass, until its core would have to shrink
        const next = this.M, m5n = pow(next, 5.25), rn = (1.586 + m5n) / (2.434 + 1.02 * m5n);
        if ((rn + (1 - rn) * tau) * f.mcEHG(next) < this.Mc) frozen = true; else m0 = next;
      }
    }
    if (m0 < f.Mfgb) this.redGiant(m0); else this.helium(m0, false);
  }
  /** Longest step that loses at most 1% of the star and a tenth of its envelope. */
  gentle(w: number, growth = 0): number { return min((0.01 * this.M) / w, (0.1 * max(this.M - this.Mc, 1e-7 * this.M)) / (w + growth)); }
  /** What a star on the way up would become without its envelope: a helium white dwarf, or a helium star if the core is not yet squeezed. */
  coreGiant(mu: number, m0: number): void {
    if (mu >= 1) return;
    if (m0 < this.f.Mhef) this.thin(mu, this.wd0(this.Mc, 4), wdRadius(this.Mc));
    else this.thin(mu, lzhe(this.Mc), rzhe(this.Mc));
  }

  // ---- first time as a red giant
  redGiant(m0: number): void {
    const f = this.f, g = f.giant(m0), rate = f.rateH(m0), Lh = f.lhei(m0);
    const mcA = mcOf(g, f.lbgb(m0)), c = clock(g, rate, 0, mcA), tEnd = max(1e-9, timeAt(c, mcOf(g, Lh)));
    const light = m0 < f.Mhef, bg = f.mcIM(m0, f.cBgb), he = f.mcIM(m0, f.cHei);
    let aj = 0;
    for (;;) {
      const M = this.M, x = coreAt(c, aj), Lx = lOf(g, x);
      this.Mc = max(this.Mc, light ? x : mix(bg, he, aj / tEnd));
      this.Mc = min(this.Mc, M);
      this.L = Lx; this.R = f.rgb(M, Lx);
      const mu = muEnv(Lx, M, this.Mc);
      this.coreGiant(mu, m0);
      const w = giantWind(this.L, this.R, M, mu, this.z, false);
      this.put('redgiant', w);
      if (this.Mc >= M * (1 - 1e-5)) return this.stripped(m0, 0);
      if (aj >= tEnd) break;
      const grow = light ? rate * Lx * 1e-6 : 0;
      const dt = min(0.02 * ((aj < c.tx ? c.t1 : c.t2) - aj) * 1e6, (tEnd - aj) * 1e6, this.gentle(w, grow));
      this.t += dt; aj += dt * 1e-6; if (tEnd - aj < 1e-9 * tEnd) aj = tEnd;
      this.M -= w * dt;
    }
    this.helium(light ? this.M : m0, light);
  }

  // ---- helium in the core
  helium(m0: number, flash: boolean): void {
    const f = this.f, heavy = m0 >= f.Mfgb, light = m0 < f.Mhef;
    const Ltip = this.L, Rtip = this.R, mcA = light ? f.mcHei(m0) : f.mcIM(m0, f.cHei), mcB = f.mcbagb(m0);
    const span = f.tHe(m0, mcA), Lh = f.lhei(m0), Lb = f.lbagb(m0), bl = f.blue(m0);
    const tx = light || heavy ? 0 : 1 - bl, ty = heavy ? bl : 1;
    const Lx = light ? f.lzahb(m0, mcA) : heavy ? Lh : f.lminHe(m0);
    let tau = 0;
    for (;;) {
      const M = this.M;
      this.Mc = min(M, max(this.Mc, mix(mcA, mcB, tau)));
      let Rx: number, Rm: number;
      if (light) {
        Rx = f.rzahb(M, this.Mc, Lx);
        Rm = f.rgb(M, Lx) * pow(f.rmhf, clamp((M - this.Mc) / (f.Mhef - this.Mc), 0, 1));
      } else if (heavy) { Rx = f.rhei(m0, M); Rm = min(f.rmHeIM(m0), f.ragb(M, Lh)); }
      else { Rx = f.rgb(M, Lx); Rm = f.rmHeIM(max(M, f.Mhef)); }
      const xi = clamp(Rm / Rx, 0.4, 2.5);
      const lum = (u: number): number => Lx * pow(Lb / Lx, pow(clamp((u - tx) / (1 - tx), 0, 1), xi));
      if (tau < tx) { this.L = Lx * pow(Lh / Lx, pow((tx - tau) / tx, 3)); this.R = f.rgb(M, this.L); }
      else {
        this.L = lum(tau);
        if (tau > ty || ty <= tx) this.R = f.ragb(M, this.L);
        else {
          const Ry = f.ragb(M, lum(ty)), Rn = min(Rm, Rx), v = (tau - tx) / (ty - tx);
          const q = Math.cbrt(max(0, log(Ry / Rn))) * v - Math.cbrt(max(0, log(Rx / Rn))) * (1 - v);
          this.R = Rn * exp(pow(abs(q), 3));
        }
      }
      const mu = muEnv(this.L, M, this.Mc);
      if (mu < 1) {
        const mc = this.Mc, lz = lzhe(mc), rz = rzhe(mc);
        this.thin(mu, lz * (1 + 0.45 * tau + max(0, 0.85 - 0.08 * mc) * tau * tau), rz * (1 + max(0, 0.4 - 0.22 * log10(mc)) * (tau - pow(tau, 6))));
      }
      if (flash) { // HPT jump here. After the flash the star really settles within 1 to 2 million years (Bildsten et al. 2012).
        const k = exp((-tau * span) / 0.25);
        this.L = pow(this.L, 1 - k) * pow(Ltip, k); this.R = pow(this.R, 1 - k) * pow(Rtip, k);
      }
      const w = giantWind(this.L, this.R, M, mu, this.z, false);
      this.put('heliumcore', w);
      if (this.Mc >= M * (1 - 1e-5)) return this.stripped(m0, tau);
      if (tau >= 1) break;
      let d = tau > 0.94 || tau < 0.02 ? 0.002 : 0.01;
      if (flash) d = min(d, max(0.01, 0.2 * tau * span) / span);
      if (tau < tx) d = min(d, tx / 12, tx - tau + 1e-12);
      else if (heavy && tau < ty) d = min(d, max(ty / 40, 1e-5));
      const dt = min(d * span * 1e6, (1 - tau) * span * 1e6, this.gentle(w, max(0, mcB - mcA) / (span * 1e6)));
      this.t += dt; tau += (dt * 1e-6) / span; if (1 - tau < 1e-9) tau = 1;
      this.M -= w * dt;
    }
    this.agb(m0, mcB, Lb);
  }

  // ---- second time as a giant, with a carbon core
  agb(m0: number, mcHe: number, Lb: number): void {
    const f = this.f, g = f.giant(m0), start = mcOf(g, Lb);
    const boom = max(M_CH, 0.773 * mcHe - 0.35, 1.05 * start);
    const dredge = mcHe > 0.8 && mcHe < 2.25 ? 0.44 * mcHe + 0.448 : mcHe;
    const direct = mcHe >= 2.25 || boom <= dredge; // carbon lights before the two burning shells meet
    const stop = direct ? boom : dredge;
    const c = clock(g, A_HE, 0, start), tEnd = max(1e-9, timeAt(c, stop));
    const lt = lzhe(mcHe) * (1.45 + max(0, 0.85 - 0.08 * mcHe));
    let aj = 0;
    for (;;) {
      const M = this.M, x = coreAt(c, aj), Lx = lOf(g, x);
      this.Mc = min(M, mcHe);
      this.L = Lx; this.R = f.ragb(M, Lx);
      const mu = muEnv(Lx, M, this.Mc);
      if (mu < 1) {
        const lc = min(Lx, mix(lt, max(lt, lOf(heLaw(mcHe), x)), smooth((3 * aj) / tEnd)));
        this.thin(mu, lc, heRadius(mcHe, lc, lt));
      }
      const w = giantWind(this.L, this.R, M, mu, this.z, true);
      // The core shrinks at the second dredge-up. HPT do it in an instant; on screen it takes the last tenth of this phase.
      this.put('agb', w, direct ? this.Mc : mix(this.Mc, min(M, dredge), smooth((aj / tEnd - 0.9) / 0.1)));
      if (this.Mc >= M * (1 - 1e-5)) return this.bareGiant(mcHe, x);
      if (aj >= tEnd) break;
      const dt = min(0.02 * ((aj < c.tx ? c.t1 : c.t2) - aj) * 1e6, max(tEnd * 0.02, (tEnd - aj) * 0.2) * 1e6, (tEnd - aj) * 1e6, this.gentle(w));
      this.t += dt; aj += dt * 1e-6; if (tEnd - aj < 1e-9 * tEnd) aj = tEnd;
      this.M -= w * dt;
    }
    // the 5% guard above is only about time; what is left depends on HPT's own core mass at the explosion
    if (direct) { this.finish(mcHe, max(M_CH, 0.773 * mcHe - 0.35)); return; }
    const lc = min(this.L, max(lt, lOf(heLaw(mcHe), dredge)));
    this.pulses(m0, mcHe, dredge, g, [lc, heRadius(mcHe, lc, lt)]);
  }

  /** Two burning shells: the core grows, the wind runs away, the envelope is gone. */
  pulses(m0: number, mcHe: number, mcA: number, g: Law, under: [number, number]): void {
    const f = this.f, c = clock(g, A_BOTH, 0, mcA), lam = min(0.9, 0.3 + 0.001 * pow(m0, 5)), env0 = max(1e-9, this.M - mcA);
    let aj = 0;
    for (;;) {
      const M = this.M, x = coreAt(c, aj), Lx = lOf(g, x);
      this.Mc = min(M, mcA + (1 - lam) * (x - mcA));
      this.L = Lx; this.R = f.ragb(M, Lx);
      const mu = muEnv(Lx, M, this.Mc);
      if (mu < 1) { // the bare core underneath turns from a helium star into a white dwarf; not in an instant
        const k = (exp(-aj / (0.03 * c.t2)) * (M - this.Mc)) / env0, Lw = this.wd0(this.Mc, 15), Rw = wdRadius(this.Mc);
        this.thin(mu, Lw * pow(under[0] / Lw, k), Rw * pow(under[1] / Rw, k));
      }
      const w = giantWind(this.L, this.R, M, mu, this.z, true);
      this.put('agb', w);
      if (this.Mc >= (mcHe < 1.6 ? M_CH : M_EC)) { this.end = mcHe < 1.6 ? { how: 'burst' } : { how: 'capture' }; return; }
      if (this.Mc >= M * (1 - 1e-5)) { this.end = { how: 'wd', heavy: mcHe >= 1.6, helium: false }; return; }
      const dt = min(0.02 * ((aj < c.tx ? c.t1 : c.t2) - aj) * 1e6, this.gentle(w, (1 - lam) * A_BOTH * Lx * 1e-6));
      this.t += dt; aj += dt * 1e-6;
      this.M -= w * dt;
    }
  }

  // ---- bare helium stars
  stripped(m0: number, tau: number): void {
    if (m0 < this.f.Mhef && tau === 0) { this.Mc = this.M; this.end = { how: 'wd', heavy: false, helium: true }; return; }
    this.Mc = 0;
    for (;;) { // helium in the core
      const M = this.M, lz = lzhe(M);
      this.L = lz * (1 + 0.45 * tau + max(0, 0.85 - 0.08 * M) * tau * tau);
      this.R = rzhe(M) * (1 + max(0, 0.4 - 0.22 * log10(M)) * (tau - pow(tau, 6)));
      const w = max(reimers(this.L, this.R, M), 1e-13 * pow(this.L, 1.5));
      this.Mc = tau * mcOf(heLaw(M), lz * (1.45 + max(0, 0.85 - 0.08 * M))); // HPT keep no core here; ours grows evenly to theirs
      this.put('naked', w);
      if (tau >= 1) break;
      const span = thems(M) * 1e6, dt = min(0.02 * span, (1 - tau) * span, (0.01 * M) / w);
      this.t += dt; tau += dt / span; if (1 - tau < 1e-9) tau = 1;
      this.M -= w * dt;
    }
    this.bareGiant(this.M, 0);
  }
  bareGiant(m0: number, mco: number): void {
    const g = heLaw(m0), lt = lzhe(m0) * (1.45 + max(0, 0.85 - 0.08 * m0)), mcA = mcOf(g, lt), c = clock(g, A_HE, 0, mcA);
    const boom = m0 >= 1.6 && m0 < 2.25 ? M_EC : max(M_CH, 0.773 * m0 - 0.35);
    let aj = mco > mcA ? timeAt(c, mco) : 0;
    this.M = min(this.M, m0);
    for (;;) {
      const M = this.M, x = coreAt(c, aj), Lx = lOf(g, x), cap = min(M, 1.45 * M - 0.31), top = min(cap, boom);
      this.Mc = min(x, top);
      this.L = Lx; this.R = heRadius(M, Lx, lt);
      const mu = (5 * (cap - this.Mc)) / cap;
      if (mu < 1) this.thin(mu, this.wd0(this.Mc, 15), wdRadius(this.Mc));
      const w = max(reimers(this.L, this.R, M), 1e-13 * pow(this.L, 1.5));
      this.put('naked', w);
      if (this.Mc >= top * (1 - 1e-5)) {
        if (top === boom) this.finish(m0, boom);
        else this.end = { how: 'wd', heavy: m0 >= 1.6, helium: false };
        return;
      }
      const grow = A_HE * Lx * 1e-6;
      const dt = min(0.02 * ((aj < c.tx ? c.t1 : c.t2) - aj) * 1e6, (0.01 * M) / w, (0.2 * max(top - this.Mc, 1e-6)) / (grow + 1.45 * w));
      this.t += dt; aj += dt * 1e-6;
      this.M -= w * dt;
    }
  }
  finish(mcHe: number, mco: number): void {
    this.end = mcHe < 1.6 ? { how: 'burst' } : mcHe < 2.25 ? { how: 'capture' } : { how: 'collapse', mco };
  }
}
const heLaw = (m: number): Law => law(4.1e4, 5.5e4 / (1 + 0.4 * m * m * m * m), 5, 3);
function heRadius(m: number, L: number, lt: number): number {
  const k = (500 * (2 + pow(m, 5))) / pow(m, 2.5);
  return min(rzhe(m) * pow(L / lt, 0.2) + 0.02 * (exp(min(L / k, 60)) - exp(min(lt / k, 60))), 0.08 * pow(L, 0.75));
}

// ------------------------------------------------------------------ the public part
/** km/s, from E = m v^2 / 2. A normal core collapse gives 1e51 erg, one set off by electron capture about 1e50 (Kitaura et al. 2006). */
const ejectaSpeed = (m: number, erg: number): number => min(30_000, sqrt((2 * erg) / (max(m, 0.02) * SUN_KG * 1000)) / 1e5);

export function makeTrack(birthMass: number, opts: { z?: number } = {}): StarTrack {
  const birth = clamp(Number.isFinite(birthMass) ? birthMass : 1, 0.08, 150);
  const z = clamp(opts.z ?? Z_SUN, 1e-4, 0.03);
  const life = new Life(birth, z), rows = life.rows, stages = rows.stages, end = life.end;
  const T = Float64Array.from(rows.t), lnL = Float64Array.from(rows.l), lnR = Float64Array.from(rows.r);
  const M = Float64Array.from(rows.m), C = Float64Array.from(rows.c), W = Float64Array.from(rows.w);
  const first = rows.first, n = T.length, dead = T[n - 1], living = stages.length;

  const read = (age: number): StarState => {
    let s = living - 1;
    while (s > 0 && age < stages[s].from) s--;
    let lo = first[s], hi = s + 1 < living ? first[s + 1] - 1 : n - 1;
    while (hi - lo > 1) { const k = (lo + hi) >> 1; if (T[k] <= age) lo = k; else hi = k; }
    const k = hi > lo ? clamp((age - T[lo]) / (T[hi] - T[lo]), 0, 1) : 0;
    const L = exp(mix(lnL[lo], lnL[hi], k)), R = exp(mix(lnR[lo], lnR[hi], k));
    return { age, phase: stages[s].phase, mass: mix(M[lo], M[hi], k), R, L, T: teff(L, R), core: mix(C[lo], C[hi], k), wind: mix(W[lo], W[hi], k) };
  };
  const before = read(dead);

  // how it ends
  let how: Death['how'], leaves: Death['leaves'], remnant: number, ejected: number, speed: number;
  if (end.how === 'wd') {
    leaves = 'whitedwarf'; remnant = before.mass;
    const giant = stages[living - 1].phase === 'agb' || (stages[living - 1].phase === 'naked' && birth < GIANT_ENOUGH);
    // the glowing shell is the most the wind took away in any 50,000 years; the rest of the envelope left earlier and more gently
    ejected = 0;
    if (giant) for (let j = n - 1, i = n - 1; j > first[living - 1]; j--) {
      while (i > 0 && T[j] - T[i] < 5e4) i--;
      ejected = max(ejected, read(T[j] - 5e4).mass - M[j]);
    }
    how = ejected > 0.01 ? 'planetary' : 'quiet'; // less gas than that makes no nebula to see
    if (how === 'quiet') ejected = 0;
    speed = how === 'planetary' ? 20 : 0; // usual for planetary nebulae
  } else if (end.how === 'burst') {
    how = 'supernova'; leaves = 'nothing'; remnant = 0; ejected = before.mass; speed = ejectaSpeed(ejected, 1e51);
  } else {
    const c = end.how === 'capture' ? { bary: 1.38, fall: 0, remnant: (sqrt(1 + 0.3 * 1.38) - 1) / 0.15, hole: false } : collapse(end.mco, before.mass);
    leaves = c.hole ? 'hole' : 'neutron'; remnant = c.remnant; how = c.fall >= 1 ? 'failed' : 'supernova';
    ejected = max(0, before.mass - c.bary); speed = how === 'failed' ? 0 : ejectaSpeed(ejected, end.how === 'capture' ? 1e50 : 1e51);
  }
  // Where the models disagree: white dwarf or neutron star near 8 Suns (Smartt 2009, Doherty et al. 2015), explosion or straight in from
  // 16 up (Smartt 2009, Sukhbold et al. 2016: there is no single border). Above 100 our formulas are stretched as well.
  const sure = !((birth >= 7 && birth <= 9.5) || birth >= 16);
  const death: Death = { age: dead, how, leaves, remnant, ejected, speed, before, sure };

  // after the end
  const last: Phase = leaves === 'nothing' ? 'gone' : leaves;
  stages.push({ phase: last, from: dead, to: Infinity, label: label(last, birth) });
  const zf = life.f.wdZ, A0 = end.how === 'wd' ? (end.helium ? 4 : end.heavy ? 17 : 15) : 15;
  const Rw = leaves === 'whitedwarf' ? wdRadius(remnant) : 0;
  // start the cooling where the star left off, so that nothing jumps
  const offset = leaves === 'whitedwarf' ? pow((300 * remnant * zf) / before.L, 1 / 1.18) / A0 : 0;
  const coldL = pow(COLD / T_SUN, 4) * Rw * Rw;
  const Rn = nsRadiusKm(remnant) / R_KM, Rh = rs(remnant) / SUN_R;

  const after = (age: number): StarState => {
    const t = age - dead;
    let R = 0, L = 0, K = 0;
    if (last === 'whitedwarf') { R = Rw; L = max(coldL, wdLum(remnant, zf, A0, t * 1e-6 + offset)); K = teff(L, R); }
    else if (last === 'neutron') { R = Rn; K = nsTemp(t); L = R * R * pow(K / T_SUN, 4); }
    else if (last === 'hole') R = Rh;
    return { age, phase: last, mass: remnant, R, L, T: K, core: remnant, wind: 0 };
  };
  return { birth, stages, death, at: (age) => (age >= dead ? after(age) : read(age > 0 ? age : 0)) };
}

// ------------------------------------------------------------------ colour
// CIE 1931 2-degree colour matching, 380 to 830 nm in steps of 10 (CIE 018:2019 table).
const CIE = [
  [0.001368, 0.004243, 0.01431, 0.04351, 0.1344, 0.2839, 0.3483, 0.3362, 0.2908, 0.1954, 0.09564, 0.03201, 0.0049, 0.0093, 0.06327, 0.1655, 0.2904, 0.4334, 0.5945, 0.7621, 0.9163, 1.026, 1.062, 1.003, 0.8544, 0.6424, 0.4479, 0.2835, 0.1649, 0.0874, 0.04677, 0.0227, 0.01136, 0.00579, 0.002899, 0.00144, 0.0006901, 0.0003323, 0.0001662, 8.308e-05, 4.151e-05, 2.067e-05, 1.025e-05, 5.086e-06, 2.523e-06, 1.251e-06],
  [3.9e-05, 0.00012, 0.000396, 0.00121, 0.004, 0.0116, 0.023, 0.038, 0.06, 0.09098, 0.139, 0.208, 0.323, 0.503, 0.71, 0.862, 0.954, 0.995, 0.995, 0.952, 0.87, 0.757, 0.631, 0.503, 0.381, 0.265, 0.175, 0.107, 0.061, 0.032, 0.017, 0.00821, 0.004102, 0.002091, 0.001047, 0.00052, 0.0002492, 0.00012, 6e-05, 3e-05, 1.499e-05, 7.466e-06, 3.703e-06, 1.837e-06, 9.109e-07, 4.518e-07],
  [0.00645, 0.02005, 0.06785, 0.2074, 0.6456, 1.386, 1.747, 1.772, 1.669, 1.288, 0.813, 0.4652, 0.272, 0.1582, 0.07825, 0.04216, 0.0203, 0.00875, 0.0039, 0.0021, 0.00165, 0.0011, 0.0008, 0.00034, 0.00019, 5e-05, 2e-05, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
];
const T_LO = 500, T_HI = 200_000, SHADES = 400;
const shades = ((): Float64Array => {
  const out = new Float64Array(3 * (SHADES + 1));
  for (let i = 0; i <= SHADES; i++) {
    const T = T_LO * pow(T_HI / T_LO, i / SHADES);
    let X = 0, Y = 0, Z = 0;
    for (let j = 0; j < CIE[0].length; j++) {
      const um = 0.38 + 0.01 * j, x = 14387.77 / (um * T);
      const p = exp(-(x - 14387.77 / (0.7 * T))) / (pow(um, 5) * (1 - exp(-x))); // Planck, scaled so that cold bodies do not vanish
      X += p * CIE[0][j]; Y += p * CIE[1][j]; Z += p * CIE[2][j];
    }
    // to linear sRGB (IEC 61966-2-1); deep red and deep blue lie outside the screen's range and are cut at zero
    const r = max(0, 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z), g = max(0, -0.969266 * X + 1.8760108 * Y + 0.041556 * Z);
    const b = max(0, 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z), k = max(r, g, b);
    out[3 * i] = r / k; out[3 * i + 1] = g / k; out[3 * i + 2] = b / k;
  }
  return out;
})();

/** Linear sRGB of a glowing body at T kelvin, brightest channel 1. Below 500 K it stays the last deep red: let its brightness go to zero. */
export function starColor(T: number): [number, number, number] {
  const x = (log(clamp(T || 0, T_LO, T_HI) / T_LO) / log(T_HI / T_LO)) * SHADES, i = min(SHADES - 1, Math.floor(x)), k = x - i, s = shades, j = 3 * i;
  return [mix(s[j], s[j + 3], k), mix(s[j + 1], s[j + 4], k), mix(s[j + 2], s[j + 5], k)];
}

// ------------------------------------------------------------------ words
/** What the star is doing, in plain words. */
export function plainPhase(state: StarState, birth: number): string {
  const { phase, T, L, wind } = state, big = birth >= GIANT_ENOUGH, env = state.mass > 0 ? 1 - state.core / state.mass : 0;
  switch (phase) {
    case 'main': return birth >= 30 ? 'Burning fast, losing gas' : birth >= GIANT_ENOUGH ? 'Burning fast' : 'Burning steadily';
    case 'hertzsprung': return birth < FULLY_MIXED ? 'Running out of fuel, getting hotter' : big ? 'Swelling into a supergiant' : 'Swelling into a red giant';
    case 'redgiant': return L < 1000 && !big ? 'Red giant, still growing' : env < 0.02 ? 'Losing the last of its gas' : big ? 'Red supergiant' : 'Red giant, near its largest';
    case 'heliumcore': return !big ? 'Burning helium, smaller again' : T > 7500 ? 'Blue supergiant, burning helium' : 'Red supergiant, burning helium';
    case 'agb': return big ? 'Red supergiant, near the end' : env < 0.02 || T > 6000 ? 'Its hot core comes into view' : wind > 1e-6 ? 'Red giant, blowing its gas away' : 'A red giant again';
    case 'naked': return birth >= GIANT_ENOUGH ? 'Stripped to its hot core' : 'A bare, hot core';
    case 'whitedwarf': return T > 30_000 ? 'White dwarf, still very hot' : T > 4000 ? 'White dwarf, cooling' : T > 1000 ? 'White dwarf, almost dark' : 'Black dwarf, cold and dark';
    case 'neutron': return T > 1e6 ? 'Neutron star, very hot' : 'Neutron star, cooling';
    case 'hole': return 'Black hole';
    default: return 'Nothing left';
  }
}

