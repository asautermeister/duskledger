<script lang="ts">
	import { untrack, type Snippet } from 'svelte';

	/** Eine Zeile, die sich aufklappen lässt. Mehrere hintereinander trennt eine Linie. */
	let {
		titel,
		stand,
		warnt = false,
		offen = false,
		children
	}: { titel: string; stand?: string; warnt?: boolean; offen?: boolean; children: Snippet } = $props();
	// Nur der Anfang kommt von außen, sonst klappt der Block zu, wenn sich nach dem Speichern der Stand ändert
	let auf = $state(untrack(() => offen));
</script>

<details bind:open={auf}>
	<summary>
		<h3>{titel}</h3>
		{#if stand}<span class={['leise', { warnt }]}>{stand}</span>{/if}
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
		display: grid;
		/* langer Titel bricht um, langer Stand wird gekürzt */
		grid-template-columns: fit-content(65%) minmax(0, 1fr) auto;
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
		grid-column: 3;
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
		margin: 0;
		font-size: 1.0625rem;
		overflow-wrap: anywhere;
	}
	.leise {
		overflow: hidden;
		text-align: right;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.warnt {
		color: var(--glut-hell);
	}
	div {
		padding: 0.25rem 0 1.25rem;
	}
</style>
