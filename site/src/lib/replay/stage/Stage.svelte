<script lang="ts">
	import ActorBox from './ActorBox.svelte';
	import { isSlot, slotRects, type Rect } from './layout';
	import type { Actor, StageState, StageStep } from './stage';
	import type { ActorView, Renderers } from './view';

	/**
	 * The stage itself: every actor on it in its slot, drawn by the renderer of its kind, plus the actors
	 * that left on this step, still standing where they were, playing their exit. The slots in use share
	 * the stage; when one empties, the others glide into its room.
	 */
	let {
		now,
		prev,
		t,
		mine,
		steps,
		renderers
	}: {
		now: StageState;
		prev: StageState;
		t: number;
		mine: boolean;
		steps: readonly StageStep[];
		renderers: Renderers;
	} = $props();

	let w = $state(0);
	let h = $state(0);

	const rects = $derived(slotRects(now.actors.map((a) => a.slot), w, h));
	const before = $derived(slotRects(prev.actors.map((a) => a.slot), w, h));
	const rectIn = (all: Record<string, Rect>, slot: string) => (isSlot(slot) ? all[slot] : all.main);

	function view(actor: Actor, leaving: boolean, size: { w: number; h: number }): ActorView {
		const rect = leaving ? rectIn(before, actor.slot) : rectIn(rects, actor.slot);
		return {
			actor,
			now,
			prev,
			rect,
			size,
			origin: actor.from && actor.since === now.index ? rectIn(before, actor.from.slot) : null,
			entering: actor.since === now.index,
			leaving,
			t,
			mine,
			steps
		};
	}
</script>

<div class="stage" bind:clientWidth={w} bind:clientHeight={h}>
	{#if w > 0}
		{#each now.left as actor (actor.id)}
			{@const render = renderers[actor.kind]}
			{#if render}
				<ActorBox rect={rectIn(before, actor.slot)}>
					{#snippet children(size)}{@render render(view(actor, true, size))}{/snippet}
				</ActorBox>
			{/if}
		{/each}
		{#each now.actors as actor (actor.id)}
			{@const render = renderers[actor.kind]}
			{#if render}
				<ActorBox rect={rectIn(rects, actor.slot)}>
					{#snippet children(size)}{@render render(view(actor, false, size))}{/snippet}
				</ActorBox>
			{/if}
		{/each}
	{/if}
</div>

<style>
	.stage {
		position: relative;
		min-height: 0;
		height: 100%;
		overflow: hidden;
	}
</style>
