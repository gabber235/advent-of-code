<script lang="ts">
	import type { DaySummary } from '#lib/server/results.js';
	import { formatDuration } from '#lib/format.js';
	import Icon from './Icon.svelte';

	/**
	 * The year at a glance: a star for every star there is to earn, lit as they are won, and one bar
	 * per day for how long both parts take, on a log scale so a 5 µs day and a 50 ms day both show.
	 * The fastest and slowest day carry their time; every bar tells its own on hover.
	 */
	let { year, days }: { year: number; days: DaySummary[] } = $props();

	const stars = $derived(days.reduce((sum, d) => sum + d.stars, 0));
	const timed = $derived(days.filter((d) => d.totalNs !== null));
	const total = $derived(timed.reduce((sum, d) => sum + (d.totalNs ?? 0), 0));
	const fastest = $derived(timed.length > 1 ? timed.reduce((a, b) => (b.totalNs! < a.totalNs! ? b : a)) : null);
	const slowest = $derived(timed.length > 1 ? timed.reduce((a, b) => (b.totalNs! > a.totalNs! ? b : a)) : null);

	/** Bar height in percent: the log of the time between a floor under the fastest and the slowest. */
	const height = $derived.by(() => {
		if (!timed.length) return () => 0;
		const values = timed.map((d) => d.totalNs!);
		const lo = Math.log(Math.min(...values) / 4);
		const hi = Math.log(Math.max(...values));
		return (ns: number) => 12 + ((Math.log(ns) - lo) / (hi - lo || 1)) * 88;
	});
</script>

<div class="totals">
	<div class="stars" role="img" aria-label="{stars} of {days.length * 2} stars">
		{#each days as day (day.day)}
			{#each { length: 2 } as _, i (i)}
				<span class="star" class:lit={i < day.stars} style:--i={(day.day - 1) * 2 + i}><Icon name="star" size={14} tone="warm" /></span>
			{/each}
		{/each}
		<span class="count"><span class="gt-warm">{stars}</span><span class="dim">&nbsp;/ {days.length * 2}</span></span>
	</div>

	<div class="chart" role="img" aria-label="Time per day for both parts, log scale">
		{#each days as day (day.day)}
			{@const best = day === fastest}
			{@const worst = day === slowest}
			<a class="col" href={day.totalNs !== null ? `/${year}/${day.day}` : undefined} title={day.totalNs !== null ? `day ${day.day}: ${formatDuration(day.totalNs)}` : `day ${day.day}`}>
				<span class="slot">
					{#if day.totalNs !== null}
						<span class="bar" class:best class:worst style:height="{height(day.totalNs)}%" style:--i={day.day}>
							{#if best || worst}<span class="value">{formatDuration(day.totalNs)}</span>{/if}
						</span>
					{:else}
						<span class="empty"></span>
					{/if}
				</span>
				<span class="daynum dim">{day.day}</span>
			</a>
		{/each}
	</div>

	{#if timed.length}
		<p class="sum"><span class="gt-warm">{formatDuration(total)}</span> <span class="dim">for every timed day together</span></p>
	{/if}
</div>

<style>
	.totals {
		display: flex;
		flex-direction: column;
		gap: 14px;
		flex: 1;
		min-height: 0;
	}
	p {
		margin: 0;
	}
	.stars {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 3px;
	}
	.star {
		opacity: 0.15;
		filter: grayscale(1);
	}
	.star.lit {
		opacity: 1;
		filter: none;
		animation: twinkle 0.6s var(--ease-out) calc(0.6s + var(--i) * 0.06s) both;
	}
	@keyframes twinkle {
		from {
			opacity: 0.15;
			transform: scale(0.4);
			filter: grayscale(1);
		}
		60% {
			transform: scale(1.35);
		}
	}
	.count {
		margin-left: 10px;
		font-size: 1.3rem;
	}
	.chart {
		flex: 1;
		min-height: 56px;
		display: flex;
		gap: 6px;
	}
	.col {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 4px;
		text-decoration: none;
	}
	.slot {
		position: relative;
		flex: 1;
		display: flex;
		align-items: flex-end;
		padding-top: 1.3em;
		border-bottom: 1px solid var(--line);
	}
	.bar {
		position: relative;
		width: 100%;
		background: linear-gradient(0deg, #1f5a49, var(--cool-mid));
		box-shadow: 0 0 8px var(--glow);
		transform-origin: bottom;
		animation: grow 0.9s var(--ease-out) calc(0.4s + var(--i) * 0.05s) both;
		transition: filter 0.3s var(--ease-out);
	}
	.col:hover .bar {
		filter: brightness(1.35);
	}
	.bar.best {
		background: linear-gradient(0deg, #1f5a49, var(--cool-a));
	}
	.bar.worst {
		background: linear-gradient(0deg, #5a2a1f, var(--warm-b));
		box-shadow: 0 0 8px rgba(255, 159, 90, 0.45);
	}
	.value {
		position: absolute;
		bottom: 100%;
		left: 50%;
		transform: translateX(-50%);
		margin-bottom: 4px;
		font-size: 0.85rem;
		white-space: nowrap;
	}
	.empty {
		width: 100%;
		height: 6px;
		border: 1px dashed var(--line);
		border-bottom: none;
	}
	.daynum {
		text-align: center;
		font-size: 0.85rem;
	}
	.sum {
		font-size: 1.2rem;
	}
	@keyframes grow {
		from {
			transform: scaleY(0);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.bar,
		.star.lit {
			animation: none;
		}
	}
</style>
