// What a show is (docs/shows.md). A show draws in its own units around its own origin; the host turns, moves and scales it, runs its
// time, draws the sky behind it, and puts its words, dials and timeline on the screen.
import type * as THREE from 'three';
import type { Need, Params } from '../physics/experiments.ts';
import type { Fact, Frame } from '../types.ts';

/** How sure science is of what is on the screen at this moment. */
export type Sure = 'measured' | 'traced' /* worked out backwards from what is seen today */ | 'predicted' | 'unknown';

export interface Show {
  id: string;
  title: string; // "Fall into a black hole"
  line: string; // one plain sentence for the menu
  /** At most four dials. They change the physics while it runs. */
  needs: Need[];
  /** Settings without a dial on the screen: links and agents know them too. */
  more?: Need[];
  /** Real cases: a name and the dials that belong to it. */
  presets?: { id: string; label: string; set: Params }[];
  open(p: Params, big: boolean): Promise<ShowRun>;
}

export interface ShowStage { at: number; label: string; when?: string }

/** Where the camera is, in the show's units. */
export interface ShowView {
  camera: THREE.PerspectiveCamera;
  eye: THREE.Vector3;
  dist: number; // from the point it turns round
  k: number; // scene units per show unit; the host has already set group.scale and group.position by it
  yaw: number;
  pitch: number;
  sky: THREE.CubeTexture; // the stars as seen from here, for bending their light
  held: boolean; // the visitor is turning the view
  renderer: THREE.WebGLRenderer; // for work on the graphics card before the picture is drawn
}

export interface ShowRun {
  /** Everything it draws. Lines and glows: transparent, no depth writing, light adds up. Solid things may use depth among themselves. */
  readonly group: THREE.Object3D;
  /** Another title than the menu has, when the dials make it something else. */
  title?: string;
  /** How long it plays at its own pace, seconds. The show decides how `at`, 0 to 1, maps to its time. */
  seconds: number;
  stages: ShowStage[]; // named parts of the timeline, first at 0
  /** The shape of the timeline: half height 0 to 1 and a colour, for example how strong the wave is. */
  shape(at: number): { h: number; color: string };
  /** Draw the moment `at`. Called every frame; must give the same picture for the same `at`, forwards, backwards or after a jump. */
  update(at: number, dt: number, f: Frame, v: ShowView): void;
  words(at: number): { clock: string; now: string; sure: Sure; /** other words than the usual ones for how sure it is */ basis?: string; facts: Fact[] };
  /** What happened up to `at`, oldest first; only the last few are shown. */
  events(at: number): { when: string; text: string }[];
  /** A dial was moved. The show goes on from the same `at`. Slow work must not stop the picture. */
  set(p: Params): void | Promise<void>;
  /** Where the camera likes to be at this moment (a `yaw` that is given all the time is followed). The visitor's own zooming and turning wins until the next `cut`. */
  camera(at: number): { dist: number; min: number; max: number; pitch?: number; yaw?: number; target?: [number, number, number] };
  /** How much faster than usual the time on the ribbon runs here: more than 1 where little changes. */
  hurry?(at: number): number;
  sky(at: number): number; // 0 to 1, how bright the stars behind it are
  bloom?: number; // strength of the glow, default 0.42
  /** A real sound, if there is one. */
  hear?: { label: string; note: string; sound(): { data: Float32Array; rate: number } };
  /** Is everything worked out that a film of it needs? Without this it always is. */
  whole?(): boolean;
  dispose(): void;
}

/** Does a film of the event lead the picture just now (src/ui/cinema.ts marks the page)? For the few things that are drawn for the words of a film only. */
export const filmed = (): boolean => typeof document !== 'undefined' && !!document.querySelector('.ul.is-film');
