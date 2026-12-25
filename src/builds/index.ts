import type { Build } from '../geom/types.ts';
import { animals } from './animals.ts';
import { animals2 } from './animals2.ts';
import { forts } from './forts.ts';
import { forts2 } from './forts2.ts';
import { homes } from './homes.ts';
import { homes2 } from './homes2.ts';
import { games2 } from './games2.ts';
import { pictures2 } from './pictures2.ts';
import { places2 } from './places2.ts';
import { play } from './play.ts';
import { play2 } from './play2.ts';
import { space } from './space.ts';
import { space2 } from './space2.ts';
import { vehicles } from './vehicles.ts';
import { vehicles2 } from './vehicles2.ts';

export const BUILDS: Build[] = [
  ...forts, ...forts2, ...homes, ...homes2, ...space, ...space2,
  ...vehicles, ...vehicles2, ...animals, ...animals2, ...play, ...play2, ...pictures2,
  ...places2, ...games2,
];
