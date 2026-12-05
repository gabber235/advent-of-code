<script lang="ts">
	import { Counter, Cursor, Grid2D, Heat, Recipe, easeOut, glowLevel, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, type ActorView } from '#lib/replay/stage/index.js';
	import { eventOf } from './staging';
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
	const reached = $derived([...found].filter(([, k]) => k <= i).map(([v, k]) => ({ ...cellOf(v), layer: k })));
	const layer = $derived(i + Math.min(1, u));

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
	const count = $derived(vars['foundValues.size']);
	const enter = $derived(view.entering ? easeOut(within(u, 0, 0.8)) : 1);
	const off = $derived(view.leaving ? shutOff(view.t) : null);
	const RAMP = ['--line', '--dim', '--cool-mid', '--cool-a', '--cool-b'] as const;
	/**
	 * The recipe stacks its grid over its meter and sizes the grid by width alone, so the cell size is
	 * set here from the room left under the title once the meter (about 44 px with its gap) is in, and
	 * the meter never runs out of the box onto the belt below.
	 */
	const cell = $derived(Math.max(1, Math.min(8, Math.floor(Math.min(view.size.w, view.size.h - 24 - 48) / 100))));
</script>

<div class="map" style:opacity={(off?.fade ?? 1) * enter} style:transform={off?.transform}>
	<ActorTitle name="foundValues" type="MutableSet<Long>" typeShown={view.size.w > 340} note={view.mine ? 'by hundreds' : '0000 to 9999'} noteShown={view.size.w > 260} />
	<div class="board" style:clip-path={view.entering ? `inset(0 0 ${(1 - enter) * 100}% 0)` : null}>
		{#if view.mine}
			<div class="grid">
				<Grid2D cols={10} rows={10} label="the screen's numbers by hundreds, shaded by the share found" maxCell={40} glow={false}>
					<Heat cells={blocks} min={0} max={4} ramp={RAMP} />
				</Grid2D>
			</div>
			<div class="meter"><span class="share">{typeof count === 'string' ? count : ''}</span><span class="what">found</span></div>
		{:else}
			<div class="search" style:width="{cell * 100}px">
				<Recipe.Search cols={100} rows={100} {reached} {layer} {head} label="the screen's 10,000 numbers, found ones lit" countLabel="found" count={num(count) ?? reached.length} gridProps={{ maxCell: cell }}>
				{#snippet marks({ head: h })}
					{#if h}
						<rect x="0" y={h.y + 0.35} width="100" height="0.3" class="hair" />
						<rect x={h.x + 0.35} y="0" width="0.3" height="100" class="hair" />
						<Cursor at={h} />
					{/if}
					{#if known}<rect x={known.x - 1} y={known.y - 1} width="3" height="3" class="pulse" style:opacity={known.g} />{/if}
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
		align-self: center;
		max-width: 100%;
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
		stroke-width: 0.5;
	}
	.beam {
		fill: var(--warm-a);
	}
</style>
