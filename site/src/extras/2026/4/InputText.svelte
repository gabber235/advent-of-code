<script lang="ts">
	import { Progress, Redact, easeIn, easeInOut, redactWidth } from '#lib/replay/index.js';
	import { TypedInput, type ActorView } from '#lib/replay/stage/index.js';
	import { deckAt, LABEL, lerp, textLayout, within } from './deck';

	/**
	 * `input`, as the terminal printed it. It types itself in. In part 1 the code reads it a line at a
	 * time: the line being read is lit, and each character it takes goes dim as it lifts off to the
	 * quay. In part 2 the line breaks drop out one by one (`filter`), each falling away while the next
	 * line slides up to the end of the one before, until the lines are one ribbon; then `map` takes it
	 * character by character. When the code is done with it, it switches off like a picture tube. On
	 * the developer's input it is a hidden block over a bar of how far the code has read it.
	 */
	let { view }: { view: ActorView } = $props();

	const text = $derived(typeof view.actor.value === 'string' ? view.actor.value : null);
	const chars = $derived(text ? [...text.replaceAll('\n', '')] : []);
	const breaks = $derived(text ? text.split('\n').length - 1 : 0);

	const deck = $derived(deckAt(view.steps, view.leaving ? view.prev.index : view.now.index));
	const before = $derived(deckAt(view.steps, view.prev.index));
	const moving = $derived(!view.leaving && view.now.index === view.prev.index + 1);

	/** Line breaks out so far; a drop glides the text from the layout before it to the one after. */
	const dropK = $derived(deck.ev === 'drop' && moving ? easeInOut(within(view.t, 0.15, 0.75)) : 1);
	const lay = $derived(text ? textLayout(text, deck.dropped, view.size.w, view.size.h) : null);
	const was = $derived(text && deck.ev === 'drop' && moving ? textLayout(text, before.dropped, view.size.w, view.size.h) : lay);

	/** Which characters the code has taken: whole lines already read, then the current line so far (part 1), or the ribbon mapped so far (part 2). */
	const lineStarts = $derived.by(() => {
		const starts: number[] = [];
		let at = 0;
		for (const l of (text ?? '').split('\n')) {
			starts.push(at);
			at += l.length;
		}
		return starts;
	});
	const taken = $derived.by(() => {
		if (view.leaving) return chars.length;
		if (deck.part === 2) return deck.strip.length;
		const at = lineStarts[deck.current] ?? 0;
		return deck.current < 0 ? 0 : at + (deck.barcodes[deck.current]?.length ?? 0);
	});
	/** The newest character goes dim only as it lifts off, not a frame before. */
	const newest = $derived((deck.ev === 'parse' || deck.ev === 'map') && moving);
	const gone = (j: number) => j < taken - 1 || (j === taken - 1 && (!newest || view.t > 0.12));
	const lit = (j: number) => deck.part === 1 && lay !== null && deck.current >= 0 && lay.lineOf(j) === deck.current;

	function at(j: number) {
		const a = was!.at(j);
		const b = lay!.at(j);
		return { x: lerp(a.x, b.x, dropK), y: lerp(a.y, b.y, dropK) };
	}

	/** Line break `k`: standing at its line's end, falling away as it drops, then gone. */
	function brk(k: number) {
		if (k < deck.dropped - 1 || (k === deck.dropped - 1 && !(deck.ev === 'drop' && moving))) return null;
		const p = was!.breakAt(k);
		if (k === deck.dropped - 1) {
			const f = easeIn(within(view.t, 0, 0.7));
			return { x: p.x + f * lay!.cell * 0.4, y: p.y + f * lay!.cell * 1.6, r: f * 50, o: 1 - within(view.t, 0.35, 0.4) };
		}
		const q = lay!.breakAt(k);
		return { x: lerp(p.x, q.x, dropK), y: lerp(p.y, q.y, dropK), r: 0, o: 1 };
	}

	const share = $derived(deck.part === 2 ? deck.joined : deck.read);
</script>

<TypedInput {view} count={chars.length} at={(j) => lay!.at(j)} cell={lay?.cell ?? 0} hidden={!(text && lay)} type="String" band={LABEL}>
	{#snippet char(j)}
		{@const p = at(j)}
		<!-- Characters are drawn at least 10.5 px, the smallest that reads. -->
		<span class="ch" class:gone={gone(j)} class:lit={lit(j) && !gone(j)} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{Math.max(10.5, lay!.cell)}px">{chars[j]}</span>
	{/snippet}
	{#snippet over(shown)}
		{#if lay && (deck.part === 2 || (view.leaving && view.prev.part === 2))}
			{#each { length: breaks } as _, k (k)}
				{@const b = brk(k)}
				{#if b && shown >= chars.length}
					<span class="brk" style:left="{b.x}px" style:top="{b.y}px" style:width="{lay.cell * 0.5}px" style:height="{lay.cell * 0.45}px" style:opacity={b.o} style:transform="translate(-50%, -50%) rotate({b.r}deg)"></span>
				{/if}
			{/each}
		{/if}
	{/snippet}
	{#snippet secret()}
		<!-- A short band sets the hidden block and the bar side by side, each sized to its half, so neither is cut. -->
		{@const short = view.size.h < 130}
		<div class="secret" class:short style:width="{view.size.w - 24}px">
			<span class="noise"><Redact hidden width={redactWidth(short ? view.size.w / 2 : view.size.w, { per: 24, min: 3, max: 10 })} /></span>
			<Progress value={share / 100} blocks={Math.max(5, Math.min(16, Math.floor(((short ? view.size.w / 2 : view.size.w) - 40) / 14)))} label={deck.part === 2 ? 'joined' : 'read'} />
		</div>
	{/snippet}
</TypedInput>

<style>
	.ch {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		text-shadow: 0 0 6px var(--glow);
		transition:
			color 260ms var(--ease-out),
			text-shadow 260ms var(--ease-out);
	}
	/* The line being read glows warm, like the line under a reading lamp. */
	.ch.lit {
		color: var(--warm-a);
		text-shadow: 0 0 8px rgba(255, 226, 122, 0.55);
	}
	/* Taken: dim but still readable, so the text reads as the input it was. */
	.ch.gone {
		color: var(--dim);
		text-shadow: none;
	}
	/* A line break: a small return hook at the end of its line. */
	.brk {
		position: absolute;
		box-sizing: border-box;
		border-right: 2px solid var(--cool-mid);
		border-bottom: 2px solid var(--cool-mid);
	}
	.secret {
		display: grid;
		gap: 10px;
		justify-items: center;
	}
	.secret.short {
		grid-auto-flow: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
	}
	.noise {
		font-size: 20px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>
