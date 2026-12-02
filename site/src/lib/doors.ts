/**
 * The advent calendar's doors: which state each day's door is in. Pure, so the page decides it
 * again in the browser and a locked door opens on its day without a rebuild.
 */

export type DoorState = 'open' | 'missed' | 'locked';

/** Puzzles unlock at midnight US Eastern time, which is UTC-5 in December. */
export function unlocksAt(year: number, day: number): Date {
	return new Date(Date.UTC(year, 11, day, 5));
}

/** Open when solved; otherwise missed once the puzzle is out, and locked before that. */
export function doorState(year: number, day: number, solved: boolean, now: Date): DoorState {
	if (solved) return 'open';
	return now >= unlocksAt(year, day) ? 'missed' : 'locked';
}
