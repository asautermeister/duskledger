<script lang="ts">
	import { wirkungText } from '#lib/gegenstaende.ts';
	import { seltenheitText, type Magisches } from '#lib/nachschlagen.ts';
	import Text from './Text.svelte';

	let { m }: { m: Magisches } = $props();

	let imBogen = $derived(wirkungText(m.wirkung));
</script>

<dl>
	{#each [['Kategorie', m.kategorie], ['Seltenheit', seltenheitText(m)], ['Erfordert', m.einstimmung], ['Im Bogen', imBogen]] as [name, wert] (name)}
		{#if wert}<div><dt>{name}</dt><dd>{wert}</dd></div>{/if}
	{/each}
</dl>
<Text text={m.text} />

<style>
	dl {
		margin: 0.5rem 0 1rem;
	}
	dl div {
		display: grid;
		grid-template-columns: 7.5rem minmax(0, 1fr);
	}
	dt {
		color: var(--gedaempft);
	}
	dd {
		margin: 0;
		overflow-wrap: break-word;
	}
</style>
