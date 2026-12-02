<script lang="ts">
	import type { PartNumber, VersionResult } from '#lib/server/results.js';
	import { lightKm, partStats, rewrites, type Strip } from '#lib/bench.js';
	import { formatDuration } from '#lib/format.js';

	/** Everything the benchmark measured for the chosen version, plus how its rewrites compare. */
	let { versions, selected }: { versions: VersionResult[]; selected: number } = $props();

	const version = $derived(versions.find((v) => v.version === selected) ?? versions.at(-1)!);
	const parts: PartNumber[] = [1, 2];
	const compare = $derived(rewrites(versions));
	const phaseColors = ['var(--cool-a)', 'var(--warm-a)', 'var(--red-a)', 'var(--cool-b)', 'var(--warm-b)', 'var(--red-b)'];

	function x(strip: Strip, ns: number) {
		return ((ns - strip.from) / (strip.to - strip.from || 1)) * 200;
	}
	function distance(ns: number) {
		const km = lightKm(ns);
		return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
	}
	function bytes(n: number) {
		return n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`;
	}
	function ratioText(ratio: number) {
		return ratio < 1.005 ? 'fastest' : `${ratio.toFixed(ratio < 10 ? 1 : 0)}x`;
	}
	const own = $derived(compare.rows.find((r) => r.version === version.version));
</script>

<div class="lab">
	<div class="parts">
		{#each parts as n (n)}
			{@const result = version.parts.find((p) => p.part === n)}
			{@const stats = result ? partStats(result) : null}
			<article class="part">
				<header class="row"><span class="dim">part {n}</span>{#if stats?.spread != null}<span class="dim">±{(stats.spread * 100).toFixed(1)}%</span>{/if}</header>
				{#if stats}
					<p class="median gt-warm">{formatDuration(stats.median)}</p>
					{#if stats.strip}
						{@const s = stats.strip}
						<svg class="strip" viewBox="0 0 200 26" preserveAspectRatio="none" role="img" aria-label="Runs from {formatDuration(s.from)}; middle half {formatDuration(s.p25)} to {formatDuration(s.p75)}">
							<defs>
								<linearGradient id="mid-{n}" x1="0" x2="1"><stop offset="0" stop-color="#4fe3d0" /><stop offset="1" stop-color="#9ad8ff" /></linearGradient>
							</defs>
							<line x1="0" x2="200" y1="13" y2="13" stroke="var(--line)" stroke-width="2" />
							<rect class="box" x={x(s, s.p25)} y="4" width={Math.max(1, x(s, s.p75) - x(s, s.p25))} height="18" rx="2" fill="url(#mid-{n})" />
							<line x1={x(s, s.median)} x2={x(s, s.median)} y1="0" y2="26" stroke="var(--warm-a)" stroke-width="1.5" />
						</svg>
						<p class="row dim"><span>{formatDuration(s.from)} fastest</span><span>{formatDuration(s.to)}</span></p>
					{/if}
					{#if stats.sections.length}
						<div class="phases" role="img" aria-label="Where the time goes: {stats.sections.map((p) => `${p.name} ${Math.round(p.share * 100)}%`).join(', ')}">
							{#each stats.sections as phase, i (phase.name)}
								<span style:width="{phase.share * 100}%" style:background={phaseColors[i % phaseColors.length]}></span>
							{/each}
						</div>
						<p class="legend dim">
							{#each stats.sections as phase, i (phase.name)}
								<span><i style:background={phaseColors[i % phaseColors.length]}></i>{phase.name} {Math.round(phase.share * 100)}%{phase.callsPerRun > 1.5 ? `, ${Math.round(phase.callsPerRun)} calls` : ''}</span>
							{/each}
						</p>
					{/if}
					<p class="row dim">
						{#if stats.runs}<span>{stats.runs.toLocaleString('en')} runs</span>{/if}
						{#if stats.allocBytes != null}<span>{bytes(stats.allocBytes)} allocated</span>{/if}
					</p>
					<p class="fun dim">light travels {distance(stats.median)} meanwhile</p>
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

	{#if compare.rows.length}
		<section class="rewrites">
			<header class="row">
				<span class="dim">rewrites, part 1 and part 2</span>
				{#if own?.parts[0].ratio != null}
					<span class={own.parts[0].ratio < 1.005 ? 'gt-cool' : own.parts[0].ratio > 2 ? 'gt-red' : 'gt-warm'}>
						v{own.version} {own.parts[0].ratio < 1.005 ? 'is the fastest' : `is ${ratioText(own.parts[0].ratio)} slower than the fastest`}
					</span>
				{/if}
			</header>
			<div class="grid">
				{#each compare.rows as row (row.version)}
					{@const on = row.version === version.version}
					<span class:dim={!on}>v{row.version}</span>
					<div class="bars">
						{#each row.parts as p (p.part)}
							<div class="track">
								{#if p.median !== null}
									<i class:on class:slow={(p.ratio ?? 1) > 2} class:second={p.part === 2} style:width="{(p.median / compare.slowest) * 100}%"></i>
								{/if}
							</div>
						{/each}
					</div>
					<span class="times" class:dim={!on}>{row.parts.map((p) => (p.median === null ? '·' : formatDuration(p.median))).join(' / ')}</span>
				{/each}
			</div>
		</section>
	{/if}
</div>

<style>
	.lab {
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		gap: 22px;
	}
	.parts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 18px 22px;
	}
	/* Narrow (a phone): the part cards sit side by side and swipe. */
	@container (max-width: 520px) {
		.parts {
			display: flex;
			overflow-x: auto;
			scroll-snap-type: x mandatory;
			gap: 12px;
			scrollbar-width: none;
		}
		.part {
			flex: 0 0 86%;
			scroll-snap-align: start;
			border: 1px solid var(--line);
			border-radius: 6px;
			padding: 8px 10px;
		}
	}
	.part {
		display: flex;
		flex-direction: column;
		gap: 4px;
		min-width: 0;
	}
	p {
		margin: 0;
	}
	.row {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
	}
	.median {
		font-size: 2.1rem;
		line-height: 1;
	}
	.strip {
		width: 100%;
		height: 26px;
		margin-top: 6px;
	}
	.box {
		filter: drop-shadow(0 0 4px var(--glow));
		transform-box: fill-box;
		transform-origin: center;
		animation: open 0.8s var(--ease-out) 0.15s both;
	}
	@keyframes open {
		from {
			transform: scaleX(0);
		}
	}
	.phases {
		display: flex;
		height: 9px;
		gap: 1px;
		border-radius: 2px;
		overflow: hidden;
		background: #0b2a22;
		margin-top: 6px;
	}
	.phases span {
		box-shadow: 0 0 6px var(--glow);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 2px 14px;
		font-size: 0.9rem;
	}
	.legend i {
		display: inline-block;
		width: 8px;
		height: 8px;
		margin-right: 5px;
	}
	.fun {
		font-size: 0.9rem;
	}
	.grid {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		gap: 6px 10px;
		align-items: center;
		margin-top: 6px;
		white-space: nowrap;
	}
	.bars {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.track {
		height: 8px;
		border-radius: 2px;
		background: #0b2a22;
		overflow: hidden;
	}
	.track i {
		display: block;
		height: 100%;
		border-radius: 2px;
		background: #1f5a49;
		transform-origin: left;
		animation: grow 0.9s var(--ease-out) 0.25s both;
	}
	.track i.second {
		opacity: 0.7;
		animation-delay: 0.32s;
	}
	.track i.on {
		background: linear-gradient(90deg, var(--cool-a), var(--cool-b));
		box-shadow: 0 0 8px var(--glow);
	}
	.track i.slow {
		background: linear-gradient(90deg, var(--red-a), var(--red-b));
	}
	@keyframes grow {
		from {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.box,
		.track i {
			animation: none;
		}
	}
</style>
