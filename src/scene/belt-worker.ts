// Makes the asteroids, a part at a time, beside the page. Sorted by how near the Sun they come: the graphics chip works on neighbours together, and those near the Sun need finer steps.
import { byLot } from '../physics/belt.ts';
onmessage = (e: MessageEvent<{ part: number; n: number }>): void => {
  const { part, n } = e.data, d = byLot(part, n), near = new Float32Array(n), order = new Uint32Array(n), out = new Uint16Array(d.length);
  for (let i = 0; i < n; i++) { near[i] = Math.exp(4.60517 * (d[6 * i] / 65535)) * (1 - d[6 * i + 1] / 65535); order[i] = i; } order.sort((a, b) => near[a] - near[b]);
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) out[6 * i + k] = d[6 * order[i] + k];
  (self as unknown as Worker).postMessage({ part, data: out }, [out.buffer]);
};
