<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { page } from '$app/state';
	import Kampfregeln from '#lib/components/nachschlagen/Kampfregeln.svelte';
	import Angriffe from '#lib/components/bogen/Angriffe.svelte';
	import BogenKopf from '#lib/components/bogen/BogenKopf.svelte';
	import Mehr from '#lib/components/bogen/Mehr.svelte';
	import NotizListe from '#lib/components/bogen/NotizListe.svelte';
	import Reiter, { istReiter, type ReiterName } from '#lib/components/bogen/Reiter.svelte';
	import Trefferpunkte from '#lib/components/bogen/Trefferpunkte.svelte';
	import Vorraete from '#lib/components/bogen/Vorraete.svelte';
	import Werte from '#lib/components/bogen/Werte.svelte';
	import Zauber from '#lib/components/bogen/Zauber.svelte';
	import Zustand from '#lib/components/bogen/Zustand.svelte';
	import Frischezeile from '#lib/components/Frischezeile.svelte';
	import { Frisch } from '#lib/frisch.svelte.ts';
	import type { PageProps } from './$types';

	/** Bogen eines Spielers, nur zum Lesen: Ohne `bogen` zeigen die Teile keine Knöpfe */
	let { data, params }: PageProps = $props();
	const frisch = untrack(() => new Frisch(data.stand));
	onMount(() => frisch.starte(() => `/api/runden/${params.id}/${params.charakter}?rev=${frisch.wert.rev}`, data.nutzer!.id));
	let c = $derived(frisch.wert.dokument);
	let reiter = $state<ReiterName>(istReiter(page.url.hash.slice(1)) ? (page.url.hash.slice(1) as ReiterName) : 'kampf');
</script>

<svelte:head><title>{c.name} – Duskledger</title></svelte:head>

<main class="seite breit">
	<div class="bogen">
		<BogenKopf {c} />
		<Zustand {c} />
		<div class="oben">
			<a href="/runden/{data.runde.id}">Zurück zu „{data.runde.name}“</a>
			<p class="leise">Gespielt von {frisch.wert.spieler}, nur zum Lesen</p>
			<Frischezeile {frisch} />
		</div>
		<div class="inhalt">
			{#if reiter === 'kampf'}
				<div class="kampf">
					<div>
						<Trefferpunkte {c} />
						<Vorraete {c} />
					</div>
					<div>
						<Angriffe {c} />
						<Kampfregeln />
					</div>
				</div>
			{:else if reiter === 'zauber'}
				<Zauber {c} />
			{:else if reiter === 'werte'}
				<Werte {c} />
			{:else if reiter === 'notizen'}
				<NotizListe {c} />
			{:else}
				<Mehr {c} />
			{/if}
		</div>
		<div class="fuss"><Reiter bind:offen={reiter} /></div>
	</div>
</main>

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
		display: flex;
		flex-direction: column;
		/* wie beim eigenen Bogen bis zum unteren Rand */
		min-height: calc(100dvh - 52px - 1.5rem - env(safe-area-inset-top));
		margin-bottom: calc(-1 * max(2rem, env(safe-area-inset-bottom)));
	}
	.oben {
		padding-top: 0.5rem;
	}
	.oben a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		overflow-wrap: anywhere;
	}
	.oben p {
		margin: 0;
	}
	.inhalt {
		flex: 1;
		padding-block: 1rem;
	}
	.fuss {
		position: sticky;
		bottom: 0;
	}
	@container bogen (min-width: 50rem) {
		.kampf {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			column-gap: 2rem;
		}
	}
</style>
