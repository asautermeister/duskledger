<script lang="ts">
	import { ATTRIBUTE, FERTIGKEITEN, FERTIGKEIT_NAMEN, type Attribut, type Charakter } from '#lib/charakter.ts';
	import { wirkt, wirkungText } from '#lib/gegenstaende.ts';
	import { berechne, mitVorzeichen } from '#lib/werte.ts';

	let { c }: { c: Charakter } = $props();
	let w = $derived(berechne(c));
	let gegenstaende = $derived((c.ausruestung ?? []).filter((a) => wirkt(a) && wirkungText(a.wirkung)));

	const NAMEN: Record<Attribut, string> = { STR: 'Stärke', GES: 'Geschick', KON: 'Konstitution', INT: 'Intelligenz', WEI: 'Weisheit', CHA: 'Charisma' };
	const UEBUNG = { geuebt: 'geübt', expertise: 'Expertise' };
	const fertigkeiten = FERTIGKEIT_NAMEN.toSorted((a, b) => a.localeCompare(b, 'de'));
</script>

<div class="werte">
	<section>
		<h2>Attribute</h2>
		<div class="attribute">
			{#each ATTRIBUTE as a (a)}
				<div class="attribut">
					<span class="leise">{NAMEN[a]}</span>
					<strong>{mitVorzeichen(w.modifikatoren[a])}</strong>
					<span class="leise">Wert {w.attribute[a]}</span>
					<span class={['rettung', c.rettungswuerfe?.includes(a) && 'geuebt']}>
						<abbr title="Rettungswurf">RW</abbr>
						{mitVorzeichen(w.rettungswuerfe[a])}{#if c.rettungswuerfe?.includes(a)}<span class="nur-vorlesen">, geübt</span>{/if}
					</span>
				</div>
			{/each}
		</div>
		<dl class="liste">
			<div><dt>Übungsbonus</dt><dd>{mitVorzeichen(w.uebungsbonus)}</dd></div>
			<div><dt>Initiative</dt><dd>{mitVorzeichen(w.initiative)}</dd></div>
			<div><dt>Passive Wahrnehmung</dt><dd>{w.passiveWahrnehmung}</dd></div>
			{#if c.bewegung}<div><dt>Bewegung</dt><dd>{c.bewegung}</dd></div>{/if}
		</dl>
		{#if gegenstaende.length}
			<h2>Eingerechnete Gegenstände</h2>
			<dl class="liste">
				{#each gegenstaende as a, i (i)}<div class="gegenstand"><dt>{a.name}</dt><dd>{wirkungText(a.wirkung)}</dd></div>{/each}
			</dl>
		{/if}
	</section>
	<section>
		<h2>Fertigkeiten, W20 plus Bonus</h2>
		<dl class="liste">
			{#each fertigkeiten as f (f)}
				{const art = $derived(c.fertigkeiten?.[f])}
				<div>
					<dt>{f} <small>{FERTIGKEITEN[f]}{art ? `, ${UEBUNG[art]}` : ''}</small>{#if w.vorteile[f]}<small class="vorteil">Vorteil durch {w.vorteile[f].join(', ')}</small>{/if}</dt>
					<dd>{mitVorzeichen(w.fertigkeiten[f])}</dd>
				</div>
			{/each}
		</dl>
	</section>
</div>

<style>
	.werte,
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.75rem;
	}
	.werte {
		gap: 1.5rem;
	}
	h2 {
		font-size: 1.0625rem;
		color: var(--gedaempft);
	}
	.attribute {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
	}
	.attribut {
		position: relative;
		display: grid;
		padding: 0.6rem 0.25rem;
		line-height: 1.3;
		text-align: center;
		background: var(--violett);
		border-radius: 0.6rem;
	}
	.attribut strong {
		font-size: 1.75rem;
		line-height: 1.2;
	}
	.geuebt {
		font-weight: 600;
		color: var(--gold);
	}
	abbr {
		text-decoration: none;
	}
	.liste {
		margin: 0;
	}
	.liste div {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 2.5rem;
		border-bottom: 1px solid var(--violett);
	}
	small {
		margin-left: 0.25rem;
	}
	dd {
		margin: 0;
		font-size: 1.15rem;
		font-weight: 600;
	}
	.vorteil {
		display: block;
		margin: 0;
		color: var(--lila-hell);
	}
	.gegenstand {
		padding-block: 0.4rem;
	}
	.gegenstand dd {
		font-size: 1rem;
		text-align: right;
	}
	@container bogen (min-width: 50rem) {
		.werte {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: 2rem;
		}
	}
</style>
