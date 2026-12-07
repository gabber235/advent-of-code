<script lang="ts">
	import { easeIn, easeOut, lerp, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, wave, type ActorView } from '#lib/replay/stage/index.js';
	import { chainLayout, flies, type ChainLayout } from './chain';
	import Icon from './Icon.svelte';
	import { world, type Kind } from './model';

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
	/** Moving forward into this step (one step, or a merged beat of several): the chain re-spaces over the move. */
	const stepping = $derived(view.prev.index < index && view.t < 1);
	/** How many tags stay clipped through the move (the calls open before and after it); past them, tags clip on or leave. */
	const kept = $derived.by(() => {
		if (!stepping) return chain.length;
		let i = 0;
		while (i < chain.length && i < was.chain.length && chain[i].key === was.chain[i].key) i++;
		return i;
	});
	const lay = $derived(chainLayout(view.size, chain.length));
	const was_lay = $derived(chainLayout(view.size, stepping ? was.chain.length : chain.length));
	/** The tags and the cord glide to their new width and places when the chain outgrows its room or shrinks back into it. */
	const k = $derived(stepping ? easeOut(within(view.t, 0, 0.6)) : 1);
	const tagW = $derived(lerp(was_lay.w, lay.w, k));
	/** Where the cord reaches: the last tag; it pays out from its knot as the first tag clips on and reels back in as the last one leaves. */
	const reach = (l: ChainLayout, n: number) => (n ? l.x(n - 1) : 4);
	/**
	 * The tags of calls that returned in this move, when the field does not fly them to their pins (a
	 * step too short to see a flight, or a merged beat of several returns): each unclips and drops off
	 * the cord where it hung, the deepest first, so none ever just vanishes.
	 */
	const unclipped = $derived.by(() => {
		if (!stepping || kept >= was.chain.length || flies(view)) return [];
		const n = was.chain.length - kept;
		return was.chain.slice(kept).map((call, j) => {
			const i = kept + j;
			return { call, i, x: was_lay.x(i), k: easeIn(wave(within(view.t, 0, 0.7), n - 1 - j, n, { flight: 0.6 })) };
		});
	});
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const rise = $derived(view.entering ? 1 - easeOut(view.t) : 0);
	const font = $derived(Math.max(11, Math.min(16, lay.h * 0.7)));
	const label = (name: string | null, i: number) => (name ?? (i === 0 ? 'SHOVEL' : null));
	/** What a tag shows: its name when it fits (never on the developer's input), else its clue's kind. */
	const face = (call: { name: string | null; kind: Kind | null }, i: number, width: number) => {
		const text = label(call.name, i);
		if (text && !(view.mine && i > 0) && text.length * font * 0.5 + 6 <= width) return { text, kind: null };
		return { text: call.kind ? null : '·', kind: call.kind };
	};
</script>

{#snippet tagFace(f: { text: string | null; kind: Kind | null })}
	{#if f.text}
		<span class="text">{f.text}</span>
	{:else if f.kind}
		<Icon kind={f.kind} size={Math.round(font * 0.7)} tone="currentColor" />
	{/if}
{/snippet}

<div class="chain" style:transform="{off.transform} translateY({rise * 16}px)" style:filter={off.filter} style:opacity={view.entering ? Math.min(1, view.t * 2) : off.fade}>
	<ActorTitle name="position" type="call stack" note={chain.length} typeShown={view.size.w > 280} />
	{#if chain.length || (stepping && was.chain.length)}
		{@const end = lerp(reach(was_lay, stepping ? was.chain.length : chain.length), reach(lay, chain.length), k)}
		<span class="cord" style:top="{lay.cord}px" style:width="{Math.max(0, end - 4)}px"></span>
	{/if}
	{#each chain as call, i (i)}
		<!-- Each tag clipped on in this move drops onto the cord, one after another in a merged beat. -->
		{@const dropping = i >= kept}
		{@const d = dropping ? easeIn(wave(within(view.t, 0, 0.7), i - kept, chain.length - kept, { flight: 0.6 })) : 1}
		{@const x = dropping ? lay.x(i) : lerp(was_lay.x(i), lay.x(i), k)}
		<span
			class="tag"
			class:now={i === chain.length - 1}
			style:transform="translate({x - tagW / 2}px, {lay.y - lay.h / 2 - (1 - d) * 26}px)"
			style:width="{tagW}px"
			style:height="{lay.h}px"
			style:font-size="{font}px"
		>
			<span class="clip" style:height="{lay.y - lay.h / 2 - lay.cord}px"></span>
			{@render tagFace(face(call, i, Math.min(was_lay.w, lay.w)))}
		</span>
	{/each}
	{#each unclipped as u (u.i)}
		<span
			class="tag now"
			style:transform="translate({u.x - was_lay.w / 2}px, {lay.y - lay.h / 2 + u.k * lay.h * 1.2}px)"
			style:width="{was_lay.w}px"
			style:height="{lay.h}px"
			style:font-size="{font}px"
			style:opacity={1 - u.k}
		>
			{@render tagFace(face(u.call, u.i, was_lay.w))}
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
