import { describe, expect, it } from 'vitest';
import { foldIntoAncestors, idleFindings, layoutFindings, motionFindings, pictureFindings, seekFindings, type Detail, type PictureStat, type Track } from './lint.ts';
import type { Full, Node, Rect4 } from './probe.ts';

const node = (b: Rect4, extra: Partial<Node> = {}): Node => ({ b, o: 1, v: 1, a: 0, ...extra });
/** A track of one element `.box` (inside `.root`) over frames 16 ms apart, from one box per frame. */
const track = (boxes: (Rect4 | null)[], extra: Partial<Node> = {}): Track => ({
	samples: boxes.map((b, i) => ({ t: i * 16, nodes: { '.root': node([0, 0, 1000, 800]), ...(b ? { '.box': node(b, extra) } : {}) } })),
	details: [],
	parents: { '.root': null, '.box': '.root' },
	region: [0, 0, 1000, 800]
});
const widths = (...w: number[]) => track(w.map((width) => [100, 100, width, 40]));
const xs = (...x: number[]) => track(x.map((v) => [v, 100, 50, 40]));

describe('jump', () => {
	it('finds a size that snaps in one frame', () => {
		const findings = motionFindings(widths(40, 40, 40, 52, 52, 52));
		expect(findings).toEqual([expect.objectContaining({ rule: 'jump', severity: 'error', element: '.box', times: [48] })]);
		expect(findings[0].detail).toMatch(/width 40 → 52/);
	});

	it('lets a size change that is animated over frames pass', () => {
		expect(motionFindings(widths(40, 42, 45, 48, 50, 52)).filter((f) => f.rule === 'jump')).toEqual([]);
	});

	it('lets a snap pass while an animation of size runs on it or an ancestor', () => {
		const t = widths(40, 40, 52, 52);
		t.samples.forEach((s) => (s.nodes['.box'].a = 1));
		expect(motionFindings(t)).toEqual([]);
	});

	it('calls a place snap a warning, and does not repeat it for a child that moves with its parent', () => {
		const t = xs(10, 10, 30, 30);
		t.samples.forEach((s, i) => (s.nodes['.child'] = node([i < 2 ? 12 : 32, 100, 10, 10])));
		t.parents['.child'] = '.box';
		const findings = motionFindings(t);
		expect(findings).toEqual([expect.objectContaining({ rule: 'jump', severity: 'warn', element: '.box', times: [32] })]);
		expect(findings[0].detail).not.toMatch(/inside or beside/);
	});

	it('ignores changes under the threshold, and elements cut off or hidden', () => {
		expect(motionFindings(widths(40, 40, 42, 42))).toEqual([]);
		expect(motionFindings(track([[0, 0, 40, 40], [0, 0, 40, 40], [0, 0, 80, 40], [0, 0, 80, 40]], { c: 1 }))).toEqual([]);
	});
});

describe('jump folding', () => {
	it('folds a place jump into a size jump in the same frame', () => {
		const t = widths(40, 40, 60, 60);
		t.samples.forEach((s, i) => (s.nodes['.side'] = node([i < 2 ? 140 : 160, 100, 20, 40])));
		t.parents['.side'] = '.root';
		const findings = motionFindings(t);
		expect(findings).toEqual([expect.objectContaining({ rule: 'jump', severity: 'error', element: '.box' })]);
		expect(findings[0].detail).toMatch(/with 1 inside or beside it/);
	});
});

describe('jump inside a moving parent', () => {
	it('keeps a size jump when its parent only moves in that frame', () => {
		const t = widths(40, 40, 60, 60);
		t.samples.forEach((s, i) => (s.nodes['.root'] = node([i < 2 ? 0 : -10, 0, 1000, 800])));
		expect(motionFindings(t)).toContainEqual(expect.objectContaining({ rule: 'jump', severity: 'error', element: '.box' }));
	});
});

describe('jerk', () => {
	it('finds a move that goes back before it goes forward', () => {
		const findings = motionFindings(xs(100, 100, 92, 84, 100, 130, 160, 180, 190, 190));
		expect(findings).toContainEqual(expect.objectContaining({ rule: 'jerk', element: '.box' }));
		expect(findings.find((f) => f.rule === 'jerk')!.detail).toMatch(/x goes back 16 px before moving 90 px/);
	});

	it('finds one step much bigger than its neighbours inside a move', () => {
		const findings = motionFindings(xs(0, 3, 6, 9, 24, 27, 30, 33, 33));
		expect(findings.find((f) => f.rule === 'jerk')!.detail).toMatch(/steps 15 px in one frame/);
		// Many times its neighbours: a teleport, left to the jump rule.
		expect(motionFindings(xs(0, 1, 2, 3, 60, 61, 62, 63, 63)).filter((f) => f.rule === 'jerk')).toEqual([]);
	});

	it('lets an eased move and a soft overshoot pass', () => {
		expect(motionFindings(xs(0, 1, 4, 9, 16, 25, 34, 41, 46, 49, 50, 50)).filter((f) => f.rule === 'jerk')).toEqual([]);
		expect(motionFindings(xs(0, 20, 40, 55, 62, 64, 63.5, 63, 62.8, 62.8)).filter((f) => f.rule === 'jerk')).toEqual([]);
	});
});

describe('vanishes and fast', () => {
	it('finds a blink and a fast move', () => {
		const blink = motionFindings(track([[0, 0, 10, 10], null, null, [0, 0, 10, 10]]));
		expect(blink).toEqual([expect.objectContaining({ rule: 'vanishes', times: [16, 32], detail: 'gone from the page' })]);
		const fast = motionFindings(xs(0, 10, 100, 190, 280));
		expect(fast).toContainEqual(expect.objectContaining({ rule: 'fast', detail: 'moves up to 5.6 px/ms' }));
	});

	it('folds a finding into an ancestor with the same rule at the same time', () => {
		const out = foldIntoAncestors(
			[
				{ rule: 'fast', severity: 'warn', element: 'span.strip', times: [16], detail: '' },
				{ rule: 'fast', severity: 'warn', element: 'span#2', times: [16, 32], detail: '' },
				{ rule: 'fast', severity: 'warn', element: 'span#3', times: [64], detail: '' }
			],
			{ 'span.strip': null, 'span#2': 'span.strip', 'span#3': 'span.strip' }
		);
		expect(out.map((f) => [f.element, f.count ?? 1])).toEqual([
			['span.strip', 2],
			['span#3', 1]
		]);
	});
});

const text = (r: Rect4, extra: Partial<NonNullable<Full['text']>> = {}) => ({ r, fs: 14, ratio: 10, s: 'label', ...extra });
const layout = (frames: Record<string, { b: Rect4; full: Full; o?: number }>[], region: Rect4 = [0, 0, 400, 300]): Track => {
	const details: Detail[] = frames.map((els, i) => ({
		t: i * 100,
		nodes: Object.fromEntries(Object.entries(els).map(([k, v]) => [k, node(v.b, { o: v.o ?? 1 })])),
		full: Object.fromEntries(Object.entries(els).map(([k, v]) => [k, v.full]))
	}));
	return { samples: details, details, parents: {}, region };
};

describe('layout rules', () => {
	it('finds overlapping texts, small text and low contrast', () => {
		const frame = {
			'.a': { b: [10, 10, 100, 20] as Rect4, full: { clip: [10, 10, 100, 20] as Rect4, text: text([10, 10, 100, 20]) } },
			'.b': { b: [20, 12, 100, 20] as Rect4, full: { clip: [20, 12, 100, 20] as Rect4, text: text([20, 12, 100, 20], { fs: 8, ratio: 2 }) } }
		};
		const rules = layoutFindings(layout([frame, frame])).map((f) => `${f.rule} ${f.element} ${f.phase}`);
		expect(rules).toEqual(expect.arrayContaining(['overlap .a both', 'small .b both', 'contrast .b both']));
	});

	it('finds text cut while it holds still, not while it rolls through a window', () => {
		const cut = { '.t': { b: [0, 0, 100, 20] as Rect4, full: { clip: [0, 0, 100, 10] as Rect4, text: text([0, 0, 100, 20]) } } };
		expect(layoutFindings(layout([cut, cut]))).toContainEqual(expect.objectContaining({ rule: 'cut', severity: 'error', detail: '"label" shows 50%' }));
		const rolling = [0, 5].map((y) => ({ '.t': { b: [0, y, 100, 20] as Rect4, full: { clip: [0, y, 100, 10] as Rect4, text: text([0, y, 100, 20]) } } }));
		expect(layoutFindings(layout(rolling)).filter((f) => f.rule === 'cut')).toEqual([]);
	});

	it('finds an element that leaves its box, or the region data-in names, but not one drawn outside from the start', () => {
		const at = (x: number) => ({ b: [x, 10, 20, 20] as Rect4, full: { clip: [x, 10, 20, 20] as Rect4 } });
		const leaves = layoutFindings(layout([{ '.p': at(10) }, { '.p': at(390) }]));
		expect(leaves).toContainEqual(expect.objectContaining({ rule: 'escape', times: [100], detail: '10 px outside its box' }));
		expect(layoutFindings(layout([{ '.title': at(-12) }, { '.title': at(-12) }]))).toEqual([]);
		const named = { '.lane': { b: [0, 0, 100, 50] as Rect4, full: { clip: [0, 0, 100, 50] as Rect4, region: 'lane' } }, '.dot': { b: [95, 10, 20, 20] as Rect4, full: { clip: [95, 10, 20, 20] as Rect4, in: 'lane' } } };
		expect(layoutFindings(layout([named]))).toContainEqual(expect.objectContaining({ rule: 'escape', element: '.dot', detail: '15 px outside region "lane"' }));
	});

	it('finds content larger than its box when it lasts', () => {
		const frame = { '.box': { b: [0, 0, 100, 20] as Rect4, full: { clip: [0, 0, 100, 20] as Rect4, over: [30, 0] as [number, number] } } };
		expect(layoutFindings(layout([frame]))).toEqual([]);
		expect(layoutFindings(layout([frame, frame]))).toContainEqual(expect.objectContaining({ rule: 'overflow', detail: 'content 30 px wider than its box' }));
	});

	it('hints at a drawn element that never changes while its kin move', () => {
		const frame = (w: number) => ({
			'rect.band': { b: [0, 0, w, 10] as Rect4, full: { clip: null, sig: `w${w}` } },
			'rect.band#2': { b: [0, 20, w, 10] as Rect4, full: { clip: null, sig: `w${w}` } },
			'rect.band#3': { b: [0, 40, 1, 10] as Rect4, full: { clip: null, sig: 'still' } }
		});
		const details = layout([frame(10), frame(50), frame(90)]).details;
		expect(idleFindings(details)).toEqual([expect.objectContaining({ rule: 'idle', severity: 'hint', element: 'rect.band#3' })]);
	});
});

const stat = (t: number, extra: Partial<PictureStat> = {}): PictureStat => ({ t, occupied: 0.3, columns: 0.8, rows: 0.6, painted: 0.1, edges: 0, digest: String(t), ...extra });

describe('picture rules', () => {
	it('finds a few marks in an empty box, and a thin column', () => {
		expect(pictureFindings([stat(0, { occupied: 0.03 }), stat(100, { occupied: 0.02 })], 'pic')).toEqual([expect.objectContaining({ rule: 'sparse', severity: 'error' })]);
		expect(pictureFindings([stat(0, { occupied: 0.1, columns: 4 / 12, rows: 6 / 8 })], 'pic')[0].detail).toMatch(/thin column, 4 of 12/);
		expect(pictureFindings([stat(0), stat(100)], 'pic')).toEqual([]);
	});

	it('finds a still picture, a blank frame and a glow cut by a hard edge', () => {
		const still = [0, 100, 200].map((t) => stat(t, { digest: 'same' }));
		expect(pictureFindings(still, 'pic')).toContainEqual(expect.objectContaining({ detail: 'the picture never changes' }));
		expect(pictureFindings(still, 'pic', false)).toEqual([]);
		expect(pictureFindings([stat(0), stat(100, { painted: 0 })], 'pic')).toContainEqual(expect.objectContaining({ detail: 'blank frame', times: [100] }));
		expect(pictureFindings([stat(0, { edges: 120 })], 'pic')).toContainEqual(expect.objectContaining({ rule: 'hard-edge', times: [0] }));
	});

	it('finds a frozen frame that differs from the playing one', () => {
		expect(seekFindings([{ t: 0, diff: 0.015 }, { t: 500, diff: 0.04 }], 'pic')).toEqual([expect.objectContaining({ rule: 'seek', times: [500] })]);
		expect(seekFindings([{ t: 0, diff: 0.001 }], 'pic')).toEqual([]);
	});
});
