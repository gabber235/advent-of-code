<script lang="ts">
	/**
	 * The shed's gantry crane: a rail along the roof, a trolley riding it, and a cable down to a hook at
	 * (`x`, `y`). Whatever the code moves hangs from this hook (the actor draws the load just under it),
	 * so nothing in the shed moves by itself. `busy` (0 to 1) brightens it while it carries. The rail may
	 * stand above the box that draws it (the train reaching up to the chain's rail): the picture starts
	 * at whichever is higher.
	 */
	let { x, y, rail, w, busy = 0 }: { x: number; y: number; rail: number; w: number; busy?: number } = $props();

	// The picture's top stays put while the hook moves (a top that followed the hook would jump the
	// box when it took over from the rail); a hook lifted higher still draws, the svg overflows.
	const top = $derived(Math.min(0, rail - 6));
	const height = $derived(Math.max(rail, y) + 8 - top);
</script>

<svg class="hook" width={w} {height} style:top="{top}px" viewBox="0 {top} {w} {height}" style:--busy={busy} shape-rendering="crispEdges" aria-hidden="true">
	<line class="rail" x1="2" x2={w - 2} y1={rail} y2={rail} />
	<rect class="trolley" x={x - 8} y={rail - 3} width="16" height="6" />
	<line class="cable" x1={x} x2={x} y1={rail + 3} y2={Math.max(rail + 3, y - 6)} />
	<path class="claw" d="M{x - 6} {y - 2}v-4h12v4M{x - 3} {y - 6}h6" />
</svg>

<style>
	.hook {
		position: absolute;
		left: 0;
		overflow: visible;
		pointer-events: none;
	}
	.rail {
		stroke: var(--line);
		stroke-width: 2;
	}
	.trolley {
		fill: color-mix(in srgb, var(--warm-a) calc(var(--busy) * 60%), var(--dim));
	}
	.cable {
		stroke: color-mix(in srgb, var(--warm-a) calc(var(--busy) * 50%), var(--dim));
		stroke-width: 1;
	}
	.claw {
		fill: none;
		stroke: color-mix(in srgb, var(--warm-a) calc(var(--busy) * 70%), var(--cool-mid));
		stroke-width: 2;
	}
</style>
