<script lang="ts" generics="V">
	import Counter from '../meter/Counter.svelte';
	import PixelCanvas from '../surface/PixelCanvas.svelte';
	import type { Hidden } from '../timeline/redact';
	import { easeOut, glowLevel, steps, DURATION } from '../motion/motion';
	import Tape from './Tape.svelte';
	import type { Window } from './tape';
	import { changed, listingStart } from './machine';
	import { phase } from './structural-motion';
	import { mix, Transit } from './transit.svelte';

	/**
	 * A small computer: registers on odometer wheels (a changed one glows), the program listing with a
	 * program counter bar that slides to the next line and draws a jump arc when it branches, memory as a
	 * Tape, and an output screen: a little pixel CRT whose beam is a bright dot, plus a line of typed
	 * output.
	 */
	let {
		registers,
		program = [],
		pc = null,
		memory,
		screen,
		output,
		lines = 8,
		duration = DURATION.small * 1.5,
		label
	}: {
		registers: Readonly<Record<string, number | Hidden>>;
		program?: readonly string[];
		pc?: number | null;
		memory?: { cells: readonly (V | null | undefined)[]; cursor?: number | null; window?: Window | null; text?: (v: V, i: number) => string };
		/** A pixel screen: `lit(x, y)` says which pixels glow; `beam` is where the beam is now. */
		screen?: { cols: number; rows: number; lit: (x: number, y: number) => boolean; beam?: { x: number; y: number } | null };
		output?: string;
		/** Listing lines in view. */
		lines?: number;
		duration?: number;
		label: string;
	} = $props();

	const LINE = 20;

	let lastStart = 0;
	const start = $derived.by(() => (lastStart = pc == null ? lastStart : listingStart(lastStart, pc, { lines, length: program.length })));

	const move = new Transit(
		() => ({ registers, pc, start, output }),
		() => duration
	);
	const t = $derived(move.t);
	const fresh = $derived(move.from !== move.to);
	const lit = $derived(new Set(fresh ? changed(move.from.registers, move.to.registers) : []));

	const scroll = $derived(mix(move.from.start, move.to.start, easeOut(t)));
	const bar = $derived(move.to.pc == null ? null : mix(move.from.pc ?? move.to.pc, move.to.pc, easeOut(t)));
	/** A branch: the counter went somewhere other than the next line. */
	const jump = $derived(fresh && move.from.pc != null && move.to.pc != null && move.to.pc !== move.from.pc + 1 ? { a: move.from.pc, b: move.to.pc } : null);

	const typed = $derived.by(() => {
		const text = move.to.output ?? '';
		const before = move.from.output ?? '';
		if (!fresh || !text.startsWith(before)) return text;
		const extra = text.length - before.length;
		return text.slice(0, before.length + Math.round(steps(Math.max(1, extra))(t + 1e-9) * extra));
	});
</script>

<div class="machine" role="group" aria-label={label}>
	{#if program.length}
		<div class="listing" style:height="{Math.min(lines, program.length) * LINE}px" style:--line="{LINE}px">
			<div class="lines" style:transform="translateY({-scroll * LINE}px)">
				{#if bar != null}
					<div class="pc" style:transform="translateY({bar * LINE}px)"></div>
				{/if}
				{#each program as code, i (i)}
					<div class="code" class:at={move.to.pc === i}><span class="no">{i}</span>{code}</div>
				{/each}
				{#if jump}
					{@const bottom = Math.max(jump.a, jump.b) * LINE + LINE / 2}
					{@const draw = easeOut(phase(t, 0, 0.6))}
					<svg class="jump" width="22" height={bottom + 4} style:opacity={1 - phase(t, 0.75, 1)}>
						<path
							d="M20 {jump.a * LINE + LINE / 2} C 2 {jump.a * LINE + LINE / 2}, 2 {jump.b * LINE + LINE / 2}, 20 {jump.b * LINE + LINE / 2}"
							pathLength="1"
							stroke-dasharray="1"
							stroke-dashoffset={1 - draw}
						/>
						{#if draw >= 1}<path d="M15 {jump.b * LINE + LINE / 2 - 3} L20 {jump.b * LINE + LINE / 2} L15 {jump.b * LINE + LINE / 2 + 3}" />{/if}
					</svg>
				{/if}
			</div>
		</div>
	{/if}
	<div class="side">
		<div class="registers">
			{#each Object.entries(registers) as [name, v] (name)}
				{@const g = lit.has(name) ? glowLevel(t) : 0}
				<div class="register" class:changed={lit.has(name)} style:filter={g > 0 && g !== 1 ? `brightness(${1 + 0.6 * g})` : null}>
					<Counter value={v} label={name} size={22} tone={lit.has(name) ? 'warm' : 'cool'} {duration} />
				</div>
			{/each}
		</div>
		{#if output !== undefined}
			<div class="output">&gt; {typed}<span class="cursor"></span></div>
		{/if}
	</div>
	{#if screen}
		<div class="crt">
			<PixelCanvas
				cols={screen.cols}
				rows={screen.rows}
				maxCell={12}
				label="output screen"
				paint={(p) => {
					for (let y = 0; y < screen.rows; y++) for (let x = 0; x < screen.cols; x++) p.cell(x, y, screen.lit(x, y) ? '--cool-a' : 'rgba(27, 80, 71, 0.35)');
					if (screen.beam) p.cell(screen.beam.x, screen.beam.y, '--warm-a');
				}}
			/>
		</div>
	{/if}
	{#if memory}
		<div class="memory">
			<Tape label="memory" cells={memory.cells} cursor={memory.cursor} window={memory.window} text={memory.text} cell={24} />
		</div>
	{/if}
</div>

<style>
	.machine {
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
		gap: 12px 16px;
		/* A size container has no width of its own from its content, so it fills its parent instead:
		   in a centring parent (a grid with place-items: center) it would otherwise shrink to nothing. */
		width: 100%;
		font-family: var(--pixel);
		container-type: inline-size;
	}
	@container (max-width: 420px) {
		.machine {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.listing {
		position: relative;
		overflow: hidden;
		border: 1px solid var(--line);
	}
	.lines {
		position: relative;
		will-change: transform;
	}
	.code {
		position: relative;
		height: var(--line);
		line-height: var(--line);
		padding-left: 26px;
		font-family: var(--mono);
		font-size: 13px;
		white-space: pre;
		color: var(--dim);
		text-shadow: none;
		z-index: 1;
	}
	.code.at {
		color: var(--warm-a);
	}
	.no {
		display: inline-block;
		width: 22px;
		margin-left: -22px;
		color: var(--line);
	}
	.pc {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: var(--line);
		background: rgba(255, 226, 122, 0.12);
		box-shadow: inset 2px 0 0 var(--warm-a);
	}
	.jump {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 2;
		overflow: visible;
	}
	.jump path {
		fill: none;
		stroke: var(--warm-b);
		stroke-width: 1.5;
	}
	.side {
		display: flex;
		flex-direction: column;
		gap: 10px;
		min-width: 0;
	}
	.registers {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 16px;
	}
	.crt {
		grid-column: 1 / -1;
		padding: 6px;
		border: 1px solid var(--line);
		background: #020806;
	}
	.output {
		font-size: 18px;
		color: var(--cool-a);
		min-height: 1.2em;
		overflow-wrap: anywhere;
	}
	.cursor {
		display: inline-block;
		width: 0.5em;
		height: 0.9em;
		margin-left: 2px;
		vertical-align: -0.1em;
		background: var(--cool-a);
		animation: blink 1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cursor {
			animation: none;
		}
	}
	.memory {
		grid-column: 1 / -1;
	}
</style>
