<script lang="ts">
	import type { Block } from '#lib/nachschlagen.ts';

	let { text }: { text: Block[] } = $props();
</script>

{#each text as b, i (i)}
	{#if typeof b === 'string'}
		<p>{b}</p>
	{:else if 'titel' in b}
		<p><strong>{b.titel}</strong> {b.text}</p>
	{:else if 'liste' in b}
		<ul>{#each b.liste as p, j (j)}<li>{p}</li>{/each}</ul>
	{:else}
		<div class="tabelle">
			<table>
				<thead><tr>{#each b.tabelle[0] as z, j (j)}<th scope="col">{z}</th>{/each}</tr></thead>
				<tbody>
					{#each b.tabelle.slice(1) as zeile, k (k)}<tr>{#each zeile as z, j (j)}<td>{z}</td>{/each}</tr>{/each}
				</tbody>
			</table>
		</div>
	{/if}
{/each}

<style>
	p,
	ul,
	.tabelle {
		margin: 0 0 0.75rem;
		overflow-wrap: break-word;
		hyphens: auto;
		hyphenate-limit-chars: 8 4 4;
	}
	ul {
		padding-left: 1.25rem;
	}
	.tabelle {
		overflow-x: auto;
	}
	table {
		border-collapse: collapse;
		line-height: 1.35;
	}
	th,
	td {
		padding: 0.35rem 0.75rem 0.35rem 0;
		text-align: left;
		vertical-align: top;
		border-bottom: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
	}
</style>
