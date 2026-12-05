<script lang="ts">
	import { untrack } from 'svelte';
	import Redact from '../timeline/Redact.svelte';
	import { isHidden, type Hidden } from '../timeline/redact';
	import Grow from '../motion/Grow.svelte';
	import { DURATION, easeOut } from '../motion/motion';
	import { Transit } from '../space/transit.svelte';
	import { css, type Ink } from '../mark/tone';
	import { digitsOf, rollDigits } from './meter';

	/**
	 * A count on the wheels of a mechanical odometer. A small change rolls through every value with
	 * the carries turning the wheels above; a big jump rolls each wheel to its digit, units first and
	 * the rest following like a ripple, blurring while a wheel spins fast. Leading zeros stay on the
	 * wheels, dim, as on a real counter. A wheel gained or lost slides in or out at the left while the
	 * counter's box glides to its new width (`Grow`), so what sits beside it never jumps. A hidden value
	 * (see `hide`) shows as redacted noise instead.
	 */
	let {
		value,
		digits = 1,
		label,
		tone = 'cool',
		size = 28,
		duration = DURATION.small * 2
	}: {
		/** A whole number, or a hidden one on the developer's input. */
		value: number | Hidden;
		/** At least this many wheels. */
		digits?: number;
		label?: string;
		/** The digits' colour: an Aurora tone name (`cool`, `warm`, `deep`, `violet`, ...) or a token. */
		tone?: Ink;
		/** Digit height in px. */
		size?: number;
		duration?: number;
	} = $props();

	const move = new Transit(
		() => value,
		() => duration
	);

	const numeric = (v: number | Hidden) => (isHidden(v) ? 0 : Math.round(v));
	const to = $derived(numeric(move.to));
	// A new value that comes while the wheels still turn rolls on from where they stand, not from the
	// value they were heading for, so a fast run never makes them jump. The roll starts from the value
	// shown, and each wheel's distance from where it stood (a big jump turns the wheels one by one, so
	// they need not show that value) closes over the move.
	let shown = numeric(untrack(() => value));
	let drawn: number[] = [];
	let heading = shown;
	let begin = shown;
	let offset: number[] = [];
	const from = $derived.by(() => {
		if (to !== heading) {
			begin = Math.round(shown);
			heading = to;
			const count = Math.max(digits, digitsOf(begin), digitsOf(to));
			const start = rollDigits(Math.abs(begin), Math.abs(to), 0, count);
			offset = start.map((w, i) => {
				const was = drawn[drawn.length - count + i];
				return was === undefined ? 0 : ((((was - w) % 10) + 15) % 10) - 5;
			});
		}
		return begin;
	});
	const count = $derived(Math.max(digits, digitsOf(from), digitsOf(to)));
	const wheels = $derived.by(() => {
		const t = Math.min(1, move.t);
		const rest = 1 - easeOut(t);
		return rollDigits(Math.abs(from), Math.abs(to), t, count).map((w, i) => w + (offset[i] ?? 0) * rest);
	});
	$effect.pre(() => {
		shown = from + (to - from) * easeOut(Math.min(1, move.t));
		drawn = wheels;
	});
	/** How fast each wheel turns now, for its blur. */
	const speed = $derived(move.t >= 1 ? wheels.map(() => 0) : rollDigits(Math.abs(from), Math.abs(to), Math.min(1, move.t + 0.03), count).map((w, i) => Math.abs(w - wheels[i]) / 0.03));
	const lead = $derived(count - digitsOf(Math.max(Math.abs(from), Math.abs(to))));
	/**
	 * A wheel the value needs only above `digits` shows only while it, or a wheel left of it, stands
	 * past zero: a count rolling up from 8 to 12 brings its tens wheel in as that wheel turns to 1, never
	 * a bright leading 0 first, and it fades out the same way rolling down.
	 */
	const shows = $derived.by(() => {
		let past = 0;
		return wheels.map((w, i) => {
			past = Math.max(past, Math.min(1, Math.abs(w)));
			return i < count - digits && i >= lead ? past : 1;
		});
	});
	const color = $derived(css(tone));
</script>

<span class="counter" style:--size="{size}px" style:--c={color}>
	{#if label}<span class="name">{label}</span>{/if}
	{#if isHidden(value)}
		<span class="redacted"><Redact {value} width={Math.max(4, digits)} /></span>
	{:else}
		<Grow anchor="end" {duration}>
			<span class="wheels" role="img" aria-label={String(value)}>
				{#if to < 0}<span class="sign">-</span>{/if}
				{#each wheels as w, i (count - i)}
					{@const turn = ((w % 10) + 10) % 10}
					<span class="wheel" class:lead={i < lead} style:opacity={shows[i] < 1 ? shows[i] : null}>
						<span class="strip" style:transform="translateY({-turn * size}px)" style:filter={speed[i] > 8 ? `blur(${Math.min(2, speed[i] / 25)}px)` : null}>
							{#each [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0] as d, j (j)}<span>{d}</span>{/each}
						</span>
					</span>
				{/each}
			</span>
		</Grow>
	{/if}
</span>

<style>
	.counter {
		display: inline-flex;
		align-items: baseline;
		gap: 8px;
		font-family: var(--pixel);
		line-height: 1;
	}
	.name {
		font-size: calc(var(--size) * 0.6);
		color: var(--dim);
		text-shadow: none;
	}
	.redacted {
		font-size: var(--size);
	}
	.wheels {
		display: inline-flex;
		gap: 1px;
	}
	.sign {
		font-size: var(--size);
		color: var(--c);
	}
	/* A wheel's window: one digit tall, the drum shaded top and bottom so it reads as round. */
	.wheel {
		position: relative;
		height: var(--size);
		width: calc(var(--size) * 0.55);
		overflow: hidden;
		background: rgba(27, 80, 71, 0.22);
		color: var(--c);
	}
	.wheel::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(rgba(2, 8, 6, 0.75), transparent 30%, transparent 70%, rgba(2, 8, 6, 0.75));
		pointer-events: none;
	}
	.wheel.lead {
		color: var(--dim);
		text-shadow: none;
	}
	.strip {
		display: flex;
		flex-direction: column;
		will-change: transform;
	}
	.strip span {
		height: var(--size);
		font-size: var(--size);
		text-align: center;
		line-height: var(--size);
	}
</style>
