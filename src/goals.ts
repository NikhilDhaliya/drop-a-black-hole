// Things to try to bring about. The page only sets the start and looks; whether it worked is decided by gravity, like everything else.
// Checked in the page: a year of 100 days needs 0.42 AU, or a Sun that suddenly weighs 2.9 times as much (Earth keeps its speed: a = 1 / (2 - 1/M), year = sqrt(a^3 / M)); the Sun at 12.27 billion years shines 53 times as bright; Gaia BH21 is
// the nearest confirmed black hole, 650 light years away and ten Suns heavy (Gaia, December 2026; src/physics/places.ts); Jupiter's path holds more than ten thousand known Trojans; worlds without a star:
// candidates in the Orion Nebula (Pearson and McCaughrean 2023), many of them doubted (Luhman 2024, arXiv 2410.10406).
import type { Lab } from './main';
import { zoneOf } from './physics/life';
import { far, fromTo, orbitOf, plain, span } from './physics/facts';

export interface Seen { say: string; ok: boolean; lost?: string }
/** The rules, each in a sentence: what is asked, when it is won, what is allowed, when it is lost. And one way that works (tests/check-app.mjs goes it). */
export interface Rules { text: string; win: string; may: string; over: string; hint: string }
export interface Goal extends Rules { id: string; title: string; learned: string; hold: number; hand?: true; // hand: it counts while a body is still in the visitor's hand
  start(lab: Lab): void; see(lab: Lab): Seen }
const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const home = (lab: Lab): void => { lab.zone(false); lab.go('solar'); lab.reset(); };
const orbit = (lab: Lab, id: string): ReturnType<typeof orbitOf> => orbitOf(lab.sim.world, id);
const gone = (lab: Lab, id: string): string | undefined => (lab.sim.world.body(id) ? undefined : `${lab.sim.world.known.get(id)?.name ?? 'A planet'} is gone.`);
const days = (years: number): string => (years < 3 ? `${plain(years * 365.25, 3)} days` : span(years));

export const GOALS: Goal[] = [
  { id: 'year', title: 'Give Earth a year of 100 days', hold: 0.15,
    text: 'Earth needs 365 days for one trip round the Sun. Make it 100.',
    win: 'Earth’s year is between 97 and 103 days, and stays so for 55 days.',
    may: 'Change anything you like: Earth, the Sun, gravity. There is more than one way.',
    over: 'Earth is destroyed.',
    hint: 'Choose Earth in the list and set its Distance to 0.42 AU.',
    learned: 'A planet closer in is pulled harder and has less far to go: at 0.42 AU a year lasts 100 days. A Sun that suddenly weighs 2.9 times as much does it too: Earth falls towards it and swings out again, once in 100 days.',
    start: (lab) => { home(lab); lab.selectAll(); lab.stage.want = 4.2; },
    see: (lab) => { const lost = gone(lab, 'earth'), o = lost ? null : orbit(lab, 'earth'); if (lost) return { say: lost, ok: false, lost }; return !o?.bound ? { say: 'Earth circles nothing now.', ok: false } : { say: `Earth’s year is ${days(o.years)}.`, ok: Math.abs(o.years * 365.25 - 100) <= 3 && o.around.id === 'sun' }; } },
  { id: 'warm', title: 'Save Earth from the giant Sun', hold: 5,
    text: 'The Sun is 12.27 billion years old and shines 53 times as bright as today. Earth’s seas are long gone. Bring Earth to where water could stay liquid.',
    win: 'Earth circles inside the life zone, the band in the picture, for five years without leaving it.',
    may: 'Move Earth, or change anything else.',
    over: 'Earth or the Sun is destroyed.',
    hint: 'Choose Earth in the list and set its Distance to 9 AU.',
    learned: 'Light thins out with the square of the distance. 53 times the light is as strong as today a little more than 7 times as far out. This red light warms more, so it takes a bit more distance. It would not last: within 60 million years the Sun shines over a thousand times as bright, and this place burns. Then it becomes a white dwarf, and everything freezes.',
    start: (lab) => { home(lab); lab.setAge(12.27e9); lab.zone(true); },
    see: (lab) => { const lost = gone(lab, 'earth') ?? gone(lab, 'sun'), w = lab.sim.world, s = w.body('sun'), e = w.body('earth'); if (lost || !s || !e) return { say: lost ?? '', ok: false, lost };
      const z = zoneOf(s.L ?? 0, s.T ?? 0), o = orbit(lab, 'earth'); if (!z || !o?.bound) return { say: 'Earth circles nothing now.', ok: false }; const near = o.a * (1 - o.e), out = o.a * (1 + o.e);
      return { say: `Earth is at ${far(o.distance)}, water could stay liquid from ${fromTo(Number(z.inner.toPrecision(2)), Number(z.outer.toPrecision(2)))}.`, ok: near >= z.inner && out <= z.outer }; } },
  { id: 'hole', title: 'Keep a black hole as heavy as the Sun', hold: 50,
    text: 'Drop a black hole into the solar system, at least as heavy as the Sun, without losing a planet.',
    win: 'The black hole is there, and all eight planets circle the Sun for 50 years.',
    may: 'Choose how far away the hole starts, and move it later. You find it under “Try something”.',
    over: 'A planet is destroyed or thrown out. Pluto does not count.',
    hint: 'In “Drop a black hole”, choose “One Sun” and a distance of 500 AU.',
    learned: 'A black hole does not suck things in. From afar it pulls no harder than a star of the same mass. The nearest one confirmed so far, Gaia BH21, is ten times as heavy as the Sun, and nobody on Earth has ever felt it.',
    start: (lab) => { home(lab); lab.selectAll(); },
    see: (lab) => { const w = lab.sim.world, h = w.bodies.find((b) => b.kind === 'hole' && b.m >= 0.98), left = PLANETS.filter((id) => orbit(lab, id)?.bound && orbit(lab, id)!.around.id === 'sun'), s = w.body('sun'); if (!h) return { say: 'There is no black hole yet.', ok: false };
      const missing = PLANETS.find((id) => !w.body(id)) ?? PLANETS.find((id) => !left.includes(id) && (orbit(lab, id)?.distance ?? 0) > 200); if (missing || !s) return { say: 'A planet is lost.', ok: false, lost: `${w.known.get(missing ?? 'sun')?.name ?? 'A planet'} is lost. The hole was too close.` };
      return { say: `The hole is ${far(Math.hypot(...h.pos.map((x, i) => x - s.pos[i])))} from the Sun, and ${left.length} of 8 planets circle the Sun.`, ok: left.length === 8 }; } },
  { id: 'share', title: 'Two worlds on one path', hold: 50,
    text: 'Let Venus and Earth go round the Sun on the same path without hitting each other.',
    win: 'Both circle the Sun at the same distance for 50 years.',
    may: 'Move Venus, Earth or both.',
    over: 'One of them is destroyed.',
    hint: 'Wait until Venus is far away from Earth. Then choose Venus in the list and set its Distance to 1 AU.',
    learned: 'Two worlds can share a path if they keep well apart. One sixth of a turn ahead or behind is the calmest place: more than ten thousand small bodies go round with Jupiter like that.',
    start: (lab) => { home(lab); lab.selectAll(); lab.stage.want = 4.2; },
    see: (lab) => { const lost = gone(lab, 'earth') ?? gone(lab, 'venus'); if (lost) return { say: lost, ok: false, lost: `${lost} They came too close to each other.` }; const v = orbit(lab, 'venus'), e = orbit(lab, 'earth'); if (!v?.bound || !e?.bound) return { say: 'One of them circles nothing now.', ok: false };
      const same = Math.abs(v.a / e.a - 1) < 0.03 && Math.abs(v.e - e.e) < 0.12 && v.around.id === 'sun'; return { say: same ? 'They share one path.' : `Venus circles at ${far(v.a)}, Earth at ${far(e.a)}.`, ok: same }; } },
  { id: 'out', title: 'Throw Earth out, without touching it', hold: 0.5, hand: true,
    text: 'Make Earth leave the Sun for good. You may not do it yourself: the pull of another body has to.',
    win: 'Earth flies away too fast to come back, for half a year.',
    may: 'Send a lost planet, a star or a black hole past Earth, make Jupiter heavier, or add a body of your own.',
    over: 'You move or change Earth or the Sun, change the strength of gravity, or one of the two is destroyed.',
    hint: 'In “Send a lost planet past Earth”, choose 13 Jupiters and let it miss Earth by 0.01 AU.',
    learned: 'A heavy body that passes a light one can lend it so much speed that it never comes back. Many planets are thought to have been lost like this when they were young. Telescopes have found many things that look like worlds without a star. How many of them really are is still being checked.',
    start: (lab) => { home(lab); lab.selectAll(); lab.stage.want = 14; },
    see: (lab) => { const lost = gone(lab, 'earth') ?? gone(lab, 'sun'); if (lost) return { say: lost, ok: false, lost }; const did = lab.sim.did?.id; if (['earth', 'sun'].some((id) => lab.sim.touched.has(id)) || lab.sim.gravity !== 1 || (did && !['hole', 'second-sun', 'rogue', 'jupiter-star'].includes(did))) return { say: 'That is not allowed here.', ok: false, lost: 'That is not allowed here: you may not change Earth, the Sun or the strength of gravity. Only the pull of another body may throw Earth out.' };
      const o = orbit(lab, 'earth'); return !o || (o.around.id === 'sun' && !o.bound) ? { say: 'Earth leaves for good.', ok: true } : { say: o.around.id !== 'sun' ? `Earth circles ${o.around.name.replace(/^The /, 'the ')} now.` : `Earth still circles the Sun, once in ${span(o.years)}.`, ok: false }; } },
];
