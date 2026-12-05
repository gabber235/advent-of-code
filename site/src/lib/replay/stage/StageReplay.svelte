<script lang="ts">
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';
	import Controls from '../timeline/Controls.svelte';
	import InputSwitch from '../timeline/InputSwitch.svelte';
	import { Player } from '../timeline/player.svelte';
	import { shortcuts } from '#lib/keys.svelte.js';
	import { stageMove, stageSchedule, type StagePace } from './pace';
	import { paceProblems } from '../timeline/schedule';
	import { keyframes } from '../timeline/keyframes';
	import { isMine, partsOf, selectRun, traces, type InputName, type Trace } from '../timeline/trace';
	import type { CodeLink } from '../timeline/codeLink.svelte';
	import { Transit } from '../space/transit.svelte';
	import PhaseBar from './PhaseBar.svelte';
	import Stage from './Stage.svelte';
	import Watch, { type WatchEntry } from './Watch.svelte';
	import { advance, EMPTY, forVersion, phaseStarts, watchOf, type Scripts, type StageStep } from './stage';
	import type { Renderers } from './view';

	/**
	 * A whole replay from a staging script: it loads the day's trace, joins every traced part of one
	 * version into one run of chapters, and shows the stage, the chapter line, the watch and the
	 * transport. Each step lights its line of code; a click on a line or a chapter seeks. A chapter's
	 * first step holds longer, so its entrances and exits play out.
	 */
	let {
		link,
		year,
		day,
		script: scripts,
		renderers,
		value,
		pace = {}
	}: {
		link: CodeLink;
		year: number;
		day: number;
		/** The staging script, or one per version (`{ 1: v1, 2: v2 }`) when the versions build different things. */
		script: Scripts;
		renderers: Renderers;
		/** Draws a watched value its own way (see `Watch`). */
		value?: Snippet<[WatchEntry]>;
		/** The day's pace hints, or a function of the run that gives them (see `stageSchedule`). */
		pace?: StagePace;
	} = $props();

	const inputs = untrack(() => traces.inputs(year, day));
	let input = $state<InputName>(inputs[0]);
	let trace = $state.raw<Trace<Record<string, unknown>> | null>(null);
	$effect(() => {
		const wanted = input;
		let live = true;
		traces.load<Record<string, unknown>>(year, day, wanted).then((t) => live && (trace = t));
		return () => (live = false);
	});

	/** Every traced part of the version the code panel shows (or the newest traced one). */
	const runs = $derived.by(() => {
		if (!trace) return [];
		const first = selectRun(trace, { part: partsOf(trace)[0], version: link.shown });
		return first ? trace.runs.filter((r) => r.version === first.version).sort((a, b) => a.part - b.part) : [];
	});
	const version = $derived(runs[0]?.version ?? null);
	/** The script of the version played: the chapter line, the cues and the watch follow it. */
	const script = $derived(forVersion(scripts, version));
	const steps: StageStep[] = $derived(runs.flatMap((r) => r.steps.map((s) => ({ part: r.part, line: s.line, data: s.data }))));
	const mine = $derived(trace ? isMine(trace) : false);

	const frames = $derived(keyframes(steps, EMPTY, (at, step, i) => advance(script, at, step, i), { every: 32 }));
	const starts = $derived(phaseStarts(script, steps));
	const marks = $derived(starts.filter((s): s is number => s !== null));
	const plan = $derived(stageSchedule(script, steps, pace));
	// The same rules `extras/pace.test.ts` checks for every input, said on the run playing while a day is made.
	$effect(() => {
		if (!import.meta.env.DEV || !steps.length) return;
		for (const p of paceProblems(plan)) if (p.level === 'fail') console.warn(`replay ${year}/${day} (${input}): ${p.message}`);
	});

	const player = new Player();
	// The replay's keys work from anywhere on the page while it shows, not only while it has focus.
	const key = (event: KeyboardEvent) => player.key(event);
	shortcuts(() => [
		{ keys: [' '], label: 'play or pause', group: 'replay', run: key },
		{ keys: ['ArrowLeft', 'ArrowRight'], label: 'step back or on (shift: ten)', group: 'replay', run: key },
		{ keys: ['Home', 'End'], label: 'first or last step', group: 'replay', run: key }
	]);
	let ready = $state(false);
	/** How long the replay waits after the code's unwrap ends before it plays, so the eye can move over. */
	const AFTER_UNWRAP_MS = 500;
	/** Whether the replay waited for an unwrap, so its first play comes a moment after it. */
	let waited = false;
	$effect(() => {
		const s = plan;
		untrack(() => {
			player.load(s);
			ready = s.durations.length > 0;
		});
		// While the code still unwraps, the replay waits; it plays once the code is open, a moment later.
		if (link.opening) {
			waited = true;
			return;
		}
		const delay = waited ? AFTER_UNWRAP_MS : 0;
		waited = false;
		const timer = setTimeout(() => player.autoplay(), delay);
		return () => clearTimeout(timer);
	});

	$effect(() => {
		if (version === null) return;
		return link.attach({
			version,
			steps,
			seek: (i) => {
				player.pause();
				player.seek(i);
			}
		});
	});
	$effect(() => {
		void steps;
		link.show(player.index);
	});

	const index = $derived(ready ? player.index : -1);
	const now = $derived(frames.at(index));
	const prev = $derived(frames.at(index - 1));

	/**
	 * The move into the step shown. It plays only when the reader moved one step forward (or the run
	 * just opened); after a jump or a step back the stage shows its still state at once.
	 */
	// Never longer than the step, so a short step (or a fast speed) never cuts a move off mid way.
	const move = new Transit(
		() => ({ index, steps }),
		() => stageMove(plan.moves[index] ?? 0, player.speed)
	);
	const t = $derived.by(() => {
		const { from, to } = move;
		// The move's clock restarts in an effect, after the frame that first shows the new step: that
		// frame is the start of the move (when it plays), not the end of the last one.
		if (to.index !== index || to.steps !== steps) return index === to.index + 1 && steps === to.steps ? 0 : 1;
		const fresh = to.index === from.index + 1 && (to.steps === from.steps || from.index === -1);
		return fresh ? move.t : 1;
	});

	/** For a fold (the last step of a run of cut rounds), the last step shown before the cut; else -1. */
	const foldFrom = $derived.by(() => {
		if (!plan.fold[index]) return -1;
		let i = index;
		while (i > 0 && plan.cut[i - 1]) i--;
		return i - 1;
	});
	/**
	 * How far the crossfade over a fold has come, eased, 0 to 1; null when the step shown is no fold
	 * reached by playing on from the step before the cut. A cut is never a snap: the stage before the
	 * cut fades out while the stage after it fades in, over the fold's time.
	 */
	const fade = $derived.by(() => {
		if (foldFrom < 0) return null;
		const { from, to } = move;
		if (to.index !== index || to.steps !== steps) return to.index === foldFrom && steps === to.steps ? 0 : null;
		if (from.index !== foldFrom || from.steps !== steps) return null;
		const k = move.t;
		return k * k * (3 - 2 * k);
	});
	const fading = $derived(fade !== null && fade < 1);
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="replay" tabindex="0" role="group" aria-label="Replay" {@attach player.keys}>
	<header>
		<!-- A switch to another version is a new run: its chapters and watch replace the old ones at once, never sliding over them. -->
		{#key version}<PhaseBar phases={script.phases} {starts} current={now.phase} onseek={(i) => (player.pause(), player.seek(i))} />{/key}
		<span class="grow"></span>
		{#if version !== null && link.shown !== null && !link.live}
			<button class="follow" onclick={() => link.follow()}>traced in v{version} ›</button>
		{/if}
		<InputSwitch {inputs} bind:value={input} />
	</header>
	<div class="floor">
		{#if fading}
			{@const before = frames.at(foldFrom)}
			<div class="layer" style:opacity={1 - fade!}><Stage {script} now={before} prev={before} t={1} ms={0} {mine} {steps} {renderers} /></div>
		{/if}
		<div class="layer" style:opacity={fading ? fade : null}>
			<Stage {script} {now} {prev} {t} ms={stageMove(plan.moves[index] ?? 0, player.speed)} {mine} {steps} {renderers} />
		</div>
		{#if fading}
			<span class="skip" style:opacity={Math.min(1, 4 * Math.min(fade!, 1 - fade!))}>skipping {plan.fold[index]} {plan.fold[index] === 1 ? 'round' : 'rounds'}</span>
		{/if}
	</div>
	<footer>
		{#key version}<Watch entries={watchOf(script, now)} {value} {mine} />{/key}
		<Controls {player} {marks} />
	</footer>
</div>

<style>
	.replay {
		display: grid;
		/* The stage takes what the chapter line, the watch and the transport leave, so all of it fits the
		   panel on a phone (pinned at about 400 px) without scrolling. */
		grid-template-rows: auto minmax(120px, 1fr) auto;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
		height: 100%;
		padding: 10px 12px 12px;
		box-sizing: border-box;
		outline: none;
	}
	.replay:focus-visible {
		outline: 1px dashed var(--cool-b);
		outline-offset: -2px;
	}
	/* The chapter line has a row of its own, so its width changing never rewraps the row (and the stage) below. */
	header > :global(.phases) {
		min-width: 0;
		flex: 1 1 100%;
	}
	header {
		min-width: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 10px;
	}
	.grow {
		flex: 1;
	}
	.floor {
		position: relative;
		min-height: 0;
		border: 1px solid var(--line);
		background:
			repeating-linear-gradient(0deg, rgba(125, 255, 168, 0.025) 0 1px, transparent 1px 3px),
			radial-gradient(ellipse at 50% 40%, rgba(79, 227, 208, 0.06), transparent 70%);
	}
	/* The stage before a fold and the stage after it lie on top of each other while they crossfade. */
	.layer {
		position: absolute;
		inset: 0;
	}
	/*
	 * A caption centred along the floor's foot, on its own dark plate, like a tape deck's fast forward
	 * notice: every actor has a title row along the floor's top edge, so a tag in a corner lands on one
	 * of them, and the middle of the floor holds the actors' own marks.
	 */
	.skip {
		position: absolute;
		left: 50%;
		bottom: 8px;
		transform: translateX(-50%);
		padding: 1px 10px 2px;
		border: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg) 88%, transparent);
		font-family: var(--pixel);
		font-size: 18px;
		line-height: 1.1;
		color: var(--warm-a);
		white-space: nowrap;
		pointer-events: none;
	}
	footer {
		display: grid;
		gap: 8px;
	}
	@media (max-width: 560px) {
		.replay {
			gap: 6px;
			padding: 6px 8px 8px;
		}
	}
	.follow {
		all: unset;
		cursor: pointer;
		font-family: var(--pixel);
		font-size: 17px;
		color: var(--warm-a);
	}
</style>
