<script lang="ts">
	import { eigenschaftZu, type Gegenstand, type Werk } from '#lib/nachschlagen.ts';
	import Text from './Text.svelte';

	let { g, werk }: { g: Gegenstand; werk: Werk } = $props();

	let werte = $derived(
		(
			[
				['Schaden', g.schaden],
				['Rüstungsklasse', g.rk],
				['Stärke', g.staerke],
				['Heimlichkeit', g.heimlichkeit],
				['Kosten', g.kosten],
				['Gewicht', g.gewicht]
			] as const
		).filter(([, wert]) => wert)
	);
</script>

<dl>
	{#each werte as [name, wert] (name)}<div><dt>{name}</dt><dd>{wert}</dd></div>{/each}
</dl>
<Text text={g.text} />
{#each g.eigenschaften ?? [] as name (name)}
	{const e = $derived(eigenschaftZu(werk, name))}
	<h4>{name}</h4>
	{#if e}<Text text={e.text} />{/if}
{/each}

<style>
	dl {
		margin: 0.5rem 0 1rem;
	}
	dl div {
		display: grid;
		grid-template-columns: 8.5rem minmax(0, 1fr);
	}
	dt {
		color: var(--gedaempft);
	}
	dd {
		margin: 0;
	}
	h4 {
		margin: 0;
		font-size: inherit;
	}
</style>
