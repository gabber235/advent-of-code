<script lang="ts">
	import { Clock } from '../mark/clock.svelte';
	import { clearance, hoist, type Box } from './hoist';

	// A crane on a rail carries one crate back and forth over three piles: it lifts above the tallest
	// pile between the rests (`clearance`), travels, and lowers (`hoist`). One trip at a time, with a
	// pause at each end. Units are cells; y grows downward and the floor is at row 7.
	const CELL = 22;
	const COLS = 12;
	const FLOOR = 7;
	const piles: Box[] = [
		{ x: 3, y: FLOOR - 2, w: 1, h: 2 },
		{ x: 5, y: FLOOR - 4, w: 1, h: 4 },
		{ x: 7, y: FLOOR - 1, w: 1, h: 1 },
		{ x: 10, y: FLOOR - 1, w: 1, h: 1 }
	];
	const left = { x: 1, y: FLOOR - 1 };
	const right = { x: 10, y: FLOOR - 2 };
	const clear = clearance(piles, left.x, right.x, { height: 1, margin: 0.5 });
	const PERIOD = 4000;
	const TRIP = 1100;
	const PAUSE = (PERIOD - 2 * TRIP) / 2;

	const clock = new Clock({ still: PAUSE + TRIP * 0.5 });
	const pose = $derived.by(() => {
		const t = clock.now % PERIOD;
		if (t < PAUSE) return { ...left, busy: false };
		if (t < PAUSE + TRIP) return { ...hoist(left, right, (t - PAUSE) / TRIP, { clear }), busy: true };
		if (t < 2 * PAUSE + TRIP) return { ...right, busy: false };
		return { ...hoist(right, left, (t - 2 * PAUSE - TRIP) / TRIP, { clear }), busy: true };
	});
	const px = (v: number) => v * CELL;
</script>

<svg viewBox="0 0 {COLS * CELL} {(FLOOR + 0.6) * CELL}" role="img" aria-label="a crane lifts a crate over the tallest pile and lowers it on the far side">
	<line class="rail" x1="0" x2={COLS * CELL} y1="3" y2="3" />
	<line class="clear" x1={px(left.x)} x2={px(right.x + 1)} y1={px(clear + 1)} y2={px(clear + 1)} />
	{#each piles as p (p.x)}
		{#each Array.from({ length: p.h }, (_, i) => i) as i (i)}
			<rect class="pile" x={px(p.x) + 1} y={px(p.y + i) + 1} width={CELL - 2} height={CELL - 2} />
		{/each}
	{/each}
	<rect class="trolley" x={px(pose.x) + 3} y="0" width={CELL - 6} height="6" />
	<line class="cable" x1={px(pose.x + 0.5)} x2={px(pose.x + 0.5)} y1="6" y2={px(pose.y)} />
	<rect class="crate" class:busy={pose.busy} x={px(pose.x) + 1} y={px(pose.y) + 1} width={CELL - 2} height={CELL - 2} />
	<line class="floor" x1="0" x2={COLS * CELL} y1={px(FLOOR)} y2={px(FLOOR)} />
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		max-width: 420px;
		margin: 0 auto;
		shape-rendering: crispEdges;
	}
	.rail,
	.floor {
		stroke: var(--dim);
		stroke-width: 1;
	}
	.clear {
		stroke: var(--line);
		stroke-dasharray: 2 4;
		opacity: 0.5;
	}
	.pile {
		fill: color-mix(in srgb, var(--cool-a) 12%, var(--bg));
		stroke: var(--cool-a);
	}
	.trolley {
		fill: var(--line);
	}
	.cable {
		stroke: var(--line);
	}
	.crate {
		fill: color-mix(in srgb, var(--warm-a) 16%, var(--bg));
		stroke: var(--warm-a);
	}
	.crate.busy {
		filter: drop-shadow(0 0 4px color-mix(in srgb, var(--warm-a) 55%, transparent));
	}
</style>
