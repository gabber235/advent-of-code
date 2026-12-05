/**
 * The readable output, as pure functions: which frames go on which contact sheet (around findings
 * first, at most 12 a sheet), which elements get a motion chart, and the chart itself as SVG.
 */
import type { Sample } from './lint.ts';
import { SEVERITIES, type Finding } from './report.ts';

export const PER_SHEET = 12;

/**
 * Picture times for the sheets: first a sheet of the frames around the most severe findings (each
 * finding's first time with the frame before and after), then the run evenly over at most `overview`
 * sheets. Every sheet holds at most `PER_SHEET` frames, in time order.
 */
export function pickSheets(times: readonly number[], findings: readonly Finding[], overview = 2): { title: string; times: number[] }[] {
	const all = [...times].sort((a, b) => a - b);
	if (!all.length) return [];
	const sheets: { title: string; times: number[] }[] = [];
	const near = (t: number) => all.reduce((best, x) => (Math.abs(x - t) < Math.abs(best - t) ? x : best), all[0]);
	const focus = new Set<number>();
	const ranked = [...findings].sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity));
	for (const f of ranked) {
		if (focus.size >= PER_SHEET || !f.times.length || f.rule === 'sparse' || f.rule === 'idle') continue;
		const i = all.indexOf(near(f.times[0]));
		for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < all.length && focus.size < PER_SHEET) focus.add(all[j]);
	}
	if (focus.size) sheets.push({ title: 'around findings', times: [...focus].sort((a, b) => a - b) });
	const room = PER_SHEET * overview;
	const even = all.length <= room ? all : Array.from({ length: room }, (_, k) => all[Math.round((k * (all.length - 1)) / (room - 1))]);
	for (let k = 0; k < even.length; k += PER_SHEET) sheets.push({ title: `run ${k / PER_SHEET + 1}`, times: even.slice(k, k + PER_SHEET) });
	return sheets;
}

/**
 * Neighbouring picture pairs for the diff strip: pairs around findings first, then the pairs with the
 * most change, at most `PER_SHEET`, in time order.
 */
export function pickDiffs(changes: readonly { from: number; to: number; changed: number }[], findings: readonly Finding[]): { from: number; to: number; changed: number }[] {
	const picked = new Set<number>();
	const index = (t: number) => changes.findIndex((c) => c.from < t && t <= c.to);
	for (const f of findings) for (const t of f.times.slice(0, 3)) if (picked.size < PER_SHEET / 2 && index(t) !== -1 && changes[index(t)].changed > 0) picked.add(index(t));
	const busiest = changes.map((c, i) => [c.changed, i] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]);
	for (const [, i] of busiest) if (picked.size < PER_SHEET) picked.add(i);
	return [...picked].sort((a, b) => a - b).map((i) => changes[i]);
}

const MOTION = new Set(['jump', 'jerk', 'fast', 'vanishes']);

/**
 * Elements for the motion chart: the ones `--watch` names, else the ones with motion findings (most
 * severe first), else the ones that move the most; at most `max`.
 */
export function chartElements(samples: readonly Sample[], findings: readonly Finding[], watched: boolean, max = 6): string[] {
	const labels = [...new Set(samples.flatMap((s) => Object.keys(s.nodes)))];
	if (watched) return labels.slice(0, max);
	const out: string[] = [];
	const order = ['jump', 'jerk', 'fast', 'vanishes'];
	const ranked = [...findings]
		.filter((f) => MOTION.has(f.rule))
		.sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) || order.indexOf(a.rule) - order.indexOf(b.rule));
	// One element of each kind, so six digits of one strip do not fill the chart.
	const kinds = new Set<string>();
	for (const f of ranked) {
		const kind = f.element.replace(/#\d+$/, '');
		if (labels.includes(f.element) && !kinds.has(kind) && out.length < max) {
			kinds.add(kind);
			out.push(f.element);
		}
	}
	if (out.length) return out;
	const travel = (label: string) => {
		let sum = 0;
		for (let i = 1; i < samples.length; i++) {
			const a = samples[i - 1].nodes[label]?.b;
			const b = samples[i].nodes[label]?.b;
			if (a && b) sum += a.reduce((s, v, k) => s + Math.abs(v - b[k]), 0);
		}
		return sum;
	};
	return labels.map((l) => [travel(l), l] as const).filter(([d]) => d > 1).sort((a, b) => b[0] - a[0]).slice(0, max).map(([, l]) => l);
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * A motion chart: one row per element, one small plot per measure (x, y, width, height, opacity) over
 * the run, each scaled to its own range, with the finding times of that element marked in red. A step
 * is a vertical cliff in a line; a jerk a notch.
 */
export function motionChart(samples: readonly Sample[], elements: readonly string[], findings: readonly Finding[], title: string): string {
	const PLOT_W = 260;
	const PLOT_H = 70;
	const GAP = 16;
	const LEFT = 12;
	const TOP = 40;
	const ROW = PLOT_H + 46;
	const measures = ['x', 'y', 'width', 'height', 'opacity'] as const;
	const width = LEFT + measures.length * (PLOT_W + GAP);
	const height = TOP + Math.max(1, elements.length) * ROW;
	const t0 = samples[0]?.t ?? 0;
	const t1 = samples.at(-1)?.t ?? 1;
	const X = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * PLOT_W;
	const parts: string[] = [
		`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="ui-monospace, monospace" font-size="12">`,
		`<rect width="100%" height="100%" fill="#020805"/>`,
		`<text x="${LEFT}" y="22" fill="#9fd8b4" font-size="14">${escape(title)} · ${Math.round(t0)} to ${Math.round(t1)} ms</text>`
	];
	if (!elements.length) parts.push(`<text x="${LEFT}" y="${TOP + 20}" fill="#9fd8b4">nothing moved</text>`);
	elements.forEach((label, row) => {
		const y0 = TOP + row * ROW;
		parts.push(`<text x="${LEFT}" y="${y0 + 14}" fill="#e8ffe9">${escape(label)}</text>`);
		const marks = findings.filter((f) => f.element === label && MOTION.has(f.rule)).flatMap((f) => f.times);
		measures.forEach((m, col) => {
			const x0 = LEFT + col * (PLOT_W + GAP);
			const py = y0 + 22;
			const values = samples.map((s) => {
				const n = s.nodes[label];
				if (!n) return null;
				return m === 'x' ? n.b[0] : m === 'y' ? n.b[1] : m === 'width' ? n.b[2] : m === 'height' ? n.b[3] : n.o;
			});
			const known = values.filter((v): v is number => v !== null);
			const lo = Math.min(...known);
			const hi = Math.max(...known);
			// Under a px (or a hundredth of opacity) of change is drawn flat, so layout rounding is not a wave.
			const flat = hi - lo < (m === 'opacity' ? 0.01 : 1);
			const Y = (v: number) => PLOT_H - (flat ? 0.5 : (v - lo) / (hi - lo)) * PLOT_H;
			parts.push(`<rect x="${x0}" y="${py}" width="${PLOT_W}" height="${PLOT_H}" fill="#06140c" stroke="#1d3a2a"/>`);
			for (const t of marks) parts.push(`<line x1="${x0 + X(t)}" x2="${x0 + X(t)}" y1="${py}" y2="${py + PLOT_H}" stroke="#ff4d6d" stroke-opacity="0.55"/>`);
			let d = '';
			values.forEach((v, i) => {
				if (v === null) return;
				d += `${d && values[i - 1] !== null ? 'L' : 'M'}${(x0 + X(samples[i].t)).toFixed(1)} ${(py + Y(v)).toFixed(1)}`;
			});
			if (d) parts.push(`<path d="${d}" fill="none" stroke="#7dffa8" stroke-width="1.5"/>`);
			const range = known.length ? (flat ? `${+lo.toFixed(2)}` : `${+lo.toFixed(m === 'opacity' ? 2 : 0)} to ${+hi.toFixed(m === 'opacity' ? 2 : 0)}`) : 'absent';
			parts.push(`<text x="${x0}" y="${py + PLOT_H + 15}" fill="#9fd8b4">${m} ${range}</text>`);
		});
	});
	parts.push('</svg>');
	return parts.join('\n');
}
