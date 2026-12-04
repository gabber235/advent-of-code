<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { Clock } from '#lib/replay/mark/clock.svelte.js';
	import AsciiGrid from '#lib/replay/surface/AsciiGrid.svelte';
	import { fitFrame, frameTone } from '#lib/replay/surface/beat.js';
	import type { PanelScene } from '#lib/scene.js';

	/**
	 * Plays a day's panel scene to fill its box in big type: the largest font (up to `max`) at which the
	 * scene's core fits, and as many cells as fill the box at that font.
	 */
	let { scene, hovered = false, max = 44 }: { scene: PanelScene; hovered?: boolean; max?: number } = $props();

	// A scene keeps its still for the panel's life; the clock takes it once.
	const clock = new Clock({ still: untrack(() => scene.STILL) });

	/** VT323's advance per px of font size, measured once on a probe of 100 cells at 100px. */
	let probe = $state(0);
	let width = $state(0);
	let height = $state(0);
	const advance = $derived(probe ? probe / 10_000 : 0.4);
	const size = $derived(Math.max(8, Math.floor(Math.min(max, height / scene.core.rows, width / (scene.core.cols * advance)) * 2) / 2));
	const grid = $derived({
		cols: Math.max(scene.core.cols, Math.floor(width / (size * advance))),
		rows: Math.max(scene.core.rows, Math.floor(height / size))
	});

	/** When the pointer came on, on this panel's clock. */
	let since: number | null = $state(null);
	$effect(() => {
		// Follows only `hovered`; reading the running clock here would restart the hover every frame.
		const on = hovered;
		since = on ? untrack(() => clock.now) : null;
	});
	const hover = $derived(since === null ? null : prefersReducedMotion.current ? scene.HOVER_STILL : (clock.now - since) % scene.HOVER);
	const t = $derived(((clock.now % scene.PERIOD) + scene.PERIOD) % scene.PERIOD);
	const frame = $derived(scene.frame(t, grid, hover));
	const lines = $derived(fitFrame(frame, grid.cols, grid.rows));
	const tone = $derived(frameTone(frame));
</script>

<div class="scene" bind:clientWidth={width} bind:clientHeight={height} aria-hidden="true">
	<span class="probe" bind:offsetWidth={probe}>{'M'.repeat(100)}</span>
	{#if width && height}<AsciiGrid {lines} {tone} {size} />{/if}
</div>

<style>
	.scene {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
	}
	.probe {
		position: absolute;
		visibility: hidden;
		white-space: pre;
		font-family: var(--pixel);
		font-size: 100px;
		font-variant-ligatures: none;
	}
</style>
