/**
 * Judging a captured pass and writing what a reader looks at: every lint finding, the pictures'
 * numbers, contact sheets, a diff strip, a motion chart and the video. Shared by single runs and the
 * kit sweep.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cutVideo, digest, type Pass, type SeekShot } from './capture.ts';
import { chartElements, motionChart, pickDiffs, pickSheets } from './chart.ts';
import type { Darkroom } from './darkroom.ts';
import { layoutFindings, motionFindings, pictureFindings, seekFindings, type Limits, type PictureStat } from './lint.ts';
import { decode, diffPicture, difference, encode, hardEdges, ink, pngWidth } from './pixels.ts';
import { findingLines, motionEnds, stillMoving, timeList, type Finding } from './report.ts';
import { textFrame } from './text.ts';

export const label = (pass: Pass) => `${pass.viewport.width}x${pass.viewport.height}${pass.reduced ? '-reduced' : ''}`;
const pad = (t: number) => String(Math.round(t)).padStart(5, '0');

export interface Judged {
	pass: string;
	mode: 'frozen' | 'real';
	pictures: number;
	probes: number;
	findings: Finding[];
	stats: PictureStat[];
	/** Real passes: the last picture that changed, in ms after the last action. */
	motionEndsAt: number | null;
	animationsEndAt: number | null;
	/** Reduced passes: pictures that still changed, and the most animations seen running in one. */
	stillMovingAt: number[] | null;
	runningAnimations: number | null;
	seek: { t: number; diff: number }[] | null;
}

/** Every finding of a pass. `scope` names the picture in picture findings (the crop or the viewport). */
export function judge(pass: Pass, limits: Limits, scope: string, seekShots: SeekShot[] | null, expectMotion = true): Judged {
	const seek = seekShots?.map(({ t, diff }) => ({ t, diff })) ?? null;
	// Each picture is decoded once, here: the share that changed since the one before is kept for the
	// diff strip, so a long run does not hold every decoded picture or decode them again.
	let before: ReturnType<typeof decode> | null = null;
	const stats: PictureStat[] = pass.shots.map((shot) => {
		const picture = decode(shot.png);
		const area = shot.stage ?? undefined;
		const k = ink(picture, area);
		const changed = before ? difference(before, picture, 24) : undefined;
		before = picture;
		const hard = hardEdges(picture, area);
		const edge = hard.edges.reduce<(typeof hard.edges)[number] | undefined>((a, b) => (!a || b.length > a.length ? b : a), undefined);
		return { t: shot.t, occupied: k.occupied, columns: k.columns, rows: k.rows, painted: k.painted, edges: hard.length, ...(edge ? { edge } : {}), digest: digest(shot.png), changed };
	});
	const stills = stats.map((s) => ({ t: s.t, digest: s.digest }));
	const findings = pass.reduced
		? []
		: [...motionFindings(pass.track, limits), ...layoutFindings(pass.track), ...pictureFindings(stats, scope, expectMotion), ...(seek ? seekFindings(seek, scope) : [])];
	const ends = pass.ends.filter(Number.isFinite);
	return {
		pass: label(pass),
		mode: pass.mode,
		pictures: pass.shots.length,
		probes: pass.track.samples.length,
		findings,
		stats,
		motionEndsAt: pass.mode === 'real' ? motionEnds(stillMoving(stills, -Infinity)) : null,
		animationsEndAt: ends.length ? Math.max(...ends) : null,
		stillMovingAt: pass.reduced ? stillMoving(stills) : null,
		runningAnimations: pass.reduced ? Math.max(0, ...pass.shots.map((s, i) => (s.t > 150 ? pass.running[i] : 0))) : null,
		seek
	};
}

/** The report lines of one judged pass. */
export function passLines(j: Judged, cap = 12): string[] {
	const lines = [`${j.pass} (${j.mode}, ${j.pictures} pictures, ${j.probes} probes)`];
	if (j.motionEndsAt !== null && !j.stillMovingAt) lines.push(`  picture last changed at ${j.motionEndsAt} ms`);
	if (j.animationsEndAt !== null) lines.push(`  animations end by ${Math.round(j.animationsEndAt)} ms`);
	if (j.stillMovingAt) {
		lines.push(j.stillMovingAt.length ? `  STILL MOVES under reduced motion: picture changes at ${timeList(j.stillMovingAt)}` : '  still under reduced motion');
		if (j.runningAnimations) lines.push(`  ${j.runningAnimations} animations still running under reduced motion`);
	}
	if (j.seek?.length) lines.push(`  seek equals play: frozen vs playing differ by ${j.seek.map((s) => `${(s.diff * 100).toFixed(1)}%`).join(', ')}`);
	for (const line of findingLines(j.findings, cap)) lines.push(`  ${line}`);
	if (!j.stillMovingAt && j.findings.length === 0) lines.push('  no findings');
	return lines;
}

/**
 * Writes a pass's pictures and what to look at:
 * `frames/<pass>/`, `sheet-<pass>-<n>.png` (12 a sheet, around findings first), `diff-<pass>.png`,
 * `chart-<pass>.svg` and `.png`, `text/<pass>.txt` and `run-<pass>.webm`.
 */
export async function writePass(out: string, pass: Pass, j: Judged, room: Darkroom, title: string, opts: { watched: boolean; text: boolean; span: number; seek?: SeekShot[] | null }) {
	const name = label(pass);
	await mkdir(join(out, 'frames', name), { recursive: true });
	for (const shot of pass.shots) await writeFile(join(out, 'frames', name, `${pad(shot.t)}.png`), shot.png);
	const byTime = new Map(pass.shots.map((s) => [s.t, s]));
	const written: string[] = [];

	const flagged = new Map<number, string>();
	for (const f of j.findings) for (const t of f.times) if (!flagged.has(t)) flagged.set(t, `${f.rule}`);
	const near = (t: number) => {
		for (const [ft, rule] of flagged) if (Math.abs(ft - t) <= 60) return ` · ${rule}`;
		return '';
	};
	const sheets = pickSheets(pass.shots.map((s) => s.t), j.findings);
	for (const [n, sheet] of sheets.entries()) {
		const frames = sheet.times.map((t) => byTime.get(t)!).map((s) => ({ caption: `${Math.round(s.t)} ms${near(s.t)}`, png: s.png, width: pngWidth(s.png) }));
		const file = `sheet-${name}-${n + 1}.png`;
		await writeFile(join(out, file), await room.sheet(`${title} · ${sheet.title}`, frames));
		written.push(file);
	}

	// The diff strip: changed pixels between neighbouring pictures, in magenta.
	const changes = pass.shots.slice(1).map((s, i) => ({ from: pass.shots[i].t, to: s.t, changed: j.stats[i + 1]?.changed ?? 0 }));
	const diffs = pickDiffs(changes, j.findings);
	if (diffs.length) {
		const frames = diffs.map((c) => {
			const i = pass.shots.findIndex((s) => s.t === c.to);
			const [a, b] = [decode(pass.shots[i - 1].png), decode(pass.shots[i].png)];
			const png = encode(diffPicture(a, b));
			return { caption: `${Math.round(c.from)}→${Math.round(c.to)} ms · ${(c.changed * 100).toFixed(1)}% changed${near(c.to)}`, png, width: b.width };
		});
		await writeFile(join(out, `diff-${name}.png`), await room.sheet(`${title} · changed pixels between neighbouring frames`, frames));
		written.push(`diff-${name}.png`);
	}

	const elements = chartElements(pass.track.samples, j.findings, opts.watched);
	const svg = motionChart(pass.track.samples, elements, j.findings, `${title} · motion per element`);
	await writeFile(join(out, `chart-${name}.svg`), svg);
	await writeFile(join(out, `chart-${name}.png`), await room.svg(svg));
	written.push(`chart-${name}.png`);

	// Seek equals play: each compared moment as playing, frozen, and their difference.
	if (opts.seek?.length) {
		const frames = opts.seek.flatMap((s) => {
			const [a, b] = [decode(s.played), decode(s.frozen)];
			return [
				{ caption: `${Math.round(s.t)} ms playing`, png: s.played, width: a.width },
				{ caption: `frozen at its clock time`, png: s.frozen, width: b.width },
				{ caption: `${(s.diff * 100).toFixed(1)}% differs`, png: encode(diffPicture(a, b)), width: a.width }
			];
		});
		await writeFile(join(out, `seek-${name}.png`), await room.sheet(`${title} · seek equals play: playing, frozen, difference`, frames.slice(0, 12)));
		written.push(`seek-${name}.png`);
	}

	if (opts.text) {
		await mkdir(join(out, 'text'), { recursive: true });
		await writeFile(join(out, 'text', `${name}.txt`), pass.shots.map((s) => textFrame(s.t, s.text, s.colours)).join('\n'));
		written.push(`text/${name}.txt`);
	}
	if (pass.video) {
		const file = cutVideo(pass, join(out, `run-${name}.webm`), opts.span);
		if (file) written.push(`run-${name}.webm`);
	}
	return written;
}
