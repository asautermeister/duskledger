<script lang="ts">
	import { untrack } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { gleich } from '#lib/abgleich.ts';
	import { alsEntwurf, benenneKlasse, benenneRessource, bereinige, pruefeEntwurf } from '#lib/bearbeiten.ts';
	import { ATTRIBUTE, FERTIGKEIT_NAMEN, type Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import Haken from '#lib/components/Haken.svelte';
	import { MAX_BYTES } from '#lib/schnittstelle.ts';
	import Auswahl from './Auswahl.svelte';
	import Eintraege from './Eintraege.svelte';
	import Feld from './Feld.svelte';
	import PortraitFeld from './PortraitFeld.svelte';

	/** `speichere` gibt die Adresse zurück, zu der es danach geht, oder einen Fehler */
	type Props = { c: Charakter; vorher?: Charakter; zurueck: string; speichere: (c: Charakter) => Promise<{ ziel: string } | { fehler: string }> };
	let { c, vorher, zurueck, speichere }: Props = $props();

	const start = untrack(() => alsEntwurf(c));
	const anfang = bereinige(start);
	let e = $state(structuredClone(start));
	let fehler = $state.raw<string[]>([]);
	let fertig = false;
	let wohin = $state<string>();
	let abschnitt = page.url.hash.slice(1) || 'grunddaten';

	const geaendert = () => !gleich(bereinige($state.snapshot(e) as typeof start), anfang);

	beforeNavigate((n) => {
		if (fertig || !geaendert()) return;
		n.cancel();
		// Beim Schließen des Fensters fragt der Browser selbst
		if (n.type !== 'leave' && n.to) wohin = n.to.url.pathname + n.to.url.search + n.to.url.hash;
	});

	/** Behobene Fehler verschwinden beim Tippen, neue meldet erst wieder „Speichern“ */
	function pruefeNochmal() {
		const p = pruefeEntwurf($state.snapshot(e) as typeof start, vorher);
		fehler = p.ok ? [] : fehler.filter((f) => p.fehler.includes(f));
	}

	async function sichere() {
		const p = pruefeEntwurf($state.snapshot(e) as typeof start, vorher);
		if (!p.ok) {
			fehler = p.fehler;
			return;
		}
		if (new Blob([JSON.stringify(p.charakter)]).size > MAX_BYTES * 0.9) {
			fehler = ['Der Charakter ist zu groß, höchstens 2 MB gehen. Meist hilft ein kleineres Porträt.'];
			return;
		}
		const r = await speichere(p.charakter);
		if ('fehler' in r) {
			fehler = [r.fehler];
			return;
		}
		fertig = true;
		await goto(r.ziel, { replaceState: true });
	}
	async function verwirf() {
		const ziel = wohin;
		fertig = true;
		wohin = undefined;
		if (ziel) await goto(ziel);
	}

	const attribute = ATTRIBUTE.map((a) => [a, a] as const);
	const fertigkeiten = FERTIGKEIT_NAMEN.toSorted((a, b) => a.localeCompare(b, 'de'));
	const grade = Array.from({ length: 10 }, (_, i) => [i, i ? `Grad ${i}` : 'Zaubertrick'] as const);
	const wuerfel = ([6, 8, 10, 12] as const).map((w) => [w, `W${w}`] as const);
	let ressourcen = $derived([...new Set(e.ressourcen.map((r) => r.name).filter(Boolean))].map((n) => [n, n] as const));
</script>

<form
	oninput={() => fehler.length && pruefeNochmal()}
	onsubmit={(ev) => {
		ev.preventDefault();
		void sichere();
	}}
>
	<details class="karte" id="grunddaten" open={abschnitt === 'grunddaten'}>
		<summary><h2>Grunddaten</h2></summary>
		<div class="raster">
			<Feld label="Name" bind:value={e.name} />
			<Feld label="Volk" bind:value={e.volk} />
			<Feld label="Hintergrund" bind:value={e.hintergrund} />
			<Feld label="Gesinnung" bind:value={e.gesinnung} />
			<Feld label="Gottheit" bind:value={e.gottheit} />
		</div>
		<Eintraege
			titel="Klassen"
			einzahl="Klasse"
			mindestens={1}
			bind:eintraege={e.klassen}
			name={(k) => (k.klasse ? `${k.klasse} ${k.stufe ?? ''}` : '')}
			neu={() => ({ klasse: '', stufe: 1, trefferwuerfel: 8 as const })}
		>
			{#snippet felder(k)}
				<Feld label="Klasse" bind:value={k.klasse} umbenannt={(a, n) => benenneKlasse(e, a, n)} />
				<Feld label="Unterklasse" bind:value={k.unterklasse} />
				<Feld label="Stufe" art="zahl" bind:value={k.stufe} />
				<Auswahl label="Trefferwürfel" bind:value={() => k.trefferwuerfel ?? 8, (w) => (k.trefferwuerfel = w)} optionen={wuerfel} />
			{/snippet}
		</Eintraege>
		<PortraitFeld bind:value={e.portrait} />
	</details>

	<details class="karte" id="werte" open={abschnitt === 'werte'}>
		<summary><h2>Werte</h2></summary>
		<div class="attribute">
			{#each ATTRIBUTE as a (a)}
				<div>
					<Feld label={a} art="zahl" bind:value={e.attribute[a]} />
					<Haken
						label="RW"
						bind:checked={
							() => e.rettungswuerfe.includes(a),
							(an) => (e.rettungswuerfe = ATTRIBUTE.filter((x) => (x === a ? an : e.rettungswuerfe.includes(x))))
						}
					/>
				</div>
			{/each}
		</div>
		<p class="leise">Haken bei RW: im Rettungswurf geübt.</p>
		<h3>Fertigkeiten</h3>
		<div class="raster">
			{#each fertigkeiten as f (f)}
				<Auswahl label={f} bind:value={e.fertigkeiten[f]} leer="ungeübt" optionen={[['geuebt', 'geübt'], ['expertise', 'Expertise']]} />
			{/each}
		</div>
		<Haken label="Alleskönner (halber Übungsbonus ohne Übung)" bind:checked={e.alleskoenner} />
	</details>

	<details class="karte" id="kampf" open={abschnitt === 'kampf'}>
		<summary><h2>Kampf</h2></summary>
		<div class="raster">
			<Feld label="Maximale TP" art="zahl" bind:value={e.tp.max} />
			<Feld label="RK" art="zahl" bind:value={e.rk} />
			<Feld label="Bonus auf Initiative" art="zahl" platzhalter="0" bind:value={e.initiativeBonus} />
			<Feld label="Bewegung" platzhalter="9 m" bind:value={e.bewegung} />
		</div>
		<Eintraege titel="Angriffe" einzahl="Angriff" bind:eintraege={e.angriffe} name={(a) => a.name} neu={(): (typeof e.angriffe)[number] => ({ name: '', bonus: 0, schaden: '' })}>
			{#snippet felder(a)}
				<div class="breit"><Feld label="Name" bind:value={a.name} /></div>
				<Feld label="Angriffsbonus" art="zahl" bind:value={a.bonus} />
				<Feld label="Schaden" platzhalter="1W8+3" bind:value={a.schaden} />
				<Feld label="Schadensart" bind:value={a.art} />
				<Feld label="Reichweite" platzhalter="1,5 m" bind:value={a.reichweite} />
				<div class="breit"><Feld label="Notiz" bind:value={a.notiz} /></div>
			{/snippet}
		</Eintraege>
		<Eintraege
			titel="Ressourcen"
			einzahl="Ressource"
			bind:eintraege={e.ressourcen}
			name={(r) => r.name}
			neu={() => ({ name: '', max: 1, erholung: 'lang' as const })}
		>
			{#snippet felder(r)}
				<div class="breit"><Feld label="Name" bind:value={r.name} umbenannt={(a, n) => benenneRessource(e, a, n)} /></div>
				<Feld label="Anzahl" art="zahl" bind:value={r.max} />
				<Feld label="Würfel" platzhalter="1W8" bind:value={r.wuerfel} />
				<Auswahl label="Erholung" bind:value={r.erholung} optionen={[['kurz', 'kurze Rast'], ['lang', 'lange Rast'], ['nie', 'nie']]} />
			{/snippet}
		</Eintraege>
		<Eintraege
			titel="Zusätze nach dem Treffer"
			einzahl="Zusatz"
			bind:eintraege={e.trefferZusatz}
			name={(z) => z.name}
			neu={(): (typeof e.trefferZusatz)[number] => ({ name: '', schaden: '' })}
		>
			{#snippet felder(z)}
				<div class="breit"><Feld label="Name" bind:value={z.name} /></div>
				<Feld label="Schaden" platzhalter="3W6" bind:value={z.schaden} />
				<Feld label="Schadensart" bind:value={z.art} />
				<Auswahl label="Kostet" bind:value={z.kostet} leer="nichts" optionen={ressourcen} />
				<div class="breit"><Feld label="Notiz" bind:value={z.notiz} /></div>
			{/snippet}
		</Eintraege>
	</details>

	<details class="karte" id="zauber" open={abschnitt === 'zauber'}>
		<summary><h2>Zauber</h2></summary>
		<div class="raster">
			<Auswahl label="Zauberattribut" bind:value={e.zauber.attribut} leer="keins" optionen={attribute} />
			<Feld label="Paktplätze" art="zahl" platzhalter="0" bind:value={e.zauber.paktplaetze.anzahl} />
			<Feld label="Grad der Paktplätze" art="zahl" bind:value={e.zauber.paktplaetze.grad} />
		</div>
		<h3>Zauberplätze je Grad</h3>
		<div class="plaetze">
			{#each e.zauber.plaetze as _, i (i)}<Feld label={String(i + 1)} art="zahl" platzhalter="0" bind:value={() => e.zauber.plaetze[i] || undefined, (n) => (e.zauber.plaetze[i] = (n ?? 0) as number)} />{/each}
		</div>
		<Eintraege
			titel="Zauberliste"
			einzahl="Zauber"
			bind:eintraege={e.zauber.liste}
			name={(z) => (z.name ? `${z.name} (${z.grad ? `Grad ${z.grad}` : 'Zaubertrick'})` : '')}
			neu={(): (typeof e.zauber.liste)[number] => ({ name: '', grad: 0 })}
		>
			{#snippet felder(z)}
				<div class="breit"><Feld label="Name" bind:value={z.name} /></div>
				<Auswahl label="Grad" bind:value={z.grad} optionen={grade} />
				<Feld label="Zeit" platzhalter="1 Aktion" bind:value={z.zeit} />
				<Feld label="Reichweite" bind:value={z.reichweite} />
				<Auswahl label="Rettungswurf" bind:value={z.rettung} leer="keiner" optionen={attribute} />
				<Feld label="Schaden" platzhalter="3W6" bind:value={z.schaden} />
				<Auswahl label="Kostet statt Zauberplatz" bind:value={z.kostet} leer="nichts" optionen={ressourcen} />
				<Feld label="Quelle" bind:value={z.quelle} />
				<Haken label="Konzentration" bind:checked={z.konzentration} />
				<Haken label="Ritual" bind:checked={z.ritual} />
				<div class="breit"><Feld label="Kurz beschrieben" art="lang" bind:value={z.kurz} /></div>
			{/snippet}
		</Eintraege>
	</details>

	<details class="karte" id="mehr" open={abschnitt === 'mehr'}>
		<summary><h2>Mehr</h2></summary>
		<Eintraege titel="Merkmale" einzahl="Merkmal" bind:eintraege={e.merkmale} name={(m) => m.name} neu={(): (typeof e.merkmale)[number] => ({ name: '', text: '' })}>
			{#snippet felder(m)}
				<Feld label="Name" bind:value={m.name} />
				<Feld label="Quelle" bind:value={m.quelle} />
				<div class="breit"><Feld label="Text" art="lang" bind:value={m.text} /></div>
			{/snippet}
		</Eintraege>
		<Eintraege titel="Ausrüstung" einzahl="Gegenstand" bind:eintraege={e.ausruestung} name={(a) => a.name} neu={(): (typeof e.ausruestung)[number] => ({ name: '' })}>
			{#snippet felder(a)}
				<div class="breit"><Feld label="Name" bind:value={a.name} /></div>
				<Feld label="Menge" art="zahl" platzhalter="1" bind:value={a.menge} />
				<Haken label="Eingestimmt" bind:checked={a.eingestimmt} />
				<div class="breit"><Feld label="Notiz" bind:value={a.notiz} /></div>
			{/snippet}
		</Eintraege>
		<h3>Münzen</h3>
		<div class="plaetze">
			{#each ['PM', 'GM', 'EM', 'SM', 'KM'] as const as m (m)}<Feld label={m} art="zahl" platzhalter="0" bind:value={e.muenzen[m]} />{/each}
		</div>
		<Feld label="Sprachen, mit Komma getrennt" art="liste" bind:value={e.sprachen} />
		<Feld label="Übung mit Waffen, Rüstung und Werkzeug, mit Komma getrennt" art="liste" bind:value={e.uebung} />
		<h3>Persönlichkeit</h3>
		<Feld label="Wesen" art="lang" bind:value={e.persoenlichkeit.wesen} />
		<Feld label="Ideal" art="lang" bind:value={e.persoenlichkeit.ideal} />
		<Feld label="Bindung" art="lang" bind:value={e.persoenlichkeit.bindung} />
		<Feld label="Schwäche" art="lang" bind:value={e.persoenlichkeit.schwaeche} />
		<Feld label="Aussehen" art="lang" bind:value={e.aussehen} />
		<Feld label="Geschichte" art="lang" bind:value={e.geschichte.text} />
		<Haken label="Geschichte für den GM freigeben" bind:checked={e.geschichte.fuerGm} />
	</details>

	<div class="fuss">
		{#if fehler.length}
			<div role="alert">
				<strong class="fehler">Noch nicht gespeichert, bitte korrigieren:</strong>
				<ul>{#each fehler as f, i (i)}<li>{f}</li>{/each}</ul>
			</div>
		{/if}
		<div class="knoepfe">
			<button class="haupt">Speichern</button>
			<a class="knopf" href={zurueck}>Abbrechen</a>
		</div>
	</div>
</form>

<Dialog titel="Änderungen verwerfen?" bind:offen={() => wohin !== undefined, (o) => o || (wohin = undefined)}>
	<p>Du hast etwas geändert und noch nicht gespeichert.</p>
	<div class="knoepfe">
		<button class="haupt" onclick={() => (wohin = undefined)}>Weiter bearbeiten</button>
		<button onclick={verwirf}>Verwerfen</button>
	</div>
</Dialog>

<style>
	details.karte {
		display: block;
		padding: 0 1rem;
		scroll-margin-top: 1rem;
	}
	details.karte[open] {
		padding-bottom: 1.25rem;
	}
	details.karte > :global(* + *) {
		margin-top: 1rem;
	}
	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 56px;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary::after {
		width: 0.6rem;
		height: 0.6rem;
		content: '';
		border: solid var(--gold);
		border-width: 0 2px 2px 0;
		rotate: 45deg;
	}
	details[open] > summary::after {
		rotate: 225deg;
	}
	h3 {
		margin: 0;
		font-size: 1.0625rem;
		color: var(--gedaempft);
	}
	.raster,
	.attribute,
	.plaetze {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 9rem), 1fr));
		gap: 0.75rem;
	}
	.attribute {
		grid-template-columns: repeat(auto-fill, minmax(6rem, 1fr));
	}
	.plaetze {
		grid-template-columns: repeat(auto-fill, minmax(3.5rem, 1fr));
	}
	.fuss {
		position: sticky;
		bottom: 0;
		display: grid;
		gap: 0.5rem;
		margin: 0 -1rem calc(-1 * max(2rem, env(safe-area-inset-bottom)));
		padding: 0.6rem 1rem calc(0.6rem + env(safe-area-inset-bottom));
		background: var(--mitternacht);
		border-top: 1px solid var(--gold);
	}
	.fuss [role='alert'] {
		max-height: 35dvh;
		overflow-y: auto;
	}
	ul {
		margin: 0.25rem 0 0;
		padding-left: 1.25rem;
	}
</style>
