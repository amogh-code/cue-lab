import { coin } from './coin.ts';
import { gallery } from './gallery.ts';
import { hero } from './hero.ts';
import { mindlab } from './mindlab.ts';
import { results, small } from './more.ts';
import { studies } from './studies.ts';
import { openTest } from './test.ts';

const test = () => void openTest();
document.getElementById('app')!.append(hero(test), coin(test), mindlab(), studies(), gallery(), results(test), small());
