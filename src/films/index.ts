import type { Film } from './film.ts';
import cosmos from './events/cosmos.ts';
import sizes from './events/sizes.ts';
import rocket from './events/rocket.ts';
import drop from './events/drop.ts';
import ring from './events/ring.ts';
import planets from './events/planets.ts';
import storm from './events/storm.ts';
import impact from './events/impact.ts';
import fall from './events/fall.ts';
import clocks from './events/clocks.ts';
import shred from './events/shred.ts';
import merge from './events/merge.ts';
import magnetar from './events/magnetar.ts';
import hawking from './events/hawking.ts';
import fast from './events/fast.ts';
import shell from './events/shell.ts';
import others from './events/others.ts';
import andromeda from './events/andromeda.ts';
import pairs from './events/pairs.ts';
import { holeEarth } from './hole-earth.ts';
import { starToHole } from './star-to-hole.ts';
import { supernova } from './supernova.ts';
/** Only finished films are listed. */
export const FILMS: readonly Film[] = [holeEarth, supernova, starToHole, cosmos, sizes, rocket, drop, ring, planets, storm, impact, fall, clocks, shred, merge, magnetar, hawking, fast, shell, others, andromeda, pairs];
/** A star's end, for those who only want to see that. */
export const ENDS: readonly { suns: number; title: string; line: string }[] = [
  { suns: 15, title: 'A star explodes', line: 'A star of 15 Suns has burnt all it had. Its core falls in, and the rest is thrown out.' },
  { suns: 25, title: 'A star turns into a black hole', line: 'A star of 25 Suns falls in on itself. A flash, a glow that lasts a day, and it is gone.' },
];
export const filmOf = (run: string | undefined, suns?: number): Film | undefined => FILMS.find((f) => ('run' in f.of ? f.of.run === run && !!run : 'suns' in f.of && f.of.suns === suns && !run));
export const filmOfShow = (id: string): Film | undefined => FILMS.find((f) => 'show' in f.of && f.of.show === id);
