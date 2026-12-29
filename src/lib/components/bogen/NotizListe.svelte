<script lang="ts">
	import type { Charakter } from '#lib/charakter.ts';
	import Stiftblatt from './Stiftblatt.svelte';
	import { datumText, sortiere, ueberschrift } from '#lib/notizen.ts';

	/** Freigegebene Notizen für den GM. Die anderen schickt der Server gar nicht erst. */
	let { c }: { c: Charakter } = $props();
</script>

{#each sortiere(c.notizen ?? []) as n (n.id)}
	<article>
		<h2>{ueberschrift(n)}</h2>
		{#if n.datum}<p class="leise">{datumText(n.datum)}</p>{/if}
		{#if n.text.trim() !== ueberschrift(n)}<p>{n.text}</p>{/if}
		{#if n.striche?.length}<Stiftblatt striche={n.striche} />{/if}
	</article>
{:else}
	<p class="leise">Keine freigegebenen Notizen.</p>
{/each}

<style>
	article {
		max-width: 44rem;
		padding-block: 0.75rem;
	}
	article + article {
		border-top: 1px solid rgb(184 173 196 / 0.35);
	}
	h2 {
		font-size: 1.125rem;
	}
	h2,
	p {
		margin: 0;
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
</style>
