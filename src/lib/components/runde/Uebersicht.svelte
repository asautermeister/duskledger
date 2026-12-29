<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Frischezeile from '#lib/components/Frischezeile.svelte';
	import Portrait from '#lib/components/Portrait.svelte';
	import { Frisch } from '#lib/frisch.svelte.ts';
	import type { Uebersicht } from '#lib/runde.ts';

	/** `portraits` kommen nur einmal, damit die laufende Aktualisierung klein bleibt */
	let { id, konto, anfang, portraits }: { id: number; konto: number; anfang: Uebersicht; portraits: Record<string, string> } = $props();

	const frisch = untrack(() => new Frisch(anfang));
	onMount(() => frisch.starte(() => `/api/runden/${id}`, konto));
	// Nach einer Aktion auf der Seite, etwa wenn ein Spieler entfernt wurde
	$effect(() => {
		frisch.wert = anfang;
	});
	// Jemand kam dazu oder ging: Dann stimmt auch der Rest der Seite nicht mehr. Bei Schaden reicht die Übersicht.
	const wer = (u: Uebersicht) => [u.spieler, ...u.charaktere.map((c) => c.id)].join();
	$effect(() => {
		if (wer(frisch.wert) !== wer(untrack(() => anfang))) void invalidateAll();
	});

	const LAGE = { wach: '', stirbt: 'Bewusstlos', stabil: 'Stabil, bewusstlos', tot: 'Tot' };
</script>

<div class="uebersicht">
	{#each frisch.wert.charaktere as c (c.id)}
		<a href="/runden/{id}/{c.id}" data-klasse={c.klasse}>
			<Portrait c={{ name: c.name, portrait: portraits[c.id] }} />
			<div class="wer">
				<strong>{c.name}</strong>
				<span class="leise">{c.klassen}, {c.spieler}</span>
			</div>
			<p class="tp">
				{#if c.tpTemporaer}<span class="temp">+{c.tpTemporaer}</span>{/if}
				<strong>{c.tp}</strong> / {c.tpMax} <abbr title="Trefferpunkte">TP</abbr>
			</p>
			<div class="balken" aria-hidden="true"><div style:width="{(100 * c.tp) / c.tpMax}%"></div></div>
			<p class="leise unten">RK {c.rk ?? '–'}, passive Wahrnehmung {c.passiv}</p>
			{#if c.lage !== 'wach'}
				<p class="fehler unten">
					<strong>{LAGE[c.lage]}</strong>{#if c.lage === 'stirbt'}, Todesrettung: Erfolge {c.todeswuerfe.erfolge}, Fehlschläge {c.todeswuerfe.fehlschlaege}{/if}
				</p>
			{/if}
			{#if c.konzentration}<p class="unten"><span class="konzentration">Konzentration: {c.konzentration}</span></p>{/if}
			{#if c.zustaende.length}<p class="fehler unten">{c.zustaende.join(', ')}</p>{/if}
		</a>
	{:else}
		<p class="leise">Noch kein Charakter. Deine Spieler treten über den Einladungslink bei und stellen dann einen Charakter in die Runde.</p>
	{/each}
</div>
<div class="frische"><Frischezeile {frisch} /></div>

<style>
	.uebersicht {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 21rem), 1fr));
		gap: 0.75rem;
	}
	.uebersicht > p {
		grid-column: 1 / -1;
	}
	.frische {
		margin: 0.75rem 0 1.5rem;
	}
	a {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-content: start;
		align-items: center;
		gap: 0.5rem 0.75rem;
		padding: 0.75rem;
		color: var(--pergament);
		text-decoration: none;
		background: var(--violett);
		border-left: 4px solid var(--klasse);
		border-radius: 0.75rem;
	}
	.wer {
		display: grid;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	p {
		margin: 0;
	}
	.tp {
		color: var(--gedaempft);
		white-space: nowrap;
	}
	.tp strong {
		font-size: 1.75rem;
		line-height: 1;
		color: var(--pergament);
	}
	.temp {
		color: var(--heilung-hell);
	}
	abbr {
		text-decoration: none;
	}
	.balken {
		grid-column: 1 / -1;
		height: 0.5rem;
		overflow: hidden;
		background: var(--mitternacht);
		border-radius: 0.25rem;
	}
	.balken div {
		height: 100%;
		background: var(--glut);
		border-radius: 0.25rem;
		transition: width 0.2s;
	}
	.unten {
		grid-column: 1 / -1;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.konzentration {
		display: inline-block;
		padding: 0.15rem 0.6rem;
		color: var(--mitternacht);
		background: var(--lila-hell);
		border-radius: 0.4rem;
	}
</style>
