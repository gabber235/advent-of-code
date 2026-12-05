<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { Clock, frozen } from '#lib/replay/mark/clock.svelte.js';
	import AsciiGrid from '#lib/replay/surface/AsciiGrid.svelte';
	import { fitFrame, frameGlow, frameTone } from '#lib/replay/surface/beat.js';
	import { fitCore, narrowHeight, type PanelScene } from '#lib/scene.js';

	/**
	 * Plays a day's panel scene to fill its box in big type: the core (of the scene's `core` and
	 * `cores`) that lands at the largest font (up to `max`), and as many cells as fill the box at that
	 * font. `need` reports the height the scene asks for at this width on a phone or tablet
	 * (`narrowHeight`), for a page that lets the panel grow.
	 */
	let {
		scene,
		hovered = false,
		max = 44,
		need = $bindable()
	}: { scene: PanelScene; hovered?: boolean; max?: number; need?: number } = $props();

	// A scene keeps its still for the panel's life; the clock takes it once.
	const clock = new Clock({ still: untrack(() => scene.STILL) });

	/** VT323's advance per px of font size, measured once on a probe of 100 cells at 100px. */
	let probe = $state(0);
	let width = $state(0);
	let height = $state(0);
	const advance = $derived(probe ? probe / 10_000 : 0.4);
	const fit = $derived(fitCore(scene, width, height, advance, max));
	const size = $derived(fit.size);
	const grid = $derived({
		cols: Math.max(fit.core.cols, Math.floor(width / (size * advance))),
		rows: Math.max(fit.core.rows, Math.floor(height / size)),
		core: fit.core
	});
	$effect(() => {
		need = width && probe ? Math.ceil(narrowHeight(scene, width, advance)) : undefined;
	});

	/** When the pointer came on, on this panel's clock. */
	let since: number | null = $state(null);
	/**
	 * The last time the pointer came or went, and the hover that played before it (its `since`, or
	 * null for idle), so the new picture can draw in over the old one.
	 */
	let change: { at: number; from: number | null } | null = $state(null);
	let mounted = false;
	$effect(() => {
		// Follows only `hovered`; reading the running clock here would restart the hover every frame.
		const on = hovered;
		untrack(() => {
			const now = clock.now;
			// A panel that mounts hovered (the kit's boxes) has nothing to draw in over.
			if (mounted) change = { at: now, from: since };
			mounted = true;
			since = on ? now : null;
		});
	});
	/**
	 * Ms since a motion started at `start`. Under the freeze hook every motion stands at the frozen
	 * time since it started (docs/extras/tools.md), so a hover begun by a capture tool's action starts
	 * at 0 there too, not at the page clock's frozen time less the moment the pointer came.
	 */
	const elapsed = (start: number) => (typeof frozen.time === 'number' ? frozen.time : clock.now - start);
	const hoverAt = (start: number | null) =>
		start === null ? null : prefersReducedMotion.current ? scene.HOVER_STILL : elapsed(start) % scene.HOVER;
	const t = $derived(((clock.now % scene.PERIOD) + scene.PERIOD) % scene.PERIOD);
	/** How long the new picture takes to draw in over the old, a row at a time, as a CRT beam does. */
	const WIPE = 200;
	const frame = $derived.by(() => {
		const now = scene.frame(t, grid, hoverAt(since));
		if (!change || prefersReducedMotion.current) return now;
		const u = elapsed(change.at) / WIPE;
		if (u >= 1) return now;
		const old = scene.frame(t, grid, hoverAt(change.from));
		const drawn = Math.floor(Math.max(0, u) * grid.rows);
		return {
			lines: now.lines.map((line, y) => (y < drawn ? line : old.lines[y])),
			tones: now.tones?.map((row, y) => (y < drawn ? row : old.tones?.[y] ?? row)),
			glows: wiped(now.glows, old.glows, drawn)
		};
	});
	/** The rows above the beam from the new picture, the rest from the old; none when neither has lights. */
	function wiped<T>(now: readonly T[] | undefined, old: readonly T[] | undefined, drawn: number): T[] | undefined {
		if (!now && !old) return undefined;
		return Array.from({ length: grid.rows }, (_, y) => (y < drawn ? now?.[y] : old?.[y]) as T);
	}
	const lines = $derived(fitFrame(frame, grid.cols, grid.rows));
	const tone = $derived(frameTone(frame));
	const glow = $derived(frameGlow(frame));
</script>

<div class="scene" bind:clientWidth={width} bind:clientHeight={height} aria-hidden="true">
	<span class="probe" bind:offsetWidth={probe}>{'M'.repeat(100)}</span>
	{#if width && height}<AsciiGrid {lines} {tone} {glow} {size} />{/if}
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
