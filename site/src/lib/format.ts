/** A duration in nanoseconds, in the largest unit that keeps three significant digits. */
export function formatDuration(ns: number): string {
	const units: [number, string][] = [
		[1, 'ns'],
		[1e3, 'µs'],
		[1e6, 'ms'],
		[1e9, 's']
	];
	// The largest unit whose value, rounded to three digits, is at least one.
	let index = 0;
	while (index < units.length - 1 && Number((ns / units[index + 1][0]).toPrecision(3)) >= 1) index++;
	const [size, unit] = units[index];
	const value = ns / size;
	return unit === 'ns' ? `${Math.round(value)} ns` : `${value.toPrecision(3)} ${unit}`;
}

/** A byte count in B, KB or MB (1024 based), as the bench lab shows allocations. */
export function formatBytes(n: number): string {
	return n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 ** 2).toFixed(1)} MB`;
}
