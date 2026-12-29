<script lang="ts">
	import type { ZauberText } from '#lib/nachschlagen.ts';
	import Text from './Text.svelte';

	let { z }: { z: ZauberText } = $props();
</script>

<dl>
	{#each [['Zeit', z.zeit], ['Reichweite', z.reichweite], ['Komponenten', z.komponenten], ['Dauer', z.dauer], ['Klassen', z.klassen.join(', ')]] as [name, wert] (name)}
		<div><dt>{name}</dt><dd>{wert}</dd></div>
	{/each}
</dl>
<Text text={z.text} />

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
