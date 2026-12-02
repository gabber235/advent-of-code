/**
 * Multi row text sprites for character grid scenes: named poses that all share one footprint, so a
 * turn or a tumble never changes a thing's size, mirrored on demand, toned per glyph or as a whole.
 */
import type { Tone } from './ascii';

/** Something `AsciiScene` can draw: rows of text, an optional tone per cell, and an optional mask. */
export interface Drawable {
	rows: readonly string[];
	/** `tones[y][x]`; a missing cell takes the tone passed to `put`, or the default text colour. */
	tones?: readonly (readonly (Tone | undefined)[])[];
	/** Rows of marks over the footprint (see `AsciiScene`): `#` a wall, another mark a window, a space nothing; without one, glyphs are walls. */
	mask?: readonly string[];
}

export interface SpriteOptions {
	/** The tone of every glyph without its own. */
	tone?: Tone;
	/** A tone per glyph, such as `{ '^': 'red' }`. */
	glyphs?: Partial<Record<string, Tone>>;
	/** Every cell of the footprint is a wall, spaces too (a body, a box). */
	solid?: boolean;
	/** A mask per pose, overriding `solid`. */
	masks?: Partial<Record<string, readonly string[]>>;
}

const MIRROR: Record<string, string> = { '/': '\\', '\\': '/', '(': ')', ')': '(', '<': '>', '>': '<', '[': ']', ']': '[', '{': '}', '}': '{', b: 'd', d: 'b', p: 'q', q: 'p' };

/** A row read right to left, with glyphs that have a handedness swapped for their mirror. */
export function mirrorRow(row: string): string {
	return [...row]
		.reverse()
		.map((ch) => MIRROR[ch] ?? ch)
		.join('');
}

export class AsciiSprite<P extends string = string> {
	readonly width: number;
	readonly height: number;
	readonly #poses: Record<P, readonly string[]>;
	readonly #options: SpriteOptions;

	/** Throws when the poses do not all share one width and height. */
	constructor(poses: Record<P, readonly string[]>, options: SpriteOptions = {}) {
		const names = Object.keys(poses) as P[];
		if (names.length === 0) throw new RangeError('a sprite needs at least one pose');
		const size = (rows: readonly string[]) => ({ w: Math.max(0, ...rows.map((r) => [...r].length)), h: rows.length });
		const first = size(poses[names[0]]);
		for (const name of names) {
			const { w, h } = size(poses[name]);
			if (w !== first.w || h !== first.h)
				throw new RangeError(`pose "${name}" is ${w} by ${h}, not ${first.w} by ${first.h}: every pose keeps one footprint`);
		}
		this.width = first.w;
		this.height = first.h;
		this.#poses = Object.fromEntries(names.map((n) => [n, poses[n].map((r) => r.padEnd(first.w))])) as unknown as Record<P, readonly string[]>;
		this.#options = options;
	}

	get poses(): P[] {
		return Object.keys(this.#poses) as P[];
	}

	/** A pose ready to `put`, mirrored left to right when `flipX`. */
	pose(name: P, { flipX = false }: { flipX?: boolean } = {}): Drawable {
		const base = this.#poses[name];
		if (!base) throw new RangeError(`no pose "${name}"`);
		const { tone, glyphs, solid, masks } = this.#options;
		const rows = flipX ? base.map(mirrorRow) : base;
		const tones = rows.map((r) => [...r].map((ch) => (ch === ' ' ? undefined : (glyphs?.[ch] ?? tone))));
		let mask = masks?.[name] ?? (solid ? base.map((r) => '#'.repeat(r.length)) : undefined);
		if (mask && flipX) mask = mask.map((r) => [...r.padEnd(this.width)].reverse().join(''));
		return { rows, tones, mask };
	}

	/** One of `names` by `t` (0 to 1), going round them `laps` times: a tumble or a walk cycle. */
	cycle(names: readonly P[], t: number, { laps = 1, flipX = false }: { laps?: number; flipX?: boolean } = {}): Drawable {
		const i = Math.floor(Math.max(0, t) * laps * names.length) % names.length;
		return this.pose(names[i], { flipX });
	}
}
