<script lang="ts">
	import ActorBox from './ActorBox.svelte';
	import { slotRects, type Rect } from './layout';
	import type { Actor, Staging, StageState, StageStep } from './stage';
	import type { ActorView, Renderers } from './view';

	/**
	 * The stage itself: every actor on it in its slot, drawn by the renderer of its kind, plus the actors
	 * that left on this step, still standing where they were, playing their exit. The slots in use share
	 * the stage; once the leavers are gone (the step's `reflow`), the others glide into their new room.
	 */
	let {
		script,
		now,
		prev,
		t,
		mine,
		steps,
		renderers
	}: {
		script: Staging;
		now: StageState;
		prev: StageState;
		t: number;
		mine: boolean;
		steps: readonly StageStep[];
		renderers: Renderers;
	} = $props();

	let w = $state(0);
	let h = $state(0);

	const rects = $derived(slotRects(script.slots, now.actors.map((a) => a.slot), w, h));
	const before = $derived(slotRects(script.slots, prev.actors.map((a) => a.slot), w, h));
	const settled = $derived(t >= now.reflow);

	const own = (id: string) => {
		const b = now.beats[id];
		return b ? Math.max(0, Math.min(1, (t - b.start) / Math.max(1e-6, b.end - b.start))) : t;
	};

	/** Where an actor stands: an entering one in its new room; one that stays keeps its old place until the stage reflows. */
	function rectOf(actor: Actor): Rect {
		const was = prev.actors.find((a) => a.id === actor.id);
		return !was || settled ? rects[actor.slot] : before[was.slot];
	}

	function place(id: string): Rect | null {
		const on = now.actors.find((a) => a.id === id);
		if (on) return rectOf(on);
		const gone = now.left.find((a) => a.id === id);
		return gone ? before[gone.slot] : null;
	}

	function view(actor: Actor, leaving: boolean, rect: Rect, size: { w: number; h: number }): ActorView {
		return {
			actor,
			now,
			prev,
			rect,
			size,
			origin: actor.from && actor.since === now.index ? before[actor.from.slot] : null,
			entering: actor.since === now.index,
			leaving,
			t: own(actor.id),
			timeOf: own,
			place,
			mine,
			steps
		};
	}
</script>

<div class="stage" bind:clientWidth={w} bind:clientHeight={h}>
	{#if w > 0}
		{#each now.left as actor (actor.id)}
			{@const render = renderers[actor.kind]}
			{@const rect = before[actor.slot]}
			{#if render}
				<ActorBox {rect}>
					{#snippet children(size)}{@render render(view(actor, true, rect, size))}{/snippet}
				</ActorBox>
			{/if}
		{/each}
		{#each now.actors as actor (actor.id)}
			{@const render = renderers[actor.kind]}
			{@const rect = rectOf(actor)}
			{#if render}
				<ActorBox {rect}>
					{#snippet children(size)}{@render render(view(actor, false, rect, size))}{/snippet}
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
