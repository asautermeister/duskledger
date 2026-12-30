<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { page } from '$app/state';
	import { Bogen } from '#lib/bogen.svelte.ts';
	import Angriffe from '#lib/components/bogen/Angriffe.svelte';
	import BogenKopf from '#lib/components/bogen/BogenKopf.svelte';
	import Mehr from '#lib/components/bogen/Mehr.svelte';
	import Notizen from '#lib/components/bogen/Notizen.svelte';
	import Kampfregeln from '#lib/components/nachschlagen/Kampfregeln.svelte';
	import Rasten from '#lib/components/bogen/Rasten.svelte';
	import Reiter, { istReiter, type ReiterName } from '#lib/components/bogen/Reiter.svelte';
	import Sichern from '#lib/components/bogen/Sichern.svelte';
	import Stufenaufstieg from '#lib/components/bogen/Stufenaufstieg.svelte';
	import Trefferpunkte from '#lib/components/bogen/Trefferpunkte.svelte';
	import Vorraete from '#lib/components/bogen/Vorraete.svelte';
	import Werte from '#lib/components/bogen/Werte.svelte';
	import Zauber from '#lib/components/bogen/Zauber.svelte';
	import Zuletzt from '#lib/components/bogen/Zuletzt.svelte';
	import Zustand from '#lib/components/bogen/Zustand.svelte';
	import { geraet } from '#lib/geraet.svelte.ts';
	import { Schreiber } from '#lib/schreiber.svelte.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
	let c = $derived(geraet.hole(params.id));
	let bogen = $derived(new Bogen(params.id));
	let schreiber = $derived(new Schreiber(params.id));
	let sichern = $state(false);
	let reiter = $state<ReiterName>(istReiter(page.url.hash.slice(1)) ? (page.url.hash.slice(1) as ReiterName) : 'kampf');
	/** iPad quer: Die Notizen stehen dauerhaft rechts. Dieselbe Breite steht unten im Stil. */
	const breit = new MediaQuery('min-width: 64rem');
	let gezeigt = $derived(breit.current && reiter === 'notizen' ? 'kampf' : reiter);

	const BEARBEITEN: Partial<Record<ReiterName, string>> = { kampf: 'Kampf bearbeiten', zauber: 'Zauber bearbeiten', werte: 'Werte bearbeiten', mehr: 'Mehr bearbeiten' };
</script>

<svelte:head><title>{c?.name ?? 'Charakter'} – Duskledger</title></svelte:head>

{#if c}
	<div class="seiten">
		<div class="bogen">
			<BogenKopf {c} sichern={() => (sichern = true)} />
			<Zustand {bogen} {c} />
			<Sichern id={params.id} {c} bind:offen={sichern} />
			<div class="inhalt">
				{#if gezeigt === 'kampf'}
					<div class="kampf">
						<div>
							<Trefferpunkte {bogen} {c} />
							<Vorraete {bogen} {c} />
						</div>
						<div>
							<Angriffe {bogen} {c} />
							<Rasten {bogen} {c} />
							<Kampfregeln />
						</div>
					</div>
				{:else if gezeigt === 'zauber'}
					<Zauber {bogen} {c} />
				{:else if gezeigt === 'werte'}
					<Werte {c} />
				{:else if gezeigt === 'notizen'}
					<Notizen {schreiber} {c} />
				{:else}
					<Mehr {c} aendere={(tu) => geraet.aendere(params.id, tu)} />
					<Stufenaufstieg {c} bearbeiten="/charakter/{params.id}/bearbeiten" />
				{/if}
				{#if BEARBEITEN[gezeigt]}
					<a class="knopf bearbeiten" href="/charakter/{params.id}/bearbeiten#{gezeigt}">{BEARBEITEN[gezeigt]}</a>
				{/if}
				{#if geraet.konto?.foto && (gezeigt === 'zauber' || gezeigt === 'mehr')}
					<a class="knopf bearbeiten" href="/charakter/{params.id}/foto">Aus Buchseite hinzufügen</a>
				{/if}
			</div>
			<div class="fuss">
				{#if gezeigt === 'kampf' || gezeigt === 'zauber'}<Zuletzt {bogen} />{/if}
				<Reiter bind:offen={() => gezeigt, (r) => (reiter = r)} ohneNotizen={breit.current} />
			</div>
		</div>
		{#if breit.current}
			<aside aria-label="Notizen"><Notizen {schreiber} {c} /></aside>
		{/if}
	</div>
{:else}
	<h1>Nicht gefunden</h1>
	<p>Diesen Charakter gibt es auf diesem Gerät nicht. Vielleicht ist er noch nicht übertragen.</p>
	<a class="knopf" href="/">Zu deinen Charakteren</a>
{/if}

<style>
	.kampf,
	.kampf > div {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
		gap: 1rem;
	}
	.bogen {
		container: bogen / inline-size;
		min-width: 0;
		display: flex;
		flex-direction: column;
		/* Bis zum unteren Rand, auch bei wenig Inhalt: Kopf der App 52 px, Innenabstand der Seite 1,5rem */
		min-height: calc(100dvh - 52px - 1.5rem - env(safe-area-inset-top));
		margin-bottom: calc(-1 * max(2rem, env(safe-area-inset-bottom)));
	}
	.inhalt {
		flex: 1;
		padding-block: 1rem;
	}
	.bearbeiten {
		display: flex;
		margin-top: 1rem;
		color: var(--gold);
	}
	.fuss {
		position: sticky;
		bottom: 0;
	}
	@media (min-width: 64rem) {
		.seiten {
			display: grid;
			grid-template-columns: 26rem minmax(0, 1fr);
			gap: 2.5rem;
		}
		aside {
			position: sticky;
			top: 0;
			align-self: start;
			height: calc(100dvh - 52px - env(safe-area-inset-top));
			margin-top: -1.5rem;
			padding: 1rem 0.25rem;
			/* Nur nach unten: Ein zu breites Feld soll die Notizen nicht seitlich verschieben */
			overflow: hidden auto;
		}
	}
	@container bogen (min-width: 50rem) {
		.kampf {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: 2rem;
		}
	}
</style>
