// A walk from Earth to the beginning of everything, for somebody who has never been here. Each stop only presses what a visitor could press too.
// Checked numbers: the seven other planets are together 380,000 km wide, the Moon is 384,400 km away; the Sun holds 99.86% of the mass; Neptune's light
// needs 4.2 hours; the star S2 needs 16.05 years for one turn and reaches 7,756 km/s (GRAVITY); GW150914 gave off 3.1 Suns (LIGO 2016).
import type { Lab } from './main';
import { makeTrack } from './physics/star';

export interface Stop { title: string; text: string; go(lab: Lab): void; also?: { label: string; does: 'hear' | 'try' } }
const DAY = 1 / 365.25;
const home = (lab: Lab): void => { lab.zone(false); lab.closeShow(); lab.go('solar'); lab.reset(); };
const star = (lab: Lab, suns: number): void => { home(lab); if (suns !== 1) lab.setMass(suns); lab.watchEnd(); };

export const TOUR: Stop[] = [
  { title: 'This is home', text: 'Earth, 12,742 km wide. From here we go outwards, and then back to the beginning. Everything you will see is worked out from measured numbers, and where nobody knows, it says so.',
    go: (lab) => { home(lab); lab.select('earth'); } },
  { title: 'The farthest anyone has been', text: 'The Moon, at its true distance. Light needs 1.3 seconds to get there. The seven other planets, side by side, would just about fill the gap. People have flown round the Moon, and never much farther.',
    go: (lab) => { home(lab); lab.sim.selected = 'moon'; lab.sim.zoomed = true; lab.stage.look('earth', innerWidth < innerHeight ? 0.0125 : 0.0085); lab.stage.tilt(0.42); lab.sim.rate = DAY / 2; } },
  { title: 'Eight minutes away', text: 'The Sun is 109 times as wide as Earth and holds 99.8% of all the mass in the solar system. The light you see by day left it eight minutes ago.',
    go: (lab) => { home(lab); } },
  { title: 'Mostly nothing', text: 'All the planets, where they stand today. Light needs four hours from the Sun to Neptune. From here even Jupiter is far too small to see, so every planet gets a mark and its path.',
    go: (lab) => { home(lab); lab.selectAll(); lab.sim.rate = 30 * DAY; } },
  { title: 'Where water stays liquid', text: 'In the green ring, seas could stay liquid. Nearer in they boil away, farther out they freeze. The Sun slowly grows brighter, so the ring moves outwards. In one to two billion years it leaves Earth behind. Watch: 100 million years pass every second.',
    go: (lab) => { home(lab); lab.zone(true); lab.sim.rate = 1e8; } },
  { title: 'What if the Sun vanished?', text: 'Gravity is no faster than light. For more than eight minutes Earth keeps its daylight and its path, and nobody could know. Then both end at the same moment.',
    go: (lab) => { home(lab); lab.run('sun-gone'); } },
  { title: 'How the Sun ends', text: 'In almost eight billion years it has used up its fuel. It swells to about 200 times its width and swallows Mercury and Venus. Whether Earth goes too is not settled. What stays is a white dwarf, about one and a half times as wide as Earth.',
    go: (lab) => star(lab, 1) },
  { title: 'A heavy star ends loudly', text: `A star of 15 Suns lives for only about ${Math.round(makeTrack(15).death.age / 1e6)} million years. Then its middle falls in on itself, and the rest is blown away. Most of the oxygen you breathe was made in stars like this, long before there was a Sun.`,
    go: (lab) => star(lab, 15) },
  { title: 'Where planets come from', text: 'Gas and dust round a young star. Small rocks become larger ones, the largest sweep up the rest, and after about a hundred million years a few worlds are left. Roll the dice again, and another family comes out.',
    go: (lab) => void lab.openShow('planets') },
  { title: 'The middle of our galaxy', text: 'Light needs almost 27,000 years from here to us. These stars race round something dark that weighs 4.3 million Suns. One of them comes round every 16 years, at almost 7,800 km a second when it is nearest. That is how we know a black hole is there.',
    go: (lab) => { lab.closeShow(); lab.go('sgr-a'); } },
  { title: 'Falling in', text: 'Nobody outside ever sees you cross the edge: you seem to slow down, turn red and fade. For you the edge is a place like any other. You pass it, and in this hole it is then 29 seconds to the end.',
    go: (lab) => void lab.openShow('fall') },
  { title: 'Space itself shakes', text: 'Two black holes meet and become one: the first pair ever heard, in 2015. In the last fifth of a second, as much mass as three Suns turned into ripples of space. You can listen to them.',
    go: (lab) => void lab.openShow('merge'), also: { label: 'Listen', does: 'hear' } },
  { title: 'The Milky Way', text: 'Our whole galaxy, 100,000 light years across, with more than 100 billion stars. Nearly every star you can see with your own eyes is close to the mark of the Sun.',
    go: (lab) => { lab.closeShow(); lab.go('galaxy'); } },
  { title: 'The neighbour is coming', text: 'Andromeda comes closer by 110 km every second. Whether the two galaxies become one is not settled: a study of 2025 calls it a coin toss, one of 2026 almost certain. The stars themselves hardly ever hit each other: there is too much room between them.',
    go: (lab) => void lab.openShow('andromeda') },
  { title: 'The beginning', text: '13.8 billion years ago, everything we can see was hot, dense and close together. It was not a bang inside empty space: space itself grew, everywhere at once. What came before, nobody knows.',
    go: (lab) => void lab.openShow('cosmos') },
  { title: 'Now it is yours', text: 'Make the Moon as heavy as Earth. Put a black hole the size of a cherry beside us. Swap the Sun for Betelgeuse. You change how things start, and gravity decides the rest.',
    go: (lab) => { home(lab); lab.selectAll(); }, also: { label: 'Try something', does: 'try' } },
];
