<script lang="ts">
	import { goto } from '$app/navigation';
	import type { Charakter } from '#lib/charakter.ts';
	import Portrait from '#lib/components/Portrait.svelte';
	import { geraet } from '#lib/geraet.svelte.ts';
	import { alsText, dateiname, klassenText } from '#lib/import.ts';
	import { leseStand } from '#lib/spielstand.ts';
	import { berechne, mitVorzeichen } from '#lib/werte.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
	let c = $derived(geraet.hole(params.id));
	let meldung = $state('');
	let loeschen = $state(false);

	function werte(c: Charakter): [string, string | number][] {
		const w = berechne(c);
		return [
			['TP', `${leseStand(c).tp}/${c.tp.max}`],
			['RK', c.rk ?? '–'],
			['Initiative', mitVorzeichen(w.initiative)],
			['Zauber-SG', w.zauberSg ?? '–'],
			['Passive Wahrnehmung', w.passiveWahrnehmung]
		];
	}

	async function sichere(c: Charakter) {
		const datei = new File([alsText(c)], dateiname(c), { type: 'application/json' });
		// Auf iPad und Handy über das Teilen-Menü, Downloads klappen dort in der installierten App nicht überall
		if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
			try {
				await navigator.share({ files: [datei] });
				return;
			} catch (e) {
				if ((e as Error).name === 'AbortError') return;
			}
		}
		const url = URL.createObjectURL(datei);
		const a = Object.assign(document.createElement('a'), { href: url, download: datei.name });
		a.click();
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	}

	async function kopiere(c: Charakter) {
		try {
			await navigator.clipboard.writeText(alsText(c));
			meldung = 'In die Zwischenablage kopiert.';
		} catch {
			meldung = 'Kopieren hat nicht geklappt. Nimm bitte die Datei.';
		}
	}

	async function loesche() {
		await geraet.loesche(params.id);
		await goto('/', { replaceState: true });
	}
</script>

<svelte:head><title>{c?.name ?? 'Charakter'} – Duskledger</title></svelte:head>

{#if c}
	<div class="titel">
		<Portrait {c} groesse={80} />
		<div>
			<h1>{c.name}</h1>
			<p class="leise">{c.volk}, {klassenText(c)}</p>
		</div>
	</div>

	<dl class="karte">
		{#each werte(c) as [name, wert] (name)}<div><dt>{name}</dt><dd>{wert}</dd></div>{/each}
	</dl>
	<p class="leise">Der ganze Bogen kommt in einem der nächsten Schritte.</p>

	<section class="karte">
		<h2>Laden und sichern</h2>
		<div class="knoepfe">
			<button onclick={() => sichere(c)}>Als Datei sichern</button>
			<button onclick={() => kopiere(c)}>Kopieren</button>
			<a class="knopf" href="/import?fuer={params.id}">Aus Import aktualisieren</a>
		</div>
		<p class="leise">Enthält alles, auch private Notizen.</p>
		<p class="erfolg" role="status">{meldung}</p>
	</section>

	{#if loeschen}
		<section class="karte" role="alert">
			<p>{c.name} auf allen Geräten löschen? Das lässt sich nicht rückgängig machen.</p>
			<div class="knoepfe">
				<button class="haupt" onclick={() => (loeschen = false)}>Behalten</button>
				<button onclick={loesche}>Endgültig löschen</button>
			</div>
		</section>
	{:else}
		<button onclick={() => (loeschen = true)}>Charakter löschen</button>
	{/if}
{:else}
	<h1>Nicht gefunden</h1>
	<p>Diesen Charakter gibt es auf diesem Gerät nicht. Vielleicht ist er noch nicht übertragen.</p>
	<a class="knopf" href="/">Zu deinen Charakteren</a>
{/if}

<style>
	.titel {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-bottom: 1rem;
	}
	.titel div {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	h1 {
		margin: 0;
		font-size: clamp(1.5rem, 6vw, 2rem);
	}
	.titel p {
		margin: 0;
	}
	dl {
		grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr));
	}
	dt {
		font-size: 0.95rem;
		color: var(--gedaempft);
	}
	dd {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 600;
	}
</style>
