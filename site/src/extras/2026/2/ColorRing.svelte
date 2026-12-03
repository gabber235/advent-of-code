<script lang="ts">
	import { Ring, easeIn, easeOut } from '#lib/replay/index.js';
	import type { ActorView } from '#lib/replay/stage/index.js';
	import { COLORS, LETTER, TONE, isColor, ordinal } from './colors';
	import { LABEL, within } from './geometry';
	import { ENTER } from './timing';

	/**
	 * The six colours on a dial, in the enum's order, because `Color.distance` counts clockwise and wraps
	 * round. The needle stands on `current` and swings clockwise to `color`; the brace over the places
	 * it passed carries the step's distance. The beam draws the dial in round the clock when it enters,
	 * and wipes it out the same way when it leaves.
	 */
	let { view }: { view: ActorView } = $props();

	// Leaving, it keeps the values it last showed: the next part's variables are not its own.
	const vars = $derived(view.leaving ? view.prev.vars : view.now.vars);
	const current = $derived(isColor(vars.current) ? vars.current : 'RED');
	const color = $derived(isColor(vars.color) ? vars.color : null);
	const step = $derived(typeof vars['current.distance(color)'] === 'number' ? (vars['current.distance(color)'] as number) : null);
	const arcOver = $derived(color ? { from: (ordinal(current) + 1) % COLORS.length, to: ordinal(color), tone: 'warm' as const, label: step === null ? undefined : `+${step}` } : null);

	/** The beam's sweep, in degrees of the dial drawn. */
	const sweep = $derived(view.leaving ? 360 * (1 - easeIn(within(view.t, 0, 0.28))) : view.entering ? 360 * easeOut(within(view.t, ENTER, 0.4)) : 360);
	/** The label comes and goes with the dial. */
	const shown = $derived(sweep / 360);
	const side = $derived(Math.max(40, Math.min(view.size.w, view.size.h - LABEL)));
</script>

<div class="ring">
	<span class="label" style:opacity={shown}>Color.entries<span class="type"> · distance wraps</span></span>
	<div
		class="dial"
		style:width="{side}px"
		style:height="{side}px"
		style:top="{LABEL + (view.size.h - LABEL - side) / 2}px"
		style:mask-image={sweep >= 360 ? null : `conic-gradient(#000 ${sweep}deg, transparent ${sweep}deg)`}
	>
		<Ring size={6} items={COLORS} text={(c) => LETTER[c]} tone={(c) => TONE[c]} pointer={ordinal(color ?? current)} turn="cw" ticks={false} arc={arcOver} label="colour ring" />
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
