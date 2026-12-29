<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import GegenstandRegel from '#lib/components/nachschlagen/GegenstandRegel.svelte';
	import { leseVorrat, verbrauche } from '#lib/spielstand.ts';
	import { kritisch, mitVorzeichen } from '#lib/werte.ts';

	/** Ohne `bogen` nur zum Lesen */
	let { bogen, c }: { bogen?: Bogen; c: Charakter } = $props();

	let zusatz = $derived(
		(c.trefferZusatz ?? []).map((z) => ({ ...z, frei: z.kostet === undefined ? null : leseVorrat(c, { art: 'ressource', name: z.kostet }).frei }))
	);

	const setzeEin = (zusatz: string, name: string) => bogen?.tue(`${zusatz} eingesetzt`, (c) => verbrauche(c, { art: 'ressource', name }));
</script>

{#if c.angriffe?.length}
	<section>
		<h2>Angriffe</h2>
		{#each c.angriffe as a, i (i)}
			<details name="angriff">
				<summary>
					<span class="name">{a.name}</span>
					<span class="wurf">W20{mitVorzeichen(a.bonus)}, {a.schaden}</span>
				</summary>
				<dl>
					<div><dt>Angriff</dt><dd>W20{mitVorzeichen(a.bonus)} gegen die RK</dd></div>
					<div><dt>Schaden</dt><dd>{a.schaden} {a.art ?? ''}</dd></div>
					<div><dt>Kritisch</dt><dd>{kritisch(a.schaden)} {a.art ?? ''}</dd></div>
					{#if a.reichweite}<div><dt>Reichweite</dt><dd>{a.reichweite}</dd></div>{/if}
				</dl>
				{#if a.notiz}<p class="leise">{a.notiz}</p>{/if}
				<div class="regel"><GegenstandRegel name={a.name} arten={['Waffe']}>Regeltext</GegenstandRegel></div>
				{#if zusatz.length}
					<h3>Erst nach dem Treffer</h3>
					{#each zusatz as z, j (j)}
						<div class="zusatz">
							<p>
								<strong>{z.name}:</strong> {z.schaden} {z.art ?? ''}, kritisch {kritisch(z.schaden)}
								{#if z.notiz}<small>{z.notiz}</small>{/if}
							</p>
							{#if bogen && z.kostet !== undefined}
								<button disabled={!z.frei} aria-label="{z.name} einsetzen, noch {z.frei} {z.kostet}" onclick={() => setzeEin(z.name, z.kostet!)}>
									Einsetzen ({z.frei})
								</button>
							{/if}
						</div>
					{/each}
				{/if}
			</details>
		{/each}
	</section>
{/if}

<style>
	section {
		display: grid;
		gap: 0.5rem;
	}
	h2 {
		font-size: 1.0625rem;
		color: var(--gedaempft);
	}
	p {
		margin: 0;
	}
	details {
		padding-inline: 1rem;
		background: var(--violett);
		border-radius: 0.6rem;
	}
	details[open] {
		padding-bottom: 0.75rem;
	}
	summary {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 46px;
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
		translate: 0 -0.15rem;
	}
	details[open] summary::after {
		rotate: 225deg;
		translate: 0 0.15rem;
	}
	.name {
		flex: 1;
		min-width: 0;
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.wurf {
		white-space: nowrap;
	}
	.regel:not(:empty) {
		margin-top: 0.5rem;
	}
	dl,
	dd {
		margin: 0;
	}
	dl div {
		display: grid;
		grid-template-columns: 6.5rem 1fr;
	}
	dt {
		color: var(--gedaempft);
	}
	dd {
		font-weight: 600;
	}
	h3 {
		margin: 0.75rem 0 0.25rem;
		font-size: 1rem;
		color: var(--glut-hell);
	}
	.zusatz {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding-block: 0.25rem;
	}
	.zusatz button {
		flex: none;
	}
	small {
		display: block;
	}
</style>
