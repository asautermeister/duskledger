<script lang="ts">
	import NeuesPasswort from '#lib/components/NeuesPasswort.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let reset = $derived(data.link?.art === 'reset');
</script>

<svelte:head><title>{reset ? 'Neues Passwort' : 'Einladung'} – Duskledger</title></svelte:head>

<main class="seite schmal">
	{#if data.link}
		<h1>{reset ? 'Neues Passwort' : 'Willkommen'}</h1>
		{#if reset}
			<p>Lege ein neues Passwort für <strong>{data.link.person}</strong> fest. Alle Geräte werden dabei abgemeldet.</p>
		{:else}
			<p>{data.link.ersteller} lädt dich ein, auf diesem Server als GM Runden zu leiten.</p>
		{/if}
		{#if data.nutzer && data.nutzer.name !== data.link.person}
			<p class="fehler">Du bist gerade als {data.nutzer.name} angemeldet. Danach bist du mit dem anderen Konto angemeldet.</p>
		{/if}
		<form method="POST" class="karte">
			{#if reset}
				<input type="text" value={data.link.person} autocomplete="username" readonly hidden />
			{:else}
				<label>
					Dein Name
					<input name="name" required maxlength="40" autocomplete="username" value={form?.name ?? ''} />
					<small>Damit meldest du dich später an.</small>
				</label>
			{/if}
			<NeuesPasswort min={data.min} />
			{#if form?.fehler}<p class="fehler" role="alert">{form.fehler}</p>{/if}
			<button class="haupt">{reset ? 'Passwort speichern' : 'Konto anlegen'}</button>
			{#if !reset}
				<p class="leise">
					Der Admin sieht deine Charaktere in der App nicht. Über die Datenbank und die Sicherungen des Servers könnte er sie aber lesen.
				</p>
			{/if}
		</form>
	{:else}
		<h1>Link ungültig</h1>
		<p>{form?.fehler ?? 'Dieser Link ist ungültig, abgelaufen oder schon benutzt.'} Bitte den Absender um einen neuen.</p>
		<a class="knopf" href="/">Zur Startseite</a>
	{/if}
</main>
