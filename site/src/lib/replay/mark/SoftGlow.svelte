<script lang="ts">
	/**
	 * Soft light for SVG marks, without the box a CSS `drop-shadow` leaves on an SVG shape (its filter
	 * stops at the shape's bounding box, so a thin line gets a glow with hard square ends).
	 *
	 * `filter` is a blur filter whose region is the whole picture, for `filter="url(#id)"`: the shape
	 * plus a tight bloom (`spread` / 3) and a wide halo (`spread`), in its own colour. `light` is a radial
	 * gradient from the current colour to nothing, for a round glow (`fill="url(#id)"` on a circle) that
	 * fades out to no edge at all. Both take `currentColor`, so put this inside the element whose
	 * `color` is the emitter's colour. Spreads are in the picture's user units. With `source` off the
	 * filter draws only the light, not the shape (a flare behind a translucent bar).
	 */
	let { filter, light, spread = 1, source = true }: { filter?: string; light?: string; spread?: number; source?: boolean } = $props();
</script>

<defs>
	{#if filter}
		<filter id={filter} filterUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
			<feGaussianBlur in="SourceGraphic" stdDeviation={spread / 3} result="bloom" />
			<feGaussianBlur in="SourceGraphic" stdDeviation={spread} result="halo" />
			<feMerge>
				<feMergeNode in="halo" />
				<feMergeNode in="halo" />
				<feMergeNode in="bloom" />
				{#if source}<feMergeNode in="SourceGraphic" />{/if}
			</feMerge>
		</filter>
	{/if}
	{#if light}
		<radialGradient id={light}>
			<stop offset="0" stop-color="currentColor" stop-opacity="0.9" />
			<stop offset="0.35" stop-color="currentColor" stop-opacity="0.45" />
			<stop offset="0.7" stop-color="currentColor" stop-opacity="0.12" />
			<stop offset="1" stop-color="currentColor" stop-opacity="0" />
		</radialGradient>
	{/if}
</defs>
