/**
 * A loop laid out as beats end to end, so its length and its held moments come from the beats rather
 * than from numbers kept beside them: a panel scene's `PERIOD = idle.length` and `STILL = idle.held`
 * move with the beats when a timing changes. 2026 day 4's scene builds both its loops this way.
 */
export class Beats<B extends object> {
	readonly beats: (B & { start: number; dur: number })[] = [];
	/** The loop so far in ms: where the next beat starts, and the loop's length once it is laid out. */
	length = 0;
	/** The moment that stands for the loop at rest: the middle of the last beat passed to `hold`. */
	held = 0;

	/** Adds a beat of `dur` ms; returns when it starts. */
	push(dur: number, beat: B): number {
		const start = this.length;
		this.beats.push({ ...beat, start, dur });
		this.length += dur;
		return start;
	}

	/** Adds a beat the loop rests in, and makes its middle the held moment (`STILL`, `HOVER_STILL`). */
	hold(dur: number, beat: B): number {
		this.held = this.length + dur / 2;
		return this.push(dur, beat);
	}

	/** The beat under way at `t` (the last one past the end), and the ms into it. */
	beatAt(t: number): { beat: B & { start: number; dur: number }; u: number } {
		const beat = this.beats.find((b) => t < b.start + b.dur) ?? this.beats[this.beats.length - 1];
		return { beat, u: t - beat.start };
	}
}
