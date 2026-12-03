/** Axes for a number line, and the interval operations that ranges puzzles keep doing. */
import type { Tone } from '../surface/ascii';

export interface Axis {
	readonly domain: readonly [number, number];
	readonly range: readonly [number, number];
	readonly kind: 'linear' | 'log';
	/** The screen position of a value. */
	at(value: number): number;
	/** The value at a screen position. */
	invert(position: number): number;
	/** Round values to label, about `count` of them. */
	ticks(count: number): number[];
}

/** A step of 1, 2 or 5 times a power of ten, at least `raw`. */
function niceStep(raw: number): number {
	const base = 10 ** Math.floor(Math.log10(raw));
	for (const m of [1, 2, 5, 10]) if (m * base >= raw - 1e-12 * base) return m * base;
	return 10 * base;
}

export function linearAxis(domain: readonly [number, number], range: readonly [number, number]): Axis {
	const [d0, d1] = domain;
	const [r0, r1] = range;
	const span = d1 - d0 || 1;
	return {
		domain,
		range,
		kind: 'linear',
		at: (v) => r0 + ((v - d0) / span) * (r1 - r0),
		invert: (p) => d0 + ((p - r0) / (r1 - r0 || 1)) * span,
		ticks(count) {
			const step = niceStep(Math.abs(span) / Math.max(1, count));
			const first = Math.ceil(d0 / step);
			const out: number[] = [];
			for (let i = first; i * step <= d1 + step * 1e-9; i++) out.push(+(i * step).toPrecision(12));
			return out;
		}
	};
}

/**
 * A log axis for huge numbers: `log10(1 + v)`, so 0 has a place at the start. Negative values are
 * clamped to 0. Ticks are powers of ten, thinned to about `count`; when the domain starts below 1, the
 * first tick is 0 rather than 1, which would sit on the same spot.
 */
export function logAxis(domain: readonly [number, number], range: readonly [number, number]): Axis {
	const [d0, d1] = domain;
	const [r0, r1] = range;
	const f = (v: number) => Math.log10(1 + Math.max(0, v));
	const l0 = f(d0);
	const span = f(d1) - l0 || 1;
	return {
		domain,
		range,
		kind: 'log',
		at: (v) => r0 + ((f(v) - l0) / span) * (r1 - r0),
		invert: (p) => 10 ** (l0 + ((p - r0) / (r1 - r0 || 1)) * span) - 1,
		ticks(count) {
			const lo = Math.ceil(Math.log10(Math.max(1, d0)));
			const hi = Math.floor(Math.log10(Math.max(1, d1)));
			const step = Math.max(1, Math.ceil((hi - lo) / Math.max(1, count - 1)));
			const out: number[] = [];
			for (let e = lo; e <= hi; e += step) out.push(e === 0 && d0 < 1 ? 0 : 10 ** e);
			return out;
		}
	};
}

const UNITS = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y'];

/** A number written short for a label: `1.2k`, `123T`, `-4.5M`. */
export function compact(n: number): string {
	const sign = n < 0 ? '-' : '';
	let v = Math.abs(n);
	if (v < 1000) return sign + String(Math.round(v * 10) / 10);
	let unit = 0;
	while (v >= 1000 && unit < UNITS.length - 1) {
		v /= 1000;
		unit++;
	}
	let text = v < 10 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v));
	if (text === '1000' && unit < UNITS.length - 1) {
		text = '1';
		unit++;
	}
	return sign + text + UNITS[unit];
}

/** A half open interval: `from` included, `to` not. `key` follows it through splits and merges. */
export interface Span {
	from: number;
	to: number;
	key?: string;
}

/** A span as a NumberLine draws it: a tone, a row (`lane`) and a short label. */
export type LineSpan = Span & { tone?: Tone; lane?: number; label?: string };

/** A marked value on a NumberLine. */
export interface LinePoint {
	at: number;
	key?: string;
	tone?: Tone;
	label?: string;
}

/** A span cut at `at` into two, keyed `key.0` and `key.1`; whole when `at` is not strictly inside. */
export function splitSpan<S extends Span>(span: S, at: number): S[] {
	if (at <= span.from || at >= span.to) return [span];
	const left = { ...span, to: at };
	const right = { ...span, from: at };
	if (span.key !== undefined) {
		left.key = `${span.key}.0`;
		right.key = `${span.key}.1`;
	}
	return [left, right];
}

/** Spans that overlap or touch joined into one, sorted; each keeps the key of its leftmost part. */
export function mergeSpans<S extends Span>(spans: readonly S[]): S[] {
	const sorted = [...spans].sort((a, b) => a.from - b.from || a.to - b.to);
	const out: S[] = [];
	for (const s of sorted) {
		const last = out[out.length - 1];
		if (last && s.from <= last.to) out[out.length - 1] = { ...last, to: Math.max(last.to, s.to) };
		else out.push({ ...s });
	}
	return out;
}

/** A span moved `by` along the line. */
export function shiftSpan<S extends Span>(span: S, by: number): S {
	return { ...span, from: span.from + by, to: span.to + by };
}
