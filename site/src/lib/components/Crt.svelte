<script lang="ts">
	/** Scanlines, a vignette, and a little falling snow over the whole page. Purely decoration. */
	/** `snow={false}` drops the flakes; the layout does that only under the capture tool's `?frames`. */
	let { snow = true }: { snow?: boolean } = $props();
	const flakes = Array.from({ length: 18 }, (_, i) => ({
		left: (i * 37) % 100,
		duration: 9 + ((i * 7) % 9),
		delay: -((i * 13) % 17),
		char: i % 3 === 0 ? '*' : '.'
	}));
</script>

<div class="crt" aria-hidden="true">
	{#each snow ? flakes : [] as flake, i (i)}
		<span class="flake" style:left="{flake.left}%" style:animation-duration="{flake.duration}s" style:animation-delay="{flake.delay}s">{flake.char}</span>
	{/each}
</div>

<style>
	.crt {
		position: fixed;
		inset: 0;
		pointer-events: none;
		overflow: hidden;
		z-index: 10;
		background:
			repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.25) 0 1px, transparent 1px 3px),
			radial-gradient(ellipse at center, transparent 60%, rgba(0, 0, 0, 0.45) 100%);
	}
	.flake {
		position: absolute;
		top: -1em;
		color: var(--cool-b);
		opacity: 0.7;
		animation: fall linear infinite;
	}
	@keyframes fall {
		to {
			transform: translateY(110vh);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.flake {
			display: none;
		}
	}
</style>
