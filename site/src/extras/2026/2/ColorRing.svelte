<script lang="ts">
	import { Ring, easeIn, easeOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { COLORS, LETTER, TONE, isColor, ordinal } from './colors';
	import { LABEL, within } from './geometry';

	/**
	 * The six colours on a dial, in the enum's order, because `Color.distance` counts clockwise and wraps
	 * round. The needle stands on `current`. Each pass of the loop takes three steps: `color` is read
	 * (line 29), `distance` grows by `current.distance(color)`, counted out place by place from the
	 * `current` box round to the `color` box (line 30), and the needle swings on to it (line 31). The
	 * beam draws the dial in round the clock when it enters, and wipes it out the same way when it leaves.
	 */
	let { view }: { view: ActorView } = $props();

	// Leaving, it keeps the values it last showed: the next part's variables are not its own.
	const vars = $derived(view.leaving ? view.prev.vars : view.now.vars);
	const line = $derived(view.steps[view.now.index]?.line ?? 0);
	const current = $derived(isColor(vars.current) ? vars.current : 'RED');
	const color = $derived(isColor(vars.color) ? vars.color : null);
	const count = $derived(!view.leaving && line === 30 && color ? { from: ordinal(current), to: ordinal(color), tone: 'warm' as const, hops: true } : null);

	/**
	 * The needle turns clockwise for the move `current = color` makes (line 31). On the developer's input
	 * the loop is sampled, so `current` also changes between samples, where it skipped iterations; that
	 * change takes the short way, as a catch up, not one long clockwise move.
	 */
	const turn = $derived(line === 31 ? 'cw' : 'short');
	/** The beam's sweep, in degrees of the dial drawn. */
	const sweep = $derived(view.leaving ? 360 * (1 - easeIn(within(view.t, 0, 0.7))) : view.entering ? 360 * easeOut(view.t) : 360);
	/** The label comes and goes with the dial. */
	const shown = $derived(sweep / 360);
	/**
	 * The dial leaves room round it for the count's marks and numbers outside the boxes (they reach about
	 * 0.6 of its side from the centre), so they stay clear of the title and the box edges.
	 */
	const side = $derived(Math.max(40, Math.min(view.size.w, view.size.h - LABEL) / 1.25));
</script>

<div class="ring">
	<span class="label" style:opacity={shown}>Color.entries<span class="type"> · clockwise</span></span>
	<div
		class="dial"
		style:width="{side}px"
		style:height="{side}px"
		style:top="{LABEL + (view.size.h - LABEL - side) / 2}px"
		style:mask-image={sweep >= 360 ? null : `conic-gradient(#000 ${sweep}deg, transparent ${sweep}deg)`}
	>
		<Ring size={6} items={COLORS} text={(c) => LETTER[c]} tone={(c) => TONE[c]} pointer={ordinal(current)} {turn} ticks={false} arc={count} label="colour ring" />
	</div>
</div>

<style>
	.ring {
		position: absolute;
		inset: 0;
	}
	.label {
		position: absolute;
		left: 8px;
		top: 4px;
		font-family: var(--mono);
		font-size: 12px;
		color: var(--cool-b);
		white-space: nowrap;
	}
	.type {
		color: var(--dim);
	}
	.dial {
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
	}
	.dial :global(svg) {
		width: 100%;
		height: 100%;
	}
</style>
