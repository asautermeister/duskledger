<script lang="ts">
	import { goto } from '$app/navigation';
	import type { Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import { geraet } from '#lib/geraet.svelte.ts';
	import { alsText, dateiname } from '#lib/import.ts';

	let { id, c, offen = $bindable() }: { id: string; c: Charakter; offen: boolean } = $props();
	let meldung = $state('');
	let loeschen = $state(false);

	async function sichere() {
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

	async function kopiere() {
		try {
			await navigator.clipboard.writeText(alsText(c));
			meldung = 'In die Zwischenablage kopiert.';
		} catch {
			meldung = 'Kopieren hat nicht geklappt. Nimm bitte die Datei.';
		}
	}

	async function loesche() {
		await geraet.loesche(id);
		await goto('/', { replaceState: true });
	}
</script>

<Dialog titel="Laden und sichern" bind:offen={() => offen, (o) => ((offen = o), (loeschen = false), (meldung = ''))}>
	<div class="knoepfe">
		<button onclick={sichere}>Als Datei sichern</button>
		<button onclick={kopiere}>Kopieren</button>
		<a class="knopf" href="/import?fuer={id}">Aus Import aktualisieren</a>
	</div>
	<p class="leise">Enthält alles, auch private Notizen.</p>
	<p class="erfolg" role="status">{meldung}</p>
	{#if loeschen}
		<div class="stapel" role="alert">
			<p>{c.name} auf allen Geräten löschen? Das lässt sich nicht rückgängig machen.</p>
			<div class="knoepfe">
				<button class="haupt" onclick={() => (loeschen = false)}>Behalten</button>
				<button onclick={loesche}>Endgültig löschen</button>
			</div>
		</div>
	{:else}
		<div><button onclick={() => (loeschen = true)}>Charakter löschen</button></div>
	{/if}
</Dialog>
