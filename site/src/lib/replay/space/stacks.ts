/** Columns of crates, bottom first, and the flights a crane makes moving them. */
import { hoist } from '../motion/hoist';

export interface StackMove {
	count: number;
	from: number;
	to: number;
	/** `single` lifts one crate at a time (they land reversed); `stack` lifts them all in one grip. */
	grip: 'single' | 'stack';
}

export interface Spot {
	col: number;
	row: number;
}

export interface Flight<T> {
	item: T;
	from: Spot;
	to: Spot;
	/** Which lift this crate goes in: every crate its own for `single`, all `0` for `stack`. */
	launch: number;
}

function check(stacks: readonly (readonly unknown[])[], move: StackMove) {
	const source = stacks[move.from];
	if (!source || !stacks[move.to]) throw new RangeError(`no stack ${!source ? move.from : move.to}`);
	if (move.count > source.length) throw new RangeError(`stack ${move.from} holds ${source.length}, cannot take ${move.count}`);
}

/** The stacks after a move; the input is left as it was. */
export function applyMove<T>(stacks: readonly (readonly T[])[], move: StackMove): T[][] {
	check(stacks, move);
	const out = stacks.map((s) => [...s]);
	const taken = out[move.from].splice(out[move.from].length - move.count, move.count);
	out[move.to].push(...(move.grip === 'single' ? taken.reverse() : taken));
	return out;
}

/** Each crate's flight in a move, in launch order: top crate first for `single`, bottom up for `stack`. */
export function flights<T>(stacks: readonly (readonly T[])[], move: StackMove): Flight<T>[] {
	check(stacks, move);
	const source = stacks[move.from];
	const base = stacks[move.to].length;
	const out: Flight<T>[] = [];
	for (let k = 0; k < move.count; k++) {
		if (move.grip === 'single') {
			const row = source.length - 1 - k;
			out.push({ item: source[row], from: { col: move.from, row }, to: { col: move.to, row: base + k }, launch: k });
		} else {
			const row = source.length - move.count + k;
			out.push({ item: source[row], from: { col: move.from, row }, to: { col: move.to, row: base + k }, launch: 0 });
		}
	}
	return out;
}

/**
 * Where a crate is `t` of the way through its flight, in (fractional) columns and rows: the kit's
 * `hoist`, counting rows up from the floor. It lifts to `clear` (a row above every stack it passes,
 * from `clearance`), crosses with a slow start and a soft stop, and drops onto its spot gaining speed,
 * as a crane hook would carry it.
 */
export function flightPose(flight: Flight<unknown>, t: number, clear: number): Spot {
	const { from, to } = flight;
	const p = hoist({ x: from.col, y: from.row }, { x: to.col, y: to.row }, t, { clear, yUp: true });
	return { col: p.x, row: p.y };
}
