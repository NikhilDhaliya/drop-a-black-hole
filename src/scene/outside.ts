// The way out: from one star to the whole Milky Way. Up to about 150 light years the sky is the one we know; from there it goes
// over into the galaxy around it, and everything we can visit has a mark where it really stands.
import * as THREE from 'three';
import type { Frame, V3 } from '../types';
import { galaxyAxes, GalaxyView, onArm, sunFromCentre } from './galaxy';

export const LY = 63241.077; // AU in one light year
/** The farthest the camera goes, light years. */
export const FARTHEST = 300_000;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const over = (a: number, b: number, ly: number): number => smooth(Math.log(a), Math.log(b), Math.log(Math.max(ly, 1e-12)));

/** Something with a name out there. `at`: light years from the centre of the galaxy, scene axes. */
export interface Mark { id: string; name: string; at: THREE.Vector3; arm?: boolean }
const ARM_NAMES: [id: string, name: string, along: number][] = [['norma', 'Outer Arm', 0.714], ['scutum', 'Scutum-Centaurus Arm', 0.356], ['sagittarius', 'Sagittarius Arm', 0.28], ['perseus', 'Perseus Arm', 0.707]];

export class Outside {
  /** Where the place we are at stands, light years from the centre, scene axes. */
  home = sunFromCentre();
  marks: Mark[] = [];
  private galaxy: GalaxyView | null = null;
  private readonly arms: Mark[] = ARM_NAMES.map(([id, name, along]) => ({ id: `arm-${id}`, name, at: onArm(id, along), arm: true }));
  private readonly names = new Map<string, HTMLSpanElement>();
  private readonly v = new THREE.Vector3();
  private readonly scene: THREE.Scene; private readonly box: HTMLElement; private readonly big: boolean;
  constructor(scene: THREE.Scene, box: HTMLElement, big: boolean) { this.scene = scene; this.box = box; this.big = big; }

  /** 0: the sky as we know it. 1: the galaxy from outside. */
  part(dist: number): number { return over(150, 2500, dist / LY); }
  /** Far out the middle of the picture goes from the star to the centre of the galaxy. AU, the axes of the bodies. */
  shift(focus: V3, dist: number): V3 {
    const w = over(4000, 70_000, dist / LY); if (w <= 0) return [0, 0, 0];
    return [-(this.home.x * LY + focus[0]) * w, (this.home.z * LY - focus[1]) * w, -(this.home.y * LY + focus[2]) * w];
  }
  /** The camera's turn and height for the best look at the whole disc: `up` radians above it, its long side level in the picture. */
  best(up: number): { yaw: number; pitch: number } {
    const n = galaxyAxes().z, side = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(), back = n.clone().multiplyScalar(Math.sin(up)).addScaledVector(side, -Math.cos(up));
    return { yaw: Math.atan2(back.x, back.z), pitch: Math.asin(back.y) };
  }
  /** Draws the map of the galaxy a little at a time while nobody needs it yet. */
  warm(f: Frame): void { this.need().update(this.home.clone().negate(), 1e-3, 0.004, f); }
  again(): void { this.galaxy?.again(); }
  private need(): GalaxyView { if (!this.galaxy) { this.galaxy = new GalaxyView(this.big); this.scene.add(this.galaxy.group); } return this.galaxy; }

  /** `cam`: where the camera is, AU from the place's own middle. Gives back which marks can be pressed. */
  draw(cam: V3, dist: number, f: Frame, camera: THREE.PerspectiveCamera, width: number, height: number, used: { x: number; y: number }[], quiet = false): { id: string; x: number; y: number; r: number }[] {
    const ly = dist / LY, k = 1 / ly, part = this.part(dist);
    const eye = new THREE.Vector3(cam[0], cam[2], -cam[1]).divideScalar(LY).add(this.home); // light years from the centre
    if (part > 0 || this.galaxy) {
      // The eye gets used to the light: close over the disc and the bulge it lets less of it in, so that nothing burns out.
      const g = this.need(); g.eye.x = 1 - 0.62 * over(700, 6000, ly) + 0.3 * over(25_000, 90_000, ly);
      g.update(eye.clone().multiplyScalar(-k), k, part, f);
    }
    const hits: { id: string; x: number; y: number; r: number }[] = [], front = camera.getWorldDirection(new THREE.Vector3());
    if (quiet) { this.hide(); return []; }
    for (const m of [...this.marks, ...this.arms]) {
      let el = this.names.get(m.id); const way = m.at.distanceTo(this.home);
      const seen = m.arm ? over(22_000, 60_000, ly) * (1 - over(190_000, 280_000, ly)) : over(way * 0.12, way * 0.35, ly) * (1 - over(way * 14, way * 24, ly));
      if (seen < 0.02 && !el) continue;
      if (!el) { el = document.createElement('span'); el.className = m.arm ? 'arm' : 'spot'; el.textContent = m.name; this.box.append(el); this.names.set(m.id, el); }
      this.v.copy(m.at).sub(eye).multiplyScalar(k); let show = seen >= 0.02 && this.v.dot(front) > 0; this.v.project(camera);
      const x = (this.v.x * 0.5 + 0.5) * width, y = (0.5 - this.v.y * 0.5) * height, lx = m.arm ? x - (el.offsetWidth || 80) / 2 : x + 11, ly2 = y - 6;
      show = show && x > 0 && x < width - 20 && y > 70 && y < height - 90 && !(this.big && lx < 150 && y > 150) && !used.some((u) => Math.abs(u.x - lx) < 110 && Math.abs(u.y - ly2) < 17);
      if (show) { used.push({ x: lx, y: ly2 }); if (!m.arm) hits.push({ id: `place:${m.id}`, x, y, r: 9 }); }
      el.style.opacity = show ? String(Math.round(seen * 100) / 100) : '0'; if (show) el.style.transform = `translate(${lx.toFixed(1)}px, ${ly2.toFixed(1)}px)`;
    }
    return hits;
  }
  /** Another picture is on the screen now. */
  hide(): void { for (const el of this.names.values()) el.style.opacity = '0'; }
  /** The marks changed: names that are gone go away. */
  settle(home: THREE.Vector3, marks: Mark[]): void { this.home = home; this.marks = marks; for (const [id, el] of this.names) if (!id.startsWith('arm-')) { el.remove(); this.names.delete(id); } }
}
