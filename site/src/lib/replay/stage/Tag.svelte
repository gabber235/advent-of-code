<script lang="ts" module>
	/**
	 * The centre x that keeps a tag `width` px wide whole inside a box `w` px wide, `pad` px in from its
	 * edges, as near `x` as that allows (centred when the box is narrower than the tag).
	 */
	export function keepIn(x: number, width: number, w: number, pad = 2): number {
		const lo = width / 2 + pad;
		const hi = w - width / 2 - pad;
		return lo > hi ? w / 2 : Math.max(lo, Math.min(hi, x));
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { flareFilter } from '../surface/glow';

	/**
	 * A small tag laid over a picture: a count, a size, a value handed from one actor to another. It is
	 * centred on `x`, `y` (in its parent's px) and reads over anything under it: a `plate` is solid, dark,
	 * ringed in its tone; a `chip` is tinted in its tone. Given `within` (its box's size), it stays whole
	 * inside it, so on a phone it slides in from the edge instead of being cut. `transform` follows the
	 * centring (a squeeze into a slot, a hop), `glow` is a brightness (a flare, never a halo, so a tag
	 * handed between actors never changes size), and `z` lifts it over its neighbours.
	 */
	let {
		x,
		y,
		tone = 'var(--warm-a)',
		look = 'plate',
		size = 15,
		within,
		opacity = 1,
		glow = 1,
		transform = '',
		origin,
		z,
		children
	}: {
		x: number;
		y: number;
		/** A CSS colour. */
		tone?: string;
		look?: 'plate' | 'chip';
		/** Font size in px. */
		size?: number;
		within?: { w: number; h: number };
		opacity?: number;
		glow?: number;
		transform?: string;
		/** `transform-origin`, for a squeeze toward one edge. */
		origin?: string;
		z?: number;
		children: Snippet;
	} = $props();

	let width = $state(0);
	let height = $state(0);
	const left = $derived(within ? keepIn(x, width, within.w) : x);
	const top = $derived(within ? keepIn(y, height, within.h) : y);
</script>

<span
	class="tag {look}"
	bind:offsetWidth={width}
	bind:offsetHeight={height}
	style:--tone={tone}
	style:left="{left}px"
	style:top="{top}px"
	style:font-size="{size}px"
	style:line-height="{size - 1}px"
	style:opacity={opacity === 1 ? null : opacity}
	style:filter={flareFilter(glow)}
	style:transform="translate(-50%, -50%){transform ? ` ${transform}` : ''}"
	style:transform-origin={origin}
	style:z-index={z}>{@render children()}</span
>

<style>
	.tag {
		position: absolute;
		min-width: 14px;
		padding: 0 3px;
		box-sizing: border-box;
		font-family: var(--pixel);
		text-align: center;
		white-space: nowrap;
		color: var(--tone);
		border: 1px solid var(--tone);
	}
	.plate {
		background: rgba(4, 17, 10, 0.95);
	}
	.chip {
		border-color: color-mix(in srgb, var(--tone) 55%, transparent);
		background: color-mix(in srgb, var(--tone) 10%, transparent);
	}
</style>
