<script lang="ts">
	import { enhance } from '$app/forms';
	import Abmelden from '#lib/components/Abmelden.svelte';
	import NeuesPasswort from '#lib/components/NeuesPasswort.svelte';
	import Passwortfeld from '#lib/components/Passwortfeld.svelte';
	import { ROLLEN } from '#lib/rollen.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let nutzer = $derived(data.nutzer!);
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
	<p class="leise">{nutzer.name}, {ROLLEN[nutzer.rolle]}</p>

	<form method="POST" action="?/name" class="karte" {@attach enhance(() => ({ update }) => update({ reset: false }))}>
		<h2>Name</h2>
		<label>Name <input name="name" required maxlength="40" autocomplete="username" value={nutzer.name} /></label>
		<p class="leise">Mit diesem Namen meldest du dich an.</p>
		{@render meldung('name')}
		<button>Name speichern</button>
	</form>

	<form method="POST" action="?/passwort" class="karte" {@attach enhance()}>
		<h2>Passwort</h2>
		<input type="text" value={nutzer.name} autocomplete="username" readonly hidden />
		<label>Bisheriges Passwort <Passwortfeld name="bisher" autocomplete="current-password" /></label>
		<NeuesPasswort min={data.min} />
		{@render meldung('passwort')}
		<button>Passwort speichern</button>
	</form>

	<form method="POST" action="?/geraete" class="karte" {@attach enhance()}>
		<h2>Geräte</h2>
		<p class="leise">Gerät verloren? Melde alle anderen ab, dieses hier bleibt angemeldet.</p>
		{@render meldung('geraete')}
		<button>Andere Geräte abmelden</button>
	</form>

	<Abmelden />
</main>
