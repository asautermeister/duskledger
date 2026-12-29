<script lang="ts">
	import { untrack } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import Dialog from '#lib/components/Dialog.svelte';
	import Eintraege from '#lib/components/maske/Eintraege.svelte';
	import Feld from '#lib/components/maske/Feld.svelte';
	import GegenstandFelder from '#lib/components/maske/GegenstandFelder.svelte';
	import ZauberFelder from '#lib/components/maske/ZauberFelder.svelte';
	import { gibtEsSchon, pruefeAuswahl, uebernimmFund, type Fund } from '#lib/foto.ts';
	import { geraet } from '#lib/geraet.svelte.ts';
	import { klassenfarbe } from '#lib/klassen.ts';
	import { FOTO_TYP, KONTO_KOPF, MAX_BYTES, type Fehler } from '#lib/schnittstelle.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
	const id = untrack(() => params.id);
	let c = $derived(geraet.hole(id));
	let ressourcen = $derived([...new Set((c?.ressourcen ?? []).map((r) => r.name))].map((n) => [n, n] as const));

	let zauber = $state<Fund['zauber']>([]);
	let merkmale = $state<Fund['merkmale']>([]);
	let gegenstaende = $state<Fund['gegenstaende']>([]);
	let unsicher = $state.raw<string[]>([]);
	let liest = $state(false);
	let fehler = $state.raw<string[]>([]);
	let meldung = $state('');
	let fertig = false;
	let wohin = $state<string>();

	let anzahl = $derived(zauber.length + merkmale.length + gegenstaende.length);
	let vorhanden = $derived([
		...zauber.filter((z) => gibtEsSchon(c?.zauber?.liste, z.name)),
		...merkmale.filter((m) => gibtEsSchon(c?.merkmale, m.name)),
		...gegenstaende.filter((g) => gibtEsSchon(c?.ausruestung, g.name))
	].map((e) => e.name));
	let pruefen = $derived(unsicher.filter((n) => [...zauber, ...merkmale, ...gegenstaende].some((e) => e.name === n)));

	/** Höhere Auflösung verkleinert die KI ohnehin */
	const KANTE = 2576;
	async function alsJpeg(datei: File): Promise<Blob> {
		const bild = await createImageBitmap(datei);
		const f = Math.min(1, KANTE / Math.max(bild.width, bild.height));
		const flaeche = Object.assign(document.createElement('canvas'), { width: Math.round(bild.width * f), height: Math.round(bild.height * f) });
		flaeche.getContext('2d')!.drawImage(bild, 0, 0, flaeche.width, flaeche.height);
		bild.close();
		for (const guete of [0.85, 0.7, 0.5]) {
			const blob = await new Promise<Blob | null>((ok) => flaeche.toBlob(ok, FOTO_TYP, guete));
			if (blob && blob.size <= MAX_BYTES) return blob;
		}
		throw new Error('Foto lässt sich nicht verkleinern');
	}

	async function waehle(e: Event & { currentTarget: HTMLInputElement }) {
		const feld = e.currentTarget;
		const datei = feld.files?.[0];
		if (!datei || liest) return;
		fehler = [];
		meldung = '';
		liest = true;
		try {
			let jpeg: Blob;
			try {
				jpeg = await alsJpeg(datei);
			} catch {
				fehler = ['Dieses Bild lässt sich nicht lesen. Nimm bitte ein JPEG, PNG oder WebP.'];
				return;
			}
			let status: number, daten: unknown;
			try {
				const a = await fetch('/api/foto', {
					method: 'POST',
					headers: { 'Content-Type': FOTO_TYP, [KONTO_KOPF]: String(geraet.konto?.id) },
					body: jpeg,
					signal: AbortSignal.timeout(200_000)
				});
				status = a.status;
				daten = await a.json();
			} catch {
				fehler = ['Der Server ist nicht erreichbar. Zum Lesen von Fotos brauchst du eine Verbindung.'];
				return;
			}
			if (status !== 200) {
				fehler = (daten as Fehler).fehler ?? ['Das hat nicht geklappt. Bitte probiere es noch einmal.'];
				return;
			}
			const fund = daten as Fund;
			zauber.push(...fund.zauber);
			merkmale.push(...fund.merkmale);
			gegenstaende.push(...fund.gegenstaende);
			unsicher = [...unsicher, ...fund.unsicher];
			const n = fund.zauber.length + fund.merkmale.length + fund.gegenstaende.length;
			meldung = n ? `${n} ${n === 1 ? 'Eintrag' : 'Einträge'} gefunden.` : 'Auf diesem Foto war kein Zauber, kein Merkmal und kein Gegenstand zu erkennen.';
		} finally {
			liest = false;
			feld.value = '';
		}
	}

	async function uebernimm() {
		if (!c) return;
		const p = pruefeAuswahl(c, { zauber: $state.snapshot(zauber), merkmale: $state.snapshot(merkmale), gegenstaende: $state.snapshot(gegenstaende) as Fund['gegenstaende'] });
		if (!p.ok) {
			fehler = p.fehler;
			return;
		}
		await geraet.aendere(id, (jetzt) => uebernimmFund(jetzt, p.auswahl));
		fertig = true;
		await goto(`/charakter/${id}#${zauber.length ? 'zauber' : 'mehr'}`, { replaceState: true });
	}

	// Ein bezahltes Ergebnis soll nicht durch ein versehentliches Tippen verschwinden
	beforeNavigate((n) => {
		if (fertig || !anzahl) return;
		n.cancel();
		// Beim Schließen des Fensters fragt der Browser selbst
		if (n.type !== 'leave' && n.to) wohin = n.to.url.pathname + n.to.url.search + n.to.url.hash;
	});
	async function verwirf() {
		const ziel = wohin;
		fertig = true;
		wohin = undefined;
		if (ziel) await goto(ziel);
	}
</script>

<svelte:head><title>Aus Buchseite – Duskledger</title></svelte:head>

{#if c}
	<h1 data-bogenklasse={klassenfarbe(c)}>Aus Buchseite</h1>

	{#if geraet.konto?.foto}
		<section class="karte">
			<p>Fotografiere eine Seite mit Zaubern, Merkmalen, Talenten oder Gegenständen. Du prüfst alles, bevor es zu {c.name} kommt.</p>
			<label>
				{anzahl ? 'Noch ein Foto' : 'Foto'}
				<input type="file" accept="image/*" disabled={liest} onchange={waehle} />
				<small>Das Foto geht zum Lesen an Anthropic. Duskledger speichert es nicht.</small>
			</label>
			<p role="status">{liest ? 'Die Seite wird gelesen. Das kann eine Minute dauern.' : meldung}</p>
		</section>
	{:else}
		<p class="karte">Auf diesem Server ist das Lesen von Fotos nicht eingerichtet.</p>
	{/if}

	{#if fehler.length}
		<ul class="karte fehler" role="alert">{#each fehler as f, i (i)}<li>{f}</li>{/each}</ul>
	{/if}

	{#if anzahl}
		<section class="karte">
			{#if pruefen.length}<p class="fehler">Abgeschnitten oder schlecht lesbar, bitte prüfen: {pruefen.join(', ')}</p>{/if}
			{#if zauber.length}
				<Eintraege titel="Zauber" einzahl="Zauber" bind:eintraege={zauber} name={(z) => (z.name ? `${z.name} (${z.grad ? `Grad ${z.grad}` : 'Zaubertrick'})` : '')}>
					{#snippet felder(z)}<ZauberFelder {z} {ressourcen} />{/snippet}
				</Eintraege>
			{/if}
			{#if merkmale.length}
				<Eintraege titel="Merkmale" einzahl="Merkmal" bind:eintraege={merkmale} name={(m) => m.name}>
					{#snippet felder(m)}
						<Feld label="Name" bind:value={m.name} />
						<Feld label="Quelle" bind:value={m.quelle} />
						<div class="breit"><Feld label="Text" art="lang" bind:value={m.text} /></div>
					{/snippet}
				</Eintraege>
			{/if}
			{#if gegenstaende.length}
				<Eintraege titel="Gegenstände" einzahl="Gegenstand" bind:eintraege={gegenstaende} name={(g) => g.name}>
					{#snippet felder(_, i)}<div class="breit"><GegenstandFelder bind:a={gegenstaende[i]} /></div>{/snippet}
				</Eintraege>
				<p class="leise">Die Wirkung zählt erst, wenn du einen Gegenstand anlegst und dich, falls nötig, darauf einstimmst.</p>
			{/if}
			{#if vorhanden.length}<p>{c.name} hat schon und wird aktualisiert: {vorhanden.join(', ')}</p>{/if}
			<button class="haupt" disabled={liest} onclick={uebernimm}>{anzahl === 1 ? 'Übernehmen' : `${anzahl} Einträge übernehmen`}</button>
		</section>
	{/if}
	<a class="knopf" href="/charakter/{id}">Zurück</a>

	<Dialog titel="Einträge verwerfen?" bind:offen={() => wohin !== undefined, () => (wohin = undefined)}>
		<p>Die gefundenen Einträge sind noch nicht übernommen.</p>
		<div class="knoepfe">
			<button class="haupt" onclick={() => (wohin = undefined)}>Weiter prüfen</button>
			<button onclick={verwirf}>Verwerfen</button>
		</div>
	</Dialog>
{:else}
	<h1>Nicht gefunden</h1>
	<a class="knopf" href="/">Zu deinen Charakteren</a>
{/if}

<style>
	ul {
		padding-left: 2.25rem;
	}
</style>
