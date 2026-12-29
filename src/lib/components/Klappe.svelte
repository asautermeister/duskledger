<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Eine Zeile, die sich aufklappen lässt. Mehrere hintereinander trennt eine Linie. */
	let { titel, stand, offen = false, children }: { titel: string; stand?: string; offen?: boolean; children: Snippet } = $props();
</script>

<details open={offen}>
	<summary>
		<h3>{titel}</h3>
		{#if stand}<span class="leise">{stand}</span>{/if}
	</summary>
	<div>{@render children()}</div>
</details>

<style>
	/* sonst zieht ein langer Stand die Karte in die Breite */
	details {
		min-width: 0;
	}
	details + :global(details) {
		border-top: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
	}
	summary {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 56px;
		padding: 0.5rem 0;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary::after {
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		margin-right: 0.2rem;
		content: '';
		border: solid var(--gold);
		border-width: 0 2px 2px 0;
		rotate: 45deg;
		translate: 0 -0.15rem;
	}
	details[open] > summary::after {
		rotate: 225deg;
		translate: 0 0.15rem;
	}
	h3 {
		flex: none;
		margin: 0;
		font-size: 1.0625rem;
	}
	.leise {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-align: right;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	summary:not(:has(.leise)) {
		justify-content: space-between;
	}
	div {
		padding: 0.25rem 0 1.25rem;
	}
</style>
