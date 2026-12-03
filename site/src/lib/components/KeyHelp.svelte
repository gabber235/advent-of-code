<script lang="ts">
	import { keyName, keymap, type Shortcut } from '#lib/keys.svelte.js';

	/**
	 * The `?` help: every key that does something on this page right now, by section, printed like a
	 * terminal's help text. It lists what the keymap holds, so it always matches the keys.
	 */
	let { open = $bindable(false) }: { open?: boolean } = $props();

	const groups = $derived.by(() => {
		const by = new Map<string, Shortcut[]>();
		for (const s of keymap.active) by.set(s.group, [...(by.get(s.group) ?? []), s]);
		return [...by].reverse();
	});
</script>

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions: esc and ? close it -->
	<div class="veil" onclick={() => (open = false)}>
		<div class="help" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" tabindex="-1" onclick={(e) => e.stopPropagation()}>
			<p class="prompt"><span class="dim">$</span> help keys</p>
			{#each groups as [group, list] (group)}
				<section>
					<h2 class="gt-warm">{group}</h2>
					<dl>
						{#each list as s (s.label)}
							<dt>{#each s.keys as k, i (k)}{#if i}<span class="dim"> </span>{/if}<kbd>{keyName(k)}</kbd>{/each}</dt>
							<dd>{s.label}</dd>
						{/each}
					</dl>
				</section>
			{/each}
			<p class="dim foot">tab moves between controls · enter opens · esc closes</p>
		</div>
	</div>
{/if}

<style>
	.veil {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: grid;
		place-items: center;
		padding: 16px;
		background: color-mix(in srgb, var(--bg) 78%, transparent);
		animation: fade 0.18s var(--ease-out);
	}
	.help {
		width: min(560px, 100%);
		max-height: calc(100dvh - 32px);
		overflow: auto;
		padding: 16px 20px;
		border: 1px solid var(--line);
		background: var(--bg);
		box-shadow: 0 0 24px var(--glow);
		font-family: var(--mono);
		font-size: 0.9rem;
		animation: draw 0.28s var(--ease-out);
	}
	.prompt {
		margin: 0 0 12px;
	}
	h2 {
		margin: 12px 0 6px;
		font-family: var(--pixel);
		font-size: 1.2rem;
		font-weight: normal;
	}
	dl {
		display: grid;
		grid-template-columns: 6em 1fr;
		gap: 4px 16px;
		margin: 0;
	}
	dt {
		white-space: nowrap;
	}
	dd {
		margin: 0;
		color: var(--text);
	}
	kbd {
		display: inline-block;
		min-width: 1.6em;
		padding: 0 4px;
		border: 1px solid var(--line);
		color: var(--cool-b);
		font-family: var(--mono);
		text-align: center;
	}
	.foot {
		margin: 16px 0 0;
		font-size: 0.8rem;
	}
	/* The box draws in from its top row, like a terminal printing it. */
	@keyframes draw {
		from {
			clip-path: inset(0 0 100% 0);
		}
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.veil,
		.help {
			animation: none;
		}
	}
</style>
