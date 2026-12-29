<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';
	import { attributWerte } from '#lib/gegenstaende.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import { gibZurueck, leseVorrat, verbrauche, type Vorrat } from '#lib/spielstand.ts';
	import { mitVorzeichen, modifikator } from '#lib/werte.ts';

	/** Ohne `bogen` nur zum Lesen */
	let { bogen, c }: { bogen?: Bogen; c: Charakter } = $props();

	/** Mehr Punkte passen auf dem Handy nicht in eine Zeile, dann steht dort nur die Zahl */
	const MAX_PUNKTE = 6;

	let zeilen = $derived.by(() => {
		const pakt = c.zauber?.paktplaetze;
		const kon = modifikator(attributWerte(c).KON);
		const alle: { v: Vorrat; name: string; magie?: boolean }[] = [
			...(c.ressourcen ?? []).map((r) => ({ v: { art: 'ressource', name: r.name } as const, name: r.wuerfel ? `${r.name}, ${r.wuerfel}` : r.name })),
			...(c.zauber?.plaetze ?? []).map((_, i) => ({ v: { art: 'platz', grad: i + 1 } as const, name: `Zauberplätze Grad ${i + 1}`, magie: true })),
			...(pakt ? [{ v: { art: 'pakt' } as const, name: `Paktplätze Grad ${pakt.grad}`, magie: true }] : []),
			...c.klassen.map((k) => ({
				v: { art: 'trefferwuerfel', klasse: k.klasse } as const,
				name: `Trefferwürfel${c.klassen.length > 1 ? ` ${k.klasse}` : ''}, W${k.trefferwuerfel ?? 8}${kon ? mitVorzeichen(kon) : ''}`
			}))
		];
		return alle.map((z) => ({ ...z, ...leseVorrat(c, z.v) })).filter((z) => z.max > 0);
	});
</script>

<ul class={{ lesend: !bogen }}>
	<!-- Namen können doppelt vorkommen, deshalb nach Stelle -->
	{#each zeilen as z, i (i)}
		<li>
			<span class="name">{z.name}</span>
			<span class={['frei', z.magie && 'magie']}>
				{#if z.max <= MAX_PUNKTE}
					{#each { length: z.max }, p}<i class={{ voll: p < z.frei }} aria-hidden="true"></i>{/each}
					<span class="nur-vorlesen">{z.frei} von {z.max} übrig</span>
				{:else}
					<strong>{z.frei}</strong> / {z.max}
				{/if}
			</span>
			{#if bogen}
				<button disabled={z.frei === 0} aria-label="{z.name}: eins verbrauchen" onclick={() => bogen?.tue(`${z.name}: eins verbraucht`, (c) => verbrauche(c, z.v))}>−</button>
				<button disabled={z.verbraucht === 0} aria-label="{z.name}: eins zurückgeben" onclick={() => bogen?.tue(`${z.name}: eins zurückgegeben`, (c) => gibZurueck(c, z.v))}>+</button>
			{/if}
		</li>
	{/each}
</ul>

<style>
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		position: relative;
		display: grid;
		grid-template-columns: 1fr auto 44px 44px;
		align-items: center;
		gap: 0.4rem;
		padding-block: 2px;
		border-bottom: 1px solid var(--violett);
	}
	.lesend li {
		grid-template-columns: 1fr auto;
		min-height: 44px;
	}
	.name {
		min-width: 0;
		line-height: 1.2;
		overflow-wrap: break-word;
		hyphens: auto;
	}
	.frei {
		display: flex;
		align-items: baseline;
		gap: 0.3rem;
		margin-right: 0.25rem;
		white-space: nowrap;
	}
	i {
		width: 0.95rem;
		height: 0.95rem;
		border: 2px solid var(--gold);
		border-radius: 50%;
	}
	.voll {
		background: var(--gold);
	}
	.magie i {
		border-color: var(--lila-hell);
	}
	.magie .voll {
		background: var(--lila-hell);
	}
	button {
		padding: 0;
		font-size: 1.4rem;
		background: var(--violett);
		border-color: transparent;
	}
</style>
