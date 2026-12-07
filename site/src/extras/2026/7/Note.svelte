<script lang="ts">
	import { Redact, arc, easeIn, easeOut, followTape, lerp, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, titled, wave, type ActorView } from '#lib/replay/stage/index.js';
	import Icon from './Icon.svelte';
	import { shoves, track, world, type Card, type Kind } from './model';

	/**
	 * The hat Elf's note as clue cards in a column, one per line the code keeps. Part 1's `instructions`
	 * (`mode="note"`) holds one card per name: a card for a name already there takes its place and
	 * shoves the old card out, sideways and down onto a pile at the foot of the note. A finger then
	 * hops down the note to each card `position` asks for. Part 2's `rawInstructions` (`mode="clues"`)
	 * keeps every line, a repeat as a second card (its edge doubled), and the finger walks the loop.
	 * The column follows the finger (`followTape`: still while it stays in the middle 60%, centred once it
	 * leaves). On the developer's input a card shows only its kind; its name and numbers are hidden.
	 */
	let { view, mode }: { view: ActorView; mode: 'note' | 'clues' } = $props();

	const part = $derived(mode === 'note' ? 1 : 2);
	const index = $derived(view.now.index);
	const prevIndex = $derived(view.prev.index);
	const kf = $derived(world(view.steps));
	const w = $derived(kf.at(index));
	const was = $derived(kf.at(prevIndex));
	const cards = $derived<Card[]>(mode === 'note' ? w.cards : w.clues);
	const before = $derived(mode === 'note' ? was.cards.length : was.part === 2 ? was.clues.length : 0);
	const tr = $derived(track(view.steps, part as 1 | 2));
	const hasPile = $derived(mode === 'note' && shoves(view.steps));

	const box = $derived(titled(view.size));
	const narrow = $derived(view.size.w > view.size.h * 1.6);
	/** The pile's room at the foot of the note, kept for the whole part when the run shoves at all. */
	const PILE = 44;
	const listTop = $derived(box.body.y + 2);
	const listH = $derived(Math.max(20, box.body.h - (hasPile ? PILE : 0) - 4));
	const font = $derived(Math.max(12, Math.min(17, (Math.min(view.size.w, 300) - 40) / 13)));
	const rh = $derived(Math.round(font * 1.35));
	const rows = $derived(Math.max(1, Math.floor(listH / rh)));

	/** The first row in view at every step, folded the way the column follows the finger. */
	const scrolls = $derived.by(() => {
		let s = 0;
		return tr.lit.map((l, i) => {
			s = l == null ? Math.min(s, Math.max(0, tr.count[i] - rows)) : followTape(s, l, { width: rows, length: tr.count[i], margin: 1 });
			return s;
		});
	});
	const stepping = $derived(prevIndex === index - 1 && view.t < 1);
	const e = $derived(stepping ? easeOut(within(view.t, 0, 0.7)) : 1);
	const scroll = $derived(lerp(scrolls[prevIndex] ?? 0, scrolls[index] ?? 0, e));
	const lit = $derived(tr.lit[index] ?? null);
	const litWas = $derived(tr.lit[prevIndex] ?? null);
	/** The finger shows once the code reads the list (part 1's hunt, part 2's loop). */
	const reading = $derived(mode === 'note' ? view.now.phase >= 1 && view.now.part === 1 : view.now.phase >= 4 && w.fixed === null);
	const finger = $derived(lit == null ? null : litWas == null || !reading ? lit : lerp(litWas, lit, e));
	const shown = $derived.by(() => {
		const from = Math.max(0, Math.floor(scroll) - 1);
		const to = Math.min(cards.length, Math.ceil(scroll + rows) + 1);
		const out: { card: Card; y: number }[] = [];
		for (let s = from; s < to; s++) if (cards[s]) out.push({ card: cards[s], y: listTop + (s - scroll) * rh });
		return out;
	});

	/** A card new on this step slides onto the note from the right, the chunk's cards one after another. */
	const fresh = $derived(Math.max(0, cards.length - before));
	function slide(slot: number): number {
		if (!stepping || slot < before) return 1;
		return easeOut(wave(within(view.t, 0, 0.85), slot - before, fresh, { flight: 0.5 }));
	}

	/** The cards shoved out on this step, each flying from its row down onto the pile (at most a few drawn). */
	const step = $derived(view.steps[index]);
	const shoved = $derived<{ slot: number; kind: Kind }[]>(
		mode === 'note' && step?.line === 60 && Array.isArray(step.data?.shoves) ? (step.data.shoves as unknown[][]).map((s) => ({ slot: Number(s[0]), kind: s[1] as Kind })) : []
	);
	const FLY = 6;
	const pileY = $derived(view.size.h - PILE / 2 - 2);
	const pileX = $derived(view.size.w / 2);
	const flights = $derived.by(() => {
		if (!stepping || !shoved.length) return [];
		const n = Math.min(FLY, shoved.length);
		return shoved.slice(0, n).map((s, j) => {
			const k = wave(within(view.t, 0.1, 0.85), j, n, { flight: 0.55 });
			const rowY = Math.max(listTop + rh / 2, Math.min(listTop + listH - rh / 2, listTop + (s.slot - scroll) * rh + rh / 2));
			const p = arc({ x: 24 + view.size.w * 0.3, y: rowY }, { x: pileX, y: pileY }, easeIn(k), 18);
			// Shoved sideways first, then it tumbles down onto the pile.
			return { ...s, k, x: p.x - 10 * easeOut(within(k, 0, 0.25)), y: p.y, rot: 140 * k * (j % 2 ? -1 : 1) };
		});
	});
	const landed = $derived(flights.length ? Math.round((flights.filter((f) => f.k >= 1).length / flights.length) * shoved.length) : shoved.length);
	const pileCount = $derived(stepping && shoved.length ? was.pushed + landed : w.pushed);
	const pileCards = $derived((stepping && shoved.length ? was.pile : w.pile).slice(-5));
	const TILT = [-8, 5, -3, 9, -6];

	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const rise = $derived(view.entering ? 1 - easeOut(view.t) : 0);
	const name = $derived(mode === 'note' ? 'instructions' : 'rawInstructions');
	const type = $derived(mode === 'note' ? 'Map<String, Instruction>' : 'List<Pair<…>>');
</script>

<div class="note" style:transform="{off.transform} translateY({rise * -16}px)" style:filter={off.filter} style:opacity={view.entering ? Math.min(1, view.t * 2) : off.fade}>
	<ActorTitle {name} {type} note={cards.length} typeShown={view.size.w > 300} />
	<div class="list" style:top="{listTop}px" style:height="{rows * rh}px">
		{#each shown as { card, y } (card.slot)}
			{@const k = slide(card.slot)}
			<div
				class="card"
				class:lit={card.slot === lit}
				class:again={card.again !== null}
				style:transform="translate({(1 - k) * 48}px, {y - listTop}px)"
				style:opacity={k > 0 ? Math.min(1, k * 1.6) : 0}
				style:height="{rh - 2}px"
				style:font-size="{font}px"
			>
				<Icon kind={card.kind} size={Math.round(font * 0.75)} />
				{#if view.mine}
					<span class="secret"><Redact hidden width={narrow ? 6 : 4} /></span>
				{:else}
					<span class="name">{card.name}</span>
					<span class="clue">{card.clue}</span>
				{/if}
			</div>
		{/each}
	</div>
	{#if finger !== null && reading}
		{@const y = listTop + (finger - scroll) * rh + rh / 2}
		{#if y > listTop - rh && y < listTop + rows * rh + rh}
			<span class="finger" style:transform="translate(2px, {y - 6}px)" aria-hidden="true">
				<svg width="10" height="12" viewBox="0 0 5 6"><path d="M0 0h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1z" /></svg>
			</span>
		{/if}
	{/if}
	{#if hasPile}
		<div class="pile" style:top="{view.size.h - PILE}px" style:height="{PILE}px" title="cards `associate` shoved out">
			<div class="stack">
				{#each pileCards as kind, i (i)}
					<span class="dropped" style:transform="translate({(i - pileCards.length / 2) * 3}px, {-i * 2}px) rotate({TILT[i % 5]}deg)"><Icon {kind} size={9} tone="var(--dim)" /></span>
				{/each}
			</div>
			{#if pileCount > 0}<span class="count">×{pileCount}</span>{/if}
		</div>
	{/if}
	{#each flights as f, j (j)}
		{#if f.k > 0 && f.k < 1}
			<span class="flying" style:transform="translate({f.x}px, {f.y}px) translate(-50%, -50%) rotate({f.rot}deg)"><Icon kind={f.kind} size={10} tone="var(--dim)" /></span>
		{/if}
	{/each}
</div>

<style>
	.note {
		position: absolute;
		inset: 0;
		transform-origin: 50% 50%;
	}
	.list {
		position: absolute;
		left: 0;
		right: 0;
		overflow: hidden;
	}
	.card {
		position: absolute;
		left: 14px;
		right: 2px;
		top: 0;
		display: flex;
		align-items: center;
		gap: 0.4em;
		padding: 0 6px;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg, #000) 70%, transparent);
		white-space: nowrap;
		overflow: hidden;
		transition:
			color 200ms var(--ease-out),
			border-color 200ms var(--ease-out);
	}
	.card.again {
		box-shadow: inset 3px 0 0 -1px var(--line);
	}
	.card.lit {
		color: var(--warm-a);
		border-color: var(--warm-a);
	}
	.name {
		min-width: 3ch;
	}
	.clue {
		color: var(--dim);
		overflow: hidden;
		text-overflow: clip;
	}
	.card.lit .clue {
		color: var(--warm-a);
	}
	.secret {
		display: block;
	}
	.finger {
		position: absolute;
		left: 0;
		top: 0;
		color: var(--warm-a);
		filter: drop-shadow(0 0 3px color-mix(in srgb, var(--warm-a) 60%, transparent));
	}
	.finger svg {
		display: block;
		shape-rendering: crispEdges;
	}
	.finger path {
		fill: currentColor;
	}
	.pile {
		position: absolute;
		left: 0;
		right: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		border-top: 1px dashed var(--line);
	}
	.stack {
		position: relative;
		width: 28px;
		height: 20px;
	}
	.dropped {
		position: absolute;
		left: 8px;
		top: 6px;
		padding: 1px;
		border: 1px solid var(--line);
	}
	.count {
		font-family: var(--pixel);
		font-size: 16px;
		color: var(--dim);
	}
	.flying {
		position: absolute;
		left: 0;
		top: 0;
		padding: 1px;
		border: 1px solid var(--line);
	}
	@media (prefers-reduced-motion: reduce) {
		.card {
			transition: none;
		}
	}
</style>
