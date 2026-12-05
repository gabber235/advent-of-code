import { parseSprite } from '#lib/replay/index.js';

/** A small fir standing in the fog, and the same tree lit warm when a peg holds on it. */
const FIR = `
	...g...
	..ggg..
	.ggggg.
	..ggg..
	.ggggg.
	ggggggg
	...t...
`;

export const TREE = parseSprite(FIR, { g: '--cool-a', t: '--cool-mid' });
export const LIT = parseSprite(FIR, { g: '--warm-a', t: '--warm-b' });
