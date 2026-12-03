<script lang="ts">
	import { onNavigate } from '$app/navigation';

	/**
	 * The page transition, as a joke: a terminal slides up over the bottom of the screen, the way an
	 * editor's terminal does. It types the command for where you are going, prints a little festive
	 * nonsense in boot log style, and its prompt lands in the new directory. It stays a few seconds
	 * over the new page so it can be read; a click or Escape sends it away sooner. Behind it the old
	 * page powers down and the new one powers on, block by block (`data-page` on the root element
	 * drives that, see aurora.css). Off under reduced motion.
	 */
	type Session = { from: string; to: string; command: string; lines: string[] };
	let shown: Session | null = $state(null);
	let leaving = $state(false);
	/** Bumped per navigation so the typing restarts and stale timers stand down. */
	let turn = $state(0);
	/** Resolves the current hold early when the reader dismisses the terminal. */
	let dismissHold: (() => void) | null = null;

	const UP_MS = 380;
	const TYPE_MS = 420;
	const LINE_MS = 170;
	const HOLD_MS = 3600;
	const DOWN_MS = 420;

	const NONSENSE = [
		'untangling the fairy lights',
		'checking the naughty list twice',
		'feeding the reindeer',
		'warming the JIT with hot cocoa',
		'bribing the elves with cookies',
		'polishing the baubles',
		'defrosting the CPU',
		'counting stars, carefully',
		'wrapping the stack frames',
		'shovelling snow off the heap',
		'tuning the sleigh bells',
		'asking Santa for more cores'
	];

	function pick(count: number): string[] {
		const pool = [...NONSENSE];
		return Array.from({ length: count }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
	}

	/** Where a path lives in the joke file system: `/2026/1` is `~/2026/day01`. */
	function directory(path: string): string {
		const [year, day] = path.split('/').filter(Boolean);
		if (day) return `~/${year}/day${day.padStart(2, '0')}`;
		return year ? `~/${year}` : '~';
	}

	function describe(from: string, to: string): Session {
		const [year, day] = to.split('/').filter(Boolean);
		const here = directory(from);
		const there = directory(to);
		if (day) return { from: here, to: there, command: `cd ${there}`, lines: [...pick(2), `opening door ${day.padStart(2, '0')}`] };
		if (year) return { from: here, to: there, command: `cal ${year}`, lines: [...pick(2), `hanging up the ${year} calendar`] };
		return { from: here, to: there, command: 'cd ~', lines: [...pick(1), 'going home'] };
	}

	const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

	/** How long the new page takes to power on, its last block included. */
	const ENTER_MS = 1100;

	function setPage(phase: 'leaving' | 'entering' | null) {
		if (phase) document.documentElement.dataset.page = phase;
		else delete document.documentElement.dataset.page;
	}

	function dismiss() {
		dismissHold?.();
	}

	onNavigate((navigation) => {
		const to = navigation.to?.url;
		if (!to || to.pathname === navigation.from?.url.pathname) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const mine = ++turn;
		shown = describe(navigation.from?.url.pathname ?? '/', to.pathname);
		leaving = false;
		setPage('leaving');
		const busy = UP_MS + TYPE_MS + shown.lines.length * LINE_MS + 200;
		return new Promise<void>((resolve) => {
			wait(busy).then(() => {
				resolve();
				navigation.complete.catch(() => mine === turn && setPage(null));
				navigation.complete.then(async () => {
					if (mine === turn) setPage('entering');
					wait(ENTER_MS).then(() => mine === turn && setPage(null));
					// Stay up over the new page so the lines can be read, unless sent away sooner.
					await Promise.race([wait(HOLD_MS), new Promise<void>((done) => (dismissHold = done))]);
					dismissHold = null;
					if (mine !== turn) return;
					leaving = true;
					await wait(DOWN_MS);
					if (mine === turn) shown = null;
				});
			});
		});
	});
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && shown && dismiss()} />

{#snippet prompt(dir: string)}
	<span class="user">gabber235@aoc</span><span class="dim">:</span><span class="dir">{dir}</span><span class="dim">$</span>
{/snippet}

{#if shown}
	{#key turn}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions: Escape closes it too -->
		<section
			class="terminal"
			class:leaving
			aria-hidden="true"
			onclick={dismiss}
			style:--up="{UP_MS}ms"
			style:--type="{TYPE_MS}ms"
			style:--line="{LINE_MS}ms"
			style:--down="{DOWN_MS}ms"
			style:--chars={shown.command.length}
		>
			<header class="bar">
				<span class="tab"><span class="caret">&gt;_</span> zsh <span class="dim">· {shown.from}</span></span>
				<span class="plus dim">+</span>
				<span class="grow"></span>
				<span class="hint dim">click or esc to close</span>
				<span class="close">×</span>
			</header>
			<div class="body">
				<p>{@render prompt(shown.from)} <span class="command">{shown.command}</span></p>
				{#each shown.lines as line, i (i)}
					<p class="line" style:--n={i}><span class="status">[ <span class="ok">ok</span> ]</span> <span class="said">{line}</span></p>
				{/each}
				<p class="line" style:--n={shown.lines.length}>{@render prompt(shown.to)} <span class="cursor"></span></p>
			</div>
		</section>
	{/key}
{/if}

<style>
	.terminal {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 50;
		cursor: pointer;
		/* A solid panel, lighter than the page so it reads as something laid over it. */
		background: linear-gradient(#0b2c22, #072018);
		border-top: 1px solid var(--cool-mid);
		box-shadow:
			0 -1px 12px rgba(79, 227, 208, 0.35),
			0 -12px 32px rgba(0, 0, 0, 0.35);
		font-size: 1.15rem;
		animation: up var(--up) var(--ease-out) both;
	}
	.leaving {
		animation: down var(--down) cubic-bezier(0.55, 0, 0.75, 0.2) both;
	}
	/* Scanlines, like the rest of the screen. */
	.terminal::after {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.18) 0 1px, transparent 1px 3px);
		pointer-events: none;
	}
	/* Both line up with the page's content column; the body's background runs the full width. */
	.bar,
	.body {
		padding-left: max(16px, calc((100vw - 1248px) / 2));
		padding-right: max(16px, calc((100vw - 1248px) / 2));
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 0.85rem;
	}
	.tab {
		padding: 5px 12px;
		background: #072018;
		box-shadow:
			inset 0 1px 0 var(--cool-a),
			inset 1px 0 0 var(--line),
			inset -1px 0 0 var(--line);
	}
	.caret {
		color: var(--cool-a);
	}
	.grow {
		flex: 1;
	}
	.close {
		font-size: 1.1rem;
		line-height: 1;
		color: var(--dim);
		transition: color 0.2s var(--ease-out);
	}
	.terminal:hover .close {
		color: var(--text);
	}
	.body {
		padding-top: 14px;
		padding-bottom: 16px;
		background: #072018;
		border-top: 1px solid var(--line);
	}
	p {
		margin: 0;
		line-height: 1.45;
	}
	.user {
		color: var(--cool-a);
	}
	.dir {
		color: var(--cool-b);
	}
	.dim {
		color: var(--dim);
		text-shadow: none;
	}
	.command {
		display: inline-block;
		overflow: hidden;
		white-space: nowrap;
		vertical-align: bottom;
		width: calc(var(--chars) * 1ch);
		color: #e8fff4;
		animation: type var(--type) steps(var(--chars)) calc(var(--up) * 0.7) both;
	}
	.line {
		animation: show 0.01s linear calc(var(--up) * 0.7 + var(--type) + 60ms + var(--n) * var(--line)) both;
	}
	.status {
		color: var(--dim);
		text-shadow: none;
	}
	.ok {
		color: var(--cool-a);
		text-shadow: 0 0 6px var(--glow);
	}
	.said {
		color: #b9ffd6;
	}
	/* A block cursor, blinking like a real one. */
	.cursor {
		display: inline-block;
		width: 0.6em;
		height: 1em;
		vertical-align: -0.12em;
		background: var(--cool-a);
		box-shadow: 0 0 6px var(--glow);
		animation: blink 1s steps(1) infinite;
	}
	@keyframes up {
		from {
			transform: translateY(100%);
		}
	}
	@keyframes down {
		to {
			transform: translateY(100%);
		}
	}
	@keyframes type {
		from {
			width: 0;
		}
	}
	@keyframes show {
		from {
			visibility: hidden;
		}
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
</style>
