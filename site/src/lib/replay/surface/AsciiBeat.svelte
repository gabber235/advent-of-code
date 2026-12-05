<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { Clock } from '../mark/clock.svelte';
	import AsciiGrid from './AsciiGrid.svelte';
	import { beatTime, fitFrame, frameGlow, frameTone, type Beat } from './beat';

	/**
	 * Plays a `Beat` on an `AsciiGrid`, scaled so its grid fills the width it is given. It shows the still
	 * while `playing` is false and under reduced motion; while it plays, a frame strip that freezes the
	 * clocks steps it.
	 */
	let { beat, playing = true, label }: { beat: Beat; playing?: boolean; label?: string } = $props();

	const clock = new Clock();
	const t = $derived(beatTime(beat, clock.now, playing && !prefersReducedMotion.current));
	const frame = $derived(beat.frame(t));
	const lines = $derived(fitFrame(frame, beat.cols, beat.rows));
	const tone = $derived(frameTone(frame));
	const glow = $derived(frameGlow(frame));

	/** One grid row's width at 100px, measured, so the font scales to the box whatever the font's advance. */
	let probe = $state(0);
	let width = $state(0);
	const size = $derived(probe && width ? Math.floor(((width * 100) / probe) * 100) / 100 : 16);
</script>

<div class="beat" bind:clientWidth={width}>
	<span class="probe" aria-hidden="true" bind:offsetWidth={probe}>{'M'.repeat(beat.cols)}</span>
	<AsciiGrid {lines} {tone} {glow} {size} {label} />
</div>

<style>
	.beat {
		position: relative;
		width: 100%;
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
