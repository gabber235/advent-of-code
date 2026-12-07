<script lang="ts">
	import { easeIn, easeOut, lerp, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, type ActorView } from '#lib/replay/stage/index.js';
	import { chainLayout } from './chain';
	import Icon from './Icon.svelte';
	import { world } from './model';

	/**
	 * The chain of calls still open, as name tags clipped on a cord: `position("SHOVEL")` on the left,
	 * each call it makes clipped on to the right of it, so the chain grows while the finger works back
	 * from the shovel and pays back as the spots fill in. A new tag drops onto the cord and clips on;
	 * the tag of the call running now is warm. A returning call's tag leaves the cord (the field flies
	 * it to its pin). On the developer's input the tags carry no names, only their clue's kind.
	 */
	let { view }: { view: ActorView } = $props();

	const index = $derived(view.now.index);
	const kf = $derived(world(view.steps));
	const w = $derived(kf.at(index));
	const was = $derived(kf.at(view.prev.index));
	const chain = $derived(w.chain);
	const stepping = $derived(view.prev.index === index - 1 && view.t < 1);
	/** A tag clipped on this step (the chain grew): it drops onto the cord. */
	const grew = $derived(stepping && chain.length > was.chain.length);
	const lay = $derived(chainLayout(view.size, Math.max(chain.length, stepping ? was.chain.length : 0)));
	const was_lay = $derived(chainLayout(view.size, was.chain.length));
	/** The tags glide to their new width when the chain outgrows its room. */
	const k = $derived(stepping ? easeOut(within(view.t, 0, 0.6)) : 1);
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const rise = $derived(view.entering ? 1 - easeOut(view.t) : 0);
	const font = $derived(Math.max(11, Math.min(16, lay.h * 0.7)));
	const label = (name: string | null, i: number) => (name ?? (i === 0 ? 'SHOVEL' : null));
</script>

<div class="chain" style:transform="{off.transform} translateY({rise * 16}px)" style:filter={off.filter} style:opacity={view.entering ? Math.min(1, view.t * 2) : off.fade}>
	<ActorTitle name="position" type="call stack" note={chain.length} typeShown={view.size.w > 280} />
	{#if chain.length}
		{@const end = lerp(was_lay.x(Math.max(0, was.chain.length - 1)), lay.x(chain.length - 1), k)}
		<span class="cord" style:top="{lay.cord}px" style:width="{Math.max(0, end - 4)}px"></span>
	{/if}
	{#each chain as call, i (i)}
		{@const dropping = grew && i === chain.length - 1}
		{@const d = dropping ? easeIn(within(view.t, 0, 0.55)) : 1}
		{@const x = i < was.chain.length && stepping ? lerp(was_lay.x(i), lay.x(i), k) : lay.x(i)}
		{@const text = label(call.name, i)}
		<span
			class="tag"
			class:now={i === chain.length - 1}
			style:transform="translate({x - lay.w / 2}px, {lay.y - lay.h / 2 - (1 - d) * 26}px)"
			style:width="{lay.w}px"
			style:height="{lay.h}px"
			style:font-size="{font}px"
		>
			<span class="clip" style:height="{lay.y - lay.h / 2 - lay.cord}px"></span>
			{#if text && !(view.mine && i > 0) && text.length * font * 0.5 + 6 <= lay.w}
				<span class="text">{text}</span>
			{:else if call.kind}
				<Icon kind={call.kind} size={Math.round(font * 0.7)} tone="currentColor" />
			{:else}
				<span class="text">·</span>
			{/if}
		</span>
	{/each}
</div>

<style>
	.chain {
		position: absolute;
		inset: 0;
		transform-origin: 50% 50%;
	}
	.cord {
		position: absolute;
		left: 8px;
		height: 0;
		border-top: 2px solid var(--line);
	}
	.tag {
		position: absolute;
		left: 0;
		top: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		border: 1px solid var(--cool-mid);
		background: var(--panel, #04110d);
		white-space: nowrap;
		overflow: visible;
	}
	.tag.now {
		color: var(--warm-a);
		border-color: var(--warm-a);
		box-shadow: 0 0 6px color-mix(in srgb, var(--warm-a) 45%, transparent);
	}
	.clip {
		position: absolute;
		left: 50%;
		bottom: 100%;
		width: 2px;
		margin-left: -1px;
		background: var(--line);
	}
	.text {
		overflow: hidden;
		max-width: 100%;
	}
</style>
