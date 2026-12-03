<script lang="ts">
	import { iconPath, type IconName } from '#lib/icons.js';

	/** A pixel icon filled with one of the Aurora gradients. */
	let { name, size = 16, tone = 'cool' }: { name: IconName; size?: number; tone?: 'cool' | 'warm' | 'red' } = $props();
	const id = $props.id();
</script>

<svg class="icon" width={size} height={size} viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">
	<defs>
		<linearGradient id="{id}-g" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="var(--{tone}-a)" />
			<stop offset="1" stop-color="var(--{tone}-b)" />
		</linearGradient>
	</defs>
	<path d={iconPath(name)} fill="url(#{id}-g)" />
</svg>

<style>
	.icon {
		flex: none;
		vertical-align: middle;
		filter: drop-shadow(0 0 3px var(--glow));
	}
</style>
