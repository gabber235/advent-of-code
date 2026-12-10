<script lang="ts">
	import { Counter, Redact, easeOut, glowLevel, shutOff, within } from '#lib/replay/index.js';
	import { flareFilter } from '#lib/replay/surface/glow.js';
	import { ActorTitle, NARROW, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { regionsOf, worldAt } from './model';

	/**
	 * `ledger`, one row per region. Part 1: a chip per robot, empty until its search drops its length in,
	 * then the region's sum. Part 2: the search's numbers for the state it popped last (`cost`, the
	 * estimate `fewestStillNeeded(state)`, the "at least" they add to), how many states it popped, and how
	 * many robots that state has home; during the playback, the moves so far. On the developer's input a
	 * chip shows the tiles its search reached and every length, sum and cost is hidden.
	 */
	let { view }: { view: ActorView } = $props();

	const regions = $derived(regionsOf(view.steps));
	const index = $derived(view.leaving ? view.prev.index : view.now.index);
	const world = $derived(worldAt(view.steps, regions, index));
	const before = $derived(worldAt(view.steps, regions, view.prev.index));
	const mine = $derived(view.mine || regions.some((r) => !r.rows));
	const box = $derived(titled(view.size));
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	/** The ledger draws in row by row like a beam as it enters. */
	const drawn = $derived(view.entering ? view.t : 1);
	const narrow = $derived(view.size.w < NARROW);
	/**
	 * Every region's row fits the body: rows share its height and the type fills them. VT323's digits
	 * stand 0.56 em tall, so the type is never under 18 px where the row has the height (digits 10 px
	 * tall), and never under 14 px. On a wide stage it is as wide as part 2's row of numbers allows
	 * (about 24 em of letters and gaps); on a phone that row drops its words for it instead.
	 */
	const rowH = $derived(Math.min(44, (box.body.h - 2) / Math.max(1, regions.length)));
	const font = $derived(narrow ? Math.max(14, Math.min(18, rowH - 2)) : Math.max(18, Math.min(22, rowH - 4, (view.size.w - 76) / 24)));
	/**
	 * A chip holds its number (two letters on an example, the tiles searched on the developer's input),
	 * 0.4 em a letter, plus its padding, border and gap; when a region's robots do not fit the row that
	 * way (twelve robots on a phone), its chips fold to small squares that fill as each search lands, the
	 * number in the tooltip.
	 */
	const compact = $derived.by(() => {
		const most = Math.max(1, ...regions.map((r) => world.chips[r.id]?.length ?? 0));
		const chip = (mine ? 4 : 2) * 0.4 * font + 14;
		return font * 4 + 40 + most * chip > view.size.w - 12;
	});
	/** A value that changed on this step lands with a flare. */
	const flash = (changed: boolean) => (changed && view.prev.index < view.now.index ? flareFilter(glowLevel(within(view.t, 0.2, 0.9))) : null);
</script>

<div class="ledger" style:transform={off.transform} style:filter={off.filter} style:opacity={off.fade}>
	<ActorTitle name="ledger" note={world.part === 1 ? 'stopDistance per robot' : 'aStar'} noteShown={!narrow} />
	<div class="rows" style:top="{box.body.y}px" style:--row="{rowH}px" style:font-size="{font}px">
		{#each regions as r, ri (r.id)}
			{@const k = Math.max(0, Math.min(1, drawn * regions.length - ri))}
			<div class="row" class:active={r.id === world.active} style:clip-path="inset(0 {100 - easeOut(k) * 100}% 0 0)">
				<span class="name">{r.w}×{r.h}</span>
				{#if world.part === 1}
					<span class="chips">
						{#each world.chips[r.id] ?? [] as c, ci (ci)}
							{@const was = before.part === 1 ? before.chips[r.id]?.[ci]?.stopDistance : undefined}
							<span
								class="chip"
								class:compact
								class:empty={c.stopDistance === undefined}
								title={c.stopDistance === undefined ? undefined : mine || c.stopDistance === null ? `${c.tiles} tiles searched` : `stopDistance ${c.stopDistance}`}
								style:filter={flash(was === undefined && c.stopDistance !== undefined)}
							>
								{#if c.stopDistance === undefined || compact}&nbsp;{:else if mine || c.stopDistance === null}<span class="tiles" title="tiles searched">{c.tiles ?? ''}</span>{:else}{c.stopDistance}{/if}
							</span>
						{/each}
					</span>
					{#if world.sums[r.id] !== undefined}
						<span class="sum" style:filter={flash(before.sums[r.id] === undefined)}>= {#if world.sums[r.id] === null}<Redact hidden width={3} />{:else}{world.sums[r.id]}{/if}</span>
					{/if}
				{:else}
					{@const p = world.popped[r.id]}
					{@const digit = font}
					{@const playing = !!world.moves[r.id] || world.home.has(r.id)}
					{#if p}
						<!-- On a phone the playback's move count takes the place of the search's sum, which it ends on. -->
						{#if !mine && !(narrow && playing)}
							<span class="pair" title="cost of the popped state + fewestStillNeeded(state), the least moves it can still take">
								{#if !narrow}<span class="dim">cost</span>{/if}
								<Counter value={p.cost ?? 0} size={digit} tone="ice" />
								<span class="dim">+{narrow ? '' : ' est'}</span>
								<Counter value={p.estimate ?? 0} size={digit} tone="mid" />
								<span class="dim">≥</span>
								<Counter value={(p.cost ?? 0) + (p.estimate ?? 0)} size={digit} tone="ice" />
							</span>
						{:else if mine}
							<span class="pair" title="fewestStillNeeded(state), as a share of the start's"><span class="dim">est</span> {p.share ?? 100}%</span>
						{/if}
						<span class="pair" title="states popped"><span class="dim">{narrow ? 'pop' : 'popped'}</span> <Counter value={p.popped} size={digit} tone="deep" /></span>
						<span class="pair" title="robots home in this state"><span class="dim">home</span> <span class="home">{p.home}/{p.n}</span></span>
						{#if playing}
							<span class="pair moves" title="moves of the winning broadcast"><span class="dim">moves</span> {#if mine || world.stopDistance[r.id] === null}<Redact hidden width={2} />{:else}<Counter value={world.moves[r.id]} size={digit} tone="warm" />{/if}</span>
						{/if}
					{/if}
				{/if}
			</div>
		{/each}
	</div>
</div>

<style>
	.ledger {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.rows {
		position: absolute;
		left: 6px;
		right: 6px;
		display: grid;
		grid-auto-rows: var(--row);
		font-family: var(--pixel);
		line-height: 1;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		white-space: nowrap;
		overflow: hidden;
		color: var(--dim);
	}
	.row.active {
		color: var(--text);
	}
	.name {
		min-width: 5ch;
		color: var(--dim);
	}
	.chips {
		display: flex;
		gap: 4px;
	}
	.chip {
		min-width: 2.2ch;
		padding: 1px 4px;
		border: 1px solid var(--warm-a);
		color: var(--warm-a);
		text-align: center;
	}
	.chip.compact {
		min-width: 0;
		width: 0.7em;
		height: 0.7em;
		padding: 0;
		background: var(--warm-a);
	}
	.chip.empty {
		background: none;
		border-style: dashed;
		border-color: var(--line);
	}
	.tiles {
		color: var(--cool-a);
	}
	.sum {
		color: var(--warm-a);
	}
	.pair {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		color: var(--text);
	}
	.dim {
		color: var(--dim);
	}
	.home {
		color: var(--warm-b);
	}
</style>
