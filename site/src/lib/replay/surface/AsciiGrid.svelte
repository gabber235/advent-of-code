<script lang="ts">
	import { toneRuns, type GlowOf, type ToneOf } from './ascii';

	/**
	 * Character cells in VT323, the way a terminal shows a text map: one row per line, each character
	 * coloured by `tone` (an Aurora token by name). Runs of one tone share a span, so a large map stays
	 * cheap. `cursor` marks one cell with a blinking block, as a terminal cursor would. `glow` gives a
	 * light's step (`cellGlow`): faint draws its tone at half strength, bright and flare give it a
	 * stronger halo in its own colour; off and lit draw the tone as it is.
	 */
	let {
		lines,
		tone,
		glow,
		cursor,
		size = 20,
		label
	}: {
		lines: readonly string[];
		tone?: ToneOf;
		glow?: GlowOf;
		cursor?: { x: number; y: number } | null;
		/** Font size in px; the cell is as wide as VT323's advance at that size. */
		size?: number;
		label?: string;
	} = $props();

	/** The cursor cell gets a run of its own, so it sits on its character in the flow of the text. */
	const rows = $derived(
		lines.map((line, y) =>
			toneRuns(line, y, (x, y, ch) => {
				const t = tone?.(x, y, ch);
				const g = glow?.(x, y);
				const lit = t && (g === 1 || g === 3 || g === 4) ? `t-${t} g-${g}` : t && `t-${t}`;
				return cursor?.x === x && cursor.y === y ? `cursor ${lit || ''}` : lit;
			})
		)
	);
</script>

<pre class="ascii" style:font-size="{size}px" role={label ? 'img' : undefined} aria-label={label}>{#each rows as runs, y (y)}{#each runs as run, i (i)}<span class={run.tone}>{run.text}</span>{/each}{'\n'}{/each}</pre>

<style>
	.ascii {
		margin: 0;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		white-space: pre;
		font-variant-ligatures: none;
	}
	.t-text {
		color: var(--text);
	}
	.t-dim {
		color: var(--dim);
		text-shadow: none;
	}
	.t-line {
		color: var(--line);
		text-shadow: none;
	}
	.t-cool {
		color: var(--cool-a);
	}
	.t-mid {
		color: var(--cool-mid);
	}
	.t-ice {
		color: var(--cool-b);
		text-shadow: 0 0 6px rgba(154, 216, 255, 0.5);
	}
	.t-warm {
		color: var(--warm-a);
		text-shadow: 0 0 6px rgba(255, 226, 122, 0.55);
	}
	.t-hot {
		color: var(--warm-b);
		text-shadow: 0 0 6px rgba(255, 159, 90, 0.55);
	}
	.t-red {
		color: var(--red-a);
		text-shadow: 0 0 6px rgba(255, 122, 122, 0.5);
	}
	.t-rose {
		color: var(--red-b);
		text-shadow: 0 0 6px rgba(255, 79, 139, 0.5);
	}
	.t-deep {
		color: var(--cool-c);
		text-shadow: 0 0 6px rgba(111, 155, 255, 0.5);
	}
	.t-violet {
		color: var(--violet-a);
		text-shadow: 0 0 6px rgba(185, 156, 255, 0.5);
	}
	.t-orchid {
		color: var(--violet-b);
		text-shadow: 0 0 6px rgba(233, 139, 255, 0.5);
	}
	.t-spark {
		color: var(--spark);
		text-shadow: 0 0 8px rgba(244, 255, 248, 0.6);
	}
	/* A light's steps (glow.ts), always in its own colour: faint, bright, flare. */
	.g-1 {
		opacity: 0.5;
		text-shadow: none;
	}
	.g-3 {
		text-shadow:
			0 0 3px currentColor,
			0 0 9px currentColor;
	}
	.g-4 {
		text-shadow:
			0 0 2px currentColor,
			0 0 7px currentColor,
			0 0 16px currentColor;
	}
	/* A block cursor that blinks in steps, as a real terminal's does. */
	.cursor {
		color: var(--bg);
		text-shadow: none;
		background: var(--cool-a);
		box-shadow: 0 0 6px var(--glow);
		animation: blink 1.06s steps(1, end) infinite;
	}
	@keyframes blink {
		50% {
			color: inherit;
			background: transparent;
			box-shadow: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cursor {
			animation: none;
		}
	}
</style>
