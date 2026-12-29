<script lang="ts">
	import { ATTRIBUTE, FERTIGKEIT_NAMEN, SELTENHEITEN, type Ausruestung, type Fertigkeit, type Wirkung } from '#lib/charakter.ts';
	import Haken from '#lib/components/Haken.svelte';
	import { wirkungText } from '#lib/gegenstaende.ts';
	import Auswahl from './Auswahl.svelte';
	import Feld from './Feld.svelte';

	/** Felder eines Gegenstands, in der Maske und im Dialog des Bogens. `a` kommt aus einem `$state`. */
	let { a = $bindable() }: { a: Ausruestung } = $props();

	const ZAHLEN = [
		['rk', 'RK'],
		['rettungswuerfe', 'Rettungswürfe'],
		['initiative', 'Initiative'],
		['zauberSg', 'Zauber-SG'],
		['zauberangriff', 'Zauberangriff']
	] as const;
	const alle = FERTIGKEIT_NAMEN.toSorted((x, y) => x.localeCompare(y, 'de'));

	/** Feld liefert bei unbrauchbarem Text, den nennt erst die Prüfung beim Speichern */
	type Eingabe = string | number | string[] | undefined;
	const setze = (teil: Partial<Wirkung>) => (a.wirkung = { ...a.wirkung, ...teil });

	// Auch ohne Haken und Bonus bleibt eine Zeile stehen, bis man sie entfernt
	let zeilen = $derived(alle.filter((f) => a.wirkung?.vorteil?.includes(f) || (a.wirkung?.fertigkeiten && f in a.wirkung.fertigkeiten)));
	let uebrig = $derived(alle.filter((f) => !zeilen.includes(f)));

	const setzeBonus = (f: Fertigkeit, n: Eingabe) => setze({ fertigkeiten: { ...a.wirkung?.fertigkeiten, [f]: n as number | undefined } });
	function setzeVorteil(f: Fertigkeit, an: boolean) {
		const ohne = (a.wirkung?.vorteil ?? []).filter((x) => x !== f);
		setze({ vorteil: an ? [...ohne, f] : ohne });
	}
	function dazu(f: Fertigkeit) {
		setzeBonus(f, undefined);
		setzeVorteil(f, true);
	}
	function weg(f: Fertigkeit) {
		const { [f]: _, ...rest } = a.wirkung?.fertigkeiten ?? {};
		setze({ fertigkeiten: rest });
		setzeVorteil(f, false);
	}
</script>

<div class="felder">
	<div class="breit"><Feld label="Name" bind:value={a.name} /></div>
	<Feld label="Menge" art="zahl" platzhalter="1" bind:value={a.menge} />
	<Auswahl label="Seltenheit" bind:value={a.seltenheit} leer="keine Angabe" optionen={SELTENHEITEN.map((s) => [s, s] as const)} />
	<div class="breit haken">
		<Haken label="Angelegt" bind:checked={a.angelegt} />
		<Haken label="Braucht Einstimmung" bind:checked={a.einstimmung} />
		{#if a.einstimmung || a.eingestimmt}<Haken label="Eingestimmt" bind:checked={a.eingestimmt} />{/if}
	</div>
	<div class="breit"><Feld label="Notiz" art="lang" bind:value={a.notiz} /></div>
	<details class="breit" {@attach (d) => void (d.open ||= Boolean(wirkungText(a.wirkung)))}>
		<summary>Wirkung auf die Werte</summary>
		<div class="wirkung">
			<p class="leise">Zählt, solange der Gegenstand angelegt und, falls nötig, eingestimmt ist. Maximale TP und Angriffe trägst du selbst ein.</p>
			<h4>Bonus auf</h4>
			<div class="raster">
				{#each ZAHLEN as [k, name] (k)}
					<Feld label={name} art="zahl" platzhalter="0" bind:value={() => a.wirkung?.[k], (n: Eingabe) => setze({ [k]: n as number | undefined })} />
				{/each}
			</div>
			<h4>Fertigkeiten</h4>
			{#each zeilen as f (f)}
				<div class="fertigkeit" role="group" aria-label={f}>
					<strong>{f}</strong>
					<Haken label="Vorteil" bind:checked={() => a.wirkung?.vorteil?.includes(f) ?? false, (an) => setzeVorteil(f, an ?? false)} />
					<Feld label="Bonus" art="zahl" platzhalter="0" bind:value={() => a.wirkung?.fertigkeiten?.[f], (n: Eingabe) => setzeBonus(f, n)} />
					<button type="button" aria-label="{f} entfernen" onclick={() => weg(f)}>Entfernen</button>
				</div>
			{/each}
			<label>
				Fertigkeit hinzufügen
				<select
					onchange={(ev) => {
						const f = ev.currentTarget.value as Fertigkeit;
						// Danach steht wieder „auswählen“ da
						ev.currentTarget.value = '';
						dazu(f);
					}}
				>
					<option value="">auswählen</option>
					{#each uebrig as f (f)}<option value={f}>{f}</option>{/each}
				</select>
			</label>
			<h4>Attribut mindestens</h4>
			<div class="attribute">
				{#each ATTRIBUTE as x (x)}
					<Feld label={x} art="zahl" bind:value={() => a.wirkung?.attribute?.[x], (n: Eingabe) => setze({ attribute: { ...a.wirkung?.attribute, [x]: n as number | undefined } })} />
				{/each}
			</div>
		</div>
	</details>
</div>

<style>
	.felder {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.breit {
		grid-column: 1 / -1;
		min-width: 0;
	}
	.haken {
		display: flex;
		flex-wrap: wrap;
		column-gap: 1.5rem;
	}
	summary {
		min-height: 44px;
		padding-block: 0.6rem;
		font-weight: 600;
		cursor: pointer;
	}
	.wirkung {
		display: grid;
		gap: 0.75rem;
	}
	p,
	h4 {
		margin: 0;
	}
	h4 {
		margin-top: 0.25rem;
		font-size: 1rem;
		color: var(--gedaempft);
	}
	.raster,
	.attribute {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
		gap: 0.75rem;
	}
	.attribute {
		grid-template-columns: repeat(auto-fill, minmax(4.5rem, 1fr));
	}
	.fertigkeit {
		display: grid;
		grid-template-columns: auto minmax(4rem, 1fr) auto;
		align-items: end;
		gap: 0.25rem 0.75rem;
	}
	.fertigkeit strong {
		grid-column: 1 / -1;
	}
</style>
