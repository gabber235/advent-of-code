/** A made-up elf for the kit's demos (not exported): standing, then striding. */
import { parseSprite } from './sprite';

export const elf = parseSprite(
	`
	....o...
	...hh...
	..hhhh..
	..ffef..
	..ffff..
	.bbbbbb.
	..bbbb..
	..l..l..

	....o...
	...hh...
	..hhhh..
	..ffef..
	..ffff..
	.bbbbbb.
	..bbbb..
	.l....l.
	`,
	{ o: '--warm-b', h: '--cool-a', f: '--warm-a', e: '--bg', b: '--cool-mid', l: '--cool-b' }
);
