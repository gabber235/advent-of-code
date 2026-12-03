<script lang="ts">
	import { easeOut, glowLevel } from '../motion/motion';
	import { useSpace } from '../space/space';
	import type { BeamCell } from './beam';
	import SoftGlow from './SoftGlow.svelte';
	import { pathD } from './path';
	import { css, type Ink } from './tone';

	/**
	 * Light travelling through the space: the cells from `traceBeams`, revealed up to `step` (fractional
	 * while a head moves between cells). Each beam is one glowing line that bends where it bounced; a
	 * bright head leads it, and where a beam splits a flash of light bursts from the splitter. All light
	 * is soft (`SoftGlow`): a blurred halo along the line and round gradients at the head and the splits,
	 * with no box edge. `trail` lays a wide, soft wash of `trailTone` along every path lit so far (its
	 * opacity per pass); passes add up, so ground crossed again and again glows brighter, with no tile
	 * edges.
	 */
	let {
		cells,
		step = Infinity,
		tone = 'warm',
		trail = 0,
		trailTone = 'cool'
	}: { cells: readonly BeamCell[]; step?: number; tone?: Ink; trail?: number; trailTone?: Ink } = $props();

	const space = useSpace();
	const uid = $props.id();
	const now = $derived(space.reduced ? Infinity : step);

	interface Track {
		/** Points with the step each is reached at, starting where the beam came from. */
		pts: { x: number; y: number; at: number }[];
		split: boolean;
	}

	const tracks = $derived.by(() => {
		const byBeam = new Map<number, BeamCell[]>();
		for (const c of cells) {
			const list = byBeam.get(c.beam);
			if (list) list.push(c);
			else byBeam.set(c.beam, [c]);
		}
		const out: Track[] = [];
		for (const list of byBeam.values()) {
			const first = list[0];
			const split = first.parent !== undefined;
			// A split beam starts at its splitter's centre; the first beam enters from the cell's edge.
			const back = split ? 1 : 0.5;
			const pts = [{ x: first.x - first.dx * back, y: first.y - first.dy * back, at: first.step - back }];
			for (const c of list) pts.push({ x: c.x, y: c.y, at: c.step });
			const last = list[list.length - 1];
			// It leaves through the far edge of its last cell.
			pts.push({ x: last.x + last.dx * 0.5, y: last.y + last.dy * 0.5, at: last.step + 0.5 });
			out.push({ pts, split });
		}
		return out;
	});

	function shown(track: Track) {
		const out: { x: number; y: number }[] = [];
		const pts = track.pts;
		for (let i = 0; i < pts.length; i++) {
			if (pts[i].at <= now) out.push(space.place(pts[i]));
			else {
				if (i > 0) {
					const a = pts[i - 1];
					const f = (now - a.at) / (pts[i].at - a.at);
					out.push(space.place({ x: a.x + (pts[i].x - a.x) * f, y: a.y + (pts[i].y - a.y) * f }));
				}
				return { line: out, head: i > 0 ? out.at(-1) : undefined };
			}
		}
		return { line: out, head: undefined };
	}
</script>

{#if trail > 0}
	<!-- Under the beams: one soft wash per lit path, added together so overlapping passes brighten. -->
	<g class="trail" style:color={css(trailTone)}>
		<SoftGlow filter="{uid}-trail" spread={space.unit * 0.35} source={false} />
		{#each tracks as track, i (i)}
			{@const s = shown(track)}
			{#if s.line.length > 1}
				<path class="wash" d={pathD(s.line)} stroke-width={space.unit * 0.7} opacity={trail} filter="url(#{uid}-trail)" />
			{/if}
		{/each}
	</g>
{/if}

<g class="beams" style:color={css(tone)}>
	<SoftGlow filter="{uid}-glow" light="{uid}-light" spread={space.unit * 0.3} />
	{#each tracks as track, i (i)}
		{@const s = shown(track)}
		{#if s.line.length > 1}
			<path class="core" d={pathD(s.line)} stroke-width={space.unit * 0.14} filter="url(#{uid}-glow)" />
		{/if}
		{#if s.head}
			<circle cx={s.head.x} cy={s.head.y} r={space.unit * 0.9} fill="url(#{uid}-light)" />
			<rect class="head" x={s.head.x - space.unit * 0.2} y={s.head.y - space.unit * 0.2} width={space.unit * 0.4} height={space.unit * 0.4} />
		{/if}
		{#if track.split}
			{@const age = now - track.pts[0].at}
			{#if age >= 0 && age < 1.2}
				{@const p = space.place(track.pts[0])}
				{@const k = easeOut(age / 1.2)}
				<!-- A burst of light from the splitter: it swells fast and fades out, round and soft. -->
				<circle cx={p.x} cy={p.y} r={space.unit * (0.5 + 1.3 * k)} fill="url(#{uid}-light)" opacity={glowLevel(Math.min(1, age / 0.35)) * (1 - k)} />
			{/if}
		{/if}
	{/each}
</g>

<style>
	.core {
		fill: none;
		stroke: currentColor;
		stroke-linecap: square;
		stroke-linejoin: miter;
	}
	.wash {
		fill: none;
		stroke: currentColor;
		stroke-linecap: round;
		stroke-linejoin: round;
		mix-blend-mode: plus-lighter;
	}
	.head {
		fill: white;
		shape-rendering: crispEdges;
	}
</style>
