/** Heat's pure part: a value placed on a ramp of `steps` colours between `min` and `max`. */
export function heatIndex(value: number, min: number, max: number, steps: number): number {
	if (max <= min) return steps - 1;
	const t = (value - min) / (max - min);
	return Math.max(0, Math.min(steps - 1, Math.round(t * (steps - 1))));
}

/** The Aurora ramp from dim through cool to warm, for heat on a PixelCanvas. */
export const HEAT_RAMP = ['--line', '--dim', '--cool-a', '--cool-mid', '--cool-b', '--warm-a', '--warm-b'] as const;
