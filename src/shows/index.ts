// The finished shows, in the order of the menu. A show that is not finished is not in this list.
import { andromeda, pairs } from './collide';
import { clocks } from './clocks';
import { cosmos } from './cosmos';
import { drop } from './drop';
import { fall } from './fall';
import { fast } from './fast';
import { planets } from './planets';
import { ring } from './ring';
import { shred } from './shred';
import { hawking } from './hawking';
import { impact } from './impact';
import { magnetar } from './magnetar';
import { merge } from './merge';
import { others } from './others';
import { rocket } from './rocket';
import { shell } from './shell';
import { sizes } from './sizes';
import { skim } from './skim';
import { storm } from './storm';
import type { Show } from './show';

export const SHOWS: Show[] = [cosmos, sizes, rocket, drop, ring, planets, storm, impact, fall, clocks, shred, merge, magnetar, hawking, fast, shell, others, andromeda, pairs];
/** Being built: only lab.openShow(id) finds these, no menu and no agent does. */
export const TRIAL: Show[] = [skim];
