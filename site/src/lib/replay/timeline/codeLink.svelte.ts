/**
 * The link between a replay and the code panel beside it. The day page makes one and hands it to
 * both. The replay attaches its run (version, steps, how to seek) and reports its step; the code
 * panel lights `lit` and reports clicked lines through `pick`. Line numbers belong to one version,
 * so the link is live only while the code panel shows the traced version.
 */

export interface LinkedRun {
	/** The version the steps were traced from. */
	version: number;
	steps: readonly { line: number }[];
	/** Shows a step; the replay usually pauses its player and seeks. */
	seek: (index: number) => void;
	/** Lines lit beside the step's own, such as the call a step's body belongs to. */
	extra?: (index: number) => number[];
}

/** The first step on each line, for jumping from a clicked line of code. */
export function firstStepByLine(steps: readonly { line: number }[]): Map<number, number> {
	const first = new Map<number, number>();
	steps.forEach((step, i) => {
		if (!first.has(step.line)) first.set(step.line, i);
	});
	return first;
}

export class CodeLink {
	/** The version the code panel shows; set by the page. */
	shown = $state<number | null>(null);
	/** The version the replay's steps belong to, or null while no replay is attached. */
	version = $state<number | null>(null);
	/** Lines a click can jump to. */
	lines = $state.raw<ReadonlySet<number>>(new Set());
	/** True while the code panel plays its unwrap; a replay waits for it before it starts playing. */
	opening = $state(false);
	/** Set by the page: show another version in the code panel. */
	onShow: ((version: number) => void) | null = null;
	#lit = $state.raw<number[]>([]);
	#run: LinkedRun | null = null;
	#first = new Map<number, number>();

	get live() {
		return this.version !== null && this.version === this.shown;
	}

	/** The lines to light, the step's own line first; empty while the link is not live. */
	get lit(): readonly number[] {
		return this.live ? this.#lit : [];
	}

	/** Attaches a replay's run; returns a function that detaches it. */
	attach(run: LinkedRun): () => void {
		this.#run = run;
		this.#first = firstStepByLine(run.steps);
		this.version = run.version;
		this.lines = new Set(this.#first.keys());
		this.#lit = [];
		return () => {
			if (this.#run !== run) return;
			this.#run = null;
			this.#first = new Map();
			this.version = null;
			this.lines = new Set();
			this.#lit = [];
		};
	}

	/** Reports the replay's current step. */
	show(index: number) {
		const step = this.#run?.steps[index];
		if (!step) {
			this.#lit = [];
			return;
		}
		const extra = this.#run!.extra?.(index) ?? [];
		this.#lit = [step.line, ...extra.filter((line) => line !== step.line)];
	}

	/** A click on a line: seeks to its first step. True when the click went somewhere. */
	pick(line: number): boolean {
		const index = this.#first.get(line);
		if (!this.live || index === undefined) return false;
		this.#run!.seek(index);
		return true;
	}

	/** Asks the page to show the traced version, so the link goes live. */
	follow() {
		if (this.version !== null) this.onShow?.(this.version);
	}
}
