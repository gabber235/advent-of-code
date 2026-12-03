<script lang="ts">
	/**
	 * The page for a link that leads nowhere: a terminal that looked for the door and found none, with
	 * the way home. Prerendered as `404.html`, which Cloudflare serves for every missing path, and
	 * shown by `+error.svelte` for a missing page reached inside the site.
	 */
	let { status = 404, message = 'no such door' }: { status?: number; message?: string } = $props();
</script>

<section class="lost">
	<p class="code gt-red">{status}</p>
	<p class="line"><span class="dim">$</span> open door<span class="cursor" aria-hidden="true"></span></p>
	<p class="line warn">{message}</p>
	<p class="line"><a href="/">back to the calendar</a></p>
</section>

<style>
	.lost {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		padding: 48px 0;
		text-align: center;
	}
	.code {
		margin: 0;
		font-family: var(--pixel);
		font-size: clamp(5rem, 22vw, 10rem);
		line-height: 1;
	}
	.line {
		margin: 0;
		font-family: var(--mono);
	}
	.warn {
		color: var(--warm-a);
	}
	/* A block cursor that blinks in steps, as on a real terminal. */
	.cursor {
		display: inline-block;
		width: 0.6em;
		height: 1em;
		margin-left: 4px;
		vertical-align: -0.15em;
		background: var(--text);
		animation: blink 1.1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cursor {
			animation: none;
		}
	}
</style>
