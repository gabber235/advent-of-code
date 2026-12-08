<script lang="ts">
	import { Redact, easeIn, easeOut, within } from '#lib/replay/index.js';
	import { NARROW, TypedInput, type ActorView } from '#lib/replay/stage/index.js';
	import { NAMES, inputLayout } from './card';

	/**
	 * `input`, the three lines the terminal printed: the seed, the password's start and its length. It
	 * types itself in; then the parse reads it a line at a time (`it.substringAfter(": ")`): the line's
	 * label peels off and drops away like a torn tab, and its value slides to the front of the line and
	 * lights cool, named as the code names it. When `Pass(...)` takes the values (line 32), they dim:
	 * they went onto the card. On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived((view.leaving ? view.prev.part : view.now.part) ?? 1);
	const text = $derived.by(() => {
		for (const s of view.steps) if (s.part === part && typeof s.data.input === 'string') return s.data.input;
		return null;
	});
	const lines = $derived(text ? text.split('\n') : []);
	const cut = $derived(lines.map((l) => (l.includes(': ') ? l.indexOf(': ') + 2 : 0)));

	const lay = $derived(inputLayout(view.size, lines));
	const size = $derived(lay.size);
	const ch = $derived(lay.ch);
	const left = $derived(lay.left);
	const top = $derived(lay.top);

	/** Each character's line and column, with a line break between lines. */
	const cells = $derived.by(() => {
		const out: { line: number; col: number }[] = [];
		lines.forEach((l, li) => {
			for (let c = 0; c < l.length; c++) out.push({ line: li, col: c });
			if (li < lines.length - 1) out.push({ line: li, col: -1 });
		});
		return out;
	});
	const at = (i: number) => {
		const c = cells[i] ?? { line: 0, col: 0 };
		return { x: left + Math.max(0, c.col) * ch, y: top + c.line * size * 1.05 };
	};

	/** How far the parse has read in this part: the row of the step now, and whether the card took them (32). */
	const now = $derived(view.steps[view.now.index]);
	const row = $derived.by(() => {
		let r = -1;
		for (let i = 0; i <= view.now.index; i++) {
			const s = view.steps[i];
			if (s.part === part && s.line === 31 && typeof s.data.row === 'number') r = s.data.row;
		}
		return r;
	});
	const taken = $derived(view.leaving || (now?.part === part && now.line === 32));
	const takenT = $derived(view.leaving ? 1 : taken ? within(view.t, 0, 0.5) : 0);
	/** How far row `r`'s peel has come: 0 before it is read, then over its own step, 1 after. */
	const peel = (r: number) => (r < row ? 1 : r > row ? 0 : now?.line === 31 && now.part === part && !view.entering ? view.t : 1);
	/**
	 * Leaving, it switches off from the step's first frame. The tray is born out of it in the same band,
	 * so the stage hands it the tray's beat, which on part 1's first letter waits out a relayout in which
	 * nothing on screen moves (the ribbon's and the lens's bands open below; the card and this band stay
	 * put). It takes the step's own time instead (the card's, which has no beat of its own), so the step
	 * starts moving at once; the tube is dark by the time the tray's slots and title rise in its place.
	 */
	const shown = $derived(view.leaving ? { ...view, t: within(view.timeOf('pass'), 0, 0.3) } : view);
	/** On a phone the title is the name alone: the values fly up to the card past where `: String` would stand. */
	const type = $derived(view.stage.w < NARROW ? undefined : 'String');
</script>

<TypedInput view={shown} count={text?.length ?? 0} {at} cell={size} hidden={view.mine || !text} {type}>
	{#snippet char(i)}
		{@const c = cells[i]}
		{#if c && c.col >= 0}
			{@const k = peel(c.line)}
			{@const p = at(i)}
			{@const label = c.col < cut[c.line]}
			{#if label}
				{@const fall = easeIn(within(k, 0, 0.7))}
				<span class="ch" style:left="{p.x}px" style:top="{p.y + fall * size * 0.7}px" style:font-size="{size}px" style:opacity={1 - fall} style:transform="translate(-50%, -50%) rotate({fall * (c.col % 2 ? 8 : -6)}deg)">{lines[c.line][c.col]}</span>
			{:else}
				{@const slide = easeOut(within(k, 0.2, 0.6))}
				<span
					class="ch value"
					class:lit={k > 0.5}
					class:taken={takenT > 0.5}
					style:left="{p.x - slide * cut[c.line] * ch}px"
					style:top="{p.y}px"
					style:font-size="{size}px">{lines[c.line][c.col]}</span
				>
			{/if}
		{/if}
	{/snippet}
	{#snippet over()}
		{#each lines as l, r (r)}
			{@const k = peel(r)}
			{#if k > 0}
				<span class="name" style:left="{left + (l.length - cut[r]) * ch + ch}px" style:top="{top + r * size * 1.05}px" style:font-size="{size * 0.8}px" style:opacity={within(k, 0.5, 0.5)}>{NAMES[r] ?? ''}</span>
			{/if}
		{/each}
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={14} /></span>{/snippet}
</TypedInput>

<style>
	.ch {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		text-shadow: 0 0 6px var(--glow);
		white-space: pre;
		transition:
			color 260ms var(--ease-out),
			text-shadow 260ms var(--ease-out);
	}
	.value.lit {
		color: var(--cool-a);
	}
	.value.taken {
		color: var(--dim);
		text-shadow: none;
	}
	.name {
		position: absolute;
		transform: translate(0, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--cool-mid);
		white-space: nowrap;
	}
	.secret {
		display: block;
		font-size: 26px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>
