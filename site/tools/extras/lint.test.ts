import { describe, expect, it } from 'vitest';
import { foldIntoAncestors, idleFindings, layoutFindings, motionFindings, pictureFindings, seekFindings, type Detail, type PictureStat, type Track } from './lint.ts';
import type { Full, Node, Rect4 } from './probe.ts';

/** A drawn box (it paints a background or is a shape) unless `extra` says otherwise. */
const node = (b: Rect4, extra: Partial<Node> = {}): Node => ({ b, o: 1, v: 1, a: 0, d: 1, ...extra });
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
		// It glides first, then snaps.
		const t = xs(10, 11, 12, 13, 13, 33, 33, 33);
		t.samples.forEach((s) => (s.nodes['.child'] = node([s.nodes['.box'].b[0] + 2, 100, 10, 10])));
		t.parents['.child'] = '.box';
		const findings = motionFindings(t);
		expect(findings).toEqual([expect.objectContaining({ rule: 'jump', severity: 'warn', element: '.box', times: [80] })]);
		expect(findings[0].detail).not.toMatch(/inside or beside/);
	});

	it('measures a mark inside an SVG group from past the group, whose box turns with its other children', () => {
		// A still line in a group beside a frame that swings: the group's box moves, the line does not.
		const t = xs(10, 11, 12, 13, 14, 15, 16, 17);
		t.samples.forEach((s, i) => {
			s.nodes['g'] = node([[300, 300, 300, 316.7, 280, 250, 221.2, 221.2][i], 100, 200, 200], { d: undefined });
			s.nodes['line.stop'] = node([400, 150, 20, 4]);
		});
		t.parents['g'] = '.root';
		t.parents['line.stop'] = 'g';
		expect(motionFindings(t).filter((f) => f.element === 'line.stop')).toEqual([]);
	});

	it('reports no place of an SVG group, only of what it holds: its box is its children', () => {
		// A group whose union glides, then snaps when a child appears far off; the still child says nothing.
		const t = xs(10, 11, 12, 13, 14, 15, 16, 17);
		t.samples.forEach((s, i) => {
			s.nodes['g'] = node([[300, 301, 302, 303, 303, 250, 250, 250][i], 100, 200, 200], { d: undefined });
			s.nodes['rect.mark'] = node([400, 150, 20, 20]);
		});
		t.parents['g'] = '.root';
		t.parents['rect.mark'] = 'g';
		expect(motionFindings(t).filter((f) => f.element === 'g' || f.element === 'rect.mark')).toEqual([]);
	});

	it('lets something that only ever moves in jumps pass, as a text cursor hopping cell to cell', () => {
		expect(motionFindings(xs(0, 0, 0, 20, 20, 20, 40, 40, 40, 0, 0, 0))).toEqual([]);
	});

	it('lets a frame the machine drew late pass: the same speed over a longer frame', () => {
		const t = xs(0, 1, 2, 6, 7, 8);
		[0, 16, 32, 96, 112, 128].forEach((ms, i) => (t.samples[i].t = ms));
		expect(motionFindings(t).filter((f) => f.rule === 'jump')).toEqual([]);
	});

	it('ignores changes under the threshold, and elements cut off or hidden', () => {
		expect(motionFindings(widths(40, 40, 42, 42))).toEqual([]);
		expect(motionFindings(track([[0, 0, 40, 40], [0, 0, 40, 40], [0, 0, 80, 40], [0, 0, 80, 40]], { c: 1 }))).toEqual([]);
	});
});

describe('jumps a viewer does not see', () => {
	it('says nothing of a wrapper that paints nothing, and folds what it pushed aside into it', () => {
		const t = widths(40, 40, 60, 60);
		t.samples.forEach((s) => delete s.nodes['.box'].d);
		t.samples.forEach((s, i) => (s.nodes['.side'] = node([i < 2 ? 140 : 160, 100, 20, 40])));
		t.parents['.side'] = '.root';
		expect(motionFindings(t)).toEqual([]);
	});

	it('says nothing of an outline that only ever changes in one go, as a step chart taking its next value', () => {
		const t = widths(40, 40, 40, 60, 60, 60, 80, 80, 80);
		const relabel = { ...t, samples: t.samples.map((s) => ({ t: s.t, nodes: { '.root': s.nodes['.root'], 'path.ink': s.nodes['.box'] } })), parents: { '.root': null, 'path.ink': '.root' } };
		expect(motionFindings(relabel)).toEqual([]);
	});

	it('says nothing of text that changes, as a digit or an ASCII line does', () => {
		const t = widths(40, 40, 60, 60);
		t.samples.forEach((s, i) => (s.nodes['.box'] = { ...s.nodes['.box'], d: undefined, x: i < 2 ? 1 : 2 }));
		expect(motionFindings(t)).toEqual([]);
		// The same text snapping to another size is still a jump.
		t.samples.forEach((s) => (s.nodes['.box'].x = 1));
		expect(motionFindings(t)).toContainEqual(expect.objectContaining({ rule: 'jump', severity: 'error' }));
	});

	it('says nothing of elements of one kind that swap places, as a list keyed by index does, classes and all', () => {
		const a: Rect4 = [10, 10, 30, 20];
		const b: Rect4 = [200, 120, 50, 40];
		const t: Track = {
			samples: [0, 1, 2, 3].map((i) => ({ t: i * 16, nodes: { 'rect.top': node(i < 2 ? a : b), 'rect.left': node(i < 2 ? b : a) } })),
			details: [],
			parents: { 'rect.top': null, 'rect.left': null },
			region: null
		};
		expect(motionFindings(t)).toEqual([]);
		// Two that look different swapping places in one frame is a jump a viewer sees.
		t.samples.forEach((s) => {
			s.nodes['rect.top'].p = 1;
			s.nodes['rect.left'].p = 2;
		});
		expect(motionFindings(t)).toContainEqual(expect.objectContaining({ rule: 'jump', severity: 'error' }));
	});

	it('says nothing of a face handed on while it falls (same tag, size and paint, close by)', () => {
		const face = (y: number): Rect4 => [100, y, 58, 29];
		const t: Track = {
			samples: [0, 1, 2, 3].map((i) => ({
				t: i * 16,
				nodes: { 'polygon.a': node(i < 2 ? [300, 500, 29, 43] : face(60 + 20 * i), { p: 7 }), 'polygon.b': node(face(60 + 20 * i), { p: 7 }) }
			})),
			details: [],
			parents: { 'polygon.a': null, 'polygon.b': null },
			region: null
		};
		expect(motionFindings(t).filter((f) => f.rule === 'jump')).toEqual([]);
	});

	it('says nothing of a step taken while nearly transparent, as a particle respawning does', () => {
		const t = xs(10, 10, 300, 300);
		t.samples.forEach((s, i) => (s.nodes['.box'].o = i === 1 ? 0.05 : 1));
		expect(motionFindings(t).filter((f) => f.rule === 'jump')).toEqual([]);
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
		expect(findings.find((f) => f.rule === 'jerk')!.detail).toMatch(/x goes back 16 px in two frames before moving 90 px/);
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
	it('finds a stutter, a turn at speed and back again within two frames', () => {
		const findings = motionFindings(xs(0, 10, 20, 30, 22, 34, 44, 54, 54));
		expect(findings.find((f) => f.rule === 'jerk')!.detail).toMatch(/x stutters/);
	});

	it('lets a run of an ASCII row pass whose width follows its text, blanks included', () => {
		// A run keyed by its index in the row: its cells change as glyphs come and go beside it, so its
		// width goes 9, -9, 9 px with its text; here it loses its glyphs, and the probe records no text.
		const run = widths(36, 36, 36, 45, 36, 45, 45, 45);
		const texts = [1, 1, 1, undefined, undefined, undefined, undefined, undefined];
		run.samples.forEach((s, i) => {
			delete s.nodes['.box'].d;
			if (texts[i] === undefined) delete s.nodes['.box'].x;
			else s.nodes['.box'].x = texts[i];
		});
		expect(motionFindings(run).filter((f) => f.rule === 'jerk')).toEqual([]);
		// The same widths with the same text throughout are a box that stutters.
		const box = widths(36, 36, 36, 45, 36, 45, 45, 45);
		box.samples.forEach((s) => (s.nodes['.box'].x = 1));
		expect(motionFindings(box).filter((f) => f.rule === 'jerk')).not.toEqual([]);
	});

	it('lets a wrap pass, a rolling strip starting over, and what has no position of its own', () => {
		expect(motionFindings(xs(0, 40, 80, 120, -140, -100, -60, -20, -20)).filter((f) => f.rule === 'jerk')).toEqual([]);
		// A group's box turns with what it holds.
		const group = xs(50, 50, 48, 45, 60, 64, 76, 84, 88, 88);
		group.samples.forEach((s) => delete s.nodes['.box'].d);
		expect(motionFindings(group).filter((f) => f.rule === 'jerk')).toEqual([]);
	});

	it('lets a curve whose outline changes pass, but not a line that moves whole', () => {
		const curve = (h: number[]): Track => ({ ...track(h.map((v) => [0, 100 - v, 40, v])), parents: { '.root': null, 'path.edge': '.root' } });
		const relabel = (t: Track) => ({ ...t, samples: t.samples.map((s) => ({ t: s.t, nodes: { '.root': s.nodes['.root'], 'path.edge': s.nodes['.box'] } })) });
		expect(motionFindings(relabel(curve([20, 20, 16, 12, 30, 40, 48, 52, 52]))).filter((f) => f.rule === 'jerk')).toEqual([]);
		const moved = relabel(xs(100, 100, 92, 84, 100, 130, 160, 180, 190, 190));
		expect(motionFindings(moved)).toContainEqual(expect.objectContaining({ rule: 'jerk' }));
	});

	it('lets one deliberate turn pass: a squeeze that opens again, a wind up before a swing', () => {
		// The picture tube at a demo's loop end: the box closes fast and opens again at once.
		expect(motionFindings(xs(0, 20, 45, 75, 100, 70, 40, 15, 0, 0)).filter((f) => f.rule === 'jerk')).toEqual([]);
		// A needle winds back over several frames, then swings forward.
		expect(motionFindings(xs(50, 50, 48, 45, 42, 40, 50, 64, 76, 84, 88, 88)).filter((f) => f.rule === 'jerk')).toEqual([]);
	});
});


describe('vanishes and fast', () => {
	it('finds a blink and a fast move', () => {
		const blink = motionFindings(track([[0, 0, 10, 10], null, null, [0, 0, 10, 10]]));
		expect(blink).toEqual([expect.objectContaining({ rule: 'vanishes', times: [16, 32], detail: 'gone from the page' })]);
		const fast = motionFindings(xs(0, 10, 100, 190, 280));
		expect(fast).toContainEqual(expect.objectContaining({ rule: 'fast', detail: 'moves up to 5.6 px/ms' }));
	});

	it('lets a fade out and in pass as no blink, but not a box gone at once', () => {
		const at = (o: number) => node([0, 0, 10, 10], { o });
		const fade: Track = { samples: [1, 0.6, 0.2, 0, 0, 0.2, 0.6, 1].map((o, i) => ({ t: i * 16, nodes: { '.dot': at(o) } })), details: [], parents: { '.dot': null }, region: null };
		expect(motionFindings(fade).filter((f) => f.rule === 'vanishes')).toEqual([]);
		const blink: Track = { samples: [1, 1, 0, 0, 0.2, 0.6, 1].map((o, i) => ({ t: i * 16, nodes: { '.dot': at(o) } })), details: [], parents: { '.dot': null }, region: null };
		expect(motionFindings(blink)).toContainEqual(expect.objectContaining({ rule: 'vanishes', detail: 'opacity 0' }));
	});

	it('lets a cursor blinking on a beat pass', () => {
		const o = Array.from({ length: 40 }, (_, i) => (Math.floor(i / 5) % 2 ? 0 : 1));
		const cursor: Track = { samples: o.map((v, i) => ({ t: i * 16, nodes: { '.cursor': node([0, 0, 8, 16], { o: v }) } })), details: [], parents: { '.cursor': null }, region: null };
		expect(motionFindings(cursor).filter((f) => f.rule === 'vanishes')).toEqual([]);
	});

	it('calls a move fast only when it lasts two frames', () => {
		expect(motionFindings(xs(0, 1, 2, 120, 121, 122)).filter((f) => f.rule === 'fast')).toEqual([]);
	});

	it('calls no SVG group fast: its centre runs off as children join its box, while each child stands still', () => {
		// A map's rows drawing in: the group's union grows by a row a frame, its centre racing down.
		const t = xs(10, 10, 10, 10, 10, 10);
		t.samples.forEach((s, i) => {
			s.nodes['g'] = node([200, 100, 290, [40, 40, 200, 360, 520, 520][i]], { d: undefined });
			s.nodes['rect.cell'] = node([200, 100, 20, 20]);
		});
		t.parents['g'] = '.root';
		t.parents['rect.cell'] = 'g';
		expect(motionFindings(t).filter((f) => f.rule === 'fast')).toEqual([]);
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

	it('holds drawing in text to nothing, and text to its contrast at its fullest', () => {
		const frame = (s: string, o: number) => ({ '.t': { b: [0, 0, 100, 20] as Rect4, o, full: { clip: [0, 0, 100, 20] as Rect4, text: text([0, 0, 100, 20], { s, fs: 8, ratio: 2 }) } } });
		expect(layoutFindings(layout([frame('|_|-.', 1), frame('|_|-.', 1)]))).toEqual([]);
		// Dim while it fades in, readable once in: no contrast finding.
		const fading = layoutFindings(layout([frame('cm 2', 0.3), frame('cm 2', 0.6), frame('cm 2', 1)].map((f, i) => (i < 2 ? f : { '.t': { ...f['.t'], full: { ...f['.t'].full, text: text([0, 0, 100, 20], { s: 'cm 2' }) } } }))));
		expect(fading.filter((f) => f.rule === 'contrast')).toEqual([]);
	});

	it('measures text size where it is largest, not while it grows in', () => {
		const at = (fs: number) => ({ '.t': { b: [0, 0, 100, 20] as Rect4, full: { clip: [0, 0, 100, 20] as Rect4, text: text([0, 0, 100, 20], { fs }) } } });
		expect(layoutFindings(layout([at(4), at(9), at(14), at(14)])).filter((f) => f.rule === 'small')).toEqual([]);
		expect(layoutFindings(layout([at(8), at(8)]))).toContainEqual(expect.objectContaining({ rule: 'small' }));
	});

	it('lets texts crossing on their way pass, but not an overlap that stays', () => {
		const at = (x: number, y: number) => ({ b: [x, y, 60, 20] as Rect4, full: { clip: [x, y, 60, 20] as Rect4, text: text([x, y, 60, 20]) } });
		const crossing = [0, 1].map((k) => ({ '.a': at(10 + 40 * k, 10), '.b': at(50 - 40 * k, 14) }));
		expect(layoutFindings(layout(crossing)).filter((f) => f.rule === 'overlap')).toEqual([]);
		const stays = [0, 1].map(() => ({ '.a': at(10, 10), '.b': at(20, 14) }));
		expect(layoutFindings(layout(stays))).toContainEqual(expect.objectContaining({ rule: 'overlap', element: '.a' }));
	});

	it('lets a text fading out under one fading in pass (a crossfade), but not two that fade together', () => {
		const at = (o: number) => ({ b: [10, 10, 60, 20] as Rect4, o, full: { clip: [10, 10, 60, 20] as Rect4, text: text([10, 10, 60, 20]) } });
		const crossfade = [0.2, 0.4, 0.6, 0.8].map((k) => ({ '.a': at(1 - k), '.b': at(k) }));
		expect(layoutFindings(layout(crossfade)).filter((f) => f.rule === 'overlap')).toEqual([]);
		const together = [0.2, 0.4, 0.6, 0.8].map((k) => ({ '.a': at(k), '.b': at(k) }));
		expect(layoutFindings(layout(together))).toContainEqual(expect.objectContaining({ rule: 'overlap', element: '.a' }));
	});

	it('finds text cut while it holds still, not while it rolls through a window', () => {
		const cut = { '.t': { b: [0, 0, 100, 20] as Rect4, full: { clip: [0, 0, 100, 10] as Rect4, text: text([0, 0, 100, 20]) } } };
		expect(layoutFindings(layout([cut, cut]))).toContainEqual(expect.objectContaining({ rule: 'cut', severity: 'error', detail: '"label" shows 50%' }));
		const rolling = [0, 5].map((y) => ({ '.t': { b: [0, y, 100, 20] as Rect4, full: { clip: [0, y, 100, 10] as Rect4, text: text([0, y, 100, 20]) } } }));
		expect(layoutFindings(layout(rolling)).filter((f) => f.rule === 'cut')).toEqual([]);
		// A sliver at a window's edge, or a line box trimmed by a pixel, is not cut text.
		for (const h of [1, 19]) {
			const edge = { '.t': { b: [0, 0, 100, 20] as Rect4, full: { clip: [0, 0, 100, h] as Rect4, text: text([0, 0, 100, 20]) } } };
			expect(layoutFindings(layout([edge, edge])).filter((f) => f.rule === 'cut')).toEqual([]);
		}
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

	it('lets a big collection be, where some hold still (the ticks of a dial)', () => {
		const frame = (w: number) => Object.fromEntries(Array.from({ length: 20 }, (_, k) => [`line.tick#${k + 2}`, { b: [k * 5, 0, 1, 10] as Rect4, full: { clip: null, sig: k === 0 ? 'still' : `w${w}` } }]));
		expect(idleFindings(layout([frame(10), frame(50), frame(90)]).details)).toEqual([]);
	});

	it('lets elements of a kind that mostly hold still be (cells away from the action)', () => {
		const frame = (w: number) => ({
			'rect.cell': { b: [0, 0, w, 10] as Rect4, full: { clip: null, sig: `w${w}` } },
			'rect.cell#2': { b: [0, 20, 1, 10] as Rect4, full: { clip: null, sig: 'still' } },
			'rect.cell#3': { b: [0, 40, 1, 10] as Rect4, full: { clip: null, sig: 'still' } }
		});
		expect(idleFindings(layout([frame(10), frame(50), frame(90)]).details)).toEqual([]);
	});
});

const stat = (t: number, extra: Partial<PictureStat> = {}): PictureStat => ({ t, occupied: 0.3, columns: 0.8, rows: 0.6, painted: 0.1, edges: 0, digest: String(t), ...extra });

describe('picture rules', () => {
	it('finds a few marks in an empty box, and a thin column', () => {
		expect(pictureFindings([stat(0, { occupied: 0.03 }), stat(100, { occupied: 0.02 })], 'pic')).toEqual([expect.objectContaining({ rule: 'sparse', severity: 'error' })]);
		expect(pictureFindings([stat(0, { occupied: 0.1, columns: 4 / 12, rows: 6 / 8 })], 'pic')[0].detail).toMatch(/thin column, 4 of 12/);
		expect(pictureFindings([stat(0), stat(100)], 'pic')).toEqual([]);
		// Two short rows in a big box warn; one row across the whole box is a meter.
		expect(pictureFindings([stat(0, { occupied: 0.07, columns: 4 / 12, rows: 2 / 8 })], 'pic')).toEqual([expect.objectContaining({ rule: 'sparse', severity: 'warn' })]);
		expect(pictureFindings([stat(0, { occupied: 0.1, columns: 12 / 12, rows: 1 / 8 })], 'pic')).toEqual([]);
	});

	it('finds a still picture, a blank frame and a glow cut by a hard edge', () => {
		const still = [0, 100, 200].map((t) => stat(t, { digest: 'same' }));
		expect(pictureFindings(still, 'pic')).toContainEqual(expect.objectContaining({ detail: 'the picture never changes' }));
		expect(pictureFindings(still, 'pic', false)).toEqual([]);
		expect(pictureFindings([stat(0), stat(100, { painted: 0 })], 'pic')).toContainEqual(expect.objectContaining({ detail: 'blank frame', times: [100] }));
		expect(pictureFindings([stat(0, { edges: 120 })], 'pic')).toContainEqual(expect.objectContaining({ rule: 'hard-edge', times: [0] }));
	});

	it('says where the longest hard edge of the worst frame stands', () => {
		const edged = [stat(0, { edges: 50, edge: { x: 1, y: 2, length: 50, vertical: true } }), stat(100, { edges: 90, edge: { x: 30, y: 40, length: 60, vertical: false } })];
		const found = pictureFindings(edged, 'pic').find((f) => f.rule === 'hard-edge');
		expect(found?.detail).toContain('longest at 100 ms: horizontal, 60 px from x 30 y 40');
	});

	it('lets a blank frame inside a fade pass, as a picture tube switching off', () => {
		const off = [0.1, 0.1, 0.01, 0, 0.02, 0.1].map((painted, i) => stat(i * 100, { painted }));
		expect(pictureFindings(off, 'pic').filter((f) => f.detail === 'blank frame')).toEqual([]);
	});

	it('finds a frozen frame that differs from the playing one', () => {
		expect(seekFindings([{ t: 0, diff: 0.015 }, { t: 500, diff: 0.04 }], 'pic')).toEqual([expect.objectContaining({ rule: 'seek', times: [500] })]);
		expect(seekFindings([{ t: 0, diff: 0.001 }], 'pic')).toEqual([]);
	});
});
