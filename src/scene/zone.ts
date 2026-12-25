// The ring round a star where water can stay liquid: a soft light on the planets' plane, warm where seas would boil, blue where they would freeze.
import * as THREE from 'three';
import type { Zone } from '../physics/life';

const V = `varying vec2 vP; uniform float uWide; void main(){ vP = position.xy * uWide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0., 1.); }`;
const F = `precision highp float; varying vec2 vP; uniform float uShow; uniform vec4 uEdge; // hot, inner, outer, cold, against the outer edge
void main(){ float r = length(vP), w = max(fwidth(r), 1e-6);
  float in_ = smoothstep(uEdge.y - w, uEdge.y + w, r) * (1. - smoothstep(uEdge.z - w, uEdge.z + w, r));
  float warm = smoothstep(uEdge.x * .72, uEdge.y, r) * (1. - step(uEdge.y, r)), cool = step(uEdge.z, r) * (1. - smoothstep(uEdge.z, uEdge.w * 1.22, r));
  float line = (1. - smoothstep(.4, 1.6, abs(r - uEdge.y) / w)) + (1. - smoothstep(.4, 1.6, abs(r - uEdge.z) / w));
  float mid = (r - uEdge.y) / max(uEdge.z - uEdge.y, 1e-4); vec3 col = mix(vec3(.34, .66, .36), vec3(.16, .52, .56), smoothstep(0., 1., mid));
  vec3 c = col * in_ * (.036 + .03 * pow(abs(2. * mid - 1.), 4.)) + vec3(.62, .2, .07) * warm * warm * .03 + vec3(.1, .24, .6) * cool * cool * .032 + vec3(.5, .85, .7) * line * .11;
  gl_FragColor = vec4(c * uShow, 0.); }`;

export class ZoneView {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private show = 0; private last: Zone | null = null;
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uWide: { value: 1.35 }, uShow: { value: 0 }, uEdge: { value: new THREE.Vector4() } } }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }
  /** at: the star, in scene units. up: the axis its planets go round, in the scene's directions. */
  update(z: Zone | null, at: THREE.Vector3, up: THREE.Vector3, k: number, dt: number): void {
    this.show += ((z ? 1 : 0) - this.show) * (1 - Math.exp(-dt * 5)); if (z) this.last = z; const q = this.last; this.mesh.visible = this.show > 0.004 && !!q; if (!q || !this.mesh.visible) return;
    this.mesh.position.copy(at); this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up); this.mesh.scale.setScalar(q.outer * k * 1.35);
    const u = this.mesh.material.uniforms; u.uShow.value = this.show; (u.uEdge.value as THREE.Vector4).set(q.hot / q.outer, q.inner / q.outer, 1, q.cold / q.outer);
  }
}
