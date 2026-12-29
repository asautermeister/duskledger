<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import Abmelden from '#lib/components/Abmelden.svelte';
	import Gruppe from '#lib/components/Gruppe.svelte';
	import Klappe from '#lib/components/Klappe.svelte';
	import NeuesPasswort from '#lib/components/NeuesPasswort.svelte';
	import Passwortfeld from '#lib/components/Passwortfeld.svelte';
	import { ROLLEN } from '#lib/rollen.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let nutzer = $derived(data.nutzer!);
	// Ohne JavaScript lädt die Seite nach dem Speichern neu: Dann den Block mit der Meldung gleich öffnen
	const zuerst = untrack(() => form?.bereich ?? (data.oidc ? 'oidc' : undefined));

	const RUECKKEHR: Record<string, string> = {
		vergeben: 'Diese Anmeldung gehört schon zu einem anderen Konto auf diesem Server.',
		fehler: 'Das Verknüpfen hat nicht geklappt. Versuch es noch einmal.'
	};
</script>

{#snippet meldung(bereich: string)}
	{#if form?.bereich === bereich}
		{#if 'weiter' in form}
			<p role="status"><a href={form.weiter}>Weiter zu {data.anbieter}</a></p>
		{:else if 'fehler' in form}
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

	<Gruppe titel="Konto">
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
		{#if data.anbieter}
			<Klappe titel={data.anbieter} stand={data.verknuepft ? 'verknüpft' : 'nicht verknüpft'} offen={zuerst === 'oidc'}>
				{#if data.verknuepft}
					<form method="POST" action="?/loesen" class="stapel" {@attach enhance()}>
						<p class="leise">Du kannst dich mit {data.anbieter} oder mit dem Passwort anmelden.</p>
						{#if data.oidc === 'ok' && !form}<p class="erfolg" role="status">Verknüpft.</p>{/if}
						<button>Verknüpfung lösen</button>
					</form>
				{:else}
					<form
						method="POST"
						action="?/verknuepfen"
						class="stapel"
						{@attach enhance(() => async ({ result, update }) => {
							await update();
							if (result.type === 'success' && typeof result.data?.weiter === 'string') location.assign(result.data.weiter);
						})}
					>
						<p class="leise">Danach kannst du dich auch mit {data.anbieter} anmelden. Dein Passwort gilt weiter.</p>
						<input type="text" value={nutzer.name} autocomplete="username" readonly hidden />
						<label>Dein Passwort für Duskledger <Passwortfeld name="passwort" autocomplete="current-password" /></label>
						{#if data.oidc && RUECKKEHR[data.oidc] && !form}<p class="fehler" role="alert">{RUECKKEHR[data.oidc]}</p>{/if}
						{@render meldung('oidc')}
						<button>Mit {data.anbieter} verknüpfen</button>
					</form>
				{/if}
			</Klappe>
		{/if}
	</Gruppe>

	<Gruppe titel="Geräte">
		<Klappe titel="Andere Geräte" offen={zuerst === 'geraete'}>
			<form method="POST" action="?/geraete" class="stapel" {@attach enhance()}>
				<p class="leise">Gerät verloren? Melde alle anderen ab, dieses hier bleibt angemeldet.</p>
				{@render meldung('geraete')}
				<button>Andere Geräte abmelden</button>
			</form>
		</Klappe>
		<Klappe titel="Abmelden"><Abmelden /></Klappe>
	</Gruppe>
</main>
