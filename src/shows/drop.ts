// The same fall, or the same jump, on thirteen worlds side by side, in real time. All numbers come from physics/drop.ts.
// Real: every height at every moment, the ruler, the figures' size when they jump. Not real: the worlds stand in a row, all drawn about equally large and far too small for the height.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { SUN_R } from '../types';
import type { Body, Frame, StarState } from '../types';
import { clockOf, factsAt, GROUNDS, heightAt, landings, makeDrop, nice, nowOf, tall } from '../physics/drop';
import type { Drop, What } from '../physics/drop';
import { starColor } from '../physics/star';
import { PlanetView } from '../scene/planets';
import type { Weather } from '../scene/planets';
import { StarView } from '../scene/star';
import { Tag } from '../scene/tag';
import { upright } from '../screen';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { min, max, PI, exp } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const N = GROUNDS.length, BALL = 0.36, DOTS = 140;
const SHORT: Record<string, string> = { neutron: 'Neutron', sun: 'Sun' };
const HUE: Record<string, string> = { pluto: '#d9c2a8', titan: '#e0a55a', moon: '#cfcfcf', mercury: '#b3a89c', mars: '#e07a50', uranus: '#a8dfe6', venus: '#ecd29a', saturn: '#e6cf9a', earth: '#7fb2f0', neptune: '#6f8ff0', jupiter: '#dcb48c', sun: '#ffc46a', neutron: '#b9ccff' };
const ADD = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const DOT_V = `attribute vec4 aDot; attribute vec3 aHue; varying vec3 vC; uniform float uDpr; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = aDot.x * uDpr; vC = aHue * aDot.y; if (aDot.y < .004) gl_Position = vec4(2., 2., 2., 1.); }`;
const DOT_F = `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (exp(-r * r * 9.) * 1.5 + exp(-r * 4.) * .4) * smoothstep(1., .7, r), 1.); }`;

/** A person as a picture, 1 high and 0.5 wide, feet on the lower edge. */
function figure(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d')!; g.strokeStyle = g.fillStyle = '#ffffff'; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.arc(64, 26, 19, 0, 2 * PI); g.fill(); const line = (w: number, ...p: number[]): void => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  line(34, 64, 72, 64, 128); line(13, 50, 66, 30, 98, 22, 130); line(13, 78, 66, 98, 98, 106, 130); line(17, 56, 138, 50, 190, 48, 246); line(17, 72, 138, 78, 190, 80, 246); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

interface Layout { rows: [first: number, last: number][]; some?: number[]; high: number; x(i: number): number; y(i: number): number; left: number; right: number; marks: 'left' | 'right' | 'none'; every: number }
const SOME = ['sun', 'jupiter', 'earth', 'venus', 'mars', 'moon', 'titan', 'pluto'].map((id) => GROUNDS.findIndex((w) => w.id === id));
class DropRun implements ShowRun {
  readonly group = new THREE.Group(); seconds = 60; stages: ShowStage[] = []; bloom = 0.34; title?: string;
  private d!: Drop; private lands: { t: number; text: string }[] = []; private readonly still = new THREE.Group(); private readonly front = new THREE.Group();
  private readonly balls: (PlanetView | StarView)[] = []; private readonly bodies: Body[] = []; private readonly names: Tag[] = []; private readonly said: Tag[] = []; private readonly marks: Tag[] = []; private readonly people: THREE.Sprite[] = []; private readonly pic = figure();
  private readonly dots: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private readonly lanes: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>; private readonly at: Float32Array; private readonly look: Float32Array; private readonly rail: Float32Array;
  private readonly weather: Weather = { sun: new THREE.Vector3(-0.55, 0.5, 0.75).normalize(), light: [1.35, 1.32, 1.28], frost: 0, scorch: 0, heat: 0, dark: 0 }; private readonly made: number; private ready = 0; private readonly big: boolean;

  constructor(p: Params, big: boolean) {
    this.big = big; this.group.add(this.still); this.still.add(this.front); this.front.renderOrder = 9; this.made = N;
    const n = N * (DOTS + 2), g = new THREE.BufferGeometry(), hue = new Float32Array(n * 3); this.at = new Float32Array(n * 3); this.look = new Float32Array(n * 4);
    GROUNDS.forEach((w, i) => { const c = new THREE.Color(HUE[w.id]); for (let j = 0; j < DOTS + 2; j++) { const white = j >= DOTS ? 0.55 : 0; hue.set([c.r + (1 - c.r) * white, c.g + (1 - c.g) * white, c.b + (1 - c.b) * white], (i * (DOTS + 2) + j) * 3); } });
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3)); g.setAttribute('aDot', new THREE.BufferAttribute(this.look, 4)); g.setAttribute('aHue', new THREE.BufferAttribute(hue, 3)); this.dots = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: DOT_V, fragmentShader: DOT_F, uniforms: { uDpr: { value: 1 } }, ...ADD })); this.dots.frustumCulled = false; this.front.add(this.dots);
    this.rail = new Float32Array((N + 8) * 6); const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.BufferAttribute(this.rail, 3)); this.lanes = new THREE.LineSegments(l, new THREE.LineBasicMaterial({ color: '#8b95a8', transparent: true, opacity: 0.2, depthWrite: false })); this.lanes.frustumCulled = false; this.lanes.renderOrder = 2; this.still.add(this.lanes);
    for (const w of GROUNDS) {
      this.bodies.push({ id: w.id, name: w.name, kind: 'planet', m: 0, r: 1, pos: [0, 0, 0], vel: [0, 0, 0], look: w.id, color: HUE[w.id] } as Body); const a = new Tag('#e6e9ef'), b = new Tag(HUE[w.id]); this.names.push(a); this.said.push(b); this.front.add(a.sprite, b.sprite);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.pic, transparent: true, depthWrite: false, depthTest: false })); s.center.set(0.5, 0); this.people.push(s); this.front.add(s);
    }
    for (let i = 0; i < 8; i++) { const t = new Tag('#8b95a8'); this.marks.push(t); this.front.add(t.sprite); }
    this.set(p);
  }
  set(p: Params): void {
    const what = (['person', 'feather', 'jump'].includes(String(p.what)) ? String(p.what) : 'person') as What; this.d = makeDrop(what, Number(p.height), String(p.air) === 'yes'); this.lands = landings(this.d); this.seconds = this.d.span / this.d.pace; this.title = what === 'jump' ? 'Jump on other worlds' : undefined;
    const at = (t: number): number => clamp(t / this.d.span), earth = this.d.flights.find((f) => f.world.id === 'earth')!; if (what === 'jump') { this.stages = [{ at: 0, label: 'Jump, and jump again' }]; return; }
    const last = this.lands[this.lands.length - 1]; this.stages = [{ at: 0, label: 'Let go' }, { at: at(earth.seconds), label: 'Earth', when: clockOf(earth.seconds) }, { at: at(last.t), label: `${last.text.split(':')[0]}, the last`, when: clockOf(last.t) }];
  }
  /** One row on a wide screen, two on a phone held upright, and on a phone held sideways only eight worlds, beside the words. The strongest pull stands on the left. */
  private layout(): Layout {
    if (upright()) return { rows: [[12, 6], [5, 0]], high: 2.55, x: (i) => (i > 5 ? 9 - i : 2 - i) + 0.36, y: (i) => (i > 5 ? 1.12 : -2.83), left: 0.92, right: 0.42, marks: 'left', every: 1.9 };
    if (innerHeight < 500) return { rows: [[SOME[0], SOME[SOME.length - 1]]], some: SOME, high: 2.15, x: (i) => 0.75 + SOME.indexOf(i) * 0.98, y: () => -0.62, left: 0.4, right: 0.42, marks: 'none', every: 1.9 };
    // On a wide screen the picture stands between the heading above and the line and the time below: worked out in pixels
    const u = innerHeight / (2 * Math.tan((21 * PI) / 180) * this.camera().dist), middle = innerHeight / 2 - 74, ground = innerHeight - 275 - 2 * BALL * u, high = max(2.4, (ground - 176) / u), y0 = (middle - ground) / u;
    return { rows: [[12, 0]], high, x: (i) => (6 - i) * 1.04, y: () => y0, left: 0.55, right: 0.66, marks: 'right', every: 3.2 };
  }
  private make(i: number): void {
    const w = GROUNDS[i], star = w.id === 'sun' || w.id === 'neutron'; if (star) { const v = new StarView(this.big); this.balls[i] = v; this.still.add(v.group); v.group.traverse((o) => { o.renderOrder = 1; }); } else { const v = new PlanetView(this.bodies[i], false); v.order(3); this.balls[i] = v; this.still.add(v.group); }
  }

  shape(at: number): { h: number; color: string } {
    const t = at * this.d.span; if (this.d.what === 'jump') { const f = this.d.flights.map((_, i) => heightAt(this.d, i, t)); return { h: 0.06 + 0.8 * clamp(max(...f) / this.d.top), color: 'rgb(127 178 240)' }; }
    const up = this.d.flights.filter((f) => f.seconds > t).length / N; return { h: 0.05 + 0.85 * up, color: `rgb(${Math.round(127 + 100 * (1 - up))} ${Math.round(178 - 40 * (1 - up))} ${Math.round(240 - 140 * (1 - up))})` };
  }

  update(at: number, _dt: number, f: Frame, v: ShowView): void {
    for (let k = 0; k < 2 && this.ready < this.made; k++) this.make(this.ready++);
    const d = this.d, t = at * d.span, unit = v.k, zero = this.group.position, px = f.pixel * f.dpr, eye = new THREE.Vector3(), L = this.layout(), jump = d.what === 'jump'; this.still.scale.setScalar(1 / v.k); this.still.position.copy(zero).multiplyScalar(-1 / v.k);
    // The picture is moved aside for the words and the panel by turning the camera a little; the row turns along, so that it stays level
    const level = v.camera.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-v.pitch, v.yaw, 0, 'YXZ')).invert()), ax = new THREE.Vector3(1, 0, 0).applyQuaternion(level), ay = new THREE.Vector3(0, 1, 0).applyQuaternion(level);
    const put = (x: number, y: number): THREE.Vector3 => zero.clone().addScaledVector(ax, x * unit).addScaledVector(ay, y * unit), top = jump ? d.top + (L.rows.length === 2 ? 4.4 : L.some ? 3 : 1.9) : d.height, scale = L.high / top, up = new THREE.Vector3(0, 1, 0).applyQuaternion(v.camera.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(v.camera.quaternion);
    this.dots.material.uniforms.uDpr.value = f.dpr; const step = jump ? 0 : d.step; let rail = 0; const line = (a: THREE.Vector3, b: THREE.Vector3): void => { this.rail.set([a.x, a.y, a.z, b.x, b.y, b.z], rail); rail += 6; };
    const small = L.rows.length === 2 || !!L.some; GROUNDS.forEach((w, i) => {
      const off = !!L.some && !L.some.includes(i); if (this.balls[i]) this.balls[i].group.visible = !off; if (off) { this.names[i].put('', eye, eye, px, 0); this.said[i].put('', eye, eye, px, 0); this.people[i].visible = false; this.look.fill(0, i * (DOTS + 2) * 4, (i + 1) * (DOTS + 2) * 4); return; }
      const x = L.x(i), y = L.y(i), r = w.id === 'saturn' ? BALL * 0.62 : w.id === 'neutron' ? BALL * 0.3 : BALL, spot = put(x, y - r - 0.02), ball = this.balls[i], fl = d.flights[i], h = heightAt(d, i, t), dist = spot.length();
      if (ball instanceof PlanetView) ball.update(this.bodies[i], { pos: spot, k: 1, dist }, r * unit, this.weather, 1, { ...f, time: 0 }, 1.2 + i * 0.7);
      else if (ball) { const T = w.id === 'sun' ? 5772 : 1e6, R = w.id === 'sun' ? 1 : 1.8e-5, k = (r * unit) / (R * SUN_R), s: StarState = { age: 0, phase: w.id === 'sun' ? 'main' : 'neutron', mass: w.id === 'sun' ? 1 : 1.4, R, L: w.id === 'sun' ? 1 : R * R * (T / 5772) ** 4, T, core: 0, wind: 0 }; ball.update(s, { pos: spot, k, dist: dist / k }, f, { color: starColor(T), spin: 0 }); }
      line(put(x, y), put(x, y + L.high)); const base = i * (DOTS + 2), set = (j: number, hh: number, size: number, light: number): void => { const q = put(x, y + hh * scale); this.at.set([q.x, q.y, q.z], (base + j) * 3); this.look.set([size, light, 0, 0], (base + j) * 4); };
      const down = !jump && t >= fl.seconds, fall = !jump && !down; for (let j = 0; j < DOTS; j++) { const tj = j * step, on = !jump && step > 0 && tj <= min(t, fl.seconds); set(j, on ? fl.height(tj) : 0, 7, on ? 0.34 + 0.4 * exp(-(t - tj) / (4 * step)) : 0); }
      set(DOTS, h, 26, jump ? 0 : fall ? 1.5 : 0); const since = t - fl.seconds; set(DOTS + 1, 0, 90, down ? 1.3 * exp(-since / (0.5 * d.pace)) : 0);
      const person = this.people[i], tallness = 1.75 * scale * unit; person.visible = jump; if (jump) { person.position.copy(put(x, y + h * scale)); person.scale.set(tallness / 2, tallness, 1); person.material.color.set(HUE[w.id]).lerp(new THREE.Color('#ffffff'), 0.45); }
      const room = spot.angleTo(put(x + 1.04, y - r - 0.02)) / px, clear = (t: Tag): number => smooth(0.5, 0.8, room / (2 * this.half(t))); // seen from the side, the far end of the row has no room for words
      const under = put(x, y - 2 * BALL - 0.02).addScaledVector(up, (L.rows.length === 2 && i % 2 ? -29 : -15) * px * dist); /* in the narrow rows of a phone every second name one line lower */ this.names[i].put(small || innerWidth < 1700 ? SHORT[w.id] ?? w.name : w.name, under.addScaledVector(right, -this.half(this.names[i]) * px * dist), eye, px, 0.95 * clear(this.names[i]));
      const text = jump ? (Number.isFinite(fl.seconds) ? tall(fl.top) : small ? '0 cm' : 'no jump') : down ? (small && fl.seconds < 1e-3 ? 'at once' : this.short(fl.seconds)) : '', high = jump ? put(x, y + (Number.isFinite(fl.seconds) ? fl.top + 1.75 : 1.75) * scale).addScaledVector(up, 14 * px * dist) : put(x, y).addScaledVector(up, 18 * px * dist); this.said[i].put(text || ' ', high.addScaledVector(right, -this.half(this.said[i]) * px * dist), eye, px, text ? (jump ? 1 : smooth(0, 0.4 * d.pace, since)) * clear(this.said[i]) : 0);
    });
    // The ruler: lines across at round heights
    const every = nice(top / L.every), over = jump ? 0 : smooth(0.3, 2.5, (t - max(...d.flights.map((q) => q.seconds))) / d.pace); /* when all are down the heights have done their work */ let m = 0; for (const [first, last] of L.rows) for (let q = every; q <= top * (jump ? 0.92 : first === 12 || L.some ? 1.001 : 0.8) && m < this.marks.length; q += every) {
      const y = L.y(first) + q * scale, a = L.x(first) - L.left, b = L.x(last) + L.right; line(put(a, y), put(b, y)); const w = this.marks[m++], spot = put(L.marks === 'left' ? a : b, y), d = spot.length(); w.put(tall(q), spot.addScaledVector(up, 11 * px * d).addScaledVector(right, L.marks === 'left' ? 0 : -2 * this.half(w) * px * d), eye, px, L.marks === 'none' ? 0 : 0.9 * (1 - over)); }
    for (; m < this.marks.length; m++) this.marks[m].put('', eye, eye, px, 0); this.rail.fill(0, rail); this.lanes.geometry.attributes.position.needsUpdate = true; this.dots.geometry.attributes.position.needsUpdate = true; this.dots.geometry.attributes.aDot.needsUpdate = true;
  }
  private half(t: Tag): number { return t.sprite.scale.x && t.sprite.scale.y ? (10 * t.sprite.scale.x) / t.sprite.scale.y : 20; }
  private short(s: number): string { return s < 1e-3 ? `${s.toFixed(5)} s` : s < 10 ? `${s.toFixed(1)} s` : s < 100 ? `${Math.round(s)} s` : `${(s / 60).toFixed(s < 5400 ? 1 : 0)} min`; }

  words(at: number): ReturnType<ShowRun['words']> {
    const t = at * this.d.span, d = this.d; return { clock: `${t < 99.5 ? t.toFixed(1) + ' seconds' : clockOf(t)}${d.pace > 1.02 ? `, shown ${d.pace.toFixed(d.pace < 10 ? 1 : 0)} times faster` : ', in real time'}`, now: nowOf(d, t), sure: 'predicted', basis: `Worked out from measured gravity${d.air ? ' and measured air' : ''}${d.what === 'jump' ? ', and one simple rule for the legs' : ''}. ${d.what === 'jump' ? 'The people are drawn to scale, the worlds are not' : 'The worlds are not drawn to scale'}`, facts: factsAt(d, t) };
  }
  events(at: number): { when: string; text: string }[] { const t = at * this.d.span; return this.lands.filter((e) => e.t <= t).slice(upright() ? -5 : -1).map((e) => { const [name, rest] = e.text.split(': down after '); return { when: name, text: rest.replace(', at ', ', hits at ') }; }); }
  camera(): ReturnType<ShowRun['camera']> { const shape = innerWidth / innerHeight, two = upright(), low = innerHeight < 500, half = Math.tan(((two ? 29 : 21) * PI) / 180); return { dist: low && !two ? 16.6 / (2 * half * shape) : max((two ? 7.95 : 19.4) / (2 * half * shape), (two ? 10 : 11.4) / (2 * half)), min: 4, max: 60, yaw: 0, pitch: 0.02 }; }
  sky(): number { return 0.5; }
  dispose(): void { for (const b of this.balls) b?.dispose(); for (const t of [...this.names, ...this.said, ...this.marks]) t.dispose(); this.pic.dispose(); for (const s of this.people) s.material.dispose(); this.dots.geometry.dispose(); this.dots.material.dispose(); this.lanes.geometry.dispose(); this.lanes.material.dispose(); this.group.removeFromParent(); }
}

export const drop: Show = {
  id: 'drop', title: 'Fall on other worlds', line: 'You fall from the same height on thirteen worlds at once. Add the air, take a feather, or jump instead.',
  needs: [
    { id: 'what', label: 'What falls', kind: 'choice', value: 'person', options: [{ value: 'person', label: 'You' }, { value: 'feather', label: 'A feather' }, { value: 'jump', label: 'You jump' }] },
    { id: 'air', label: 'The air', kind: 'choice', value: 'no', options: [{ value: 'no', label: 'Taken away' }, { value: 'yes', label: 'As it is there' }] },
    { id: 'height', label: 'From how high', kind: 'range', min: 10, max: 3000, value: 1000, unit: 'm', log: true },
  ],
  presets: [
    { id: 'fall', label: 'Fall 1 km', set: { what: 'person', air: 'no', height: 1000 } }, { id: 'air', label: 'With air', set: { what: 'person', air: 'yes', height: 1000 } },
    { id: 'feather', label: 'A feather, no air', set: { what: 'feather', air: 'no', height: 100 } }, { id: 'jump', label: 'Jump', set: { what: 'jump', air: 'yes', height: 1000 } },
  ],
  open: async (p, big) => new DropRun(p, big),
};
