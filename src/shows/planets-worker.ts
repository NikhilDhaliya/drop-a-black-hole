// Works out how one system of planets comes together, beside the page. The first part is sent after about a second, the whole after one to eight.
import { makePlanets, type PlanetOptions, type PlanetRun } from '../physics/planets';
export type Ask = { id: number; opts: PlanetOptions };
export type Answer = { id: number; run: PlanetRun } | { id: number; why: string };
const me = self as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(m: Answer): void };
me.onmessage = (e): void => {
  const { id, opts } = e.data;
  try { me.postMessage({ id, run: makePlanets(opts, (run) => me.postMessage({ id, run })) }); } catch (x) { me.postMessage({ id, why: String(x) }); }
};
