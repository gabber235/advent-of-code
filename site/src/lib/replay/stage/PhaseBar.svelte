<script lang="ts">
	import type { PhaseDef } from './stage';

	/**
	 * The chapters of the run, like a terminal's tab line: the current one lit warm, those behind it
	 * cool, those ahead dim. A click jumps to a chapter's first step; a chapter this run never reaches
	 * (an example only one part reads) stays dark.
	 */
	let { phases, starts, current, onseek }: { phases: readonly PhaseDef[]; starts: readonly (number | null)[]; current: number; onseek: (index: number) => void } = $props();

	// The current chapter always stays in view: the line scrolls sideways to it (never the page).
	let bar = $state<HTMLOListElement>();
	$effect(() => {
		void current;
		const el = bar?.querySelector<HTMLElement>('button.now');
		if (!bar || !el) return;
		const left = el.offsetLeft - bar.offsetLeft;
		if (left < bar.scrollLeft || left + el.offsetWidth > bar.scrollLeft + bar.clientWidth) bar.scrollTo({ left: left - (bar.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
	});

	const lines = (p: PhaseDef) => (p.lines.length > 1 ? `${p.lines[0]}–${p.lines.at(-1)}` : `${p.lines[0]}`);
</script>

<ol class="phases" aria-label="Chapters" bind:this={bar}>
	{#each phases as p, i (i)}
		{@const start = starts[i]}
		<li>
			<button
				class:now={i === current}
				class:past={i < current}
				disabled={start === null}
				aria-current={i === current ? 'step' : undefined}
				title={start === null ? 'not in this run' : `line ${lines(p)}, part ${p.part}`}
				onclick={() => start !== null && onseek(start)}
			>
				<span class="n">{String(i + 1).padStart(2, '0')}</span>
				<span class="title">{p.title}</span>
				<span class="line">:{lines(p)}</span>
			</button>
		</li>
	{/each}
</ol>

<style>
	.phases {
		display: flex;
		gap: 2px 4px;
		/* One line always: on a phone the chapters scroll sideways instead of taking the stage's height. */
		overflow-x: auto;
		scrollbar-width: none;
		max-width: 100%;
		margin: 0;
		/* Room for the small line numbers' descent: the sideways scroll clips anything outside the box. */
		padding: 0 0 3px;
		list-style: none;
		font-family: var(--pixel);
		font-size: 18px;
		line-height: 1.15;
	}
	button {
		flex: none;
		display: inline-flex;
		align-items: center;
		height: 28px;
		box-sizing: border-box;
		padding: 0 9px;
		border: 1px solid transparent;
		background: none;
		color: var(--dim);
		font: inherit;
		cursor: pointer;
		transition:
			color 320ms var(--ease-out),
			border-color 320ms var(--ease-out),
			text-shadow 320ms var(--ease-out);
	}
	/* A chapter this run never reaches: struck through, still readable. */
	button:disabled {
		cursor: default;
	}
	button:disabled .title {
		text-decoration: line-through;
	}
	button.past {
		color: var(--cool-mid);
	}
	button.now {
		color: var(--warm-a);
		border-color: color-mix(in srgb, var(--warm-a) 45%, transparent);
		text-shadow: 0 0 8px rgba(255, 226, 122, 0.55);
	}
	button:not(:disabled):hover {
		border-color: var(--line);
	}
	.n {
		font-size: 14px;
	}
	/*
	 * Only the current chapter shows its lines of code, so the whole line fits a wide stage; on a phone
	 * the others keep only their number. A part that comes or goes slides open or shut, never jumps.
	 */
	.title,
	.line {
		display: inline-block;
		overflow: hidden;
		white-space: nowrap;
		vertical-align: baseline;
		max-width: 14ch;
		margin-left: 6px;
		transition:
			max-width 320ms var(--ease-out),
			margin-left 320ms var(--ease-out),
			opacity 320ms var(--ease-out);
	}
	.line {
		font-family: var(--mono);
		font-size: 11px;
	}
	button:not(.now) .line {
		max-width: 0;
		margin-left: 0;
		opacity: 0;
	}
	@media (max-width: 560px) {
		button:not(.now) .title {
			max-width: 0;
			margin-left: 0;
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		button,
		.title,
		.line {
			transition: none;
		}
	}
</style>
