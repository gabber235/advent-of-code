<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import Terminal, { directory, prompt } from './Terminal.svelte';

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

{#if shown}
	{#key turn}
		<Terminal
			tab={shown.from}
			{leaving}
			ondismiss={dismiss}
			style="--up: {UP_MS}ms; --type: {TYPE_MS}ms; --line: {LINE_MS}ms; --down: {DOWN_MS}ms; --chars: {shown.command.length}"
		>
			<p>{@render prompt(shown.from)} <span class="command">{shown.command}</span></p>
			{#each shown.lines as line, i (i)}
				<p class="line" style:--n={i}><span class="status">[ <span class="ok">ok</span> ]</span> <span class="said">{line}</span></p>
			{/each}
			<p class="line" style:--n={shown.lines.length}>{@render prompt(shown.to)} <span class="cursor"></span></p>
		</Terminal>
	{/key}
{/if}

<style>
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
</style>
