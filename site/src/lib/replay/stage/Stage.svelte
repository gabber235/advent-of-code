<script lang="ts">
	import { easeInOut } from '../motion/motion';
	import ActorBox from './ActorBox.svelte';
	import { slotRects, type Rect } from './layout';
	import type { Actor, Staging, StageState, StageStep } from './stage';
	import type { ActorView, Renderers } from './view';

	/**
	 * The stage itself: every actor on it in its slot, drawn by the renderer of its kind, plus the actors
	 * that left on this step, still standing where they were, playing their exit. The slots in use share
	 * the stage; once the leavers are gone, the others glide into their new room over the step's `glide`,
	 * driven by the step's own time, so a seek or a frozen frame shows the same moment.
	 */
	let {
		script,
		now,
		prev,
		t,
		ms = 0,
		mine,
		steps,
		renderers
	}: {
		script: Staging;
		now: StageState;
		prev: StageState;
		t: number;
		/** How long the move into this step lasts on screen, in ms. */
		ms?: number;
		mine: boolean;
		steps: readonly StageStep[];
		renderers: Renderers;
	} = $props();

	let w = $state(0);
	let h = $state(0);

	const rects = $derived(slotRects(script.slots, now.actors.map((a) => a.slot), w, h));
	const before = $derived(slotRects(script.slots, prev.actors.map((a) => a.slot), w, h));
	/** How far the actors that stay have glided to their new layout, eased. */
	const k = $derived.by(() => {
		const { start, end } = now.glide;
		if (end <= start) return t >= start ? 1 : 0;
		return easeInOut(Math.max(0, Math.min(1, (t - start) / (end - start))));
	});

	const own = (id: string) => {
		const b = now.beats[id];
		return b ? Math.max(0, Math.min(1, (t - b.start) / Math.max(1e-6, b.end - b.start))) : t;
	};

	const same = (a: Rect, b: Rect) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5;
	const mix = (a: Rect, b: Rect, f: number): Rect => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, w: a.w + (b.w - a.w) * f, h: a.h + (b.h - a.h) * f });

	/** The box an actor comes from this step, when it stays on stage and its box changes. */
	function from(actor: Actor): Rect | null {
		const was = prev.actors.find((a) => a.id === actor.id);
		if (!was || prev.index !== now.index - 1) return null;
		const a = before[was.slot];
		return same(a, rects[actor.slot]) ? null : a;
	}

	/** Where an actor stands now: an entering one in its new room, one that stays on its glide there. */
	function shown(actor: Actor): Rect {
		const a = from(actor);
		return a ? mix(a, rects[actor.slot], k) : rects[actor.slot];
	}

	const waiting = (actor: Actor) => actor.since === now.index && !!now.beats[actor.id] && t < now.beats[actor.id].start;

	function place(id: string): Rect | null {
		const on = now.actors.find((a) => a.id === id);
		if (on) return shown(on);
		const gone = now.left.find((a) => a.id === id);
		return gone ? before[gone.slot] : null;
	}

	function view(actor: Actor, leaving: boolean, size: { w: number; h: number }): ActorView {
		const was = leaving ? null : from(actor);
		return {
			actor,
			now,
			prev,
			rect: leaving ? before[actor.slot] : rects[actor.slot],
			size,
			stage: { w, h },
			glide: was && k < 1 ? { from: was, k } : null,
			origin: actor.from && actor.since === now.index ? before[actor.from.slot] : null,
			entering: actor.since === now.index,
			leaving,
			t: own(actor.id),
			ms,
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
			{#if render}
				<ActorBox rect={before[actor.slot]}>
					{#snippet children(size)}{@render render(view(actor, true, size))}{/snippet}
				</ActorBox>
			{/if}
		{/each}
		{#each now.actors as actor (actor.id)}
			{@const render = renderers[actor.kind]}
			<!-- An actor that enters on this step is not on stage until its beat begins. -->
			{#if render && !waiting(actor)}
				<ActorBox rect={shown(actor)}>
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
