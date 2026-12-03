/**
 * Frontier's and visited's pure parts. A search reaches each cell at a layer (its BFS depth, or the
 * order a Dijkstra pops it); `layer` is how far the search has come, continuous so the edge moves
 * smoothly. A cell glows as the edge passes it, like phosphor struck by the beam, then settles dim.
 */
import { glowLevel } from '../motion/motion';

export type FrontierState = 'unseen' | 'frontier' | 'visited';

/** How many layers a cell glows after the edge reaches it. */
export const FRONTIER_GLOW = 1.5;

export interface FrontierOptions {
	width?: number;
	reduced?: boolean;
}

export function frontierAt(cellLayer: number, layer: number, { width = FRONTIER_GLOW, reduced = false }: FrontierOptions = {}): { state: FrontierState; glow: number } {
	const age = layer - cellLayer;
	if (age < 0) return { state: 'unseen', glow: 0 };
	if (reduced || age >= width) return { state: 'visited', glow: 0 };
	// Struck too bright, then settling (glowLevel), with the tail faded out so it does not pop to dim.
	const t = age / width;
	return { state: 'frontier', glow: Math.min(1, glowLevel(Math.min(1, t * 1.6))) * (1 - t ** 3) };
}

/** Cells on the glowing edge and cells behind it, each in input order; unseen cells are left out. */
export function splitFrontier<C extends { layer: number }>(cells: readonly C[], layer: number, width = FRONTIER_GLOW) {
	const frontier: C[] = [];
	const visited: C[] = [];
	for (const c of cells) {
		const age = layer - c.layer;
		if (age < 0) continue;
		(age < width ? frontier : visited).push(c);
	}
	return { frontier, visited };
}
