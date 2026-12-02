<script lang="ts">
	import type { DaySummary } from '#lib/server/results.js';
	import { formatDuration } from '#lib/format.js';
	import Icon from './Icon.svelte';

	/** The days of one year as a grid; solved days link to their page. */
	let { year, days, current }: { year: number; days: DaySummary[]; current?: number } = $props();
</script>

<ol class="calendar" class:wide={days.length > 12}>
	{#each days as day (day.day)}
		<li>
			{#if day.languages.length}
				<a class="cell solved" class:current={day.day === current} href="/{year}/{day.day}" aria-current={day.day === current ? 'page' : undefined}>
					<span class="number">{String(day.day).padStart(2, '0')}</span>
					<span class="stars" aria-label="{day.stars} of 2 stars">
						{#each { length: 2 } as _, i (i)}
							<span class:unlit={i >= day.stars}><Icon name="star" size={11} tone="warm" /></span>
						{/each}
					</span>
					<span class="time">{day.totalNs === null ? '' : formatDuration(day.totalNs)}</span>
				</a>
			{:else}
				<span class="cell"><span class="number dim">{String(day.day).padStart(2, '0')}</span></span>
			{/if}
		</li>
	{/each}
</ol>

<style>
	.calendar {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 6px;
	}
	@media (min-width: 720px) {
		.calendar {
			grid-template-columns: repeat(12, minmax(0, 1fr));
		}
		.calendar.wide {
			grid-template-columns: repeat(9, minmax(0, 1fr));
		}
	}
	.cell {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 6px 4px;
		border: 1px solid var(--line);
		border-radius: 4px;
		min-height: 74px;
	}
	a.cell:hover {
		text-decoration: none;
		border-color: var(--cool-mid);
	}
	.solved {
		background: linear-gradient(160deg, rgba(125, 255, 168, 0.1), rgba(154, 216, 255, 0.04));
	}
	.current {
		border-color: var(--cool-b);
		box-shadow: 0 0 10px var(--glow);
	}
	.number {
		font-size: 1.5rem;
		line-height: 1;
	}
	.stars {
		display: flex;
		gap: 3px;
	}
	.unlit {
		opacity: 0.2;
		filter: grayscale(1);
	}
	.time {
		font-size: 0.8rem;
		color: var(--warm-a);
	}
</style>
