// A few words in the picture of a show, always the same size on the screen.
import * as THREE from 'three';

/** A few words that stay the same size on the screen, at a place in the picture. */
export class Tag {
  readonly sprite: THREE.Sprite; private text = ''; private w = 1; private readonly h = 20; private readonly canvas = document.createElement('canvas');
  constructor(private readonly color: string, private readonly under = false) { const t = new THREE.CanvasTexture(this.canvas); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); this.sprite.center.set(0, 0.5); this.sprite.renderOrder = 9; this.sprite.visible = false; }
  put(text: string, at: THREE.Vector3, eye: THREE.Vector3, perPx: number, opacity: number): void {
    this.sprite.visible = opacity > 0.02 && !!text; if (!this.sprite.visible) return;
    if (text !== this.text) { this.text = text; const c = this.canvas, g = c.getContext('2d')!, font = "500 26px DINish, sans-serif"; g.font = font; this.w = Math.ceil(g.measureText(text).width / 2) + 14; c.width = this.w * 2; c.height = this.h * 2; g.font = font; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(0, 0, 0, 0.82)'; g.shadowColor = '#000'; g.shadowBlur = 8; g.strokeText(text, 14, this.h + 1); g.shadowBlur = 0; g.fillStyle = this.color; g.fillText(text, 14, this.h + 1); const m = this.sprite.material; m.map!.dispose(); m.map!.needsUpdate = true; if (this.under) this.sprite.center.set(0.5, 1.22); }
    const s = eye.distanceTo(at) * perPx; this.sprite.position.copy(at); this.sprite.scale.set(this.w * s, this.h * s, 1); this.sprite.material.opacity = opacity;
  }
  dispose(): void { this.sprite.material.map?.dispose(); this.sprite.material.dispose(); }
}
