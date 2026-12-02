<script lang="ts">
	import type { PartNumber, PartResult, Solution } from '#lib/server/results.js';
	import { formatDuration } from '#lib/format.js';

	/** Each part's timing per version; within a part, the slowest version fills the bar. */
	let { solution }: { solution: Solution } = $props();
	const parts: PartNumber[] = [1, 2];
	const labelled = $derived(solution.versions.length > 1);

	function slowest(part: PartNumber) {
		return Math.max(...solution.versions.map((v) => {
			const result = find(v.parts, part);
			return result?.status === 'timed' ? result.median_ns : 0;
		}));
	}
	function width(ns: number, part: PartNumber) {
		return `${Math.max(2, (ns / slowest(part)) * 100)}%`;
	}
	function find(parts: PartResult[], part: PartNumber) {
		return parts.find((p) => p.part === part);
	}
	function spread(p: Extract<PartResult, { status: 'timed' }>) {
		if (p.p25_ns === undefined || p.p75_ns === undefined) return '';
		return `±${Math.round(((p.p75_ns - p.p25_ns) / (2 * p.median_ns)) * 100)}%`;
	}
</script>

<div class="bench">
	{#each parts as part (part)}
		<div class="part">
			<h3 class="label">part {part}
				{#if solution.speedup[part] && solution.speedup[part] > 1.05}
					<span class="gt-red">{solution.speedup[part]!.toFixed(solution.speedup[part]! < 10 ? 1 : 0)}x faster since v1</span>
				{/if}
			</h3>
			{#each solution.versions as version (version.version)}
				{@const result = find(version.parts, part)}
				<div class="row">
					{#if labelled}<span class="version dim">v{version.version}</span>{/if}
					{#if result?.status === 'timed'}
						<span class="time gt-warm">{formatDuration(result.median_ns)}</span>
						<span class="track"><span class="bar" style:width={width(result.median_ns, part)}></span></span>
						<span class="dim">{spread(result)}</span>
					{:else if result?.status === 'slow'}
						<span class="time dim">slow</span><span class="track"></span><span></span>
					{:else if result?.status === 'failed'}
						<span class="time gt-red">failed</span><span class="track"></span><span></span>
					{:else}
						<span class="time dim">todo</span><span class="track"></span><span></span>
					{/if}
				</div>
			{/each}
		</div>
	{/each}
</div>

<style>
	.bench {
		display: grid;
		gap: 14px;
	}
	.label {
		margin: 0 0 4px;
		font-weight: 400;
		font-size: 1.05rem;
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
	}
	.row {
		display: grid;
		grid-template-columns: auto 5.5em minmax(0, 1fr) 3em;
		align-items: center;
		gap: 10px;
	}
	.row:not(:has(.version)) {
		grid-template-columns: 5.5em minmax(0, 1fr) 3em;
	}
	.time {
		text-align: right;
	}
	.track {
		height: 12px;
	}
	.bar {
		display: block;
		height: 100%;
		background-image: linear-gradient(90deg, var(--cool-a), var(--cool-mid), var(--cool-b));
		box-shadow: 0 0 8px var(--glow);
		mask: repeating-linear-gradient(90deg, #000 0 6px, transparent 6px 8px);
		animation: grow 0.8s ease-out both;
		transform-origin: left;
	}
	@keyframes grow {
		from {
			transform: scaleX(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			animation: none;
		}
	}
</style>
