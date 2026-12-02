/** A small computer: registers, a program listing, memory and a screen. */
import { follow } from './tape';

/** The registers whose value differs from the step before; none on the first step. */
export function changed(before: Readonly<Record<string, unknown>> | undefined, after: Readonly<Record<string, unknown>>): string[] {
	if (!before) return [];
	return Object.keys(after).filter((k) => !Object.is(before[k], after[k]));
}

/** The first listing line in view, following the program counter as a tape follows its cursor. */
export function listingStart(scroll: number, pc: number, { lines, length }: { lines: number; length: number }): number {
	return follow(scroll, pc, { width: lines, length, margin: 2 });
}
