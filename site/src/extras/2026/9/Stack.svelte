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
	const same = $derived(view.prev.part === view.now.part);
	const was = $derived(same ? list(view.prev.partVars.stack) : []);
	const depth = $derived(Number(view.now.partVars.depth ?? now.length));
	const wasDepth = $derived(same ? Number(view.prev.partVars.depth ?? was.length) : 0);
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
	/** The level on the box's floor for a stack `d` deep: the top `room` chips fit, the rest stand below the floor, unseen. */
	const floorOf = (d: number) => Math.max(0, d - room);

	/**
	 * The chips to draw, each by its level in the whole stack (`at`, 0 at the bottom). On the developer's
	 * input the trace keeps only the top few chips and their shapes, so a chip is matched by its level,
	 * never by its place in that window (a shape alone repeats). Levels both steps hold with the same chip,
	 * counted up from the lowest level both hold, stayed; above the first that differs the old chips lift
	 * off where they stood and the new ones drop on. When the stack grows or shrinks by more than fits, the
	 * floor slides by at most a window, so the old chips sink out of sight below the floor and the new
	 * ones come down into the window (or, as it shrinks, rise from below), instead of racing past. A
	 * merged beat plays its combined change the same way.
	 */
	type Chip = { key: string; chip: string; pos: number; drop: number; lift: number };
	const chips = $derived.by(() => {
		// A chip's moves keep their own length (about 900 ms at most) on a step held longer, such as the
		// final check, so the stack never stands half empty through a long hold.
		const sp = Math.min(1, 900 / Math.max(1, view.ms));
		const t = Math.min(1, view.t / sp);
		const wasLo = wasDepth - was.length;
		const nowLo = depth - now.length;
		const lo = Math.max(wasLo, nowLo);
		const hi = Math.min(wasDepth, depth);
		// Windows that share a level: chips that stayed stay, those above lift off and drop on, and the
		// floor slides by the exact change. Windows that share none (the trace sampled a long stretch of
		// tries): every chip rides the floor, which slides by one window, so the new chips come in right
		// behind the old ones and the stack is never empty on the way.
		const overlap = lo < hi;
		let first = overlap ? lo : Infinity;
		while (first < hi && was[first - wasLo] === now[first - nowLo]) first++;
		const wasFloor = floorOf(wasDepth);
		const nowFloor = floorOf(depth);
		const reach = overlap ? Infinity : room + 1;
		const shift = Math.max(-reach, Math.min(reach, nowFloor - wasFloor));
		const slide = easeOut(within(t, 0.05, 0.6));
		// The floor as it slides: the old chips ride it from where they stood, the new ones onto where they rest.
		const oldFloor = wasFloor + shift * slide;
		const newFloor = nowFloor - shift * (1 - slide);
		const out: Chip[] = [];
		was.forEach((chip, k) => {
			const at = wasLo + k;
			if (overlap && at >= lo && at < first) return;
			const lifts = at >= first;
			// Every old chip rides the sliding floor, lifting or not, so a chip lifting off never stands still
			// while the chips that stay slide through its place (two sets on top of each other).
			out.push({ key: `o${at}`, chip, pos: at - oldFloor, drop: 1, lift: lifts ? easeIn(within(t, 0, 0.5)) : 0 });
		});
		now.forEach((chip, k) => {
			const at = nowLo + k;
			const drops = at >= first;
			// A new chip drops onto its level once the old chip there has lifted off, riding the floor too.
			out.push({ key: `n${at}`, chip, pos: at - newFloor, drop: drops ? easeOut(within(t, 0.5, 0.5)) : 1, lift: 0 });
		});
		return out.filter((c) => c.lift < 1 && c.pos > -1 && c.pos < room + 1);
	});
	function place(pos: number) {
		if (narrow) return { x: 4 + pos * (chipW + gap), y: (box.body.h - chipH) / 2 };
		return { x: (box.body.w - chipW) / 2, y: box.body.h - plotH - 4 - (pos + 1) * (chipH + gap) };
	}
	const shapeOf = (chip: string) => chip.split('@')[0] as Shape;
	const cellOf = (chip: string) => chip.split('@')[1] ?? '';
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const path = (s: Shape) => (LINKS[s] ?? []).map(([dx, dy]) => `M5 5 L${5 + dx * 5} ${5 + dy * 5}`).join(' ');
</script>

<div class="stack" style:transform={off.transform} style:filter={off.filter} style:opacity={view.entering ? Math.min(1, view.t * 2) : off.fade}>
	<ActorTitle name="solve" type="depth" note={depth} typeShown={view.size.w > 150} />
	<div class="well" style:left="{box.body.x}px" style:top="{box.body.y}px" style:width="{box.body.w}px" style:height="{box.body.h - plotH}px">
		{#each chips as c (c.key)}
			{@const p = place(c.pos)}
			<!-- A chip sinking below the floor dims as it goes under; one rising from below brightens. -->
			<div
				class="chip"
				style:left="{p.x}px"
				style:top="{p.y}px"
				style:width="{chipW}px"
				style:height="{chipH}px"
				style:transform="translateY({-(1 - c.drop) * 40 - c.lift * 36}px)"
				style:opacity={Math.min(c.drop * 1.5, 1 - c.lift, c.pos + 1)}
			>
				<svg viewBox="0 0 10 10" aria-hidden="true"><path d={path(shapeOf(c.chip))} /></svg>
				{#if cellOf(c.chip) && chipW >= 56}<span class="at">{cellOf(c.chip)}</span>{/if}
			</div>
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
