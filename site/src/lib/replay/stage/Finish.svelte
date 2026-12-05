<script lang="ts" module>
	import { TITLE } from './titled';

	/** The answer's font: as large as the body allows, between 14 and 32 px, so it fits a phone's short band. */
	export const finishFont = (size: { w: number; h: number }, band = TITLE): number => Math.max(14, Math.min(32, (size.w - 24) / 4, (size.h - band) * 0.7));
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import type { Tone } from '../surface/ascii';
	import Redact from '../timeline/Redact.svelte';
	import { within } from '../motion/maths';
	import { easeOut, glowLevel } from '../motion/motion';
	import { flareFilter, textGlow } from '../surface/glow';
	import ActorTitle from './ActorTitle.svelte';
	import { titled } from './titled';
	import type { ActorView } from './view';

	/**
	 * The finish of a part, as an actor: the code returns its answer. A warm frame, the title (`name`
	 * and the part), and the answer at the body's centre after `part N =` (`arrow`), on odometer wheels,
	 * hidden on the developer's input. It lands (`land`, its opacity, growing in from small with
	 * `grow`), flares once (`flare`, a brightness), and fades as it leaves. `value` is the number shown
	 * now, so a day can roll it up as counts land. `answer` replaces the wheels for a moment (a cursor
	 * waiting for the first count); `over` draws on top, given the answer's centre and font (tags flying
	 * into the sum, a slot they post into). By default it lands over the first half of its entrance and
	 * flares in the middle; `draw` traces the frame in (0 to 1) and `ink` fades the title.
	 */
	let {
		view,
		name,
		value,
		arrow = true,
		band = TITLE,
		font,
		land,
		grow = false,
		flare,
		draw = 1,
		ink = 1,
		tone,
		answer,
		over
	}: {
		view: ActorView;
		name: string;
		value: number | null;
		arrow?: boolean;
		band?: number;
		font?: number;
		land?: number;
		grow?: boolean;
		flare?: number;
		draw?: number;
		ink?: number;
		tone?: Tone;
		answer?: Snippet;
		over?: Snippet<[{ mid: { x: number; y: number }; font: number }]>;
	} = $props();

	const part = $derived((view.leaving ? view.prev.part : view.now.part) ?? 1);
	const box = $derived(titled(view.size, band));
	const px = $derived(font ?? finishFont(view.size, band));
	const shown = $derived(land ?? (view.entering ? easeOut(within(view.t, 0, 0.5)) : 1));
	const glow = $derived(flare ?? (view.entering ? glowLevel(within(view.t, 0.35, 0.65)) : 1));
	const fade = $derived(view.leaving ? 1 - within(view.t, 0, 0.6) : 1);
</script>

<div class="finish" style:opacity={fade}>
	<span class="frame" style:transform={draw < 1 ? `scaleX(${draw})` : null} style:opacity={draw > 0 ? 1 : 0}></span>
	<ActorTitle {name} note="part {part}" opacity={ink} />
	<!-- It lands where it stands: grown in from small, so it never passes over the title. -->
	<div
		class="answer"
		style:top="{box.mid.y}px"
		style:font-size="{px}px"
		style:transform="translate(-50%, -50%){grow ? ` scale(${0.6 + 0.4 * shown})` : ''}"
		style:opacity={shown}
		style:filter={flareFilter(glow)}
		style:text-shadow={textGlow('warm')}
	>
		{#if arrow}<span class="arrow">part {part} =</span>{/if}
		{#if view.mine || value === null}
			<Redact hidden width={4} />
		{:else if answer}
			{@render answer()}
		{:else}
			<Counter {value} size={px * 0.9} {tone} />
		{/if}
	</div>
	{@render over?.({ mid: box.mid, font: px })}
</div>

<style>
	.finish {
		position: absolute;
		inset: 0;
	}
	.frame {
		position: absolute;
		inset: 0;
		border: 1px solid color-mix(in srgb, var(--warm-a) 40%, transparent);
		transform-origin: 0 50%;
	}
	.answer {
		position: absolute;
		left: 50%;
		display: inline-flex;
		align-items: center;
		gap: 12px;
		font-family: var(--pixel);
		color: var(--warm-a);
		white-space: nowrap;
	}
	.arrow {
		color: var(--cool-b);
		font-size: 0.75em;
	}
</style>
