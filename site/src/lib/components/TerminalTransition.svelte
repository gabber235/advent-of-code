<script lang="ts">
	import { onNavigate } from '$app/navigation';

	/**
	 * The page transition, as a joke: a terminal types the command for where you are going, answers,
	 * and wipes away to the new page. About half a second; off under reduced motion.
	 */
	let shown: { command: string; answer: string } | null = $state(null);
	let leaving = $state(false);
	/** Bumped per navigation so the typing restarts. */
	let turn = $state(0);

	const TYPE_MS = 420;
	const WIPE_MS = 380;

	function describe(path: string): { command: string; answer: string } {
		const [year, day] = path.split('/').filter(Boolean);
		if (day) return { command: `cd ${year}/day${day.padStart(2, '0')}`, answer: `opening door ${day.padStart(2, '0')} ... ok` };
		if (year) return { command: `cal ${year}`, answer: `${year} ... ok` };
		return { command: 'cd ~', answer: 'home ... ok' };
	}

	onNavigate((navigation) => {
		const to = navigation.to?.url;
		if (!to || to.pathname === navigation.from?.url.pathname) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		shown = describe(to.pathname);
		leaving = false;
		turn++;
		const mine = turn;
		return new Promise<void>((resolve) => {
			setTimeout(() => {
				resolve();
				navigation.complete.then(() => {
					if (mine !== turn) return;
					leaving = true;
					setTimeout(() => mine === turn && (shown = null), WIPE_MS);
				});
			}, TYPE_MS);
		});
	});
</script>

{#if shown}
	{#key turn}
		<div class="terminal" class:leaving aria-hidden="true" style:--type="{TYPE_MS}ms" style:--wipe="{WIPE_MS}ms" style:--chars={shown.command.length}>
			<p><span class="prompt">gabber235@aoc:~$</span> <span class="command">{shown.command}</span><span class="cursor">_</span></p>
			<p class="answer">{shown.answer.replace(/ok$/, '')}<span class="ok">ok</span></p>
		</div>
	{/key}
{/if}

<style>
	.terminal {
		position: fixed;
		inset: 0;
		z-index: 50;
		padding: 32px max(16px, calc((100vw - 1248px) / 2));
		background: #020806;
		font-size: 1.4rem;
		animation: in 0.12s linear both;
	}
	.terminal::after {
		content: '';
		position: absolute;
		inset: 0;
		background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.25) 0 1px, transparent 1px 3px);
		pointer-events: none;
	}
	p {
		margin: 0 0 4px;
	}
	.prompt {
		color: var(--dim);
		text-shadow: none;
	}
	.command {
		display: inline-block;
		overflow: hidden;
		white-space: nowrap;
		vertical-align: bottom;
		width: calc(var(--chars) * 1ch);
		animation: type calc(var(--type) * 0.7) steps(var(--chars)) both;
	}
	.cursor {
		animation: blink 0.5s steps(1) infinite;
	}
	.answer {
		color: var(--dim);
		text-shadow: none;
		animation: show 0.01s linear calc(var(--type) * 0.75) both;
	}
	.ok {
		color: var(--cool-a);
		text-shadow: 0 0 6px var(--glow);
	}
	.leaving {
		animation: wipe var(--wipe) var(--ease-out) both;
	}
	@keyframes in {
		from {
			opacity: 0;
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
	@keyframes wipe {
		to {
			clip-path: inset(0 0 100% 0);
		}
	}
</style>
