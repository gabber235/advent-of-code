<script lang="ts">
	import Redact from '../timeline/Redact.svelte';
	import { isHidden, type Hidden } from '../timeline/redact';
	import { arc, easeIn, easeOut, DURATION } from '../motion/motion';
	import { SizeTween } from '../motion/size.svelte';
	import type { Tone } from '../surface/ascii';
	import { slot, type BucketItem } from './buckets';
	import { phase } from './structural-motion';
	import { mix, toneVar, Transit } from './transit.svelte';

	/**
	 * Hash map boxes in a row of bins. An item put in drops into its box under its own weight and the box
	 * shudders as it lands; an item taken out is lifted up and away; the items above slide down to close
	 * the gap one after another. An item whose text changed flips over like a split flap sign. An item
	 * moving to another box is thrown across in an arc. When the fullest bin gains or loses a row, every
	 * bin deepens or shallows smoothly (`SizeTween`).
	 */
	let {
		buckets,
		labels,
		perRow = 1,
		chip = 46,
		duration = DURATION.small * 2.5,
		label
	}: {
		buckets: readonly (readonly BucketItem[])[];
		labels?: readonly string[];
		/** Items side by side in a box. */
		perRow?: number;
		/** Item width in px; its height is 20. */
		chip?: number;
		duration?: number;
		label: string;
	} = $props();

	let width = $state(320);
	const H = 20;
	const GAP = 10;
	const PAD = 4;
	/** The line under a bin holding its name. */
	const LABEL = 16;

	const move = new Transit(
		() => buckets,
		() => duration
	);
	const t = $derived(move.t);

	const boxW = $derived(chip * perRow + PAD * 2);
	const perLine = $derived(Math.max(1, Math.floor((width + GAP) / (boxW + GAP))));
	/** The bins' depth follows the fullest bin, gliding (not jumping) when it gains or loses a row. */
	const depth = new SizeTween(
		() => Math.max(2, ...buckets.map((b) => Math.ceil(b.length / perRow))) * (H + 2) + PAD * 2 + 2,
		() => duration
	);
	const boxH = $derived(depth.value);
	const lineH = $derived(boxH + 22 + GAP);
	/** Every line of bins, the last one down to the bottom of its names, with room above the first for items lifted out. */
	const lines = $derived(Math.ceil(buckets.length / perLine));
	const totalH = $derived((lines - 1) * lineH + H + 4 + boxH + 2 + LABEL);
	const offsetX = $derived((width - (Math.min(perLine, buckets.length) * (boxW + GAP) - GAP)) / 2);

	const boxAt = (b: number) => ({ x: offsetX + (b % perLine) * (boxW + GAP), y: Math.floor(b / perLine) * lineH + H + 4 });
	const itemAt = (b: number, i: number) => {
		const box = boxAt(b);
		const s = slot(i, perRow);
		return { x: box.x + PAD + s.col * chip, y: box.y + boxH - PAD - 2 - (s.row + 1) * (H + 2) };
	};

	type Drawn = { key: string | number; text?: string | Hidden; tone?: Tone; x: number; y: number; flip: number; pluck?: number; opacity: number; flying: boolean };

	const drawn = $derived.by(() => {
		const { from, to } = move;
		const still = from === to;
		const where = new Map<string | number, { b: number; i: number; item: BucketItem }>();
		from.forEach((items, b) => items.forEach((item, i) => where.set(item.key, { b, i, item })));
		const out: Drawn[] = [];
		const kept = new Set<string | number>();
		const shudder = new Map<number, number>();
		to.forEach((items, b) =>
			items.forEach((item, i) => {
				kept.add(item.key);
				const end = itemAt(b, i);
				const old = where.get(item.key);
				if (still) return out.push({ ...item, ...end, flip: 0, opacity: 1, flying: false });
				if (!old) {
					// Dropped in from above the box, faster as it falls.
					const k = easeIn(phase(t, 0, 0.6));
					const top = boxAt(b).y - H - 6;
					if (t >= 0.6) shudder.set(b, phase(t, 0.6, 0.9));
					return out.push({ ...item, x: end.x, y: mix(top, end.y, k), flip: 0, opacity: Math.min(1, t * 6), flying: t < 0.6 });
				}
				const a = itemAt(old.b, old.i);
				const flip = old.item.text !== item.text ? phase(t, 0.1, 0.7) : 0;
				if (old.b !== b) {
					const p = arc(a, end, phase(t, 0, 0.85), 40);
					return out.push({ ...item, x: p.x, y: p.y, flip: 0, opacity: 1, flying: t < 0.85 });
				}
				// Slides down to close a gap, a little after the one below it.
				const k = easeOut(phase(t, 0.4 + i * 0.06, 0.9 + i * 0.03));
				out.push({ ...item, text: flip < 0.5 && flip > 0 ? old.item.text : item.text, x: mix(a.x, end.x, k), y: mix(a.y, end.y, k), flip, opacity: 1, flying: false });
			})
		);
		if (!still)
			for (const [key, { b, i, item }] of where) {
				if (kept.has(key)) continue;
				// Plucked toward the viewer (it grows a little, in front of the rest), then lifted out over
				// the mouth of its box and gone, never above the top of the frame.
				const a = itemAt(b, i);
				const pluck = easeOut(phase(t, 0, 0.3));
				const rise = easeIn(phase(t, 0.25, 0.75));
				const mouth = Math.max(0, boxAt(b).y - H - 4);
				if (t < 0.75) out.push({ ...item, x: a.x, y: mix(a.y, mouth, rise), flip: 0, pluck, opacity: 1 - phase(t, 0.5, 0.75), flying: true });
			}
		return { items: out, shudder };
	});
</script>

<div
	class="buckets"
	bind:clientWidth={width}
	role="img"
	aria-label={label}
	style:height="{totalH}px"
	style:--chip="{chip}px"
	style:--h="{H}px"
	style:--label="{LABEL}px"
>
	{#each buckets as _, b (b)}
		{@const box = boxAt(b)}
		{@const s = drawn.shudder.get(b) ?? 0}
		<div
			class="box"
			style:transform="translate({box.x + (s > 0 && s < 1 ? Math.round(Math.sin(s * Math.PI * 4) * 2 * (1 - s)) : 0)}px, {box.y}px)"
			style:width="{boxW}px"
			style:height="{boxH}px"
		></div>
		<span class="label" style:transform="translate({box.x}px, {box.y + boxH + 2}px)" style:width="{boxW}px">{labels?.[b] ?? b}</span>
	{/each}
	{#each drawn.items as item (item.key)}
		<div
			class="item"
			class:flying={item.flying}
			style:transform="translate({item.x}px, {item.y}px) scale({1 + 0.15 * (item.pluck ?? 0)}, {(1 + 0.15 * (item.pluck ?? 0)) * (item.flip > 0 ? Math.abs(Math.cos(item.flip * Math.PI)) : 1)})"
			style:opacity={item.opacity}
			style:--c={toneVar(item.tone, 'cool')}
		>
			{#if isHidden(item.text)}<Redact value={item.text} width={4} />{:else}{item.text ?? item.key}{/if}
		</div>
	{/each}
</div>

<style>
	.buckets {
		position: relative;
		width: 100%;
		font-family: var(--pixel);
	}
	/* A bin: open at the top, a floor and two walls. */
	.box {
		position: absolute;
		top: 0;
		left: 0;
		border: 1px solid var(--line);
		border-top: none;
		background: linear-gradient(transparent, rgba(27, 80, 71, 0.18));
	}
	.label {
		position: absolute;
		top: 0;
		left: 0;
		text-align: center;
		font-size: 13px;
		line-height: var(--label);
		color: var(--dim);
		text-shadow: none;
	}
	.item {
		position: absolute;
		top: 0;
		left: 0;
		width: calc(var(--chip) - 2px);
		height: var(--h);
		display: grid;
		place-items: center;
		font-size: 16px;
		line-height: 1;
		white-space: nowrap;
		overflow: hidden;
		color: var(--c);
		background: color-mix(in srgb, var(--c) 12%, var(--bg));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 60%, transparent);
		transform-origin: 50% 50%;
	}
	.item.flying {
		z-index: 3;
		filter: drop-shadow(0 0 4px color-mix(in srgb, var(--c) 60%, transparent));
	}
</style>
