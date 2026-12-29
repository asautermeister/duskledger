<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import { kurzeRast, langeRast, leseVorrat } from '#lib/spielstand.ts';
	import { trefferwuerfelWurf } from '#lib/werte.ts';
	import Zustaende from './Zustaende.svelte';

	let { bogen, c }: { bogen: Bogen; c: Charakter } = $props();

	let offen = $state<'kurz' | 'lang'>();
	let wuerfel = $state<Record<string, number>>({});
	let zustaende = $state(false);
	let geheilt = $state('');
	let wurf = $derived(trefferwuerfelWurf(c, wuerfel));
	let heilung = $derived(/^\d{1,4}$/.test(geheilt.trim()) ? Number(geheilt) : null);

	// Doppelte Klassennamen teilen sich einen Vorrat
	let zeilen = $derived(
		[...new Map(c.klassen.map((k) => [k.klasse, k])).values()].map((k) => ({
			klasse: k.klasse,
			wuerfel: `W${k.trefferwuerfel ?? 8}`,
			frei: leseVorrat(c, { art: 'trefferwuerfel', klasse: k.klasse }).frei,
			n: wuerfel[k.klasse] ?? 0
		}))
	);

	function oeffne(art: 'kurz' | 'lang') {
		wuerfel = {};
		geheilt = '';
		offen = art;
	}
	async function raste() {
		const kurz = offen === 'kurz';
		const auswahl = $state.snapshot(wuerfel);
		const tp = wurf ? (heilung ?? 0) : 0;
		offen = undefined;
		await bogen.tue(kurz ? 'Kurze Rast' : 'Lange Rast', (c) => (kurz ? kurzeRast(c, auswahl, tp) : langeRast(c)));
	}
</script>

<div class="rasten">
	<button onclick={() => oeffne('kurz')}>Kurze Rast</button>
	<button onclick={() => oeffne('lang')}>Lange Rast</button>
	<button onclick={() => (zustaende = true)}>Zustände</button>
</div>
<Zustaende {bogen} {c} bind:offen={zustaende} />

<Dialog titel="Kurze Rast" bind:offen={() => offen === 'kurz', (o) => o || (offen = undefined)}>
	<p>Wie viele Trefferwürfel nimmst du?</p>
	{#each zeilen as k (k.klasse)}
		<div class="zeile">
			<span>{k.klasse}, {k.wuerfel}<small>noch {k.frei}</small></span>
			<button aria-label="{k.klasse}: ein Würfel weniger" disabled={k.n === 0} onclick={() => (wuerfel[k.klasse] = k.n - 1)}>−</button>
			<output>{k.n}</output>
			<button aria-label="{k.klasse}: ein Würfel mehr" disabled={k.n >= k.frei} onclick={() => (wuerfel[k.klasse] = k.n + 1)}>+</button>
		</div>
	{/each}
	{#if wurf}
		<p>Würfle <strong>{wurf}</strong> und trag das Ergebnis ein.</p>
		<label>Geheilte TP <input type="text" inputmode="numeric" autocomplete="off" maxlength="4" bind:value={geheilt} /></label>
	{/if}
	<button class="haupt" disabled={wurf !== '' && heilung === null} onclick={raste}>Kurze Rast beenden</button>
</Dialog>

<Dialog titel="Lange Rast" bind:offen={() => offen === 'lang', (o) => o || (offen = undefined)}>
	<p>Füllt TP, Zauberplätze und Ressourcen auf und gibt die Hälfte der Trefferwürfel zurück. Temporäre TP und Konzentration enden.</p>
	<button class="haupt" onclick={raste}>Lange Rast beenden</button>
</Dialog>

<style>
	.rasten {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.5rem;
	}
	.rasten button {
		padding-inline: 0.25rem;
	}
	.zeile {
		display: grid;
		grid-template-columns: 1fr 44px 2rem 44px;
		align-items: center;
		gap: 0.5rem;
	}
	.zeile button {
		padding: 0;
		font-size: 1.4rem;
	}
	small {
		display: block;
	}
	output {
		font-size: 1.25rem;
		font-weight: 600;
		text-align: center;
	}
</style>
