<script lang="ts">
	import { Plot, easeIn, easeOut, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { LINKS, type Shape } from './board';

	/**
	 * The guesses `solve` stands on, one chip per level of its recursion (the shape it put down and the
	 * tile), newest on top: a guess drops its chip on, a try given up lifts it off, and a branch that runs
	 * out lifts the chip below too. On the developer's input the stack is hundreds deep: it shows its top
	 * few chips (shapes only), the depth in the title, and a plot of the depth over the tries.
	 */
	let { view }: { view: ActorView } = $props();

	const box = $derived(titled(view.size));
	const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
	const now = $derived(list(view.now.partVars.stack));
	const was = $derived(view.prev.part === view.now.part ? list(view.prev.partVars.stack) : []);
	const depth = $derived(Number(view.now.partVars.depth ?? now.length));
	/** The chips to draw: what the stack holds now, and the ones lifting off it in this step. */
	const chips = $derived.by(() => {
		let same = 0;
		while (same < now.length && same < was.length && now[same] === was[same]) same++;
		const t = view.prev.index === view.now.index - 1 ? view.t : 1;
		const out: { chip: string; i: number; drop: number; lift: number }[] = [];
		was.slice(same).forEach((chip, k) => out.push({ chip, i: same + k, drop: 1, lift: easeIn(within(t, 0, 0.6)) }));
		now.slice(same).forEach((chip, k) => out.push({ chip, i: same + k, drop: easeOut(within(t, 0.35, 0.65)), lift: 0 }));
		now.slice(0, same).forEach((chip, i) => out.push({ chip, i, drop: 1, lift: 0 }));
		return out.filter((c) => c.lift < 1);
	});
	const narrow = $derived(box.body.w > box.body.h * 1.6);
	const chipW = $derived(narrow ? Math.min(64, Math.max(40, box.body.h - 8)) : Math.min(box.body.w - 16, 120));
	const chipH = 24;
	const gap = 4;
	/** On the developer's input the plot takes the lower part of the column when there is room. */
	const depths = $derived.by(() => {
		if (!view.mine) return [];
		const out: number[] = [];
		for (let i = 0; i <= view.now.index; i++) {
			const s = view.steps[i];
			if (s.part === view.now.part && (s.line === 211 || s.line === 214) && typeof s.data?.depth === 'number') out.push(s.data.depth);
		}
		return out;
	});
	const plotH = $derived(view.mine && !narrow && box.body.h > 220 ? Math.min(110, box.body.h * 0.4) : 0);
	const room = $derived(narrow ? Math.max(1, Math.floor((box.body.w - 8) / (chipW + gap))) : Math.max(1, Math.floor((box.body.h - plotH - 8) / (chipH + gap))));
	/** The chips from the top of the stack that fit; the rest stand below the box's floor, unseen. */
	const top = $derived(Math.max(0, now.length - room));
	function place(i: number) {
		const k = i - top;
		if (narrow) return { x: box.body.x + 4 + k * (chipW + gap), y: box.body.y + (box.body.h - chipH) / 2 };
		return { x: box.body.x + (box.body.w - chipW) / 2, y: box.body.y + box.body.h - plotH - 4 - (k + 1) * (chipH + gap) };
	}
	const shapeOf = (chip: string) => chip.split('@')[0] as Shape;
	const cellOf = (chip: string) => chip.split('@')[1] ?? '';
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const path = (s: Shape) => (LINKS[s] ?? []).map(([dx, dy]) => `M5 5 L${5 + dx * 5} ${5 + dy * 5}`).join(' ');
</script>

<div class="stack" style:transform={off.transform} style:filter={off.filter} style:opacity={view.entering ? Math.min(1, view.t * 2) : off.fade}>
	<ActorTitle name="solve" type="depth" note={depth} typeShown={view.size.w > 150} />
	<div class="well" style:left="{box.body.x}px" style:top="{box.body.y}px" style:width="{box.body.w}px" style:height="{box.body.h - plotH}px">
		{#each chips as c (c.chip + ':' + c.i)}
			{@const p = place(c.i)}
			{#if c.i >= top}
				<div
					class="chip"
					style:left="{p.x - box.body.x}px"
					style:top="{p.y - box.body.y}px"
					style:width="{chipW}px"
					style:height="{chipH}px"
					style:transform="translateY({-(1 - c.drop) * 40 - c.lift * 36}px)"
					style:opacity={Math.min(c.drop * 1.5, 1 - c.lift)}
				>
					<svg viewBox="0 0 10 10" aria-hidden="true"><path d={path(shapeOf(c.chip))} /></svg>
					{#if cellOf(c.chip) && chipW >= 56}<span class="at">{cellOf(c.chip)}</span>{/if}
				</div>
			{/if}
		{/each}
	</div>
	{#if plotH > 0}
		<div class="plot" style:left="{box.body.x}px" style:top="{box.body.y + box.body.h - plotH}px" style:width="{box.body.w}px">
			<Plot values={depths.length ? depths : [0]} label="depth" height={plotH} />
		</div>
	{/if}
</div>

<style>
	.stack {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.well {
		position: absolute;
		overflow: hidden;
	}
	.chip {
		position: absolute;
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 0 6px;
		border: 1px solid var(--violet-a);
		background: color-mix(in srgb, var(--violet-a) 14%, var(--bg));
		font-family: var(--pixel);
		font-size: 16px;
		line-height: 1;
		color: var(--violet-a);
	}
	svg {
		width: 14px;
		height: 14px;
		flex: none;
	}
	path {
		fill: none;
		stroke: var(--violet-a);
		stroke-width: 2.4;
		stroke-linecap: square;
	}
	.at {
		white-space: nowrap;
	}
	.plot {
		position: absolute;
	}
</style>
