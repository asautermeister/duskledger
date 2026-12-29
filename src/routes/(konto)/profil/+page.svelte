<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import Abmelden from '#lib/components/Abmelden.svelte';
	import Klappe from '#lib/components/Klappe.svelte';
	import NeuesPasswort from '#lib/components/NeuesPasswort.svelte';
	import Passwortfeld from '#lib/components/Passwortfeld.svelte';
	import { ROLLEN } from '#lib/rollen.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let nutzer = $derived(data.nutzer!);
	// Ohne JavaScript lädt die Seite nach dem Speichern neu: Dann den Block mit der Meldung gleich öffnen
	const zuerst = untrack(() => form?.bereich);
</script>

{#snippet meldung(bereich: string)}
	{#if form?.bereich === bereich}
		{#if 'fehler' in form}
			<p class="fehler" role="alert">{form.fehler}</p>
		{:else}
			<p class="erfolg" role="status">{form.erfolg}</p>
		{/if}
	{/if}
{/snippet}

<svelte:head><title>Profil – Duskledger</title></svelte:head>

<main class="seite">
	<h1>Profil</h1>
	<p class="leise">{ROLLEN[nutzer.rolle]}</p>

	<section aria-labelledby="konto">
		<h2 id="konto">Konto</h2>
		<div class="karte">
			<Klappe titel="Name" stand={nutzer.name} offen={zuerst === 'name'}>
				<form method="POST" action="?/name" class="stapel" {@attach enhance(() => ({ update }) => update({ reset: false }))}>
					<label>Name <input name="name" required maxlength="40" autocomplete="username" value={nutzer.name} /></label>
					<p class="leise">Mit diesem Namen meldest du dich an.</p>
					{@render meldung('name')}
					<button>Name speichern</button>
				</form>
			</Klappe>
			<Klappe titel="Passwort" offen={zuerst === 'passwort'}>
				<form method="POST" action="?/passwort" class="stapel" {@attach enhance()}>
					<input type="text" value={nutzer.name} autocomplete="username" readonly hidden />
					<label>Bisheriges Passwort <Passwortfeld name="bisher" autocomplete="current-password" /></label>
					<NeuesPasswort min={data.min} />
					{@render meldung('passwort')}
					<button>Passwort speichern</button>
				</form>
			</Klappe>
		</div>
	</section>

	<section aria-labelledby="geraete">
		<h2 id="geraete">Geräte</h2>
		<div class="karte">
			<Klappe titel="Andere Geräte" offen={zuerst === 'geraete'}>
				<form method="POST" action="?/geraete" class="stapel" {@attach enhance()}>
					<p class="leise">Gerät verloren? Melde alle anderen ab, dieses hier bleibt angemeldet.</p>
					{@render meldung('geraete')}
					<button>Andere Geräte abmelden</button>
				</form>
			</Klappe>
			<Klappe titel="Abmelden"><Abmelden /></Klappe>
		</div>
	</section>
</main>

<style>
	h2 {
		margin: 1.5rem 0 0.5rem;
		font-size: 1.0625rem;
		color: var(--gedaempft);
	}
	.karte {
		gap: 0;
		padding: 0 1.25rem;
	}
</style>
