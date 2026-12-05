/**
 * What the frames tool reads from the pictures themselves, as pure functions over RGBA images: how
 * much of a box is painted, whether a glow ends in a hard straight edge, which pixels changed between
 * two frames, and how far apart two pictures are.
 */
import { PNG } from 'pngjs';

export interface Picture {
	width: number;
	height: number;
	/** RGBA, row by row. */
	data: Uint8Array;
}

export interface Rect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export const decode = (png: Buffer): Picture => {
	const image = PNG.sync.read(png);
	return { width: image.width, height: image.height, data: new Uint8Array(image.data.buffer, image.data.byteOffset, image.data.length) };
};

/** A PNG's size from its header, without decoding it. */
export const pngSize = (png: Buffer) => ({ width: png.readUInt32BE(16), height: png.readUInt32BE(20) });
export const pngWidth = (png: Buffer) => pngSize(png).width;

export const encode = (picture: Picture): Buffer => {
	const image = new PNG({ width: picture.width, height: picture.height });
	image.data = Buffer.from(picture.data);
	return PNG.sync.write(image);
};

/** Relative luminance (0 to 1) of an sRGB colour. */
export function luminance(r: number, g: number, b: number): number {
	const lin = (c: number) => {
		const s = c / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** The picture's background: the most common colour, rounded to steps of 8 so dither and scanlines merge. */
export function background(picture: Picture, area: Rect = whole(picture)): [number, number, number] {
	const count = new Map<number, number>();
	const { data, width } = picture;
	for (let y = area.y; y < area.y + area.height; y += 2)
		for (let x = area.x; x < area.x + area.width; x += 2) {
			const i = (y * width + x) * 4;
			const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3);
			count.set(key, (count.get(key) ?? 0) + 1);
		}
	let best = 0;
	let most = -1;
	for (const [key, n] of count) if (n > most) [best, most] = [key, n];
	return [((best >> 10) & 31) * 8 + 4, ((best >> 5) & 31) * 8 + 4, (best & 31) * 8 + 4];
}

export const whole = (picture: Picture): Rect => ({ x: 0, y: 0, width: picture.width, height: picture.height });

/** A pixel differs from the background when a channel is this far off (scanlines and noise stay under it). */
const INK = 28;

/** The rect clamped inside the picture, in whole pixels. */
export function clampRect(r: Rect, picture: Picture): Rect {
	const x = Math.max(0, Math.floor(r.x));
	const y = Math.max(0, Math.floor(r.y));
	return { x, y, width: Math.max(0, Math.min(picture.width, Math.ceil(r.x + r.width)) - x), height: Math.max(0, Math.min(picture.height, Math.ceil(r.y + r.height)) - y) };
}

export interface Ink {
	/** Share of the area's pixels that differ from its background. */
	painted: number;
	/** Share of a 12 by 8 grid over the area with some paint in the cell. */
	occupied: number;
	/** The painted pixels' bounding box as a share of the area, 0 when nothing is painted. */
	spread: number;
	/** Their bounding box, in the picture's pixels. */
	bounds: Rect | null;
	/** Share of the grid's columns, and of its rows, with a painted cell. */
	columns: number;
	rows: number;
}

const COLS = 12;
const ROWS = 8;

/** How much of `area` (default the whole picture) is painted. */
export function ink(picture: Picture, area: Rect = whole(picture)): Ink {
	const a = clampRect(area, picture);
	if (a.width === 0 || a.height === 0) return { painted: 0, occupied: 0, spread: 0, bounds: null, columns: 0, rows: 0 };
	const [br, bg, bb] = background(picture, a);
	const cells = new Uint32Array(COLS * ROWS);
	let painted = 0;
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	const { data, width } = picture;
	for (let y = a.y; y < a.y + a.height; y++)
		for (let x = a.x; x < a.x + a.width; x++) {
			const i = (y * width + x) * 4;
			if (Math.abs(data[i] - br) <= INK && Math.abs(data[i + 1] - bg) <= INK && Math.abs(data[i + 2] - bb) <= INK) continue;
			painted++;
			const cx = Math.min(COLS - 1, Math.floor(((x - a.x) / a.width) * COLS));
			const cy = Math.min(ROWS - 1, Math.floor(((y - a.y) / a.height) * ROWS));
			cells[cy * COLS + cx]++;
			if (x < x0) x0 = x;
			if (y < y0) y0 = y;
			if (x > x1) x1 = x;
			if (y > y1) y1 = y;
		}
	const area_ = a.width * a.height;
	// A cell counts when 2% of it is painted, so a speck (a drifting flake, noise) does not fill it.
	const enough = Math.max(4, (area_ / (COLS * ROWS)) * 0.02);
	const on = (c: number, r: number) => cells[r * COLS + c] >= enough;
	let occupied = 0;
	const cols = new Set<number>();
	const rows = new Set<number>();
	for (let r = 0; r < ROWS; r++)
		for (let c = 0; c < COLS; c++)
			if (on(c, r)) {
				occupied++;
				cols.add(c);
				rows.add(r);
			}
	const bounds = painted ? { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 } : null;
	return { painted: painted / area_, occupied: occupied / cells.length, spread: bounds ? (bounds.width * bounds.height) / area_ : 0, bounds, columns: cols.size / COLS, rows: rows.size / ROWS };
}

/** Share of pixels where some channel differs by more than `tolerance`. Pictures of other sizes differ fully. */
export function difference(a: Picture, b: Picture, tolerance = 40): number {
	if (a.width !== b.width || a.height !== b.height) return 1;
	let changed = 0;
	const n = a.width * a.height;
	for (let p = 0; p < n; p++) {
		const i = p * 4;
		if (Math.abs(a.data[i] - b.data[i]) > tolerance || Math.abs(a.data[i + 1] - b.data[i + 1]) > tolerance || Math.abs(a.data[i + 2] - b.data[i + 2]) > tolerance) changed++;
	}
	return changed / n;
}

/**
 * The smallest `difference` of `b` moved by up to `reach` px either way against `a`, and that move:
 * two pictures of the same moment whose layout sits a few px apart (a neighbour above grew) are the
 * same picture. Pictures of other sizes compare on their common top left part.
 */
export function shiftedDifference(a: Picture, b: Picture, reach = 4, tolerance = 40): { diff: number; dx: number; dy: number } {
	const width = Math.min(a.width, b.width) - 2 * reach;
	const height = Math.min(a.height, b.height) - 2 * reach;
	if (width <= 0 || height <= 0) return { diff: 1, dx: 0, dy: 0 };
	let best = { diff: 1, dx: 0, dy: 0 };
	for (let dy = -reach; dy <= reach; dy++)
		for (let dx = -reach; dx <= reach; dx++) {
			let changed = 0;
			for (let y = reach; y < reach + height; y++)
				for (let x = reach; x < reach + width; x++) {
					const i = (y * a.width + x) * 4;
					const j = ((y + dy) * b.width + x + dx) * 4;
					if (Math.abs(a.data[i] - b.data[j]) > tolerance || Math.abs(a.data[i + 1] - b.data[j + 1]) > tolerance || Math.abs(a.data[i + 2] - b.data[j + 2]) > tolerance) changed++;
				}
			const diff = changed / (width * height);
			if (diff < best.diff) best = { diff, dx, dy };
		}
	return best;
}

/** The part of a picture inside `r` (clamped to it). */
export function cropPicture(picture: Picture, r: Rect): Picture {
	const a = clampRect(r, picture);
	const data = new Uint8Array(a.width * a.height * 4);
	for (let y = 0; y < a.height; y++) data.set(picture.data.subarray(((a.y + y) * picture.width + a.x) * 4, ((a.y + y) * picture.width + a.x + a.width) * 4), y * a.width * 4);
	return { width: a.width, height: a.height, data };
}

/**
 * Two pictures cut to their stage boxes, centred on each other at the size they share: a stage that a
 * neighbour of another height stretched or moved shows the same content in the middle.
 */
export function onStages(a: Picture, as: Rect | null, b: Picture, bs: Rect | null): [Picture, Picture] {
	if (!as || !bs) return [a, b];
	const width = Math.floor(Math.min(as.width, bs.width));
	const height = Math.floor(Math.min(as.height, bs.height));
	const centred = (s: Rect): Rect => ({ x: s.x + (s.width - width) / 2, y: s.y + (s.height - height) / 2, width, height });
	return [cropPicture(a, centred(as)), cropPicture(b, centred(bs))];
}

/**
 * `b` dimmed to a third and grey, with every pixel that changed from `a` painted magenta, so a jump
 * or a jerk shows as a bright patch on a diff strip.
 */
export function diffPicture(a: Picture, b: Picture, tolerance = 24): Picture {
	const width = Math.min(a.width, b.width);
	const height = Math.min(a.height, b.height);
	const out = new Uint8Array(width * height * 4);
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++) {
			const i = (y * a.width + x) * 4;
			const j = (y * b.width + x) * 4;
			const o = (y * width + x) * 4;
			const changed = Math.abs(a.data[i] - b.data[j]) > tolerance || Math.abs(a.data[i + 1] - b.data[j + 1]) > tolerance || Math.abs(a.data[i + 2] - b.data[j + 2]) > tolerance;
			if (changed) {
				out[o] = 255;
				out[o + 1] = 40;
				out[o + 2] = 220;
			} else {
				const grey = Math.round((b.data[j] + b.data[j + 1] + b.data[j + 2]) / 9);
				out[o] = out[o + 1] = out[o + 2] = grey;
			}
			out[o + 3] = 255;
		}
	return { width, height, data: out };
}

export interface HardEdge {
	/** Straight edges found, each at least `MIN_RUN` px long. */
	edges: { x: number; y: number; length: number; vertical: boolean }[];
	/** Their summed length in px. */
	length: number;
}

/** A straight hard edge counts from this many px. */
const MIN_RUN = 10;
/** The scanline period: one dark row in three (Crt.svelte, PixelCanvas.svelte). */
const STRIDE = 3;

/**
 * Glows and halos that stop at a straight hard edge instead of fading out. A hard step is a pixel
 * where the brightness jumps from a flat dim side to a glow side that keeps getting brighter until it
 * reaches a bright mark (the glow's core). A straight run of at least `MIN_RUN` such steps is an edge:
 * a glow cut off by a box. A 1 px border line, a flat filled box and the edge of a bright glyph are
 * not, since the first has no depth, the second no rise toward a core and the third no glow level;
 * neither is a box of another colour beside a bright mark (a wall under a glowing line), since a glow
 * has its core's colour, nor a box of light over the near part of a glow (a ghost copy beside its
 * block), since a glow shines as far on the core's other side.
 *
 * Brightness is compared `STRIDE` px apart, the period of the screens' scanlines (one dark row in
 * three), so a smooth glow seen through scanlines is not a row of small hard steps: across one period
 * a fading glow changes about as much as across the next, a cut glow much more.
 */
export function hardEdges(picture: Picture, area: Rect = whole(picture)): HardEdge {
	const a = clampRect(area, picture);
	const { data, width } = picture;
	const [br, bg, bb] = background(picture, a);
	const lb = luminance(br, bg, bb);
	const lum = new Float32Array(a.width * a.height);
	let top = lb;
	for (let y = 0; y < a.height; y++)
		for (let x = 0; x < a.width; x++) {
			const i = ((y + a.y) * width + x + a.x) * 4;
			const l = luminance(data[i], data[i + 1], data[i + 2]);
			lum[y * a.width + x] = l;
			if (l > top) top = l;
		}
	const edges: HardEdge['edges'] = [];
	// Too little contrast in the whole picture to tell glow from mark.
	if (top - lb < 0.15) return { edges, length: 0 };
	const L = (x: number, y: number) => (x < 0 || y < 0 || x >= a.width || y >= a.height ? lb : lum[y * a.width + x]);
	const REACH = 40;
	const S = STRIDE;

	// A glow is a dimmer copy of its core's colour; a flat box of another colour beside a bright mark (a
	// ghost copy, a wall under a glowing line) is not one.
	const sameHue = (x0: number, y0: number, x1: number, y1: number) => {
		const off = (x: number, y: number) => {
			const i = ((y + a.y) * width + x + a.x) * 4;
			return [data[i] - br, data[i + 1] - bg, data[i + 2] - bb];
		};
		const [p, q] = [off(x0, y0), off(x1, y1)];
		const dot = p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
		return dot > 0 && dot / (Math.hypot(...p) * Math.hypot(...q)) >= 0.95;
	};

	/** Is there a hard step at (x, y), dim behind it and a glow rising ahead in direction (dx, dy)? */
	const step = (x: number, y: number, dx: number, dy: number) => {
		const at = (k: number) => L(x + k * dx, y + k * dy);
		const here = at(0);
		const behind = at(-S);
		const jump = here - behind;
		if (jump < 0.02 || here - lb > 0.45 * (top - lb)) return false;
		// The step itself is one pixel wide, here: not spread over the period.
		if (here - at(-1) < 0.5 * jump) return false;
		// Flat behind, and not a smooth climb that goes on as steeply ahead.
		const before = Math.abs(behind - at(-2 * S));
		const after = at(S) - here;
		if (jump < 3 * Math.max(before, 0.002) || jump < 1.2 * after) return false;
		// Ahead: brighter and brighter, period by period, until a bright core.
		let rises = 0;
		let previous = here;
		for (let k = 1; k < REACH; k++) {
			const l = at(k);
			if (l < here - 0.25 * jump) return false;
			// The core: well lit, and several times brighter than the glow where it is cut.
			if (l - lb >= Math.max(0.15, 3 * (here - lb))) {
				if (k < 4 || rises < 0.6 * Math.floor((k - 1) / S) || !sameHue(x, y, x + k * dx, y + k * dy)) return false;
				// Past the core, as far again (up to the pixel before, where a glow cut on both sides ends):
				// a glow still shines there. A box of light over a glow (a ghost copy) is dim there, the
				// glow having faded at that distance.
				let end = k;
				while (end < k + REACH && at(end) - lb >= 0.5 * (l - lb)) end++;
				return [-2, -1, 0].some((o) => at(end + k + o) - lb >= 0.5 * (here - lb));
			}
			if (k % S === 0) {
				if (l > previous + 0.004) rises++;
				previous = l;
			}
		}
		return false;
	};

	for (const vertical of [true, false]) {
		for (const sign of [1, -1]) {
			const dx = vertical ? sign : 0;
			const dy = vertical ? 0 : sign;
			const outer = vertical ? a.width : a.height;
			const inner = vertical ? a.height : a.width;
			for (let o = 0; o < outer; o++) {
				let run = 0;
				for (let i = 0; i <= inner; i++) {
					const on = i < inner && (vertical ? step(o, i, dx, dy) : step(i, o, dx, dy));
					if (on) run++;
					else {
						if (run >= MIN_RUN) edges.push(vertical ? { x: o + a.x, y: i - run + a.y, length: run, vertical } : { x: i - run + a.x, y: o + a.y, length: run, vertical });
						run = 0;
					}
				}
			}
		}
	}
	return { edges, length: edges.reduce((sum, e) => sum + e.length, 0) };
}
