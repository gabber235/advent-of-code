<script lang="ts">
	import { Counter, Cursor, Grid2D, Heat, Recipe, easeOut, glowLevel, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, type ActorView } from '#lib/replay/stage/index.js';
	import { eventOf, landsAt } from './staging';
	import { cellOf, foundSteps, num, scanRow } from './model';

	/**
	 * `foundValues` in part 2, as a map of every number the microwave's four digit screen can show: 100
	 * rows (the first two digits) by 100 columns (the last two). Each number found lights its cell, struck
	 * too bright and settling (the kit's search frontier), so the search spreads over the screen's numbers
	 * as the belt feeds the microwave. Cross hairs mark the value on the screen now. At the return a scan
	 * beam runs down the rows while the sum counts what it passes. On the developer's input the exact map
	 * would sum to the answer, so it is 10 by 10 blocks of a hundred numbers, each shaded by the share of
	 * its numbers found, in quarter steps, and the count is a share of the 10,000.
	 */
	let { view }: { view: ActorView } = $props();
	const uid = $props.id();

	const i = $derived(view.now.index);
	const step = $derived(view.steps[i]);
	const ev = $derived(step ? eventOf(step) : null);
	const u = $derived(view.t);
	const vars = $derived(view.now.partVars);

	const found = $derived(foundSteps(view.steps));
	/**
	 * A chunk finds hundreds of numbers in one step: they light in the order the search found them,
	 * spread over the first 85% of the step's layer, so the frontier spreads over the beat instead of
	 * popping in one frame. A number found line by line or in a fan lights as its step starts.
	 */
	const SPREAD = 0.85;
	const reached = $derived.by(() => {
		const out: { x: number; y: number; layer: number }[] = [];
		const order = new Map<number, number>();
		const sizes = new Map<number, number>();
		for (const [, k] of found) if (k <= i) sizes.set(k, (sizes.get(k) ?? 0) + 1);
		for (const [v, k] of found) {
			if (k > i) continue;
			const r = order.get(k) ?? 0;
			order.set(k, r + 1);
			const spread = eventOf(view.steps[k]) === 'chunk' ? (SPREAD * r) / Math.max(1, sizes.get(k)!) : 0;
			out.push({ ...cellOf(v), layer: k + spread });
		}
		return out;
	});
	/**
	 * How far the search has come: through the move into this step, from the step after the stage it
	 * moves from to this one, so a merged beat of several chunks spreads each chunk in turn.
	 */
	const from = $derived(u < 1 && view.prev.part === 2 && view.prev.index < i ? view.prev.index + 1 : i);
	const layer = $derived(from + (i + 1 - from) * Math.min(1, u));
	/** On an example the count is the cells lit so far, so it climbs with the frontier, never ahead of it or a second behind. */
	const lit = $derived(reached.filter((c) => c.layer <= layer).length);

	/** The value on the screen now, while the code works on it. */
	const LOOKING = new Set(['take', 'press', 'trick', 'fits', 'spill', 'strike', 'known', 'push', 'fan']);
	const head = $derived(ev && LOOKING.has(ev) && typeof vars.value === 'number' ? cellOf(vars.value) : null);
	/** A result already found makes its cell pulse once. */
	const known = $derived(ev === 'known' && typeof vars.newValue === 'number' && u < 1 ? { ...cellOf(vars.newValue), g: glowLevel(within(u, 0.1, 0.8)) * (1 - within(u, 0.6, 0.4)) } : null);

	/** The finish: the result counts while a beam scans the rows. */
	const scanning = $derived(view.now.actors.some((a) => a.id === 'result' && a.since === i));
	const row = $derived(scanning ? scanRow(view.timeOf('result')) : null);

	/** On the developer's input: each block's share found, 0 to 4 quarters. */
	const blocks = $derived.by(() => {
		const b = vars.blocks;
		if (!Array.isArray(b)) return [];
		return b.map((v, k) => ({ x: k % 10, y: Math.floor(k / 10), value: typeof v === 'number' ? v : 0 }));
	});
	/** The count ticks as the step's cells light, with the watch (`landsAt`), never as the step sets off. */
	const count = $derived(step && view.prev.part === 2 && u < landsAt(step) ? view.prev.partVars['foundValues.size'] : vars['foundValues.size']);
	const enter = $derived(view.entering ? easeOut(within(u, 0, 0.8)) : 1);
	const off = $derived(view.leaving ? shutOff(view.t) : null);
	/**
	 * Blocks on the developer's input: a block with any number found is `dim` at half strength, and from
	 * half found on the shade climbs the cool ramp to `mid`, the found colour, so a finished map reads as
	 * found; `ice` stays the frontier's (and a new value's) alone.
	 */
	const few = $derived(blocks.filter((b) => b.value === 1));
	const more = $derived(blocks.filter((b) => b.value >= 2));
	const RAMP = ['--dim', '--cool-a', '--cool-mid'] as const;
	/** The ticks at the map's edges take this much room above it and beside it. */
	const TICKS = 14;
	/**
	 * The recipe stacks its grid over its meter and sizes the grid by width alone, so the cell size is
	 * set here from the room left under the title once the meter (about 44 px with its gap) and the edge
	 * ticks are in, and the meter never runs out of the box onto the belt below.
	 */
	const cell = $derived(Math.max(1, Math.min(8, Math.floor(Math.min(view.size.w - 2 * TICKS - 8, view.size.h - 24 - 48 - TICKS) / 100))));
	/** A mark that must read at any cell size (the cursor's box, a new number's ring) spans at least 8 px. */
	const mark = $derived(Math.max(3, Math.ceil(8 / cell)));
	/** The unlit screen: every cell in the line tone, so the field reads before a number is found. */
	const field = new Uint8Array(100 * 100);
	const blocksField = new Uint8Array(10 * 10);
	const fieldInk = ['--line'];
	/** Numbers found this step as single strikes (one value checked line by line or in a fan): each gets a ring that fades. */
	const fresh = $derived(ev === 'strike' || ev === 'fan' ? reached.filter((c) => c.layer === i) : []);
	const ring = $derived(u < 1 ? glowLevel(within(u, 0.1, 0.5)) * (1 - within(u, 0.6, 0.4)) : 0);
</script>

<div class="map" style:opacity={(off?.fade ?? 1) * enter} style:transform={off?.transform}>
	<ActorTitle name="foundValues" type="MutableSet<Long>" typeShown={view.size.w > 340} note={view.mine ? 'by hundreds' : '0000 to 9999'} noteShown={view.size.w > 260} />
	<div class="board" style:clip-path={view.entering ? `inset(0 0 ${(1 - enter) * 100}% 0)` : null}>
		{#if view.mine}
			<div class="grid">
				<Grid2D cols={10} rows={10} label="the screen's numbers by hundreds, shaded by the share found" maxCell={40} glow={false} paint={(p) => p.grid(blocksField, fieldInk)}>
					<Heat cells={few} min={1} max={1} ramp={['--dim']} alpha={0.5} />
					<Heat cells={more} min={2} max={4} ramp={RAMP} />
				</Grid2D>
			</div>
			<div class="meter"><span class="share">{typeof count === 'string' ? count : ''}</span><span class="what">found</span></div>
		{:else}
			<div class="search" style:width="{cell * 100}px">
				<!-- The screen's edges: rows are the first two digits, columns the last two. -->
				<span class="tick" style:left="0px" style:top="{-TICKS}px">00</span>
				<span class="tick" style:right="0px" style:top="{-TICKS}px">99</span>
				<span class="tick side" style:top="0px">00</span>
				<span class="tick side" style:top="{cell * 100 - 13}px">99</span>
				<Recipe.Search cols={100} rows={100} {reached} {layer} {head} label="the screen's 10,000 numbers, found ones lit" countLabel="found" count={ev === 'chunk' && u < 1 ? lit : (num(count) ?? reached.length)} gridProps={{ maxCell: cell, paint: (p) => p.grid(field, fieldInk) }} frontierProps={{ visitedTone: 'mid' }}>
				{#snippet marks({ head: h })}
					{#if h}
						{@const hair = Math.max(0.3, 1 / cell)}
						<rect x="0" y={h.y + 0.5 - hair / 2} width="100" height={hair} class="hair" />
						<rect x={h.x + 0.5 - hair / 2} y="0" width={hair} height="100" class="hair" />
						<!-- The cursor's box, at least 8 px across, so the value on the screen is found on the map at any size. -->
						<rect x={h.x + 0.5 - mark / 2} y={h.y + 0.5 - mark / 2} width={mark} height={mark} class="box" />
						<Cursor at={h} />
					{/if}
					{#each fresh as c, k (k)}
						<rect x={c.x + 0.5 - mark / 2} y={c.y + 0.5 - mark / 2} width={mark} height={mark} class="pulse" style:opacity={ring} />
					{/each}
					{#if known}<rect x={known.x + 0.5 - mark / 2} y={known.y + 0.5 - mark / 2} width={mark} height={mark} class="pulse" style:opacity={known.g} />{/if}
					{#if row !== null && row < 100}
						<rect x="0" y={row} width="100" height="1.2" class="beam" />
						<!-- The trail fades up from the beam to nothing, so its glow never stops at a straight edge. -->
						<defs>
							<linearGradient id="{uid}-trail" x1="0" y1="1" x2="0" y2="0">
								<stop offset="0" stop-color="var(--warm-a)" stop-opacity="0.18" />
								<stop offset="1" stop-color="var(--warm-a)" stop-opacity="0" />
							</linearGradient>
						</defs>
						<rect x="0" y={Math.max(0, row - 6)} width="100" height={Math.min(6, row)} fill="url(#{uid}-trail)" />
					{/if}
				{/snippet}
				{#snippet meters({ count: c })}<Counter label="found" value={c} digits={4} />{/snippet}
			</Recipe.Search>
			</div>
		{/if}
	</div>
</div>

<style>
	.map {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.board {
		position: absolute;
		left: 0;
		right: 0;
		top: 24px;
		bottom: 0;
		display: flex;
		flex-direction: column;
	}
	.search {
		position: relative;
		align-self: center;
		max-width: 100%;
		margin-top: 14px;
	}
	.tick {
		position: absolute;
		font-family: var(--mono);
		font-size: 10px;
		/* The line box holds the whole glyph (a 10 px line box cut the digits' tops and bottoms), inside the 14 px tick room. */
		line-height: 13px;
		color: var(--dim);
	}
	.tick.side {
		right: calc(100% + 4px);
	}
	.box {
		fill: none;
		stroke: var(--warm-a);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.grid {
		flex: 1;
		min-height: 0;
	}
	.meter {
		display: flex;
		gap: 8px;
		align-items: baseline;
		justify-content: center;
		font-family: var(--pixel);
		color: var(--text);
	}
	.share {
		font-size: 20px;
		color: var(--cool-b);
	}
	.what {
		color: var(--dim);
	}
	.hair {
		fill: color-mix(in srgb, var(--warm-a) 30%, transparent);
	}
	.pulse {
		fill: none;
		stroke: var(--cool-b);
		stroke-width: 1;
		vector-effect: non-scaling-stroke;
	}
	.beam {
		fill: var(--warm-a);
	}
</style>
