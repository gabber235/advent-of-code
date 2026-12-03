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
		align-items: baseline;
		gap: 6px;
		padding: 5px 9px 4px;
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
	button:disabled {
		opacity: 0.45;
		cursor: default;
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
		opacity: 0.7;
	}
	/* On a phone the chapters not shown keep only their number, so the whole line fits beside the current one. */
	@media (max-width: 560px) {
		button:not(.now) .title,
		button:not(.now) .line {
			display: none;
		}
	}
	.line {
		white-space: nowrap;
		font-family: var(--mono);
		font-size: 11px;
		opacity: 0.7;
	}
	@media (prefers-reduced-motion: reduce) {
		button {
			transition: none;
		}
	}
</style>
