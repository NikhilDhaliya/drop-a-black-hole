import * as THREE from 'three';
import type { Debris, Frame } from '../types';

/** Spheres that hide what is behind them: the points of a line are tested against them one by one, so no depth buffer is needed. */
const HIDE = /* glsl */ `
uniform vec4 uHide[4];
float seen(vec3 p){ float l = length(p); vec3 d = p / l; float s = 1.; for (int i = 0; i < 4; i++) { vec4 h = uHide[i]; if (h.w <= 0.) continue; float along = dot(h.xyz, d); if (along <= 0.) continue;
  float off2 = dot(h.xyz, h.xyz) - along * along; float r2 = h.w * h.w; if (off2 < r2 && l > along - sqrt(r2 - off2) * .0) s = 0.; } return s; }`;

export const hideUniform = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };

/** One soft line, brightest at the body. Points are written relative to the camera every frame. */
export class Trail {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly data: Float32Array; // x, y, z, strength
  private readonly buf: THREE.InstancedInterleavedBuffer;

  constructor(readonly points: number, color: string) {
    this.data = new Float32Array(points * 4);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, 4, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
    const second = new THREE.InstancedInterleavedBuffer(this.data.subarray(4), 4, 1);
    second.setUsage(THREE.DynamicDrawUsage);
    this.other = second;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aA', new THREE.InterleavedBufferAttribute(this.buf, 4, 0));
    g.setAttribute('aB', new THREE.InterleavedBufferAttribute(second, 4, 0));
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(color) }, uSize: { value: new THREE.Vector2(1, 1) }, uWide: { value: 1.1 }, uOpacity: { value: 1 }, uHide: hideUniform },
      vertexShader: /* glsl */ `attribute vec4 aA, aB; uniform vec2 uSize; uniform float uWide; varying float vS, vE; varying vec3 vP;
        void main(){ vec4 a = viewMatrix * vec4(aA.xyz, 1.), b = viewMatrix * vec4(aB.xyz, 1.); float near = -1e-3;
          if (a.z > near && b.z > near) { gl_Position = vec4(0., 0., 2., 1.); return; }
          if (a.z > near) a.xyz = mix(b.xyz, a.xyz, (b.z - near) / (b.z - a.z)); else if (b.z > near) b.xyz = mix(a.xyz, b.xyz, (a.z - near) / (a.z - b.z));
          vec4 ca = projectionMatrix * a, cb = projectionMatrix * b; vec2 pa = ca.xy / ca.w * uSize, pb = cb.xy / cb.w * uSize; vec2 t = pb - pa; float l = length(t); t = l > 1e-4 ? t / l : vec2(1., 0.);
          float w = uWide + 1.; vec4 c = mix(ca, cb, position.x); vec2 o = vec2(-t.y, t.x) * position.y * w; c.xy += o / uSize * c.w; c.z = min(c.z, c.w * .9999);
          vS = mix(aA.w, aB.w, position.x); vE = position.y * w; vP = mix(aA.xyz, aB.xyz, position.x); gl_Position = c; }`,
      fragmentShader: /* glsl */ `${HIDE} uniform vec3 uColor; uniform float uOpacity, uWide; varying float vS, vE; varying vec3 vP;
        void main(){ float a = smoothstep(uWide + 1., uWide - .6, abs(vE)) * vS * uOpacity * seen(vP); if (a < .002) discard; gl_FragColor = vec4(uColor * a, 1.); }`,
    }));
    this.mesh.frustumCulled = false;
  }
  private readonly other: THREE.InstancedInterleavedBuffer;

  show(count: number, opacity: number, f: Frame, width: number, wide = 1): void {
    this.mesh.visible = count > 1 && opacity > 0.003;
    if (!this.mesh.visible) return;
    this.mesh.geometry.instanceCount = count - 1;
    this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, count * 4); this.buf.needsUpdate = true;
    this.other.clearUpdateRanges(); this.other.addUpdateRange(0, (count - 1) * 4); this.other.needsUpdate = true;
    const u = this.mesh.material.uniforms;
    u.uOpacity.value = opacity; u.uSize.value.set(width / 2, f.height / 2); u.uWide.value = wide * 0.5 * f.dpr;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Broken worlds: loose rock and gas, glowing by its heat. */
export class DebrisView {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly pos: Float32Array;
  private readonly heat: Float32Array;
  private readonly col: Float32Array;

  constructor(readonly max: number) {
    this.pos = new Float32Array(max * 3); this.heat = new Float32Array(max); this.col = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry();
    for (const [n, a, s] of [['position', this.pos, 3], ['aHeat', this.heat, 1], ['aCol', this.col, 3]] as const) g.setAttribute(n, new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uDpr: { value: 1 }, uNear: { value: 1 }, uShow: { value: 1 }, uHide: hideUniform },
      vertexShader: /* glsl */ `attribute float aHeat; attribute vec3 aCol; uniform float uDpr, uNear; varying float vH; varying vec3 vC, vP;
        void main(){ vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_Position.z = min(gl_Position.z, gl_Position.w * .9999); float n = uNear / max(-m.z, 1e-6);
          gl_PointSize = clamp(2.2 * n, 1.3, 7.) * uDpr; vH = aHeat; vC = aCol; vP = position; }`,
      fragmentShader: /* glsl */ `${HIDE} uniform float uShow; varying float vH; varying vec3 vC, vP;
        void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 3.6) * seen(vP) * uShow; if (a < .01) discard; float h = clamp(vH, 0., 1.);
          vec3 hot = mix(vec3(1.6, .28, .05), vec3(2.6, 1.7, .95), h); gl_FragColor = vec4(mix(vC * .42, hot, smoothstep(.02, .5, h)) * a * .8, 1.); }`,
    }));
    this.points.frustumCulled = false;
  }

  update(d: Debris, put: (x: number, y: number, z: number, out: Float32Array, at: number) => void, f: Frame, show = 1): void {
    const n = show > 0.01 ? Math.min(d.n, this.max) : 0; this.points.material.uniforms.uShow.value = show;
    this.points.visible = n > 0;
    if (!n) return;
    for (let i = 0; i < n; i++) put(d.pos[i * 3], d.pos[i * 3 + 1], d.pos[i * 3 + 2], this.pos, i * 3);
    this.heat.set(d.heat.subarray(0, n)); this.col.set(d.color.subarray(0, n * 3));
    const g = this.points.geometry; g.setDrawRange(0, n);
    for (const k of ['position', 'aHeat', 'aCol']) { const a = g.getAttribute(k) as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    this.points.material.uniforms.uDpr.value = f.dpr;
  }
}
