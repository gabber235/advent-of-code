/**
 * Beam's pure part: rays stepping cell by cell across a grid, turned or split by what each cell does
 * (`optics`). Each (cell, direction) is entered once, so loops end. The result is a tree of beams with
 * the step each cell is lit at, so drawing can reveal it as it travels.
 */

export interface Dir {
	dx: number;
	dy: number;
}

/** A beam's head: the cell it is in, the way it travels, which beam it is and the beam it split from. */
export interface BeamHead extends Dir {
	x: number;
	y: number;
	beam: number;
	parent?: number;
}

/** A lit cell: where, which way the beam was going in it, and when. */
export interface BeamCell extends BeamHead {
	step: number;
}

/** The ways a beam leaves cell (x, y) when it arrives travelling `dir`. */
export type Optics = (x: number, y: number, dir: Dir) => Dir[];

/** The usual mirrors and splitters from a text map: `/` and `\` turn, `|` and `-` split when met side on. */
export function mirrorOptics(lines: readonly string[]): Optics {
	return (x, y, { dx, dy }) => {
		switch (lines[y]?.[x]) {
			case '/':
				return [{ dx: -dy, dy: -dx }];
			case '\\':
				return [{ dx: dy, dy: dx }];
			case '|':
				return dx ? [{ dx: 0, dy: -1 }, { dx: 0, dy: 1 }] : [{ dx, dy }];
			case '-':
				return dy ? [{ dx: -1, dy: 0 }, { dx: 1, dy: 0 }] : [{ dx, dy }];
			default:
				return [{ dx, dy }];
		}
	};
}

const stateKey = (h: BeamHead) => `${h.x},${h.y},${h.dx},${h.dy}`;

/** Numbers new beams; shared across steps so numbers stay unique. */
export interface BeamCounter {
	next: number;
}

/**
 * Every head one cell on. A head leaving its cell in more than one direction keeps its beam number on
 * the first way and starts new beams for the rest. Heads that leave the `w` by
 * `h` grid or enter a state already in `seen` stop.
 */
export function stepBeams(heads: readonly BeamHead[], optics: Optics, w: number, h: number, seen: Set<string>, counter?: BeamCounter): BeamHead[] {
	const count = counter ?? { next: Math.max(0, ...heads.map((b) => b.beam)) + 1 };
	const next: BeamHead[] = [];
	for (const head of heads) {
		seen.add(stateKey(head));
		for (const [i, d] of optics(head.x, head.y, head).entries()) {
			const x = head.x + d.dx;
			const y = head.y + d.dy;
			if (x < 0 || y < 0 || x >= w || y >= h) continue;
			const moved: BeamHead =
				i > 0
					? { x, y, dx: d.dx, dy: d.dy, beam: count.next++, parent: head.beam }
					: { x, y, dx: d.dx, dy: d.dy, beam: head.beam, ...(head.parent !== undefined && { parent: head.parent }) };
			if (seen.has(stateKey(moved))) continue;
			seen.add(stateKey(moved));
			next.push(moved);
		}
	}
	return next;
}

/** Every cell a beam starting at `start` lights, with its step, until all beams stop or `maxSteps`. */
export function traceBeams(start: Dir & { x: number; y: number }, optics: Optics, w: number, h: number, { maxSteps = 100_000 } = {}): BeamCell[] {
	const seen = new Set<string>();
	const counter = { next: 1 };
	let heads: BeamHead[] = [{ ...start, beam: 0 }];
	const cells: BeamCell[] = [];
	for (let step = 0; heads.length && step < maxSteps; step++) {
		for (const head of heads) cells.push({ ...head, step });
		heads = stepBeams(heads, optics, w, h, seen, counter);
	}
	return cells;
}
