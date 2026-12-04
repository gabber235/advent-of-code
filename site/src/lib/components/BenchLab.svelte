<script lang="ts">
	import type { PartNumber, VersionResult } from '#lib/server/results.js';
	import { lightKm, partStats, rewrites, type PartStats } from '#lib/bench.js';
	import { formatDuration } from '#lib/format.js';

	/**
	 * Everything the benchmark measured for the chosen version, one column per part: the median, the
	 * distribution of runs with the median's 95% confidence interval as a band, every rewrite of that
	 * part on a log axis with error bars, and the JIT warm-up. The graphs carry the story; text only
	 * says what a graph cannot, and the fine print sits in tooltips. Shapes are SVG stretched to fit;
	 * labels are HTML, so text never stretches.
	 */
	let { versions, selected, measured }: { versions: VersionResult[]; selected: number; measured?: string } = $props();

	const version = $derived(versions.find((v) => v.version === selected) ?? versions.at(-1)!);
	const compare = $derived(rewrites(versions));
	const own = $derived(compare.rows.find((r) => r.version === version.version));
	const phaseColors = ['var(--cool-a)', 'var(--warm-a)', 'var(--red-a)', 'var(--cool-b)', 'var(--warm-b)', 'var(--red-b)'];

	const columns = $derived(
		([1, 2] as PartNumber[]).map((n) => {
			const result = version.parts.find((p) => p.part === n);
			const stats = result ? partStats(result) : null;
			return { n, result, stats, rows: rowsFor(n), warm: stats ? warmFor(stats) : null };
		})
	);

	const pct = (value: number, from: number, to: number) => ((value - from) / (to - from || 1)) * 100;

	/** This part in every version, on a log axis of its own. */
	function rowsFor(part: PartNumber) {
		const rows = compare.rows.map((r) => ({ version: r.version, ...r.parts.find((p) => p.part === part)! }));
		const values = rows.flatMap((r) => (r.median === null ? [] : [r.median, ...(r.ci ?? [])]));
		if (values.length < 2) return null;
		const lo = Math.log(Math.min(...values) * 0.85);
		const hi = Math.log(Math.max(...values) * 1.15);
		const x = (ns: number) => ((Math.log(ns) - lo) / (hi - lo)) * 100;
		return { rows, x };
	}

	/** The warm-up as a log scale curve with the steady state, and how much faster warm is. */
	function warmFor(s: PartStats) {
		if (s.warmup.length < 2) return null;
		const all = [...s.warmup, s.median];
		const lo = Math.log(Math.min(...all) * 0.9);
		const hi = Math.log(Math.max(...all) * 1.05);
		const y = (ns: number) => 100 - ((Math.log(ns) - lo) / (hi - lo)) * 100;
		const d = s.warmup.map((v, i) => `${i ? 'L' : 'M'}${((i / (s.warmup.length - 1)) * 100).toFixed(2)} ${y(v).toFixed(2)}`).join(' ');
		return { d, steady: y(s.median), speedup: s.warmup[0] / s.median };
	}

	function verdict(ratio: number | null, tie: boolean) {
		if (ratio === null) return '·';
		if (ratio < 1.005) return 'fastest';
		return tie ? 'tie' : `${ratio.toFixed(1)}x`;
	}

	function fine(s: PartStats) {
		const km = lightKm(s.median);
		const light = km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
		const ci = s.medianCi ? `95% confidence interval ${formatDuration(s.medianCi[0])} to ${formatDuration(s.medianCi[1])}` : null;
		return [s.runs ? `${s.runs.toLocaleString('en')} runs` : null, ci, `light travels ${light} meanwhile`, measured].filter(Boolean).join('\n');
	}

	function bytes(n: number) {
		return n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`;
	}
</script>

<div class="lab">
	{#if own}
		{@const fastest = own.parts.every((p) => p.ratio === null || p.ratio < 1.005)}
		{@const tied = own.parts.every((p) => p.ratio === null || p.ratio < 1.005 || p.tie)}
		{@const slowest = Math.max(...own.parts.map((p) => p.ratio ?? 1))}
		<p class="verdict {tied ? 'gt-cool' : slowest > 2 ? 'gt-red' : 'gt-warm'}">
			v{own.version} {fastest ? 'is the fastest' : tied ? 'ties the fastest' : `is up to ${slowest.toFixed(1)}x slower`}
		</p>
	{/if}
	<div class="parts">
		{#each columns as { n, result, stats: s, rows, warm } (n)}
			<article class="part">
				<p class="label dim">part {n}</p>
				{#if s}
					<p class="median gt-warm" title={fine(s)}>{formatDuration(s.median)}</p>

					{#if s.histogram}
						{@const h = s.histogram}
						{@const top = Math.max(...h.counts)}
						{@const width = (h.to - h.from) / h.counts.length}
						<figure class="chart hist" title={fine(s)}>
							<svg viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label="Distribution of runs from {formatDuration(h.from)} to {formatDuration(h.to)}, median {formatDuration(s.median)}">
								{#if s.medianCi}
									<rect class="band" x={pct(s.medianCi[0], h.from, h.to)} width={Math.max(0.4, pct(s.medianCi[1], h.from, h.to) - pct(s.medianCi[0], h.from, h.to))} y="0" height="60" />
								{/if}
								{#each h.counts as count, i (i)}
									{@const mid = h.from + (i + 0.5) * width}
									{@const inner = s.strip ? mid >= s.strip.p25 && mid <= s.strip.p75 : false}
									<rect class="bin" class:inner x={(i / h.counts.length) * 100 + 0.15} width={100 / h.counts.length - 0.3} y={60 - (count / top) * 56} height={(count / top) * 56} style:animation-delay="{0.2 + i * 0.012}s" />
								{/each}
								<line class="median-line" x1={pct(s.median, h.from, h.to)} x2={pct(s.median, h.from, h.to)} y1="0" y2="60" vector-effect="non-scaling-stroke" />
							</svg>
							<figcaption class="axis faint">
								<span style:left="0%">{formatDuration(h.from)}</span>
								<span class="end" style:left="100%">{formatDuration(h.to)}</span>
							</figcaption>
						</figure>
					{:else if s.strip}
						{@const st = s.strip}
						<svg class="strip" viewBox="0 0 100 26" preserveAspectRatio="none" role="img" aria-label="Middle half of runs {formatDuration(st.p25)} to {formatDuration(st.p75)}">
							<line x1="0" x2="100" y1="13" y2="13" stroke="var(--line)" stroke-width="2" vector-effect="non-scaling-stroke" />
							<rect class="bin inner" x={pct(st.p25, st.from, st.to)} y="4" width={Math.max(1, pct(st.p75, st.from, st.to) - pct(st.p25, st.from, st.to))} height="18" />
							<line class="median-line" x1={pct(st.median, st.from, st.to)} x2={pct(st.median, st.from, st.to)} y1="0" y2="26" vector-effect="non-scaling-stroke" />
						</svg>
					{/if}

					{#if s.sections.length > 1}
						<div class="phases" role="img" aria-label="Where the time goes: {s.sections.map((p) => `${p.name} ${Math.round(p.share * 100)}%`).join(', ')}">
							{#each s.sections as phase, i (phase.name)}
								<span style:width="{phase.share * 100}%" style:background={phaseColors[i % phaseColors.length]} title="{phase.name} {Math.round(phase.share * 100)}%"></span>
							{/each}
						</div>
						<p class="legend faint">
							{#each s.sections as phase, i (phase.name)}
								<span><i class="key" style:background={phaseColors[i % phaseColors.length]}></i>{phase.name}</span>
							{/each}
						</p>
					{/if}
				{:else if result?.status === 'slow'}
					<p class="median dim">slow</p>
					<p class="faint">too slow to benchmark; run once to check the answer</p>
				{:else if result?.status === 'failed'}
					<p class="median gt-red">failed</p>
					<p class="faint">{result.message}</p>
				{:else}
					<p class="median dim">not solved yet</p>
				{/if}

				{#if rows}
					<p class="label dim">rewrites</p>
					<div class="dots">
						{#each rows.rows as row (row.version)}
							{@const on = row.version === version.version}
							<span class="vlabel" class:dim={!on}>v{row.version}</span>
							<div class="track" class:on>
								{#if row.median !== null}
									{#if row.ci}<i class="whisker" style:left="{rows.x(row.ci[0])}%" style:width="{rows.x(row.ci[1]) - rows.x(row.ci[0])}%"></i>{/if}
									<i class="dot" class:slow={(row.ratio ?? 1) > 2 && !row.tie} class:best={(row.ratio ?? 2) < 1.005 || row.tie} style:left="{rows.x(row.median)}%" title="v{row.version}: {formatDuration(row.median)}"></i>
								{/if}
							</div>
							<span class="ratio" class:dim={!on}>{verdict(row.ratio, row.tie)}</span>
						{/each}
					</div>
				{/if}

				{#if warm}
					<p class="label dim" title="run time from the first run until the JIT has compiled everything, log scale">warm-up <span class="faint">{warm.speedup.toFixed(1)}x faster once warm</span></p>
					<svg class="warm" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Warm-up: {warm.speedup.toFixed(1)} times faster once warm">
						<line class="steady" x1="0" x2="100" y1={warm.steady} y2={warm.steady} vector-effect="non-scaling-stroke" />
						<path class="curve" d={warm.d} vector-effect="non-scaling-stroke" />
					</svg>
				{/if}

				{#if s?.allocBytes != null}<p class="faint">{bytes(s.allocBytes)} allocated per run</p>{/if}
			</article>
		{/each}
	</div>
</div>

<style>
	/* The lab fills the stage: charts grow into the height, sections get room to breathe. */
	.lab {
		container-type: inline-size;
		/* Exactly the stage's height, so the charts below shrink to fit instead of the stage scrolling. */
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.verdict {
		margin: 0;
		align-self: flex-start;
		font-size: 1.15rem;
	}
	.parts {
		flex: 1;
		min-height: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: minmax(0, 1fr);
		gap: 18px 36px;
	}
	/* Narrow (a phone): the part columns sit side by side and swipe. */
	@container (max-width: 520px) {
		.parts {
			display: flex;
			overflow-x: auto;
			scroll-snap-type: x mandatory;
			gap: 12px;
		}
		.part {
			flex: 0 0 88%;
			scroll-snap-align: start;
			border: 1px solid var(--line);
			padding: 8px 10px;
		}
	}
	.part {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
		min-height: 0;
	}
	p {
		margin: 0;
	}
	/* A section heading: a word on a rule, like the panel titles but quieter. */
	.label {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin-top: 22px;
		font-size: 0.95rem;
	}
	.label::after {
		content: '';
		flex: 1;
		align-self: center;
		border-top: 1px dashed var(--line);
	}
	.part > .label:first-child {
		margin-top: 0;
	}
	/* Fine print: present for who looks for it, quiet for who does not. */
	.faint {
		color: var(--dim);
		opacity: 0.7;
		text-shadow: none;
		font-size: 0.8rem;
	}
	.label .faint {
		margin-left: 6px;
	}
	.median {
		font-size: 2.1rem;
		line-height: 1;
		align-self: flex-start;
		cursor: help;
	}
	.chart {
		position: relative;
		margin: 2px 0 16px;
	}
	.chart svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	/* Charts give up height first, so the lab fits a short stage without scrolling. */
	.chart.hist {
		flex: 1 1 120px;
		min-height: 36px;
		max-height: 280px;
	}
	.hist svg {
		height: 100%;
	}
	.bin {
		fill: #1f5a49;
		transform-box: fill-box;
		transform-origin: bottom;
		animation: rise 0.8s var(--ease-out) both;
	}
	.bin.inner {
		fill: #4fe3d0;
		filter: drop-shadow(0 0 2px var(--glow));
	}
	.band {
		fill: rgba(255, 226, 122, 0.22);
	}
	.median-line {
		stroke: var(--warm-a);
		stroke-width: 1.5;
	}
	@keyframes rise {
		from {
			transform: scaleY(0);
		}
	}
	.strip {
		width: 100%;
		height: 26px;
	}
	.axis {
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		margin-top: 2px;
		height: 1em;
	}
	.axis span {
		position: absolute;
		white-space: nowrap;
	}
	.axis .end {
		transform: translateX(-100%);
	}
	.key {
		display: inline-block;
		width: 7px;
		height: 7px;
		margin-right: 4px;
	}
	.phases {
		display: flex;
		height: 7px;
		gap: 1px;
		background: #0b2a22;
	}
	.phases span {
		box-shadow: 0 0 6px var(--glow);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 12px;
	}

	.dots {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: 4px 10px;
		align-items: center;
	}
	.vlabel,
	.ratio {
		white-space: nowrap;
		font-size: 0.95rem;
	}
	.ratio {
		min-width: 3.6em;
		text-align: right;
	}
	.track {
		position: relative;
		height: 24px;
		border-bottom: 1px dashed var(--line);
	}
	.track.on {
		background: linear-gradient(90deg, rgba(125, 255, 168, 0.07), rgba(154, 216, 255, 0.07));
	}
	.whisker {
		position: absolute;
		top: 50%;
		height: 9px;
		min-width: 2px;
		transform: translateY(-50%);
		border-left: 1px solid var(--warm-a);
		border-right: 1px solid var(--warm-a);
		background: linear-gradient(var(--warm-a), var(--warm-a)) center / 100% 1px no-repeat;
		opacity: 0.8;
	}
	.dot {
		position: absolute;
		top: 50%;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		transform: translate(-50%, -50%);
		background: var(--warm-a);
		box-shadow: 0 0 6px var(--glow);
		animation: drop 0.7s var(--ease-out) 0.3s both;
	}
	.dot.best {
		background: var(--cool-a);
	}
	.dot.slow {
		background: var(--red-a);
	}
	@keyframes drop {
		from {
			opacity: 0;
			top: 0;
		}
	}

	.warm {
		display: block;
		width: 100%;
		flex: 1 1 90px;
		min-height: 24px;
		max-height: 200px;
		overflow: visible;
		animation: wipe 1.4s var(--ease-out) 0.3s both;
	}
	@keyframes wipe {
		from {
			clip-path: inset(0 100% 0 0);
		}
	}
	.steady {
		stroke: var(--warm-a);
		stroke-width: 1;
		stroke-dasharray: 3 3;
		opacity: 0.6;
	}
	.curve {
		fill: none;
		stroke: var(--cool-a);
		stroke-width: 1.8;
		filter: drop-shadow(0 0 3px var(--glow));
	}
	@media (prefers-reduced-motion: reduce) {
		.bin,
		.dot,
		.warm {
			animation: none;
		}
	}
</style>
