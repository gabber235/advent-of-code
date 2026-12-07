<script lang="ts" module>
	import type { Kind } from './model';

	/**
	 * The three ways a clue pins a spot, each with the tone it has on the field: a coordinate is a stake
	 * (`mid`, a pinned spot), a step from another spot an arrow (`ice`), a midpoint a string between two
	 * pegs with a bead hanging in its middle (`violet`). Drawn on an 8 by 8 pixel grid.
	 */
	export const KIND_TONE: Record<Kind, string> = { at: 'var(--cool-mid)', from: 'var(--cool-b)', between: 'var(--violet-a)' };

	const PIXELS: Record<Kind, string[]> = {
		at: ['...##...', '...##...', '...##...', '...##...', '...##...', '.######.', '..####..', '...##...'],
		from: ['........', '.....#..', '.....##.', '########', '########', '.....##.', '.....#..', '........'],
		between: ['#......#', '#......#', '##....##', '.#....#.', '..#..#..', '...##...', '..####..', '...##...']
	};
	const PATHS = Object.fromEntries(
		Object.entries(PIXELS).map(([k, rows]) => [k, rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join('')])
	) as Record<Kind, string>;
</script>

<script lang="ts">
	/** A clue's kind as a pixel icon, in its tone or in `tone` when given (a card that is lit or dropped). */
	let { kind, size = 12, tone }: { kind: Kind; size?: number; tone?: string } = $props();
</script>

<svg class="icon" width={size} height={size} viewBox="0 0 8 8" aria-hidden="true"><path d={PATHS[kind]} fill={tone ?? KIND_TONE[kind]} /></svg>

<style>
	.icon {
		display: block;
		flex: none;
		shape-rendering: crispEdges;
	}
</style>
