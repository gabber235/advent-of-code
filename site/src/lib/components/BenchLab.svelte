<script lang="ts">
	import type { PartNumber, VersionResult } from '#lib/server/results.js';
	import { lightKm, logTicks, partStats, rewrites, type PartStats } from '#lib/bench.js';
	import { formatDuration } from '#lib/format.js';

	/**
	 * Everything the benchmark measured for the chosen version, drawn the way a lab report would:
	 * each part's distribution of runs with the median and its 95% confidence interval, every
	 * rewrite on a log axis with error bars, and the JIT warm-up. Shapes are SVG stretched to fit;
	 * labels are HTML placed by percentage, so text never stretches.
	 */
	let { versions, selected }: { versions: VersionResult[]; selected: number } = $props();

	const version = $derived(versions.find((v) => v.version === selected) ?? versions.at(-1)!);
	const parts: PartNumber[] = [1, 2];
	const stats = $derived(parts.map((n) => ({ n, result: version.parts.find((p) => p.part === n), stats: null as PartStats | null })).map((p) => ({ ...p, stats: p.result ? partStats(p.result) : null })));
	const compare = $derived(rewrites(versions));
	const own = $derived(compare.rows.find((r) => r.version === version.version));
	const phaseColors = ['var(--cool-a)', 'var(--warm-a)', 'var(--red-a)', 'var(--cool-b)', 'var(--warm-b)', 'var(--red-b)'];
	const partColor: Record<PartNumber, string> = { 1: 'var(--cool-a)', 2: 'var(--warm-a)' };

	const pct = (value: number, from: number, to: number) => ((value - from) / (to - from || 1)) * 100;
	function distance(ns: number) {
		const km = lightKm(ns);
		return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
	}
	function bytes(n: number) {
		return n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`;
	}
	function ciText(s: PartStats) {
		if (!s.medianCi) return null;
		const half = (s.medianCi[1] - s.medianCi[0]) / 2 / s.median;
		return `±${(half * 100).toFixed(half < 0.001 ? 2 : 1)}%`;
	}

	// The rewrites plot: one log axis shared by every version and both parts.
	const plot = $derived.by(() => {
		const values = compare.rows.flatMap((r) => r.parts.flatMap((p) => (p.median === null ? [] : [p.median, ...(p.ci ?? [])])));
		if (!values.length) return null;
		const lo = Math.min(...values) * 0.8;
		const hi = Math.max(...values) * 1.25;
		const x = (ns: number) => ((Math.log(ns) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * 100;
		return { x, ticks: logTicks(lo, hi) };
	});

	// The warm-up plot: both parts on one log time axis.
	const warm = $derived.by(() => {
		const series = stats.filter((p) => p.stats && p.stats.warmup.length > 1).map((p) => ({ n: p.n, points: p.stats!.warmup, median: p.stats!.median }));
		if (!series.length) return null;
		const all = series.flatMap((s) => [...s.points, s.median]);
		const lo = Math.min(...all) * 0.85;
		const hi = Math.max(...all) * 1.1;
		const y = (ns: number) => 100 - ((Math.log(ns) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * 100;
		const path = (points: number[]) => points.map((v, i) => `${i ? 'L' : 'M'}${((i / (points.length - 1)) * 100).toFixed(2)} ${y(v).toFixed(2)}`).join(' ');
		return { series: series.map((s) => ({ ...s, d: path(s.points), steady: y(s.median), speedup: s.points[0] / s.median })), y, ticks: logTicks(lo, hi) };
	});
</script>

<div class="lab">
	<div class="parts">
		{#each stats as { n, result, stats: s } (n)}
			<article class="part">
				<header class="row">
					<span class="dim">part {n}</span>
					{#if s?.runs}<span class="dim">n = {s.runs.toLocaleString('en')} runs</span>{/if}
				</header>
				{#if s}
					<p class="median">
						<span class="gt-warm">{formatDuration(s.median)}</span>
						{#if ciText(s)}<span class="ci dim">{ciText(s)} <abbr title="95% confidence interval of the median">95% CI</abbr></span>{/if}
					</p>
					{#if s.histogram}
						{@const h = s.histogram}
						{@const top = Math.max(...h.counts)}
						{@const width = (h.to - h.from) / h.counts.length}
						<figure class="chart hist">
							<svg viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label="Distribution of {s.runs ?? ''} runs from {formatDuration(h.from)} to {formatDuration(h.to)}, median {formatDuration(s.median)}">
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
							<figcaption class="axis dim">
								<span style:left="0%">{formatDuration(h.from)}</span>
								<span class="mid" style:left="{pct(s.median, h.from, h.to)}%">median</span>
								<span class="end" style:left="100%">{formatDuration(h.to)}</span>
							</figcaption>
						</figure>
						<p class="note dim"><i class="key inner"></i>middle half{#if h.above} · {h.above.toLocaleString('en')} runs past p99 not shown{/if}</p>
					{:else if s.strip}
						{@const st = s.strip}
						<svg class="strip" viewBox="0 0 100 26" preserveAspectRatio="none" role="img" aria-label="Middle half of runs {formatDuration(st.p25)} to {formatDuration(st.p75)}">
							<line x1="0" x2="100" y1="13" y2="13" stroke="var(--line)" stroke-width="2" vector-effect="non-scaling-stroke" />
							<rect class="bin inner" x={pct(st.p25, st.from, st.to)} y="4" width={Math.max(1, pct(st.p75, st.from, st.to) - pct(st.p25, st.from, st.to))} height="18" />
							<line class="median-line" x1={pct(st.median, st.from, st.to)} x2={pct(st.median, st.from, st.to)} y1="0" y2="26" vector-effect="non-scaling-stroke" />
						</svg>
					{/if}
					{#if s.sections.length}
						<div class="phases" role="img" aria-label="Where the time goes: {s.sections.map((p) => `${p.name} ${Math.round(p.share * 100)}%`).join(', ')}">
							{#each s.sections as phase, i (phase.name)}
								<span style:width="{phase.share * 100}%" style:background={phaseColors[i % phaseColors.length]}></span>
							{/each}
						</div>
						<p class="legend dim">
							{#each s.sections as phase, i (phase.name)}
								<span><i class="key" style:background={phaseColors[i % phaseColors.length]}></i>{phase.name} {Math.round(phase.share * 100)}%{phase.callsPerRun > 1.5 ? `, ${Math.round(phase.callsPerRun)} calls` : ''}</span>
							{/each}
						</p>
					{/if}
					<p class="row dim small">
						{#if s.allocBytes != null}<span>{bytes(s.allocBytes)} allocated per run</span>{/if}
						<span>light travels {distance(s.median)} meanwhile</span>
					</p>
				{:else if result?.status === 'slow'}
					<p class="median dim">slow</p>
					<p class="dim">too slow to benchmark; it runs once to check the answer</p>
				{:else if result?.status === 'failed'}
					<p class="median gt-red">failed</p>
					<p class="dim">{result.message}</p>
				{:else}
					<p class="median dim">not solved yet</p>
				{/if}
			</article>
		{/each}
	</div>

	{#if compare.rows.length && plot}
		<section class="wide">
			<header class="row">
				<span class="dim">rewrites, median with 95% CI, log scale</span>
				{#if own?.parts[0].ratio != null}
					<span class={own.parts[0].tie ? 'gt-cool' : own.parts[0].ratio > 2 ? 'gt-red' : 'gt-warm'}>
						v{own.version}
						{own.parts[0].ratio < 1.005 ? 'is the fastest' : own.parts[0].tie ? 'ties the fastest within noise' : `is ${own.parts[0].ratio.toFixed(1)}x slower than the fastest`}
					</span>
				{/if}
			</header>
			<div class="dots">
				{#each compare.rows as row (row.version)}
					{@const on = row.version === version.version}
					<span class="vlabel" class:dim={!on}>v{row.version}</span>
					<div class="track" class:on>
						{#each plot.ticks as tick (tick)}<i class="grid" style:left="{plot.x(tick)}%"></i>{/each}
						{#each row.parts as p (p.part)}
							{#if p.median !== null}
								{#if p.ci}<i class="whisker" style:left="{plot.x(p.ci[0])}%" style:width="{plot.x(p.ci[1]) - plot.x(p.ci[0])}%" style:--c={partColor[p.part]}></i>{/if}
								<i class="dot p{p.part}" class:slow={(p.ratio ?? 1) > 2 && !p.tie} style:left="{plot.x(p.median)}%" title="part {p.part}: {formatDuration(p.median)}"></i>
							{/if}
						{/each}
					</div>
					<span class="ratio" class:dim={!on}>
						{row.parts.map((p) => (p.median === null ? '·' : p.ratio! < 1.005 ? 'fastest' : p.tie ? 'tie' : `${p.ratio!.toFixed(1)}x`)).join(' / ')}
					</span>
				{/each}
				<span></span>
				<div class="ticks dim">
					{#each plot.ticks as tick (tick)}<span style:left="{plot.x(tick)}%">{formatDuration(tick)}</span>{/each}
				</div>
				<span></span>
			</div>
			<p class="note dim"><i class="key round" style:background={partColor[1]}></i>part 1 <i class="key diamond" style:background={partColor[2]}></i>part 2 · a tie means the confidence intervals overlap</p>
		</section>
	{/if}

	{#if warm}
		<section class="wide">
			<header class="row">
				<span class="dim">warm-up: run time while the JIT compiles, log scale</span>
				<span class="dim">{warm.series.map((s) => `part ${s.n} ${s.speedup.toFixed(1)}x faster once warm`).join(' · ')}</span>
			</header>
			<figure class="chart warm">
				<svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Warm-up curves">
					{#each warm.ticks as tick (tick)}<line class="gridline" x1="0" x2="100" y1={warm.y(tick)} y2={warm.y(tick)} vector-effect="non-scaling-stroke" />{/each}
					{#each warm.series as s (s.n)}
						<line class="steady" x1="0" x2="100" y1={s.steady} y2={s.steady} stroke={partColor[s.n]} vector-effect="non-scaling-stroke" />
						<path class="curve" d={s.d} stroke={partColor[s.n]} vector-effect="non-scaling-stroke" />
					{/each}
				</svg>
				<div class="yticks dim">
					{#each warm.ticks as tick (tick)}<span style:top="{warm.y(tick)}%">{formatDuration(tick)}</span>{/each}
				</div>
				<figcaption class="axis dim"><span style:left="0%">first run</span><span class="end" style:left="100%">warm</span></figcaption>
			</figure>
		</section>
	{/if}
</div>

<style>
	.lab {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	.parts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 18px 24px;
	}
	/* Narrow (a phone): the part cards sit side by side and swipe. */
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
	.part,
	.wide {
		display: flex;
		flex-direction: column;
		gap: 6px;
		min-width: 0;
	}
	p {
		margin: 0;
	}
	.row {
		display: flex;
		justify-content: space-between;
		gap: 4px 12px;
		flex-wrap: wrap;
	}
	.small,
	.note,
	.legend {
		font-size: 0.85rem;
	}
	.median {
		display: flex;
		align-items: baseline;
		gap: 10px;
		font-size: 2.1rem;
		line-height: 1;
	}
	.ci {
		font-size: 0.95rem;
	}
	abbr {
		text-decoration: none;
	}
	.chart {
		position: relative;
		margin: 4px 0 18px;
	}
	.chart svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.hist svg {
		height: 70px;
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
		font-size: 0.8rem;
	}
	.axis span,
	.ticks span {
		position: absolute;
		white-space: nowrap;
	}
	.axis .mid,
	.ticks span {
		transform: translateX(-50%);
	}
	.axis .end {
		transform: translateX(-100%);
	}
	.axis .mid {
		color: var(--warm-a);
	}
	.key {
		display: inline-block;
		width: 8px;
		height: 8px;
		margin-right: 5px;
		vertical-align: baseline;
	}
	.key.inner {
		background: #4fe3d0;
	}
	.key.round {
		border-radius: 50%;
	}
	.key.diamond {
		transform: rotate(45deg) scale(0.85);
		margin-left: 8px;
	}
	.phases {
		display: flex;
		height: 9px;
		gap: 1px;
		background: #0b2a22;
	}
	.phases span {
		box-shadow: 0 0 6px var(--glow);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 14px;
	}

	.dots {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: 8px 12px;
		align-items: center;
		margin-top: 4px;
	}
	.vlabel,
	.ratio {
		white-space: nowrap;
	}
	.track {
		position: relative;
		height: 22px;
		border-bottom: 1px dashed var(--line);
	}
	.track.on {
		background: linear-gradient(90deg, rgba(125, 255, 168, 0.06), rgba(154, 216, 255, 0.06));
	}
	.grid {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1px;
		background: rgba(27, 80, 71, 0.6);
	}
	.whisker {
		position: absolute;
		top: 50%;
		height: 10px;
		min-width: 2px;
		transform: translateY(-50%);
		border-left: 1px solid var(--c);
		border-right: 1px solid var(--c);
		background: linear-gradient(var(--c), var(--c)) center / 100% 1px no-repeat;
		opacity: 0.8;
	}
	.dot {
		position: absolute;
		top: 50%;
		width: 9px;
		height: 9px;
		transform: translate(-50%, -50%);
		box-shadow: 0 0 6px var(--glow);
		animation: drop 0.7s var(--ease-out) 0.3s both;
	}
	.dot.p1 {
		border-radius: 50%;
		background: var(--cool-a);
	}
	.dot.p2 {
		background: var(--warm-a);
		transform: translate(-50%, -50%) rotate(45deg) scale(0.85);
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
	.ticks {
		position: relative;
		height: 1em;
		font-size: 0.8rem;
	}

	.warm {
		display: grid;
		margin-left: 52px;
	}
	.warm svg {
		height: 84px;
		animation: wipe 1.4s var(--ease-out) 0.3s both;
	}
	@keyframes wipe {
		from {
			clip-path: inset(0 100% 0 0);
		}
	}
	.gridline {
		stroke: rgba(27, 80, 71, 0.6);
		stroke-width: 1;
	}
	.steady {
		stroke-width: 1;
		stroke-dasharray: 3 3;
		opacity: 0.6;
	}
	.curve {
		fill: none;
		stroke-width: 1.8;
		filter: drop-shadow(0 0 3px var(--glow));
	}
	.yticks {
		position: absolute;
		left: -52px;
		top: 0;
		bottom: 0;
		width: 48px;
		font-size: 0.8rem;
	}
	.yticks span {
		position: absolute;
		right: 0;
		transform: translateY(-50%);
		white-space: nowrap;
	}
	@media (prefers-reduced-motion: reduce) {
		.bin,
		.dot,
		.warm svg {
			animation: none;
		}
	}
</style>
