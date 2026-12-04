<script lang="ts">
	import type { DayExtras } from '#lib/extras.js';
	import GiftWrap from './GiftWrap.svelte';

	/**
	 * A comic panel's wrapping on the year page: the day's own unwrap (the one its code panel uses) or,
	 * without one, the default gift wrap, without its tag. While `opening` it plays at `speed` times its
	 * own pace, by setting the playback rate of the animations inside it, so the unwrap contract stays
	 * as it is; once every animation that ends has ended, `ondone` takes the wrapping away.
	 */
	let { unwrap, opening, speed = 2, ondone }: { unwrap?: DayExtras['unwrap']; opening: boolean; speed?: number; ondone: () => void } = $props();

	let box: HTMLElement | undefined = $state();
	let finished = false;
	function done() {
		if (finished) return;
		finished = true;
		ondone();
	}

	$effect(() => {
		if (!opening || !box) return;
		const el = box;
		let frame = 0;
		let frames = 0;
		// Every frame: speed up whatever has started (an unwrap can start parts late), and hand over
		// once all the animations that end are over. Endless ones (drifting fog) do not count.
		const step = () => {
			const all = el.getAnimations({ subtree: true });
			for (const a of all) if (a.playbackRate !== speed) a.playbackRate = speed;
			const ending = all.filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);
			if (++frames > 10 && ending.every((a) => a.playState === 'finished')) return done();
			frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	});
</script>

<div class="wrapping" bind:this={box} aria-hidden="true">
	{#if unwrap}
		{#await unwrap()}
			<span class="cover"></span>
		{:then { default: Unwrap }}
			<Unwrap {opening} onopened={done} />
		{/await}
	{:else}
		<GiftWrap {opening} />
	{/if}
</div>

<style>
	.wrapping {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
		overflow: hidden;
	}
	.cover {
		position: absolute;
		inset: 0;
		background: #06170f;
	}
	/* A day's own unwrap may hang a tag that speaks to the code panel ("unwrap the code"); a panel
	   on the calendar has no use for it. */
	.wrapping :global(.tag) {
		visibility: hidden;
	}
</style>
