/**
 * Ghost's pure part: how bright the previous state still is at `t` (0 to 1) after it changed. It decays
 * like phosphor: most of the light goes at once, the rest lingers and dies out at `t = 1`.
 */
export function ghostLevel(t: number, reduced = false): number {
	if (reduced || t >= 1) return 0;
	if (t <= 0) return 1;
	const k = 4;
	return (Math.exp(-k * t) - Math.exp(-k)) / (1 - Math.exp(-k));
}
