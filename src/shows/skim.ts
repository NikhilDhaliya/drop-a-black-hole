// A flight low over the gas of a black hole that spins. All numbers come from physics/kerr.ts; the picture is scene/kerr.ts.
// Real: every bend of the light, the flat side of the shadow, how hot the gas is at each distance (Page and Thorne 1974) and its colour, the brighter side.
// Chosen: the hole and its food, the pattern in the gas, where the disc ends, how fast it turns on the screen, the exposure. The ship hovers, which
// no real engine could do for long, and nothing of its heat or of what it would do to a crew is worked out.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { MAX_SPIN, eyeAt, flux, gasSpeed, heatScale, horizon, lastOrbit, yieldOf } from '../physics/kerr';
import { starColor } from '../physics/star';
import { SpinView } from '../scene/kerr';
import type { Fact, Frame } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, exp, log, PI } = Math;
const G_KM = 1.476625, C_KM = 299_792.458; // GM/c^2 of the Sun, km; the speed of light, km/s
const WIDE = 90; // where the disc ends, GM/c^2
// The flight: moment, distance in GM/c^2, height over the disc in radians, turned how far round
const WAY = [[0, 230, 0.44, 0.2], [0.16, 108, 0.21, 0.75], [0.33, 56, 0.088, 1.5], [0.5, 36, 0.075, 2.5], [0.64, 19, 0.12, 3.5], [0.77, 27, 0.6, 4.4], [0.88, 50, 1.22, 5], [1, 74, 0.26, 6]] as const;
/** Smooth through all the points, without swinging past them (Fritsch and Carlson 1980). */
function through(k: 1 | 2 | 3, at: number): number {
  const v = (i: number): number => (k === 1 ? log(WAY[i][1]) : WAY[i][k]), n = WAY.length; let i = 0; while (i < n - 2 && at > WAY[i + 1][0]) i++;
  const s = (j: number): number => (v(j + 1) - v(j)) / (WAY[j + 1][0] - WAY[j][0]), m = (j: number): number => { if (j === 0 || j === n - 1) return k === 3 ? s(min(j, n - 2)) : 0; const a = s(j - 1), b = s(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const h = WAY[i + 1][0] - WAY[i][0], x = max(0, min(1, (at - WAY[i][0]) / h)), y = 1 - x, q = y * y * (1 + 2 * x) * v(i) + x * y * y * h * m(i) + x * x * (3 - 2 * x) * v(i + 1) - x * x * y * h * m(i + 1); return k === 1 ? exp(q) : q;
}
const round = (x: number, n = 3): string => { const q = Number(x.toPrecision(n)); return q >= 1e12 ? `${Number((q / 1e12).toPrecision(n))} trillion` : q >= 1e9 ? `${Number((q / 1e9).toPrecision(n))} billion` : q >= 1e6 ? `${Number((q / 1e6).toPrecision(n))} million` : q.toLocaleString('en-US'); };
const length = (km: number): string => (km > 9.46e12 ? `${round(km / 9.4607e12)} light years` : km > 3e7 ? `${round(km / 1.495978707e8)} AU` : `${round(km)} km`);
const time = (s: number): string => (s < 0.9 ? `${round(s * 1000)} thousandths of a second` : s < 120 ? `${round(s)} seconds` : s < 7200 ? `${round(s / 60)} minutes` : s < 172800 ? `${round(s / 3600)} hours` : s < 6.3e7 ? `${round(s / 86400)} days` : `${round(s / 3.15576e7)} years`);

class SkimRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 64; bloom = 0.3; stages: ShowStage[] = [{ at: 0, label: 'From afar' }, { at: 0.2, label: 'Down to the gas' }, { at: 0.38, label: 'Low over the disc' }, { at: 0.6, label: 'Close to the hole' }, { at: 0.8, label: 'From above' }];
  private readonly hole: SpinView; private readonly still = new THREE.Group(); private a = 0.9; private suns = 4e10; private food = 0.01; private kelvin = 1; private top = 1; private facts: Fact[] = [];
  constructor(p: Params, big: boolean) { this.hole = new SpinView(big); this.still.add(this.hole.group); this.group.add(this.still); this.hole.group.traverse((o) => { o.renderOrder = 1; }); this.set(p); }

  set(p: Params): void {
    this.a = min(MAX_SPIN, max(0, Number(p.spin))); this.suns = Number(p.mass); this.food = Number(p.food) / 100; const a = this.a, r = lastOrbit(a), km = G_KM * this.suns; this.kelvin = heatScale(a, this.suns, this.food); this.top = this.kelvin * max(...flux(a, Array.from({ length: 90 }, (_, i) => r * 1.03 ** (i + 1)))) ** 0.25;
    const lap = (2 * PI * (r ** 1.5 + a) * km) / C_KM, peak = 2898 / this.top; // Wien's law, micrometres
    this.facts = [
      { label: 'Width of the hole', value: length(2 * horizon(a) * km), note: `As heavy as ${round(this.suns)} Suns.` },
      { label: 'Gas goes round down to', value: length(r * km), note: a < 0.02 ? 'Three times as far out as the edge of the hole. Closer in, nothing can circle: it falls.' : 'The hole drags space round with it, so gas that goes the same way can circle closer in.' },
      { label: 'Speed of the gas there', value: `${Math.round(gasSpeed(a, r) * 100)}% of the speed of light`, note: `Once round takes ${time(lap)}, by a clock far away.` },
      { label: 'Hottest gas', value: `${round(this.top - 273)} °C`, note: peak < 0.01 ? 'It shines in X-rays. What eyes would see of it is blue-white.' : peak < 0.38 ? 'It shines mostly in ultraviolet. To the eye it is blue-white.' : 'Its colour is the true one for this heat.' },
      { label: 'Food turned into light', value: `${(yieldOf(a) * 100).toFixed(1)}%`, note: 'The Sun turns 0.7% of the hydrogen that it burns into light.' },
    ];
  }

  update(_at: number, _dt: number, f: Frame, v: ShowView): void {
    const here = new THREE.Vector3().copy(this.group.position); this.still.scale.setScalar(1 / v.k); this.still.position.copy(this.group.position).multiplyScalar(-1 / v.k);
    this.hole.update({ rs: (2 * G_KM * this.suns) / 149_597_870.7, feeding: 1, seen: [], sky: v.sky, tilt: new THREE.Vector3(0, 1, 0), spin: this.a, wide: WIDE, kelvin: this.kelvin }, { pos: here, k: v.k, dist: (here.length() / v.k / 2) * ((2 * G_KM * this.suns) / 149_597_870.7) }, f, v.renderer); this.eye = here.length() / v.k; this.high = v.pitch;
  }
  private eye = 230; private high = 0.4;

  shape(at: number): { h: number; color: string } { const x = 1 - log(through(1, at) / 19) / log(230 / 19), c = starColor(max(1200, min(30000, this.top * (0.3 + 0.7 * x)))); return { h: 0.1 + 0.8 * x, color: `rgb(${c.map((q) => Math.round(255 * min(1, q) ** 0.45)).join(' ')})` }; }
  words(at: number): ReturnType<ShowRun['words']> {
    const a = this.a, slow = eyeAt(a, max(this.eye, horizon(a) * 1.02), max(0.02, PI / 2 - Math.abs(this.high))).N, side = a > 0.4 ? ' The dark middle is flat on the left, where the hole turns towards us.' : a < 0.05 ? ' This hole does not spin, so its dark middle is round.' : '';
    const now = at < 0.2 ? `Gas circles a black hole in a thin, glowing disc. The arch above the hole is the far side of the same disc: its light is bent over the top.` : at < 0.38 ? 'Down to the gas. The left side comes towards us, so its light is brighter and bluer. The right side moves away and is dimmer.' : at < 0.6 ? 'Low over the disc. Farther in, the gas moves faster and is hotter, from amber to white and blue.' : at < 0.8 ? `Close to the hole.${side || ' The thin bright line at the edge is light that went right round the hole.'}` : 'From above, the disc is a plain ring. The thin line inside it is light that went round the back.';
    return { clock: `${length(this.eye * G_KM * this.suns)} from the middle`, now, sure: 'predicted', basis: 'Predicted by accepted theory. The pattern in the gas is drawn by us', facts: [...this.facts, { label: 'Your clock', value: slow > 0.995 ? 'almost as fast as at home' : `${((1 - slow) * 100).toFixed(1)}% slower than at home`, note: 'For a ship that hovers here. No real engine could do that for long.' }] };
  }
  events(): { when: string; text: string }[] { return []; }
  camera(at: number): ReturnType<ShowRun['camera']> { return { dist: through(1, at), min: max(4, horizon(this.a) * 1.6), max: 1200, pitch: through(2, at), yaw: 0.9 + through(3, at) }; }
  sky(): number { return 0.9; }
  dispose(): void { this.hole.dispose(); this.group.removeFromParent(); }
}

export const skim: Show = {
  id: 'skim', title: 'Low over a black hole', line: 'A flight close above the glowing gas of a black hole that spins.',
  needs: [
    { id: 'spin', label: 'Spin', kind: 'range', min: 0, max: MAX_SPIN, value: 0.9, unit: 'of the limit' },
    { id: 'mass', label: 'Mass', kind: 'range', min: 5, max: 1e11, value: 4e10, unit: 'Suns', log: true },
    { id: 'food', label: 'Light, of the most it could give', kind: 'range', min: 0.1, max: 100, value: 1, unit: '%', log: true },
  ],
  presets: [{ id: 'giant', label: 'A giant that eats little', set: { spin: 0.9, mass: 4e10, food: 1 } }, { id: 'quasar', label: 'A quasar', set: { spin: 0.9, mass: 1e9, food: 30 } }, { id: 'cygnus', label: 'Cygnus X-1', set: { spin: MAX_SPIN, mass: 21.2, food: 2 } }, { id: 'still', label: 'One that does not spin', set: { spin: 0, mass: 4e10, food: 1 } }],
  open: async (p, big) => new SkimRun(p, big),
};
