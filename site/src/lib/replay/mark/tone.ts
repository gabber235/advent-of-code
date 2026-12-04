/** Colours for marks: an Aurora tone by name (as AsciiGrid uses), a token such as `--cool-a`, or any CSS colour. */
import type { Tone } from '../surface/ascii';

const TOKENS: Record<Tone, string> = {
	text: '--text',
	dim: '--dim',
	line: '--line',
	cool: '--cool-a',
	mid: '--cool-mid',
	ice: '--cool-b',
	warm: '--warm-a',
	hot: '--warm-b',
	red: '--red-a',
	rose: '--red-b',
	deep: '--cool-c',
	violet: '--violet-a',
	orchid: '--violet-b',
	spark: '--spark'
};

export type Ink = Tone | `--${string}` | (string & {});

/** The token or colour for an ink, as PixelCanvas takes it. */
export const token = (ink: Ink): string => TOKENS[ink as Tone] ?? ink;

/** An ink as a CSS colour value, for SVG and HTML. */
export function css(ink: Ink): string {
	const t = token(ink);
	return t.startsWith('--') ? `var(${t})` : t;
}
