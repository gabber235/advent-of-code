<script lang="ts" generics="V">
	import type { Snippet } from 'svelte';
	import { clearance, trip, type Box } from '../motion/hoist';
	import { DURATION } from '../motion/motion';
	import { SizeTween } from '../motion/size.svelte';
	import type { Tone } from '../surface/ascii';
	import { flightPose, flights, type Flight, type StackMove } from './stacks';
	import { phase } from './structural-motion';
	import { toneVar, Transit } from './transit.svelte';

	/**
	 * Columns of crates on a floor. Given the `move` that led to the current `stacks`, a crane lowers its
	 * hook, each crate dips as the cable takes its weight, lifts clear of every stack in between, travels
	 * across and is lowered onto its place, each leg leaving and arriving at rest (`hoist`); crates are hard, so they do not squash, but they
	 * land with a small jolt and kick up dust. One crane makes one trip at a time: crate by crate for a
	 * `single` grip, the whole pile in one trip for a `stack` grip. `crate` draws a crate's face for a
	 * day's own look (a parcel, a barrel); the crane and its motion stay the same.
	 */
	let {
		stacks,
		move = null,
		text = (v) => String(v),
		tone,
		labels,
		maxCrate = 30,
		maxHeight = 360,
		duration = 400,
		label,
		crate: face
	}: {
		/** Each column bottom first. */
		stacks: readonly (readonly V[])[];
		/** The move that turned the previous `stacks` into these; without one, changes just appear. */
		move?: StackMove | null;
		text?: (value: V) => string;
		tone?: (value: V) => Tone | undefined;
		labels?: readonly string[];
		maxCrate?: number;
		maxHeight?: number;
		/** One trip in ms; a move of many crates makes its trips one after another. */
		duration?: number;
		label: string;
		/** A crate's face, drawn in its square instead of the framed boards and text; `size` is its side in px. */
		crate?: Snippet<[{ value: V; size: number; lifted: boolean }]>;
	} = $props();

	let width = $state(320);
	/** At most this many trips' time for one move; longer moves make quicker trips. */
	const MAX_TRIPS = 4;

	const launches = (fs: readonly Flight<V>[]) => (fs.length ? fs[fs.length - 1].launch + 1 : 0);

	const transit = new Transit(
		() => ({ stacks, move }),
		() => {
			if (!move) return DURATION.small;
			const count = move.grip === 'single' ? move.count : 1;
			return Math.min(MAX_TRIPS, count) * duration;
		}
	);
	const t = $derived(transit.t);

	const plan = $derived.by(() => {
		const { from, to } = transit;
		if (from === to || !to.move) return [];
		try {
			return flights(from.stacks, to.move);
		} catch {
			return [];
		}
	});

	const tallest = $derived(Math.max(1, ...stacks.map((s) => s.length), ...transit.from.stacks.map((s) => s.length)));
	// The crate size and the head room glide (`SizeTween`), so a pile growing taller than the frame, or a
	// grip that must swing higher, makes the scene ease to its new size instead of jumping.
	const crateGoal = $derived(Math.max(8, Math.min(maxCrate, Math.floor((width - 8) / (stacks.length * 1.3)), Math.floor((maxHeight - 40) / (tallest + 2.4)))));
	const crateSize = new SizeTween(() => crateGoal);
	const crate = $derived(crateSize.value);
	const pitch = $derived(crate * 1.3);
	const left = $derived((width - pitch * stacks.length) / 2 + (pitch - crate) / 2);
	/** Room above the floor for the highest crate in flight, so a tall grip never leaves the frame. */
	const headroom = $derived(Math.max(tallest + 2.2, ...plan.map((f) => clearFor(f) + 1.4)));

	const x = (col: number) => left + col * pitch;
	const y = (row: number) => floor - (row + 1) * crate;

	/** Crates that stay put during the move, as boxes in columns and rows counted up from the floor. */
	const resting = $derived.by(() => {
		const moving = new Set(plan.map((f) => `${f.to.col}:${f.to.row}`));
		const out: Box[] = [];
		transit.to.stacks.forEach((column, col) => column.forEach((_, row) => moving.has(`${col}:${row}`) || out.push({ x: col, y: row, w: 1, h: 1 })));
		return out;
	});

	const floorAt = new SizeTween(() => crateGoal * headroom);
	const floor = $derived(floorAt.value);

	/**
	 * The row a flight's crate travels at: a little above every resting crate it passes. A crate higher
	 * in a `stack` grip keeps its place in the pile, so the grip travels as one block.
	 */
	function clearFor(f: Flight<V>) {
		const base = Math.min(...plan.filter((g) => g.launch === f.launch).map((g) => g.to.row));
		return clearance(resting, f.from.col, f.to.col, { margin: 0.6, yUp: true }) + (f.to.row - base);
	}

	type Drawn = { key: string; v: V; col: number; row: number; dx: number; dy: number; lifted: boolean; cable: boolean; dust: number };

	const drawn = $derived.by(() => {
		const out: Drawn[] = [];
		const flying = new Map<string, Flight<V>>();
		for (const f of plan) flying.set(`${f.to.col}:${f.to.row}`, f);
		transit.to.stacks.forEach((column, col) =>
			column.forEach((v, row) => {
				const f = flying.get(`${col}:${row}`);
				if (!f || t >= 1) {
					out.push({ key: `${col}:${row}`, v, col, row, dx: 0, dy: 0, lifted: false, cable: false, dust: 0 });
					return;
				}
				const local = trip(t, f.launch, launches(plan));
				// The first tenth is the dip as the cable takes the weight; the last fifth the landing.
				const flight = phase(local, 0.1, 0.85);
				const p = flightPose(f, flight, clearFor(f));
				const dip = local < 0.1 ? 0.06 * Math.sin((Math.PI * local) / 0.1) : 0;
				const land = phase(local, 0.85, 1);
				const jolt = land > 0 ? 0.05 * Math.sin(Math.PI * land) * (1 - land) : 0;
				out.push({
					key: `${col}:${row}`,
					v,
					col: p.col,
					row: p.row - dip + jolt,
					dx: 0,
					dy: 0,
					lifted: local > 0 && local < 0.85,
					cable: local > 0 && local < 0.88,
					dust: land > 0 && land < 1 ? land : 0
				});
			})
		);
		return out;
	});
</script>

<div class="stacks" bind:clientWidth={width} role="img" aria-label={label} style:height="{floor + 22}px" style:--crate="{crate}px">
	{#each drawn as c (c.key)}
		{#if c.cable}
			<div class="cable" style:transform="translate({x(c.col) + crate / 2 - 1}px, 0)" style:height="{Math.max(0, y(c.row))}px"></div>
		{/if}
		<div
			class="crate"
			class:lifted={c.lifted}
			class:dressed={!!face}
			style:transform="translate({x(c.col)}px, {y(c.row)}px)"
			style:--tone={toneVar(tone?.(c.v), 'warm')}
		>
			{#if face}{@render face({ value: c.v, size: crate, lifted: c.lifted })}{:else if crate >= 14}{text(c.v)}{/if}
		</div>
		{#if c.dust > 0}
			{#each [-1, 1] as side (side)}
				{#each [0, 1] as n (n)}
					<div
						class="dust"
						style:transform="translate({x(c.col) + crate / 2 + side * (crate / 2 + 2 + c.dust * crate * (0.35 + n * 0.25))}px, {y(c.row) + crate - 3 - c.dust * (4 + n * 3) + c.dust * c.dust * 6}px)"
						style:opacity={1 - c.dust}
					></div>
				{/each}
			{/each}
		{/if}
	{/each}
	<div class="floor" style:top="{floor}px"></div>
	{#each stacks as _, col (col)}
		<span class="label" style:left="{x(col)}px" style:top="{floor + 3}px">{labels?.[col] ?? col + 1}</span>
	{/each}
</div>

<style>
	.stacks {
		position: relative;
		width: 100%;
		font-family: var(--pixel);
		overflow: hidden;
	}
	/* A crate: dark boards in a frame of the crate's tone, a lighter top edge where the light falls. */
	.crate {
		position: absolute;
		top: 0;
		left: 0;
		width: var(--crate);
		height: var(--crate);
		display: grid;
		place-items: center;
		font-size: calc(var(--crate) * 0.75);
		line-height: 1;
		color: var(--tone);
		background:
			linear-gradient(var(--tone), var(--tone)) 0 0 / 100% 2px no-repeat,
			linear-gradient(color-mix(in srgb, var(--tone) 16%, var(--bg)), color-mix(in srgb, var(--tone) 8%, var(--bg)));
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tone) 70%, transparent);
		text-shadow: 0 0 5px color-mix(in srgb, var(--tone) 50%, transparent);
		will-change: transform;
	}
	.crate.dressed {
		background: none;
		box-shadow: none;
		text-shadow: none;
	}
	.crate.lifted {
		z-index: 2;
		filter: drop-shadow(0 0 4px color-mix(in srgb, var(--tone) 55%, transparent));
	}
	.cable {
		position: absolute;
		top: 0;
		left: 0;
		width: 2px;
		background: linear-gradient(var(--line), var(--dim));
	}
	.dust {
		position: absolute;
		top: 0;
		left: 0;
		width: 2px;
		height: 2px;
		background: var(--dim);
	}
	.floor {
		position: absolute;
		left: 0;
		right: 0;
		height: 1px;
		background: var(--dim);
	}
	.label {
		position: absolute;
		width: var(--crate);
		text-align: center;
		font-size: 14px;
		color: var(--dim);
		text-shadow: none;
	}
</style>
