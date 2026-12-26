// Two clocks and a black hole: she goes down, circles close to the hole and comes back; her twin brother stays at home. All numbers come from physics/clocks.ts.
// Units of this show: 1 = the edge radius of a hole that does not spin (2 GM/c^2). For the satellite 1 = the radius of Earth.
// Real: both clocks, the two hands against each other at every moment, when each flash leaves and how red it arrives, how the hole bends the picture.
// Chosen for the eye, and said on the screen or in docs/credits-clocks.md: home is drawn five times nearer than it is and stands still (the picture turns with it),
// she circles more slowly than she does, light crosses the picture more slowly than it does, and the hole is drawn as one that does not spin.
import * as THREE from 'three';
import type { Params } from '../physics/experiments';
import { OLDEST, SECONDS, SGR, M87, SHOWN, ageOf, ages, aheadWords, basisOf, drawnAt, eventsOf, factsAt, makeTrip, momentAt, nowWords, readings, seenAt } from '../physics/clocks';
import type { Told, Trip } from '../physics/clocks';
import { starColor } from '../physics/star';
import { HoleView } from '../scene/hole';
import { PlanetView } from '../scene/planets';
import type { Weather } from '../scene/planets';
import { GALACTIC_CENTRE } from '../scene/sky';
import { Tag } from '../scene/tag';
import { hideUniform } from '../scene/trails';
import { upright } from '../screen';
import type { Body, Frame } from '../types';
import type { Show, ShowRun, ShowStage, ShowView } from './show';

const { PI, abs, min, max, exp, log, sin, cos, atan2, floor, hypot } = Math;
const clamp = (x: number, a = 0, b = 1): number => min(b, max(a, x));
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A phone held sideways. */
const sideways = (): boolean => innerHeight < 500 && !upright();
const HERS = '#ffcf8c', HIS = '#b4cdff';
/** Words change ten times a second, all of them at the same moment. */
const tenth = (at: number): number => (at >= 1 ? 1 : floor(at * SECONDS * 10 + 1e-6) / 10 / SECONDS);
const NEAR = 3; // drawn true to scale up to here, edge radii; from there on, distances are pressed together
const press = (D: number): number => (D < NEAR ? D : NEAR * (1 + log(D / NEAR)));

// The hole stands a little beside the middle of the Milky Way, so that there is something to bend.
const YAW = atan2(-GALACTIC_CENTRE.x, -GALACTIC_CENTRE.z) - 0.2, PITCH = Math.asin(-GALACTIC_CENTRE.y) + 0.06;
const BACK = new THREE.Vector3(sin(YAW) * cos(PITCH), sin(PITCH), cos(YAW) * cos(PITCH)), RIGHT = new THREE.Vector3(0, 1, 0).cross(BACK).normalize(), UP = BACK.clone().cross(RIGHT);

/** The colour of a white lamp (6,500 K) whose light has grown `times` longer: a glowing body then looks exactly like one that much colder. */
function redder(times: number): THREE.Color { const c = starColor(max(1150, 6500 / times)); return new THREE.Color(c[0], c[1], c[2]).multiplyScalar(0.42 + 0.58 * clamp(1.6 / times)); }

const FACE_V = `varying vec2 vP; void main(){ vP = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// A clock: a thin ring, twelve marks and one hand on dark glass. Where the hand turns too fast for the eye it is spread over all it passes in one picture.
const FACE_F = `varying vec2 vP; uniform vec3 uInk; uniform vec3 uLit; uniform float uShow; uniform vec4 uHand; /* where it stands, how far it goes in one picture, how bright the ring is lit, 1/radius in pixels */
void main(){ float r = length(vP), px = uHand.w * 1.1, a = atan(vP.x, vP.y), R = .8; vec3 c = vec3(0.); float glass = .62 * (1. - smoothstep(R - px, R + px, r));
  c += uInk * .8 * (1. - smoothstep(.55, 1.6, abs(r - R) / px)); c += uLit * uHand.z * (exp(-abs(r - R) * 16.) * .9 + .12 * step(r, R)) * smoothstep(1., .86, r);
  float m = mod(a + 3.14159265 / 12., 3.14159265 / 6.) - 3.14159265 / 12.; float quarter = step(abs(mod(a + .4, 1.5707963) - .4), .2), depth = R - .13 - .1 * quarter;
  c += vec3(.75) * (1. - smoothstep(.45, 1.35, abs(m) * r / px)) * smoothstep(depth - px, depth, r) * step(r, R - px);
  float back = mod(uHand.x - a, 6.2831853), len = smoothstep(R - .1, R - .1 - px, r), fast = smoothstep(.5, 3., uHand.y);
  float line = (1. - smoothstep(.95, 1.95, min(back, 6.2831853 - back) * r / px)) * step(0., cos(back)) + (1. - smoothstep(1.6, 2.6, r / px));
  float smear = back < uHand.y ? 1. : exp(-(back - uHand.y) * 3.2) * (1. - fast); smear *= smoothstep(.0, .3, r);
  c += len * (mix(uInk, vec3(1.), .55) * min(1., line) * (1. - fast) * 1.1 + uInk * smear * mix(.3, .42, fast)); gl_FragColor = vec4(c, glass) * uShow; }`;
const LAMP_V = `attribute vec4 aLamp; uniform float uDpr; varying vec4 vC; void main(){ vC = vec4(aLamp.rgb, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); gl_PointSize = aLamp.w * uDpr; if (aLamp.w <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
const LAMP_F = `varying vec4 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb * (exp(-r * r * 95.) * 3.4 + exp(-r * 8.5) * .5) * smoothstep(1., .6, r), 1.); }`;
const ADD = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

/** The two readings: a name, what the clock shows, and a line that grows with the time that has gone by. They are the one thing here that is not drawn in the picture:
 *  the page lays its own shade over the picture there, and these two have to be as clear as the words above them. */
class Board {
  private readonly el = document.createElement('div'); private readonly rows: { row: HTMLElement; name: HTMLElement; big: HTMLElement; tiny: HTMLElement; bar: HTMLElement; ticks: SVGPathElement }[] = []; private readonly was = ['', '']; private size = ''; private look = 0; tight = false;
  constructor() {
    this.el.style.cssText = 'position:absolute;pointer-events:none;text-shadow:var(--halo);white-space:nowrap'; this.el.innerHTML = '<i style="position:absolute;inset:-10px -6px 0 -20px;background:rgba(0,0,0,.42);filter:blur(16px)"></i>';
    for (const [ink, soft] of [[HERS, '#ffe3bd'], [HIS, '#d6e2ff']]) {
      const row = document.createElement('div'); row.style.cssText = 'position:relative;display:flex;align-items:baseline'; row.innerHTML = `<span style="color:${soft}"></span><b style="font-weight:500;color:#fff"></b><b style="font-weight:500;color:${ink}"></b><i style="position:absolute;left:0;right:0;bottom:12px;height:1px;background:rgba(255,255,255,.24)"></i><i style="position:absolute;left:0;right:0;bottom:11px;height:3px;background:${ink};transform-origin:0 0"></i><svg style="position:absolute;left:0;bottom:4px;width:100%;height:5px" viewBox="0 0 1 1" preserveAspectRatio="none"><path stroke="${ink}" vector-effect="non-scaling-stroke" fill="none"/></svg>`;
      const c = row.children; this.rows.push({ row, name: c[0] as HTMLElement, big: c[1] as HTMLElement, tiny: c[2] as HTMLElement, bar: c[4] as HTMLElement, ticks: c[5].firstElementChild as SVGPathElement }); this.el.append(row);
    }
  }
  /** Under the page's words, wherever they end. On an upright phone the open panel leaves less room: then both rows close up above it, or stay where they are if even that is too little. */
  private place(): void {
    const low = sideways(), two = innerWidth <= 720, box = document.querySelector('.ul-id')?.getBoundingClientRect(), under = box?.bottom ?? 0, panel = document.querySelector<HTMLElement>('.ul-panel'), room = two && panel?.offsetHeight ? Math.floor((panel.offsetTop - under - 6) / 2) : 99, close = room >= 28 && room < 45, high = close ? min(37, room) : low ? 37 : two ? 45 : 49, small = low || close, top = Math.round(close ? panel!.offsetTop - 5 - 2 * high : max(low ? 118 : two ? 168 : 180, under + (low ? 5 : 12))), left = Math.round(box?.left ?? 28), wide = low ? 280 : min(two ? 420 : 350, innerWidth - 2 * left), size = `${top} ${left} ${wide} ${high}`; this.tight = close;
    if (size === this.size) return; this.size = size; this.el.style.top = `${top}px`; this.el.style.left = `${left}px`; this.el.style.width = `${wide}px`;
    for (const r of this.rows) { r.row.style.height = `${high}px`; r.row.style.lineHeight = close ? '15px' : ''; r.name.style.cssText += `;flex:none;width:${low ? 92 : 104}px;font-size:${small ? 13 : 14}px`; for (const b of [r.big, r.tiny]) b.style.fontSize = `${small ? 17 : 22}px`; }
  }
  update(names: [string, string], say: [string, string], long: [number, number], ticks: [number[], number[]]): void {
    if (!this.el.isConnected) document.querySelector('.ul-shade')?.after(this.el); if (this.look-- <= 0) { this.look = 20; this.place(); }
    for (const i of [0, 1]) {
      const r = this.rows[i], k = ticks[i], key = `${names[i]} ${say[i]} ${long[i].toFixed(4)} ${k.length}`; if (key === this.was[i]) continue; this.was[i] = key;
      const dot = say[i].lastIndexOf('.'), tiny = dot > 0 && say[i].length - dot === 7; r.name.textContent = names[i]; r.big.textContent = tiny ? say[i].slice(0, dot + 1) : say[i]; r.tiny.textContent = tiny ? say[i].slice(dot + 1) : ''; r.bar.style.transform = `scaleX(${max(0.006, long[i]).toFixed(4)})`;
      let last = -1; r.ticks.setAttribute('d', k.map((q) => (q - last < 0.008 ? '' : `M${(last = q).toFixed(4)} 0V1`)).join('')); // the moments when a flash left, and when it came home; not all of them where they would run into one
    }
  }
  dispose(): void { this.el.remove(); }
}

/** A clock that stands in the picture where its owner is. */
class Face {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(ink: string) { this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: FACE_V, fragmentShader: FACE_F, uniforms: { uInk: { value: new THREE.Color(ink) }, uLit: { value: new THREE.Color() }, uHand: { value: new THREE.Vector4() }, uShow: { value: 1 } } })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; }
  /** size: its width on the screen, CSS pixels. turn: how far the hand goes in one picture. */
  put(at: THREE.Vector3, size: number, px: number, hand: number, turn: number, lit: number, colour: THREE.Color, show: number, dpr: number, camera: THREE.Camera): void { const m = this.mesh, d = at.length(), u = m.material.uniforms; m.visible = show > 0.01; m.position.copy(at); m.quaternion.copy(camera.quaternion); m.scale.setScalar(size * px * d); (u.uHand.value as THREE.Vector4).set(hand % (2 * PI), turn, lit, 2 / size / min(1.5, dpr)); (u.uLit.value as THREE.Color).copy(colour); u.uShow.value = show; }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** The glowing gas is soft and costs the graphics card more than all the rest, so it is drawn at a little more than half the size and then stretched. */
class Gas {
  private readonly scene = new THREE.Scene(); private readonly to = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }); private readonly sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private readonly gas: THREE.Object3D;
  constructor(hole: HoleView) {
    this.gas = hole.group.children[hole.group.children.length - 1]; (this.gas as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.blending = THREE.NoBlending; this.scene.add(this.gas); // the last one drawn there; HoleView goes on steering it
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...ADD, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uMap: { value: this.to.texture } }, vertexShader: 'varying vec2 vAt; void main(){ vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 vAt; uniform sampler2D uMap; void main(){ gl_FragColor = texture2D(uMap, vAt); }' })); this.sheet.frustumCulled = false; hole.group.add(this.sheet);
  }
  private skip = false; private readonly at = new THREE.Vector3(); private readonly turn = new THREE.Quaternion();
  /** The gas turns slowly: while the view all but stands still, every second picture is enough for it. */
  draw(r: THREE.WebGLRenderer, camera: THREE.Camera, at: THREE.Vector3): void {
    this.sheet.visible = this.gas.visible; if (!this.gas.visible) { this.skip = false; return; } const c = r.domElement;
    if (this.skip && at.distanceTo(this.at) < 2.5e-4 * at.length() && camera.quaternion.angleTo(this.turn) < 2.5e-4) { this.skip = false; return; } this.skip = true; this.at.copy(at); this.turn.copy(camera.quaternion); const w = Math.ceil(c.width * 0.58), h = Math.ceil(c.height * 0.58); if (this.to.width !== w || this.to.height !== h) this.to.setSize(w, h);
    const to = r.getRenderTarget(), auto = r.autoClear, was = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(); r.setRenderTarget(this.to); r.setClearColor(0, 0); r.autoClear = true; r.render(this.scene, camera); r.setRenderTarget(to); r.setClearColor(was, alpha); r.autoClear = auto;
  }
  dispose(): void { this.to.dispose(); this.sheet.geometry.dispose(); this.sheet.material.dispose(); }
}

/** All soft lines of the picture in one go to the graphics card: a dozen separate ones cost it a third of a frame. Drawn as `Trail` draws them; positions relative to the camera. */
class Lines {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private readonly data: Float32Array; private readonly buf: THREE.InstancedInterleavedBuffer; private n = 0; private linked = false; private r = 1; private g = 1; private b = 1; private w = 1;
  constructor(readonly most: number) {
    this.data = new Float32Array(most * 12); this.buf = new THREE.InstancedInterleavedBuffer(this.data, 12, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    ['aA', 'aB', 'aC'].forEach((name, i) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: { uSize: { value: new THREE.Vector2(1, 1) }, uGlow: { value: 1 }, uHide: hideUniform },
      vertexShader: `attribute vec4 aA, aB, aC; uniform vec2 uSize; uniform float uGlow; uniform vec4 uHide[4]; varying vec3 vC, vP; varying vec2 vE;
        void main(){ vec4 a = viewMatrix * vec4(aA.xyz, 1.), b = viewMatrix * vec4(aB.xyz, 1.); float near = -1e-3; if (a.z > near || b.z > near || aA.w + aB.w < .004) { gl_Position = vec4(0., 0., 2., 1.); return; }
          vec4 ca = projectionMatrix * a, cb = projectionMatrix * b; vec2 pa = ca.xy / ca.w * uSize, pb = cb.xy / cb.w * uSize, t = pb - pa; float l = length(t); t = l > 1e-4 ? t / l : vec2(1., 0.); float w = abs(aC.w) + 1. + (aC.w < 0. ? 5. * uGlow : 0.); vec4 c = mix(ca, cb, position.x); c.xy += vec2(-t.y, t.x) * position.y * w / uSize * c.w;
          vC = aC.rgb * mix(aA.w, aB.w, position.x); vP = mix(aA.xyz, aB.xyz, position.x); vE = vec2(position.y * w, aC.w); gl_Position = c; }`,
      fragmentShader: `varying vec3 vC, vP; varying vec2 vE; uniform float uGlow; uniform vec4 uHide[4];
        void main(){ vec3 d = normalize(vP); float along = dot(uHide[0].xyz, d); if (uHide[0].w > 0. && along > 0. && dot(uHide[0].xyz, uHide[0].xyz) - along * along < uHide[0].w * uHide[0].w && length(vP) > along) discard; float x = abs(vE.x), core = abs(vE.y); gl_FragColor = vec4(vC * (smoothstep(core + 1., core - .6, x) + (vE.y < 0. ? .2 * exp(-x * x / (uGlow * uGlow * 5.)) : 0.)), 1.); }` }));
    this.mesh.frustumCulled = false;
  }
  begin(): void { this.n = 0; }
  /** A new line, this bright and this many CSS pixels wide. A line of light has a soft glow on both sides. */
  start(c: THREE.Color, bright: number, wide: number, f: Frame, light = false): void { this.linked = false; this.r = c.r * bright; this.g = c.g * bright; this.b = c.b * bright; this.w = wide * 0.5 * f.dpr * (light ? -1 : 1); }
  to(p: THREE.Vector3, strength: number): void {
    const d = this.data, o = this.n * 12; if (this.linked) { d[o + 4] = p.x; d[o + 5] = p.y; d[o + 6] = p.z; d[o + 7] = strength; d[o + 8] = this.r; d[o + 9] = this.g; d[o + 10] = this.b; d[o + 11] = this.w; this.n++; }
    this.linked = this.n < this.most; if (this.linked) { const q = this.n * 12; d[q] = p.x; d[q + 1] = p.y; d[q + 2] = p.z; d[q + 3] = strength; }
  }
  end(width: number, height: number, dpr: number): void { this.mesh.material.uniforms.uGlow.value = dpr; this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0; this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * 12); this.buf.needsUpdate = true; this.mesh.material.uniforms.uSize.value.set(width / 2, height / 2); }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

interface Flash { s: number; her: number; from: [number, number]; travel: number; times: number; home: number }
const RING = 112, RINGS = 12, TAIL = 80, LOOP = 121;

class ClocksRun implements ShowRun {
  readonly group = new THREE.Group(); readonly seconds = SECONDS; stages: ShowStage[] = []; bloom = 0.3; title?: string; private down = 0;
  private t!: Trip; private told: Told[] = []; private flashes: Flash[] = []; private kept: { at: number; say: ReturnType<ShowRun['words']> } | null = null;
  private readonly still = new THREE.Group(); private readonly board = new Board(); private hole: HoleView | null = null; private gas: Gas | null = null; private planet: PlanetView | null = null; private readonly body: Body;
  private readonly weather: Weather = { sun: new THREE.Vector3(), light: [1.15, 1.12, 1.08], frost: 0, scorch: 0, heat: 0, dark: 0 };
  private readonly lines = new Lines(LOOP + TAIL + RING * RINGS); private readonly white = new THREE.Color(1, 1, 1); private readonly warm = new THREE.Color(HERS); private readonly tags = [new Tag(HERS), new Tag(HIS), new Tag('#ffffff')];
  private readonly faces = [new Face(HERS), new Face(HIS)]; private readonly lamps: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  // What the picture is laid out in: the plane of her circle, seen from a little above, and the direction in which home lies.
  private readonly e1 = new THREE.Vector3(); private readonly e2 = new THREE.Vector3(); private readonly axis = new THREE.Vector3(); private homeAt = 0; private homeFar = 12; private speed = 4.6; private disc = 0; private slant = 0.14;

  constructor(p: Params, private readonly big: boolean) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('aLamp', new THREE.BufferAttribute(new Float32Array(12), 4));
    this.lamps = new THREE.Points(g, new THREE.ShaderMaterial({ ...ADD, vertexShader: LAMP_V, fragmentShader: LAMP_F, uniforms: { uDpr: { value: 1 } } })); this.lamps.frustumCulled = false;
    this.body = { id: 'earth', name: 'Earth', kind: 'planet', look: 'earth', color: '#6fa8ff', m: 3e-6, r: 1, pos: [0, 0, 0], vel: [0, 0, 0] } as Body;
    this.lines.mesh.renderOrder = 4; this.lamps.renderOrder = 6;
    this.still.add(this.lines.mesh, this.lamps, ...this.faces.map((x) => x.mesh), ...this.tags.map((t) => t.sprite)); this.group.add(this.still); this.set(p);
  }

  set(p: Params): void {
    const t = (this.t = makeTrip(p)); this.disc = t.kind !== 'hole' || t.mass < 1e5 ? 0 : p.spin === 'film' ? 0.14 : t.mass === M87 ? 0.12 : 0.09; // the gas round the great holes, how much is chosen
    this.told = eventsOf(t); this.kept = null; const k = t.marks; this.title = t.kind === 'earth' ? 'Two clocks and Earth' : undefined;
    if (t.kind === 'earth' && !this.planet) { this.planet = new PlanetView(this.body, this.big); this.planet.group.quaternion.identity(); this.planet.order(1); this.planet.group.traverse((o) => { if ((o as THREE.Group).isGroup) o.renderOrder = 0; }); this.still.add(this.planet.group); }
    if (t.kind !== 'earth' && !this.hole) { this.hole = new HoleView(this.big); this.gas = new Gas(this.hole); this.group.add(this.hole.group); }
    if (this.planet) this.planet.group.visible = t.kind === 'earth'; if (this.hole) this.hole.group.visible = t.kind !== 'earth';
    this.stages = t.kind === 'earth' ? [{ at: 0, label: 'Up from the ground' }, { at: k.circle, label: 'In orbit' }, { at: k.back, label: 'Down again' }, { at: k.end, label: 'Side by side' }]
      : t.kind === 's2' ? [{ at: 0, label: 'Far out', when: '2010' }, { at: k.circle, label: 'Closest to the hole', when: '2018' }, { at: k.back, label: 'Out again' }, { at: 0.94, label: 'Once round', when: '2026' }]
        : [{ at: 0, label: t.torn >= 1 ? 'Her clock leaves' : 'She leaves' }, { at: k.circle, label: 'Close to the hole' }, { at: k.back, label: 'The way back' }, { at: k.end, label: 'Back again' }];
    this.lay();
  }
  /** Everything that hangs on the shape of the window. */
  private shape0 = '';
  private lay(): void {
    const t = this.t, two = upright(), low = sideways(); this.shape0 = `${two} ${low}`;
    this.slant = two ? 0.85 : 0.14; const high = t.kind === 's2' ? (two ? 0.95 : 0.62) : t.kind === 'earth' ? (two ? 0.62 : 0.36) : two ? 0.56 : 0.4, roll = t.kind === 's2' ? 0.1 : two ? -0.08 : t.kind === 'earth' ? 0.11 : -0.13; // her path stays clear of the words at the top left
    this.axis.copy(UP).multiplyScalar(cos(high)).addScaledVector(BACK, sin(high)).applyAxisAngle(BACK, roll).normalize(); this.e1.copy(RIGHT).addScaledVector(this.axis, -RIGHT.dot(this.axis)).normalize(); this.e2.crossVectors(this.axis, this.e1);
    this.homeAt = t.kind === 'earth' ? (two ? -1.0 : -0.75) : t.kind === 's2' ? (two ? -0.05 : low ? -0.24 : -0.42) : two ? 1.12 : 0.36;
    this.homeFar = t.kind === 'earth' ? 1.012 : t.kind === 's2' ? this.far(t.r[0]) * (two ? 0.72 : 1.06) : this.far(t.r[0]); this.speed = t.kind === 'earth' ? 2.6 : t.kind === 's2' ? this.homeFar / 5 : 4.4;
    // Each flash spreads from where she was; close to the hole its light is bent all round it, so the ring closes round the hole. It reaches home when it is this wide:
    const H = this.spot(this.homeFar, this.homeAt); this.flashes = (t.kind === 's2' ? [] : t.kind === 'earth' ? t.flashes.filter((_, i) => i % 3 === 1) : t.flashes).map((f) => {
      const m = momentAt(t, f.s / SECONDS), from = this.spot(this.far(m.r), this.where(m.turn)); let lo = 0, hi = 3 * this.homeFar + 9; for (let i = 0; i < 40; i++) { const q = (lo + hi) / 2, c = this.middle(from, q); if (hypot(H[0] - c[0], H[1] - c[1]) > q) lo = q; else hi = q; }
      return { s: f.s, her: f.her, from, travel: lo, times: t.kind === 'hole' ? max(1, m.pace) : 1, home: momentAt(t, (f.s + lo / this.speed) / SECONDS).home };
    });
  }
  /** Her distance as it is drawn. */
  private far(r: number): number { const t = this.t; return t.kind === 'earth' ? r / 6371008.4 : t.kind === 's2' ? r / (2 * t.unit * 299_792_458) : press(drawnAt(r, t.d)); }
  /** The angle in the picture that belongs to a turning since home. */
  private where(turn: number): number { return this.t.kind === 's2' ? PI + this.slant + turn : this.homeAt + turn; }
  private spot(D: number, a: number): [number, number] { return [D * cos(a), D * sin(a)]; }
  private middle(from: [number, number], wide: number): [number, number] { if (this.t.kind !== 'hole') return from; const k = exp(-wide / max(1.2, 0.9 * hypot(from[0], from[1]))); return [from[0] * k, from[1] * k]; }

  /** The pushes change her speed at once. On the time line that would look like a crack, so it goes over half a second there. */
  shape(at: number): { h: number; color: string } {
    const t = this.t, m = { pace: [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((a, i) => a + (momentAt(t, at + (i * 0.12) / SECONDS).pace * (5 - abs(i))) / 25, 0) }; if (t.kind === 'hole') { const p = max(1, m.pace), a = smooth(1, 1.6, p), b = smooth(1.6, 9, p), q = (x: number, y: number, z: number): number => Math.round(x + (y - x) * a + (z - y) * b); return { h: 0.05 + 0.5 / p, color: `rgb(${q(168, 238, 196)} ${q(186, 186, 74)} ${q(222, 132, 44)})` }; }
    const most = t.kind === 's2' ? t.gain : max(abs(t.gain), 2e-10), g = (1 - m.pace) / abs(most); return { h: clamp(0.5 + 0.36 * g, 0.06, 0.95), color: g > 0 ? `rgb(${Math.round(236 - 58 * clamp(g))} ${Math.round(232 - 28 * clamp(g))} ${Math.round(226 + 26 * clamp(g))})` : `rgb(${Math.round(236 + 14 * clamp(-g))} ${Math.round(232 - 46 * clamp(-g))} ${Math.round(226 - 108 * clamp(-g))})` };
  }

  // ---- from the plane of her circle to the picture
  private readonly c = new THREE.Vector3(); private readonly hat = new THREE.Vector3(); private readonly n = new THREE.Vector3(); private r0 = 1; private k = 1;
  /** Where the point (x, z) of that plane is seen: its light is bent on the way to the camera. Scene units, the camera at 0. */
  private see(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const D = hypot(x, z); this.n.copy(this.e1).multiplyScalar(x / (D || 1)).addScaledVector(this.e2, z / (D || 1));
    if (this.t.kind !== 'hole') return out.copy(this.c).addScaledVector(this.n, D * this.k);
    const cp = clamp(this.n.dot(this.hat), -1, 1), psi = Math.acos(cp), a = seenAt(max(1.0001, D), psi, this.r0), far = this.c.length(); // hat: from the hole to the camera
    out.copy(this.n).addScaledVector(this.hat, -cp); const l = out.length() || 1; return out.multiplyScalar((sin(a) * far) / l).addScaledVector(this.hat, -cos(a) * far);
  }

  update(at: number, dt: number, f: Frame, v: ShowView): void {
    this.down += ((this.board.tight ? 1 : 0) - this.down) * (1 - exp(-dt * 5));
    if (this.shape0 !== `${upright()} ${sideways()}`) this.lay(); const t = this.t, m = momentAt(t, at), k = (this.k = v.k), eye0 = new THREE.Vector3(), px = f.pixel * f.dpr, width = v.renderer.domElement.width; this.still.scale.setScalar(1 / k); this.still.position.copy(this.group.position).multiplyScalar(-1 / k);
    this.c.copy(v.eye).multiplyScalar(-k); this.r0 = v.eye.length(); this.hat.copy(v.eye).normalize(); const tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(v.camera.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(v.camera.quaternion);
    if (this.hole?.group.visible) { this.hole.update({ rs: 1, feeding: t.kind === 'hole' ? this.disc : 0, seen: [], sky: v.sky, tilt: this.axis }, { pos: this.c, k, dist: exp(Math.round(log(this.r0) * 250) / 250) }, f); // in steps of 0.4%, less than half a pixel: each new distance costs the hole's tables, 4 ms
      this.gas!.draw(v.renderer, v.camera, this.c); }
    if (t.kind === 'earth') { this.weather.sun.copy(BACK).multiplyScalar(0.62).addScaledVector(RIGHT, -0.62).addScaledVector(UP, 0.3).normalize(); this.planet!.update(this.body, { pos: this.c, k: 1, dist: this.c.length() }, k, this.weather, 1, { ...f, time: 0 }, YAW + 1.15); hideUniform.value[0].set(this.c.x, this.c.y, this.c.z, k * 0.996); }
    const L0 = this.lines, dim = t.kind === 'hole' ? 1 - 0.65 * smooth(t.marks.back + 0.6 * (t.marks.end - t.marks.back), t.marks.back + 0.85 * (t.marks.end - t.marks.back), at) : 1; L0.begin(); // dim: when she is nearly home her last flashes leave the picture to the two clocks

    // Her circle, or the whole way of the star
    L0.start(this.white, 0.34, 1, f); for (let i = 0; i < LOOP; i++) { const q = i / (LOOP - 1); if (t.kind === 's2') { const w = momentAt(t, q), [x, z] = this.spot(this.far(w.r), this.where(w.turn)); L0.to(this.see(x, z, tmp), 1); } else { const [x, z] = this.spot(this.far(t.low), 2 * PI * q); L0.to(this.see(x, z, tmp), 1); } }
    // Where she has just been
    const here = this.spot(this.far(m.r), this.where(m.turn)), her = this.see(here[0], here[1], new THREE.Vector3()), long = t.kind === 's2' ? 5 : 2.6;
    L0.start(this.warm, m.part === 'home' ? 0.9 * smooth(2, 0, m.s - (SECONDS - SHOWN.end)) : 0.95, 1.5, f, true);
    for (let i = 0; i < TAIL; i++) { const s = m.s - (long * i) / (TAIL - 1), w = momentAt(t, max(0, s) / SECONDS), [x, z] = this.spot(this.far(w.r), this.where(w.turn)); L0.to(this.see(x, z, tmp), (1 - i / (TAIL - 1)) ** 1.6); }
    // Her flashes, rings of light that spread over the plane. The part that goes home is the bright one.
    let n = 0, lit = 0; const low = this.far(t.low), gone = max(1.03, min(2, 0.55 * low)), whole = max(1.5, min(4.2, 0.95 * low)); /* light that comes this close to the hole does not come home */ const home = this.spot(this.homeFar, this.homeAt), glow = new THREE.Color(0, 0, 0);
    for (let j = this.flashes.length - 1; j >= 0; j--) {
      const q = this.flashes[j], wide = (m.s - q.s) * this.speed; if (wide < 0) continue; const past = (wide - q.travel) / this.speed; if (past > 0 && past < 2.4) { const w = exp(-past / 0.45); lit = max(lit, w); glow.lerp(redder(q.times), w); }
      const end = 1 - smooth(q.travel, q.travel * 1.3 + 0.8, wide); if (end <= 0 || n >= RINGS) continue;
      n++; const mid = this.middle(q.from, wide), climbed = t.kind === 'hole' ? smooth(0, 3.4, wide) : 1; const way = atan2(home[1] - mid[1], home[0] - mid[0]);
      L0.start(redder(q.times ** climbed), (t.kind === 's2' ? 0.5 : 0.8) * dim * end * smooth(0, 0.25, wide), 1.25, f, true); for (let i = 0; i < RING; i++) { const a = way + PI + (2 * PI * i) / (RING - 1), x = mid[0] + wide * cos(a), z = mid[1] + wide * sin(a), D = hypot(x, z), lobe = 0.5 + 0.5 * cos(a - way); L0.to(this.see(x, z, tmp), (0.05 + 0.95 * lobe ** 5) * (t.kind === 'hole' ? smooth(gone, whole, D) * smooth(1, 0.86, D / this.r0) : 1)); } // what is as far out as the camera has no place in the picture
    }
    L0.end(width, f.height, f.dpr);

    // The two clocks, each with a small lamp where its owner is. When they are side by side in space they stand side by side on the screen too.
    const his = this.see(home[0], home[1], new THREE.Vector3()), P = this.lamps.geometry.attributes.position as THREE.BufferAttribute, L = this.lamps.geometry.attributes.aLamp as THREE.BufferAttribute, hc = new THREE.Color(HERS), bc = new THREE.Color(HIS), last = t.flashes.reduce((a, b) => (b.s <= m.s ? b.s : a), -9), blink = t.kind === 's2' ? 0 : exp(-(m.s - last) / 0.22);
    // From nearer than the usual place a clock and its name grow, as a thing would that stands there.
    const size = upright() ? 50 : sideways() ? 42 : 64, grown = (p: THREE.Vector3): number => (t.kind === 'hole' ? clamp((26 * k) / p.length(), 1, 3) : 1), gHer = grown(her), gHis = grown(his), need = (size * (gHer + gHis)) / 2 + 2, hidden = t.kind === 'earth' && this.behind(her); if (t.kind === 's2') hc.setRGB(0.72, 0.82, 1);
    P.setXYZ(0, her.x, her.y, her.z); L.setXYZW(0, hc.r, hc.g, hc.b, hidden ? 0 : t.kind === 's2' ? 50 : 30 + 30 * blink); P.setXYZ(1, his.x, his.y, his.z); L.setXYZW(1, bc.r, bc.g, bc.b, 30); P.setXYZ(2, this.c.x, this.c.y, this.c.z); L.setXYZW(2, 0.5, 0.26, 0.1, t.kind === 's2' ? 34 : 0); P.needsUpdate = L.needsUpdate = true; this.lamps.material.uniforms.uDpr.value = f.dpr;
    const near = (p: THREE.Vector3, dx: number, dy: number): THREE.Vector3 => { const d = p.length(); return new THREE.Vector3().copy(p).addScaledVector(right, dx * px * d).addScaledVector(up, dy * px * d); };
    const xOf = (p: THREE.Vector3): number => p.dot(right) / p.length() / px, yOf = (p: THREE.Vector3): number => p.dot(up) / p.length() / px; // CSS pixels from the middle of the window
    const away = t.kind === 'earth' ? his.clone().sub(this.c).normalize().multiplyScalar(size * 0.52 * px * his.length()) : new THREE.Vector3(), her0 = near(her, 0, t.kind === 's2' ? size * 0.72 : 0), his0 = his.clone().add(away);
    // Side by side hers stands above his. Coming back from below she goes round his clock on the left, never through it.
    const dx = xOf(her0) - xOf(his0), dy = yOf(her0) - yOf(his0), apart = hypot(dx, dy), w = smooth(1.5 * need, 0.25 * need, apart), ux = dx / (apart || 1), uy = dy / (apart || 1), qx = ux * (1 - w) - 2.4 * w * (1 - w) * max(0, -uy), qy = uy * (1 - w) + w, long2 = max(apart, need) / (hypot(qx, qy) || 1);
    const hersAt = near(her0, (qx * long2 - dx) / 2, (qy * long2 - dy) / 2), hisAt = near(his0, (dx - qx * long2) / 2, (dy - qy * long2) / 2);
    // With the panel open on an upright phone only a strip of the picture is left, and it lies behind the words: no clocks and names there. While a hand is on a dial, the panel steps aside and they are back.
    const seen = this.board.tight && !document.querySelector('.ul.is-dialing') ? 0 : 1;
    this.faces[0].put(hersAt, size * gHer, px, m.handHer, this.sweep(m.handHer, at, true), blink * 0.8, hc, hidden ? 0 : seen, f.dpr, v.camera); this.faces[1].put(hisAt, size * gHis, px, m.handHome, this.sweep(m.handHome, at, false), lit, glow, seen, f.dpr, v.camera);
    // Names: hers above her clock, his below his. A name that would lie on something else goes away until there is room again, and none leaves the window.
    const name = (tag: Tag, text: string, p: THREE.Vector3, x: number, y: number, o: number, g = 1): void => { tag.put(text, near(p, min(x * g, innerWidth / 2 - 20 - text.length * 7.4 * g - xOf(p)), y * g), eye0, px, o * seen); if (g !== 1) tag.sprite.scale.multiplyScalar(g); }, free = (x: number, y: number, wide: number, high: number): number => smooth(1, 1.3, max(abs(x) / wide, abs(y) / high));
    const dead = t.torn >= 1, wide = -size * 0.4, high = size * 0.4 + 11, old = ages(t), X = xOf(hersAt), Y = yOf(hersAt), hx = X - xOf(hisAt), hy = Y - yOf(hisAt);
    name(this.tags[0], t.kind === 'earth' ? 'Satellite' : t.kind === 's2' ? 'The star S2' : dead ? 'Her clock' : old ? `She is ${ageOf(m.her)}` : 'She', hersAt, wide, high, hidden ? 0 : min(free(hx / gHer, hy / gHer + 2 * high, 74, 17), free(hx / gHer + 20, hy / gHer + high, size * 0.42 + 36, size * 0.42 + 8)), gHer);
    name(this.tags[1], t.kind === 's2' ? 'On Earth, far away' : t.kind === 'earth' ? 'On the ground' : old && ageOf(m.home) <= OLDEST ? `He is ${ageOf(m.home)}` : 'Home', hisAt, t.kind === 's2' && upright() ? -66 : wide, -high, free(hx / gHis - 20, hy / gHis + high, size * 0.42 + 36, size * 0.42 + 8), gHis);
    const down = upright() ? -30 : -14; if (t.kind === 's2') name(this.tags[2], 'Sagittarius A*', this.c, 12, down, 0.8 * free(X - xOf(this.c) - 66, Y - yOf(this.c) - down, size * 0.42 + 54, size * 0.42 + 8)); else this.tags[2].put('', eye0, eye0, px, 0);

    // What the clocks show
    const q = tenth(at), r = momentAt(t, q), all = t.kind === 's2' ? t.total.home : max(t.home[t.home.length - 1], 1e-30), done = this.flashes.filter((x) => x.s + x.travel / this.speed <= r.s), sent = this.flashes.filter((x) => x.s <= r.s), show = t.rate > 1.02 && t.kind === 'hole';
    this.board.update(t.kind === 'earth' ? ['Satellite', 'On the ground'] : t.kind === 's2' ? ['Clock on S2', 'Clock on Earth'] : ['Her clock', 'Clock at home'], readings(t, r), [r.her / all, r.home / all], show ? [sent.map((x) => x.her / all), done.map((x) => x.home / all)] : [[], []]);
  }
  /** How far a hand goes in one picture, radians. */
  private sweep(now: number, at: number, hers: boolean): number { const b = momentAt(this.t, max(0, at - 1 / 60 / SECONDS)); return abs(now - (hers ? b.handHer : b.handHome)); }
  /** Behind Earth, seen from the camera at 0? */
  private behind(p: THREE.Vector3): boolean { const far = p.length(), along = this.c.dot(p) / far; return along > 0 && along < far && this.c.lengthSq() - along * along < (this.k * 0.99) ** 2; }

  words(at: number): ReturnType<ShowRun['words']> {
    const q = tenth(at); if (this.kept?.at === q) return this.kept.say; const t = this.t, m = momentAt(t, q), say = { clock: aheadWords(t, m), now: nowWords(t, m, q), ...basisOf(t), facts: factsAt(t, m) }; this.kept = { at: q, say }; return say;
  }
  /** What happened lately. A wide circle and the satellite need the room, so then only the last two. */
  events(at: number): { when: string; text: string }[] { return sideways() ? [] : this.told.filter((e) => e.at <= at + 1e-6).slice(upright() ? -1 : this.t.kind === 's2' || (this.t.kind === 'hole' && this.far(this.t.low) < 4) ? -4 : -2).map(({ when, text }) => ({ when, text })); }
  /** The open panel on an upright phone pushes the picture up behind the words. It is brought down again, so that it stands free while a hand is on a dial. */
  camera(at: number): ReturnType<ShowRun['camera']> {
    const c = this.view(at), q = this.down * 0.17 * c.dist; return { ...c, target: [c.target![0] + UP.x * q, c.target![1] + UP.y * q, c.target![2] + UP.z * q] };
  }
  private view(at: number): ReturnType<ShowRun['camera']> {
    const t = this.t, two = upright(), low = sideways(), k = t.marks, close = smooth(0, k.circle, at) * (1 - smooth(k.back, k.end, at));
    if (t.kind === 'earth') { const D = max(2.2, this.far(t.low)); return { dist: (two ? 5.6 : low ? 4.1 : 3.85) * D ** 0.93, min: 1.6, max: 90, yaw: YAW, pitch: PITCH, target: this.off(low ? -0.42 * D : two ? 0 : -0.2 * D, two ? 0.3 * D : low ? -0.12 * D : 0) }; }
    if (t.kind === 's2') { const a = this.far(t.r[0]), c = new THREE.Vector3().addScaledVector(this.e1, cos(this.slant) * a * 0.44).addScaledVector(this.e2, sin(this.slant) * a * 0.44); return { dist: a * (two ? 3.1 : 2.05), min: 40, max: a * 9, yaw: YAW, pitch: PITCH, target: this.off(low ? -0.34 * a : 0, two ? 0.26 * a : low ? 0 : 0.07 * a, c) }; }
    return { dist: (two ? 34 : low ? 31 : 32) * max(1, this.far(t.low) / (two ? 5.7 : low ? 6.4 : 5.5)) - (two ? 1 : 3) * close, min: 5, max: 120, yaw: YAW, pitch: PITCH, target: this.off(two ? 0.2 : low ? -4.2 - 6 * smooth(6, 10.4, this.far(t.low)) : 1.5, two ? 5.2 : 0.9) };
  }
  /** What the camera looks at: so far to the right and above, as seen on the screen. */
  private off(x: number, y: number, c = new THREE.Vector3()): [number, number, number] { c.addScaledVector(RIGHT, x).addScaledVector(UP, y); return [c.x, c.y, c.z]; }
  sky(): number { return this.t.kind === 'earth' ? 0.55 : 1; }
  dispose(): void { this.board.dispose(); for (const x of this.faces) x.dispose(); this.gas?.dispose(); this.hole?.dispose(); this.planet?.dispose(); this.lines.dispose(); for (const t of this.tags) t.dispose(); this.lamps.geometry.dispose(); this.lamps.material.dispose(); this.group.removeFromParent(); }
}

export const clocks: Show = {
  id: 'clocks', title: 'Two clocks and a black hole', line: 'One twin circles a black hole, the other stays at home. When she comes back, he is older than she is.',
  needs: [
    { id: 'near', label: 'How far out she circles, 1 is the closest', kind: 'range', min: 1, max: 12, value: 1, unit: '', log: true },
    { id: 'mass', label: 'Mass of the hole', kind: 'range', min: 3, max: 1e10, value: SGR, unit: 'Suns', log: true, presets: [{ label: '10 Suns', value: 10 }, { label: 'Sagittarius A*', value: SGR }, { label: 'M87*', value: M87 }] },
    { id: 'spin', label: 'How fast the hole spins, 100% is the limit', kind: 'choice', value: 'most', options: [{ value: 'none', label: 'Not at all' }, { value: 'half', label: '50%' }, { value: 'ninety', label: '90%' }, { value: 'most', label: '99.8%' }, { value: 'film', label: 'As in the film' }] },
    { id: 'stay', label: 'How long she stays, by her own clock', kind: 'choice', value: 'four', options: [{ value: 'hour', label: '1 hour' }, { value: 'day', label: '1 day' }, { value: 'month', label: '1 month' }, { value: 'year', label: '1 year' }, { value: 'four', label: '4 years' }, { value: 'ten', label: '10 years' }] },
  ],
  more: [{ id: 'case', label: 'A measured case', kind: 'choice', value: 'trip', options: [{ value: 'trip', label: 'A trip to a black hole' }, { value: 'earth', label: 'A satellite round Earth' }, { value: 's2', label: 'The star S2' }] }],
  presets: [
    { id: 'four', label: 'Four years', set: { case: 'trip', near: 1, mass: SGR, spin: 'most', stay: 'four' } },
    { id: 'film', label: 'The film: 1 hour is 7 years', set: { case: 'trip', near: 1, mass: 1e8, spin: 'film', stay: 'hour' } },
    { id: 'gps', label: 'GPS satellites', set: { case: 'earth', near: 3.919, mass: SGR, spin: 'none', stay: 'day' } },
    { id: 's2', label: 'The star S2', set: { case: 's2', near: 1, mass: SGR, spin: 'none', stay: 'year' } },
    { id: 'm87', label: 'M87*', set: { case: 'trip', near: 1, mass: M87, spin: 'ninety', stay: 'four' } },
  ],
  open: async (p, big) => new ClocksRun(p, big),
};
