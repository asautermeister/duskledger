<script lang="ts">
	import { page } from '$app/state';
	import NeuesPasswort from '#lib/components/NeuesPasswort.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let reset = $derived(data.link?.art === 'reset');
</script>

<svelte:head><title>{reset ? 'Neues Passwort' : 'Einladung'} – Duskledger</title></svelte:head>

<main class="seite schmal">
	{#if data.link?.art === 'runde' && data.nutzer}
		<h1>Einladung</h1>
		<p>{data.link.ersteller} lädt dich in die Runde <strong>{data.link.runde}</strong> ein.</p>
		<form method="POST" class="karte">
			{#if form?.fehler}<p class="fehler" role="alert">{form.fehler}</p>{/if}
			<button class="haupt" name="beitreten" value="1">Als {data.nutzer.name} beitreten</button>
			<p class="leise">Du bist nicht {data.nutzer.name}? Melde dich zuerst im <a href="/profil">Profil</a> ab und öffne den Link dann noch einmal.</p>
		</form>
	{:else if data.link}
		<h1>{reset ? 'Neues Passwort' : 'Willkommen'}</h1>
		{#if reset}
			<p>Lege ein neues Passwort für <strong>{data.link.person}</strong> fest. Alle Geräte werden dabei abgemeldet.</p>
		{:else if data.link.art === 'runde'}
			<p>{data.link.ersteller} lädt dich in die Runde <strong>{data.link.runde}</strong> ein. Leg dafür ein Konto an.</p>
			<a class="knopf" href="/login?ziel={encodeURIComponent(page.url.pathname)}">Ich habe schon ein Konto</a>
		{:else}
			<p>{data.link.ersteller} lädt dich ein, auf diesem Server als GM Runden zu leiten.</p>
		{/if}
		{#if data.nutzer && data.nutzer.name !== data.link.person}
			<p class="fehler">Du bist gerade als {data.nutzer.name} angemeldet. Danach bist du mit dem anderen Konto angemeldet.</p>
		{/if}
		<form method="POST" class="karte konto">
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

<style>
	.konto {
		margin-top: 1rem;
	}
	p {
		overflow-wrap: anywhere;
	}
</style>
