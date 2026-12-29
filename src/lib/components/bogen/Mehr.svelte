<script lang="ts">
	import type { Charakter } from '#lib/charakter.ts';
	import GegenstandRegel from '#lib/components/nachschlagen/GegenstandRegel.svelte';
	import MerkmalRegel from '#lib/components/nachschlagen/MerkmalRegel.svelte';

	let { c }: { c: Charakter } = $props();

	const MUENZEN = ['PM', 'GM', 'EM', 'SM', 'KM'] as const;
	let muenzen = $derived(MUENZEN.flatMap((m) => (c.muenzen?.[m] ? [`${c.muenzen[m]} ${m}`] : [])).join(', '));
	const paare = (l: [string, string | undefined][]) => l.filter((p): p is [string, string] => Boolean(p[1]));
	let herkunft = $derived(
		paare([
			['Volk', c.volk],
			['Klasse', c.klassen.map((k) => `${k.klasse} ${k.stufe}${k.unterklasse ? ` (${k.unterklasse})` : ''}`).join(', ')],
			['Hintergrund', c.hintergrund],
			['Gesinnung', c.gesinnung],
			['Gottheit', c.gottheit],
			['Sprachen', c.sprachen?.join(', ')],
			['Übung', c.uebung?.join(', ')]
		])
	);
	let wesen = $derived(
		paare([
			['Wesen', c.persoenlichkeit?.wesen],
			['Ideal', c.persoenlichkeit?.ideal],
			['Bindung', c.persoenlichkeit?.bindung],
			['Schwäche', c.persoenlichkeit?.schwaeche],
			['Aussehen', c.aussehen]
		])
	);
</script>

{#snippet liste(titel: string, eintraege: [string, string][])}
	{#if eintraege.length}
		<section>
			<h2>{titel}</h2>
			<dl>
				{#each eintraege as [name, text] (name)}<div><dt>{name}</dt><dd>{text}</dd></div>{/each}
			</dl>
		</section>
	{/if}
{/snippet}

<div class="mehr">
	{#if c.merkmale?.length}
		<section>
			<h2>Merkmale</h2>
			{#each c.merkmale as m, i (i)}
				<div class="eintrag">
					<h3><MerkmalRegel name={m.name} klassen={c.klassen.map((k) => k.klasse)} /> {#if m.quelle}<small>{m.quelle}</small>{/if}</h3>
					<p>{m.text}</p>
				</div>
			{/each}
		</section>
	{/if}
	{#if c.ausruestung?.length || muenzen}
		<section>
			<h2>Ausrüstung</h2>
			{#if muenzen}<p class="eintrag">Münzen: <strong>{muenzen}</strong></p>{/if}
			{#each c.ausruestung ?? [] as a, i (i)}
				<div class="eintrag">
					<h3>{#if a.menge !== undefined && a.menge !== 1}{`${a.menge}× `}{/if}<GegenstandRegel name={a.name}>{a.name}{#snippet sonst()}{a.name}{/snippet}</GegenstandRegel> {#if a.eingestimmt}<small class="eingestimmt">eingestimmt</small>{/if}</h3>
					{#if a.notiz}<p>{a.notiz}</p>{/if}
				</div>
			{/each}
		</section>
	{/if}
	{@render liste('Herkunft und Übung', herkunft)}
	{@render liste('Persönlichkeit', wesen)}
	{#if c.geschichte?.text}
		<section>
			<h2>Geschichte</h2>
			<p class="leise">{c.geschichte.fuerGm ? 'Für den GM freigegeben' : 'Privat'}</p>
			<p class="text">{c.geschichte.text}</p>
		</section>
	{/if}
</div>

<style>
	section {
		margin-bottom: 1.5rem;
	}
	h2 {
		padding-bottom: 0.35rem;
		border-bottom: 2px solid var(--lila);
	}
	h3,
	p,
	dd {
		margin: 0;
	}
	h3 {
		font-size: inherit;
		line-height: 1.3;
	}
	p,
	dd {
		overflow-wrap: anywhere;
		white-space: pre-line;
	}
	.eintrag,
	dl div {
		padding-block: 0.6rem;
		border-bottom: 1px solid var(--violett);
	}
	small {
		margin-left: 0.25rem;
	}
	.eingestimmt {
		color: var(--lila-hell);
	}
	dl {
		margin: 0;
	}
	dt {
		font-size: 0.95rem;
		color: var(--gedaempft);
	}
	.text {
		margin-top: 0.5rem;
	}
	@container bogen (min-width: 50rem) {
		.mehr {
			columns: 2;
			column-gap: 2rem;
		}
		.eintrag,
		dl div {
			break-inside: avoid;
		}
		h2 {
			break-after: avoid;
		}
	}
</style>
