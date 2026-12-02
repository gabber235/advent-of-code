import type { Axis, Span } from '../space/numberLine';

/** Where a span's bar sits on an axis; at least `min` wide, centred, so an empty or tiny span still shows. */
export function spanBox(span: Pick<Span, 'from' | 'to'>, axis: Axis, { min = 1 }: { min?: number } = {}) {
	const a = axis.at(span.from);
	const b = axis.at(span.to);
	const x = Math.min(a, b);
	const width = Math.abs(b - a);
	if (width >= min) return { x, width };
	return { x: (a + b) / 2 - min / 2, width: min };
}
