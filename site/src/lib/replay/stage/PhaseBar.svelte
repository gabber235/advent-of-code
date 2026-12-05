<script lang="ts" module>
	/**
	 * How much of each chapter the line shows: `full` every title, `part` the titles of the current
	 * part's chapters (the other part's show their number), `now` only the current title, `bare` the
	 * current title without its lines of code, `grouped` that with each other part folded into one tab.
	 */
	export type BarFit = 'full' | 'part' | 'now' | 'bare' | 'grouped';
	const FITS: readonly BarFit[] = ['full', 'part', 'now', 'bare', 'grouped'];

	/** One chapter's widths in px: with its title, with only its number, and its lines of code. */
	export interface ChapterSize {
		part: number;
		title: number;
		number: number;
		lines: number;
	}

	/**
	 * The fullest fit whose line fits `room` px, given each chapter's widths, the current one, and the
	 * width of a tab that stands for a whole part.
	 */
	export function barFit(chapters: readonly ChapterSize[], current: number, room: number, { gap = 4, group = 0 }: { gap?: number; group?: number } = {}): BarFit {
		const part = chapters[current]?.part;
		const others = new Set(chapters.filter((c) => c.part !== part).map((c) => c.part)).size;
		const width = (fit: BarFit) => {
			const listed = fit === 'grouped' ? chapters.filter((c) => c.part === part) : chapters;
			const at = listed.indexOf(chapters[current]);
			const tabs = listed.reduce((sum, c, i) => {
				const titled = i === at || fit === 'full' || (fit === 'part' && c.part === part);
				const lines = i === at && (fit === 'full' || fit === 'part' || fit === 'now') ? c.lines : 0;
				return sum + (titled ? c.title : c.number) + lines + (i ? gap : 0);
			}, 0);
			return fit === 'grouped' ? tabs + others * (group + gap) : tabs;
		};
		return FITS.find((fit) => width(fit) <= room) ?? 'grouped';
	}
</script>

<script lang="ts">
	import type { PhaseDef } from './stage';

	/**
	 * The chapters of the run, like a terminal's tab line: the current one lit warm, those behind it
	 * cool, those ahead dim. A click jumps to a chapter's first step; a chapter this run never reaches (an
	 * example only one part reads) stays dark, unless `parts` lists only the parts to show.
	 * The line always fits its row: when the titles do not, the other part's chapters fold to their
	 * numbers, then every chapter but the current one, then the current one's lines of code, and last
	 * each other part folds into one tab that jumps to it. Whatever comes or goes slides open or shut,
	 * never jumps, and no title is cut by the edge.
	 */
	let {
		phases,
		starts,
		current,
		parts,
		onseek
	}: { phases: readonly PhaseDef[]; starts: readonly (number | null)[]; current: number; parts?: ReadonlySet<number>; onseek: (index: number) => void } = $props();

	const shown = $derived(phases.map((p, i) => ({ p, i })).filter(({ p }) => !parts || parts.has(p.part)));
	const lines = (p: PhaseDef) => (p.lines.length > 1 ? `${p.lines[0]}–${p.lines.at(-1)}` : `${p.lines[0]}`);
	const part = $derived(phases[current]?.part ?? shown[0]?.p.part);
	const many = $derived(new Set(shown.map(({ p }) => p.part)).size > 1);

	let room = $state(0);
	let ruler = $state<HTMLElement>();
	const fit = $derived.by((): BarFit => {
		void shown;
		if (!ruler || room <= 0) return 'full';
		const items = [...ruler.querySelectorAll<HTMLElement>('.ruler > li')];
		const sizes = items.map((li, k) => ({
			part: shown[k]?.p.part ?? 0,
			title: li.querySelector<HTMLElement>('.with')?.offsetWidth ?? 0,
			number: li.querySelector<HTMLElement>('.without')?.offsetWidth ?? 0,
			lines: (li.querySelector<HTMLElement>('.lines')?.offsetWidth ?? 0) + 6
		}));
		const group = ruler.querySelector<HTMLElement>('.group')?.offsetWidth ?? 0;
		return barFit(
			sizes,
			Math.max(0, shown.findIndex(({ i }) => i === current)),
			room - 4,
			{ group }
		);
	});
	/**
	 * Each title's and line's own width, so a fold slides over exactly the text: a `max-width` far above
	 * the text would hold it whole for most of the slide and then shut it in a frame or two.
	 */
	const own = $derived.by(() => {
		void shown;
		void room;
		if (!ruler) return [];
		return [...ruler.querySelectorAll<HTMLElement>('.ruler > li')].map((li) => ({
			title: li.querySelector<HTMLElement>('.with .title')?.offsetWidth ?? 0,
			line: li.querySelector<HTMLElement>('.lines')?.offsetWidth ?? 0
		}));
	});
	const width = (k: number, key: 'title' | 'line') => (own[k]?.[key] ? `${own[k][key]}px` : null);
	const titled = (p: PhaseDef, i: number) => i === current || fit === 'full' || (fit === 'part' && p.part === part);
	/** Folded into its part's tab. */
	const grouped = (p: PhaseDef) => fit === 'grouped' && p.part !== part;
	/** A part's tab jumps to its first chapter this run reaches. */
	const partStart = (n: number) => shown.map(({ p, i }) => (p.part === n ? starts[i] : null)).find((s) => s !== null) ?? null;
</script>

<ol class="phases" aria-label="Chapters" bind:clientWidth={room}>
	{#each shown as { p, i }, k (i)}
		{@const start = starts[i]}
		{#if many && (k === 0 || shown[k - 1].p.part !== p.part)}
			<!-- The tab a whole part folds into when the line has no room for its chapters. -->
			{@const first = partStart(p.part)}
			<li class="tab" class:gone={!grouped(p)}>
				<button class="part" class:past={p.part < (part ?? 0)} tabindex={grouped(p) ? 0 : -1} title="part {p.part}" onclick={() => first !== null && onseek(first)}
					>{p.part < (part ?? 0) ? '‹ ' : ''}part {p.part}{p.part > (part ?? 0) ? ' ›' : ''}</button
				>
			</li>
		{/if}
		<li class:gone={grouped(p)}>
			<button
				class:now={i === current}
				class:past={i < current}
				class:folded={!titled(p, i)}
				class:bare={fit === 'bare' || fit === 'grouped'}
				tabindex={grouped(p) ? -1 : undefined}
				disabled={start === null}
				aria-current={i === current ? 'step' : undefined}
				title={start === null ? 'not in this run' : `${p.title}, line ${lines(p)}, part ${p.part}`}
				onclick={() => start !== null && onseek(start)}
			>
				<span class="n">{String(k + 1).padStart(2, '0')}</span>
				<span class="title" style:--own={width(k, 'title')}>{p.title}</span>
				<span class="line" style:--own={width(k, 'line')}>:{lines(p)}</span>
			</button>
		</li>
	{/each}
</ol>
<!-- Measures every chapter with and without its title, and a part's tab, so the fit is worked out without moving the line. -->
<div class="measure" aria-hidden="true" bind:this={ruler}>
	<ol class="phases ruler">
		{#each shown as { p }, k (k)}
			<li>
				<span class="btn with"><span class="n">00</span><span class="title">{p.title}</span></span>
				<span class="btn without"><span class="n">00</span></span>
				<span class="line lines">:{lines(p)}</span>
			</li>
		{/each}
	</ol>
	<span class="btn part group">‹ part 0 ›</span>
</div>

<style>
	.phases {
		display: flex;
		/* One line always; it fits by folding titles, so nothing scrolls or is cut. */
		overflow: hidden;
		max-width: 100%;
		margin: 0;
		/* Room for the small line numbers' descent. */
		padding: 0 0 3px;
		list-style: none;
		font-family: var(--pixel);
		font-size: 18px;
		line-height: 1.15;
	}
	.phases > li {
		display: flex;
		flex: none;
		max-width: 32ch;
		margin-right: 4px;
		transition:
			max-width 320ms var(--ease-out),
			margin-right 320ms var(--ease-out),
			opacity 320ms var(--ease-out);
	}
	/* A chapter folded into its part's tab, or a tab not needed: it takes no room at all. */
	.phases > li.gone {
		max-width: 0;
		margin-right: 0;
		opacity: 0;
		overflow: hidden;
		pointer-events: none;
	}
	/* Out of the flow and clipped to nothing, so the ruler never widens the page. */
	.measure {
		position: absolute;
		width: 0;
		height: 0;
		overflow: hidden;
		visibility: hidden;
		pointer-events: none;
		font-family: var(--pixel);
		font-size: 18px;
		line-height: 1.15;
	}
	.ruler {
		width: max-content;
		max-width: none;
	}
	.ruler li {
		display: flex;
	}
	button,
	.btn {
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
		white-space: nowrap;
	}
	button {
		cursor: pointer;
		transition:
			color 320ms var(--ease-out),
			border-color 320ms var(--ease-out),
			text-shadow 320ms var(--ease-out);
	}
	/* A chapter this run never reaches (it may be skipped over): struck through, still readable. */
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
	.n,
	.part {
		font-size: 14px;
	}
	.part {
		border-color: var(--line);
	}
	/* A title or a line of code that comes or goes slides open or shut, never jumps. */
	.title,
	.line {
		display: inline-block;
		overflow: hidden;
		white-space: nowrap;
		vertical-align: baseline;
		max-width: var(--own, 16ch);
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
	.ruler .line {
		margin-left: 0;
	}
	button:not(.now) .line,
	button.bare .line,
	button.folded .title {
		max-width: 0;
		margin-left: 0;
		opacity: 0;
	}
	@media (prefers-reduced-motion: reduce) {
		button,
		.title,
		.line,
		.phases > li {
			transition: none;
		}
	}
</style>
