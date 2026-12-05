<script lang="ts">
	import type { Player } from './player.svelte';

	/**
	 * A replay's transport, like the buttons on a tape deck drawn on a terminal: back, play or pause,
	 * forward, a scrub bar and the speed. Paused, back and forward step one at a time; playing, they
	 * jump to a section's start (`marks`, such as the chapter starts) and play on. The scrub bar fills
	 * up to the current step like a progress meter; `marks` show as small ticks on it.
	 */
	let { player, marks = [] }: { player: Player; marks?: readonly number[] } = $props();

	const last = $derived(Math.max(1, player.count - 1));
	const at = $derived(player.count > 1 ? player.index / last : 1);
	/** Pixel glyphs on a 7 by 7 grid. */
	const glyph = {
		back: 'M1 1h1v5H1zM3 3h1v1H3zM4 2h1v3H4zM5 1h1v5H5z',
		play: 'M2 1h1v5H2zM3 2h1v3H3zM4 3h1v1H4z',
		pause: 'M2 1h1v5H2zM4 1h1v5H4z',
		forward: 'M1 1h1v5H1zM2 2h1v3H2zM3 3h1v1H3zM5 1h1v5H5z'
	};
	const speedText = (s: number) => (s < 1 ? `${s}`.replace(/^0/, '') : `${s}`);
</script>

{#snippet icon(d: string)}
	<svg viewBox="0 0 7 7" width="14" height="14" shape-rendering="crispEdges" aria-hidden="true"><path {d} /></svg>
{/snippet}

<div class="controls">
	<!-- While playing, back and forward jump by chapter and play on; paused, they step one at a time. -->
	<button
		onclick={() => player.back(marks)}
		aria-label={player.playing ? 'Back to the chapter start' : 'Step back'}
		title={player.playing ? 'back to the chapter start, playing on' : 'step back (←, shift for 10)'}
		disabled={player.index === 0}
	>
		{@render icon(glyph.back)}
	</button>
	<button class="play" class:on={player.playing} onclick={() => player.toggle()} aria-label={player.playing ? 'Pause' : 'Play'} title="play / pause (space)">
		{@render icon(player.playing ? glyph.pause : glyph.play)}
	</button>
	<button
		onclick={() => player.forward(marks)}
		aria-label={player.playing ? 'Next chapter' : 'Step forward'}
		title={player.playing ? 'next chapter, playing on' : 'step (→, shift for 10)'}
		disabled={player.atEnd}
	>
		{@render icon(glyph.forward)}
	</button>
	<label class="scrub" style:--at={at}>
		<span class="track" aria-hidden="true">
			<span class="fill"></span>
			{#each marks as mark (mark)}
				<i class="mark" class:past={mark <= player.index} style:left="{(mark / last) * 100}%"></i>
			{/each}
		</span>
		<input
			type="range"
			min="0"
			max={last}
			value={player.index}
			disabled={player.count < 2}
			oninput={(e) => {
				player.pause();
				player.seek(Number(e.currentTarget.value));
			}}
			aria-label="Step"
			aria-valuetext="step {player.index + 1} of {player.count}"
		/>
	</label>
	<span class="count dim" aria-hidden="true">{player.index + 1}<span class="of">/{player.count}</span></span>
	<button class="speed" onclick={() => player.faster(player.speed >= player.speeds.at(-1)! ? -player.speeds.length : 1)} aria-label="Speed {player.speed} times" title="speed">
		{speedText(player.speed)}×
	</button>
</div>

<style>
	.controls {
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
		font-family: var(--pixel);
	}
	button {
		all: unset;
		flex: none;
		cursor: pointer;
		box-sizing: border-box;
		min-width: 28px;
		height: 28px;
		padding: 0 4px;
		display: inline-grid;
		place-items: center;
		color: var(--cool-a);
		fill: currentColor;
		border: 1px solid var(--line);
		filter: drop-shadow(0 0 3px var(--glow));
		transition:
			background 0.18s var(--ease-out),
			border-color 0.18s var(--ease-out),
			color 0.18s var(--ease-out);
	}
	button:hover {
		border-color: var(--cool-mid);
		background: rgba(79, 227, 208, 0.08);
	}
	button:active {
		background: rgba(79, 227, 208, 0.2);
	}
	button:disabled {
		cursor: default;
		color: var(--dim);
		filter: none;
		background: none;
		border-color: var(--line);
	}
	button:focus-visible {
		outline: 1px dashed var(--cool-b);
		outline-offset: 2px;
	}
	.play {
		min-width: 34px;
		color: var(--warm-a);
	}
	/* While playing, the button is lit like a pressed key on a deck. */
	.play.on {
		color: #03110b;
		background: linear-gradient(90deg, var(--warm-a), var(--warm-b));
		border-color: var(--warm-a);
	}
	.speed {
		min-width: 40px;
		color: var(--cool-b);
		font-size: 1rem;
	}
	.scrub {
		position: relative;
		flex: 1;
		min-width: 60px;
		height: 28px;
		display: flex;
		align-items: center;
	}
	.track {
		position: absolute;
		left: 0;
		right: 0;
		top: 11px;
		height: 6px;
		background: rgba(27, 80, 71, 0.45);
		pointer-events: none;
	}
	/* The played part, in phosphor steps like a terminal progress bar. */
	.fill {
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, var(--cool-a), var(--cool-mid));
		mask: repeating-linear-gradient(90deg, #000 0 4px, transparent 4px 5px);
		clip-path: inset(0 calc((1 - var(--at)) * 100%) 0 0);
		filter: drop-shadow(0 0 3px var(--glow));
	}
	.mark {
		position: absolute;
		top: -4px;
		width: 2px;
		height: 14px;
		translate: -1px 0;
		background: var(--warm-a);
		opacity: 0.45;
	}
	.mark.past {
		opacity: 1;
		box-shadow: 0 0 6px var(--warm-a);
	}
	input {
		position: relative;
		width: 100%;
		height: 28px;
		margin: 0;
		appearance: none;
		background: none;
		cursor: pointer;
	}
	input:focus-visible {
		outline: 1px dashed var(--cool-b);
		outline-offset: 2px;
	}
	input::-webkit-slider-thumb {
		appearance: none;
		width: 4px;
		height: 20px;
		border-radius: 0;
		background: var(--warm-a);
		box-shadow: 0 0 8px var(--warm-a);
	}
	input::-moz-range-thumb {
		width: 4px;
		height: 20px;
		border: none;
		border-radius: 0;
		background: var(--warm-a);
		box-shadow: 0 0 8px var(--warm-a);
	}
	.count {
		flex: none;
		font-size: 1rem;
		font-variant-numeric: tabular-nums;
		/* Room for "999/999" in VT323, so the scrub bar does not shift as the count grows. */
		min-width: 3em;
		text-align: right;
	}
	@container (max-width: 380px) {
		.of {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		button {
			transition: none;
		}
	}
</style>
