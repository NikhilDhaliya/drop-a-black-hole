// What a place in the universe is, for the page and for agents. The places themselves are in places.ts.
import type { Body } from '../types.ts';

export interface Place {
  id: string; // 'solar', 'sgr-a', 'trappist-1', ...
  name: string; // "The centre of the Milky Way"
  /** One or two plain sentences: what it is and why it is worth seeing. */
  line: string;
  lightYears: number; // from us
  /** Where it is in our sky, degrees (J2000). Used to put it on the map of the galaxy. */
  ra: number;
  dec: number;
  /** The star whose life the ribbon shows. Its body has the id 'sun', whatever it is called. Absent where a black hole is in the middle. */
  star?: { birthMass: number; age: number };
  /** The bodies now, real orbits where they are known, centre of mass at rest at the origin. Axes: x and y in the plane that most
   *  of the orbits share if they share one, z along their spin; where the true tilt against our line of sight matters, as it was measured. */
  bodies(ms: number): Body[];
  frame: number; // AU, how far back the camera stands to see all of it
  rate: number; // years a second that suit it
  /** What is not measured but assumed or invented, in one plain sentence ("Nobody has seen these planets; their colours are made up."). */
  assumed: string;
}
