<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import ZauberEintrag from '#lib/components/nachschlagen/ZauberEintrag.svelte';
	import { findeZauber, gradText, ladeWerk, type Werk, type ZauberText } from '#lib/nachschlagen.ts';
	import { leseStand, leseVorrat, wirke, wirkweisen, type Wirkweise, type Zauber } from '#lib/spielstand.ts';
	import { berechne, mitVorzeichen } from '#lib/werte.ts';

	/** Ohne `bogen` nur zum Lesen */
	let { bogen, c }: { bogen?: Bogen; c: Charakter } = $props();

	let werk = $state.raw<Werk>();
	// Ohne Nachschlagewerk fehlt nur der Knopf
	ladeWerk().then((geladen) => (werk = geladen), () => {});
	let regel = $state.raw<ZauberText>();

	let w = $derived(berechne(c));
	let wach = $derived(leseStand(c).tp > 0);

	function freiText(grad: number): string {
		if (grad === 0) return 'beliebig oft';
		const platz = leseVorrat(c, { art: 'platz', grad });
		const pakt = c.zauber?.paktplaetze;
		return [
			...(platz.max ? [`${platz.frei} von ${platz.max} Plätzen frei`] : []),
			...(pakt && pakt.grad >= grad ? [`Pakt: ${leseVorrat(c, { art: 'pakt' }).frei} von ${pakt.anzahl} frei`] : [])
		].join(', ');
	}

	let gruppen = $derived.by(() => {
		const liste = (c.zauber?.liste ?? []).map((z) => ({ z, weisen: wirkweisen(c, z) }));
		const plaetze = liste.filter(({ z }) => z.kostet === undefined);
		const grade = [...new Set(plaetze.map(({ z }) => z.grad))].sort((a, b) => a - b);
		const eigene = liste.filter(({ z }) => z.kostet !== undefined);
		return [
			...grade.map((g) => ({ titel: g ? `Grad ${g}` : 'Zaubertricks', frei: freiText(g), zauber: plaetze.filter(({ z }) => z.grad === g) })),
			...(eigene.length ? [{ titel: 'Ohne Zauberplatz', frei: 'eigener Vorrat', zauber: eigene }] : [])
		];
	});

	/** Beschriftung nennt, was es kostet, sobald es nicht der Platz des eigenen Grads ist */
	function womit(z: Zauber, m: Wirkweise): string {
		if (m.art === 'ritual') return 'Als Ritual';
		if (m.art === 'pakt') return 'Mit Paktplatz';
		return m.art === 'platz' && m.grad !== z.grad ? `Mit Grad ${m.grad}` : 'Wirken';
	}
	const text = (z: Zauber, m: Wirkweise) => {
		const art = womit(z, m);
		return art === 'Wirken' ? `${z.name} gewirkt` : `${z.name} gewirkt, ${art[0].toLowerCase()}${art.slice(1)}`;
	};
	const los = (z: Zauber, m: Wirkweise) => bogen?.tue(text(z, m), (c) => wirke(c, z, m), true);
</script>

{#if gruppen.length}
	{#if w.zauberSg !== null}
		<p class="kopf">
			Zauberangriff <strong>W20{mitVorzeichen(w.zauberangriff ?? 0)}</strong>, Zauber-SG <strong>{w.zauberSg}</strong>
		</p>
	{/if}
	<div class="gruppen">
		{#each gruppen as g (g.titel)}
			<section>
				<header><h2>{g.titel}</h2><span class="leise">{g.frei}</span></header>
				{#each g.zauber as { z, weisen }, i (i)}
					<div class="zauber">
						<details>
							<summary>
								<span class="name">
									<strong>{z.name}</strong>
									{#if z.konzentration}<abbr title="Konzentration">K</abbr>{/if}
									{#if z.ritual}<abbr title="Ritual">R</abbr>{/if}
								</span>
								{#if z.kurz || z.schaden}<small>{[z.schaden, z.kurz].filter(Boolean).join(', ')}</small>{/if}
							</summary>
							<dl>
								{#if z.kostet !== undefined}
									{@render zeile('Vorrat', `${z.kostet}, noch ${leseVorrat(c, { art: 'ressource', name: z.kostet }).frei}`)}
								{/if}
								{@render zeile('Zeit', z.zeit)}
								{@render zeile('Reichweite', z.reichweite)}
								{@render zeile('Rettung', z.rettung && `${z.rettung}${w.zauberSg === null ? '' : ` gegen SG ${w.zauberSg}`}`)}
								{@render zeile('Schaden', z.schaden)}
								{@render zeile('Dauer', z.konzentration ? 'Konzentration' : undefined)}
								{@render zeile('Quelle', z.quelle)}
							</dl>
							{#if werk}
								{const treffer = $derived(findeZauber(werk, z.name))}
								{#if treffer}<button class="regel" aria-label="{z.name}: Regeltext" onclick={() => (regel = treffer)}>Regeltext</button>{/if}
							{/if}
							{#if bogen && weisen.length > 1}
								<div class="knoepfe">
									{#each weisen.slice(1) as m (JSON.stringify(m))}
										<button disabled={!wach} aria-label="{z.name}: {womit(z, m)}" onclick={() => los(z, m)}>{womit(z, m)}</button>
									{/each}
								</div>
							{/if}
						</details>
						{#if bogen}
							<button
								class="wirken"
								disabled={!wach || !weisen.length}
								aria-label="{z.name}: {weisen.length ? womit(z, weisen[0]) : 'nichts mehr übrig'}"
								onclick={() => los(z, weisen[0])}
							>
								{weisen.length ? womit(z, weisen[0]) : 'Leer'}
							</button>
						{/if}
					</div>
				{/each}
			</section>
		{/each}
	</div>
{:else}
	<p class="leise">{c.name} hat keine Zauber.</p>
{/if}

{#if regel}
	<Dialog titel={regel.name} bind:offen={() => true, () => (regel = undefined)}><div><span class="leise">{gradText(regel)}</span><ZauberEintrag z={regel} /></div></Dialog>
{/if}

{#snippet zeile(name: string, wert: string | undefined)}
	{#if wert}<div><dt>{name}</dt><dd>{wert}</dd></div>{/if}
{/snippet}

<style>
	.kopf {
		margin: 0 0 1rem;
	}
	section {
		margin-bottom: 1.5rem;
	}
	header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
		padding-bottom: 0.35rem;
		border-bottom: 2px solid var(--lila);
	}
	header span {
		text-align: right;
	}
	.zauber {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: start;
		gap: 0.75rem;
		padding-block: 0.5rem;
		border-bottom: 1px solid var(--violett);
	}
	summary {
		display: grid;
		align-content: center;
		min-height: 44px;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.name {
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.name::before {
		display: inline-block;
		width: 0.45rem;
		height: 0.45rem;
		margin-right: 0.5rem;
		content: '';
		border: solid var(--gold);
		border-width: 0 2px 2px 0;
		rotate: 45deg;
		translate: 0 -0.2rem;
	}
	details[open] .name::before {
		rotate: 225deg;
		translate: 0 0;
	}
	summary small {
		line-height: 1.35;
	}
	abbr {
		margin-left: 0.25rem;
		font-weight: 600;
		color: var(--lila-hell);
		text-decoration: none;
	}
	dl {
		margin: 0.5rem 0;
	}
	dl div {
		display: grid;
		grid-template-columns: 6rem 1fr;
	}
	dt {
		color: var(--gedaempft);
	}
	dd {
		margin: 0;
	}
	.regel {
		margin-bottom: 0.5rem;
		color: var(--gold);
	}
	.wirken {
		padding-inline: 0.75rem;
		color: var(--mitternacht);
		background: var(--lila-hell);
		border-color: var(--lila-hell);
	}
	@container bogen (min-width: 50rem) {
		.gruppen {
			columns: 2;
			column-gap: 2rem;
		}
		.zauber,
		header {
			break-inside: avoid;
		}
		header {
			break-after: avoid;
		}
	}
</style>
