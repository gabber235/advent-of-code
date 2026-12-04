/**
 * The year page as a comic page: each day is a panel, read in order, packed into tiers (rows) that
 * are always completely filled. A day's size is data, a hint in its extras (`panel.json`), so a day
 * can grow during the month and every tier after it re-flows.
 *
 * A tier holds panels whose weights add up to at most the tier's capacity (3 on a wide screen, 2 on a
 * tablet or phone, 1 on a very narrow one). The panels in a tier share its full width in proportion to
 * their weights, so a tier never has a hole; the packing only decides which panels share a tier, and
 * picks the split whose tiers come closest to full, so a small panel does not end up stretched alone.
 */

/** How much room a day's panel asks for. */
export type PanelSize = 'small' | 'wide' | 'splash';

export const WEIGHT: Record<PanelSize, number> = { small: 1, wide: 2, splash: 3 };

/** One panel in a tier: the index of the day in the input, and its share of the tier in sixths. */
export interface Placed {
	index: number;
	/** Columns out of 6, so every share of a tier of 1, 2 or 3 weights is a whole number. */
	span: number;
}

export interface Tier {
	panels: Placed[];
	/** How tall the tier stands relative to a tier of small panels: a tier with a splash stands taller. */
	height: number;
}

/** The grid the shares are measured in; divisible by every tier total from 1 to 3. */
export const COLUMNS = 6;

/**
 * Packs panels, in order, into justified tiers of at most `capacity` weight and `maxPanels` panels.
 * A weight above the capacity is cut to it (a splash on a phone is simply a full width panel).
 * Deterministic: the same sizes and capacity always give the same tiers.
 */
export function packTiers(sizes: readonly PanelSize[], capacity: number, maxPanels = 3): Tier[] {
	const cap = Math.max(1, Math.min(capacity, COLUMNS));
	const weights = sizes.map((s) => Math.min(WEIGHT[s], cap));
	const n = weights.length;

	// Linear partition by dynamic programming: best[i] is the least cost to lay out the first i panels.
	const best = new Array<number>(n + 1).fill(Infinity);
	const cut = new Array<number>(n + 1).fill(0);
	best[0] = 0;
	for (let end = 1; end <= n; end++) {
		let sum = 0;
		for (let start = end - 1; start >= 0 && end - start <= maxPanels; start--) {
			sum += weights[start];
			if (sum > cap) break;
			const cost = best[start] + tierCost(sum, end - start, cap);
			// Strictly less keeps the earliest best split, so ties resolve the same way every time.
			if (cost < best[end]) {
				best[end] = cost;
				cut[end] = start;
			}
		}
	}

	const tiers: Tier[] = [];
	for (let end = n; end > 0; end = cut[end]) {
		const start = cut[end];
		const total = weights.slice(start, end).reduce((a, b) => a + b, 0);
		const tall = Math.max(...weights.slice(start, end));
		tiers.unshift({
			panels: weights.slice(start, end).map((w, i) => ({ index: start + i, span: (w * COLUMNS) / total })),
			height: 1 + (tall - 1) * 0.3
		});
	}
	return tiers;
}

/**
 * What a tier costs: the room its panels must stretch into, squared, and a heavy price for one small
 * panel stretched across a tier meant for more (the lone panel next to empty space, made to fill it).
 */
function tierCost(sum: number, count: number, cap: number): number {
	const slack = cap - sum;
	const lone = count === 1 && slack > 0 ? 10 : 0;
	return slack * slack + lone;
}
