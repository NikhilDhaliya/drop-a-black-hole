// Where water can stay liquid on a world like Earth. Kopparapu and others 2014 (arXiv 1404.5292), table 1 for one Earth mass and equation 4, checked against the paper.
// Too close: the seas boil away and the air holds the heat (runaway greenhouse). Too far: even the thickest air of carbon dioxide cannot keep the ice away.
// The formula was made for stars of 2,600 to 7,200 K; outside of that it is used with the nearest of the two and called rough.
export interface Zone { inner: number; outer: number; hot: number; cold: number; rough: boolean } // AU. hot, cold: where Venus and Mars seem to have had water long ago

const EDGES = {
  venus: [1.776, 2.136e-4, 2.533e-8, -1.332e-11, -3.097e-15],
  boils: [1.107, 1.332e-4, 1.58e-8, -8.308e-12, -1.931e-15],
  freezes: [0.356, 6.171e-5, 1.698e-9, -3.198e-12, -5.575e-16],
  mars: [0.32, 5.547e-5, 1.526e-9, -2.874e-12, -5.011e-16],
};
/** Sunlight at an edge, times what Earth gets today. A cool star's red light warms more, so less of it is enough. */
export const lightAt = (edge: keyof typeof EDGES, T: number): number => { const t = Math.min(7200, Math.max(2600, T)) - 5780, [s, a, b, c, d] = EDGES[edge]; return s + t * (a + t * (b + t * (c + t * d))); };
/** L: the star's light, times the Sun's today. T: its surface, kelvin. */
export function zoneOf(L: number, T: number): Zone | null {
  if (!(L > 0) || !(T > 0)) return null; const at = (e: keyof typeof EDGES): number => Math.sqrt(L / lightAt(e, T));
  return { inner: at('boils'), outer: at('freezes'), hot: at('venus'), cold: at('mars'), rough: T < 2600 || T > 7200 };
}
