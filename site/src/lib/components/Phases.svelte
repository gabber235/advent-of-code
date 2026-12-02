<script lang="ts">
	import type { PartResult } from '#lib/server/results.js';

	/** Where the newest version's time goes, from its `section(...)` marks. */
	let { parts }: { parts: PartResult[] } = $props();
	const colors = ['var(--cool-a)', 'var(--red-a)', 'var(--warm-a)', 'var(--cool-b)', 'var(--red-b)', 'var(--warm-b)'];
</script>

{#each parts as part (part.part)}
	{#if part.status === 'timed' && part.sections?.length}
		<div class="phase">
			<span class="dim">part {part.part}</span>
			<div class="stack">
				{#each part.sections as section, i (section.name)}
					<span style:width="{section.share * 100}%" style:background={colors[i % colors.length]} title="{section.name}: {Math.round(section.share * 100)}%"></span>
				{/each}
			</div>
			<p class="legend">
				{#each part.sections as section, i (section.name)}
					<span><i style:background={colors[i % colors.length]}></i>{section.name} {Math.round(section.share * 100)}%{section.calls_per_run > 1.5 ? ` · ${Math.round(section.calls_per_run)} calls` : ''}</span>
				{/each}
			</p>
		</div>
	{/if}
{/each}

<style>
	.phase + .phase {
		margin-top: 10px;
	}
	.stack {
		display: flex;
		height: 12px;
		border-radius: 2px;
		overflow: hidden;
		box-shadow: 0 0 8px var(--glow);
		margin-top: 2px;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 16px;
		margin: 6px 0 0;
		font-size: 0.9rem;
	}
	i {
		display: inline-block;
		width: 9px;
		height: 9px;
		margin-right: 6px;
	}
</style>
