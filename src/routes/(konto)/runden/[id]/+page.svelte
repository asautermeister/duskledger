<script lang="ts">
	import { enhance } from '$app/forms';
	import Dialog from '#lib/components/Dialog.svelte';
	import Klappe from '#lib/components/Klappe.svelte';
	import LinkTeilen from '#lib/components/LinkTeilen.svelte';
	import Uebersicht from '#lib/components/runde/Uebersicht.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let runde = $derived(data.runde);
	let neu = $derived(form && 'neu' in form ? form.neu : null);
	let drin = $derived(data.eigene.filter((c) => c.runde_id === runde.id));
	let frei = $derived(data.eigene.filter((c) => c.runde_id !== runde.id));

	/** Wen der GM gerade entfernen will */
	let weg = $state.raw<{ id: number; name: string }>();
	let entfernen = $state(false);
	let beenden = $state(false);

	const datum = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
	const steckbrief = (c: { name: string; volk: string; klassen: string }) => [c.name, c.volk, c.klassen].filter(Boolean).join(', ');
</script>

{#snippet meldung(bereich: string)}
	{#if form?.bereich === bereich && 'fehler' in form}<p class="fehler" role="alert">{form.fehler}</p>{/if}
{/snippet}

<svelte:head><title>{runde.name} – Duskledger</title></svelte:head>

<main class={['seite', data.gm && 'breit']}>
	<h1>{runde.name}</h1>

	{#if data.gm}
		{#key runde.id}
			<Uebersicht id={runde.id} konto={data.nutzer!.id} anfang={data.gm.uebersicht} portraits={data.gm.portraits} />
		{/key}

		<div class="karte klappen">
			<Klappe
				titel="Einladen"
				stand={data.gm.links.length === 1 ? '1 Link offen' : data.gm.links.length ? `${data.gm.links.length} Links offen` : undefined}
				offen={form?.bereich === 'einladen' || !data.mitglieder.length}
			>
				<div class="stapel">
					{#if neu}
						{#key neu.url}
							<section class="stapel neu" role="status">
								<h4>Einladung{neu.name ? ` für ${neu.name}` : ''}</h4>
								<p>Schicke diesen Link weiter. Er gilt {data.gm.tage} Tage für eine Person.</p>
								<LinkTeilen url={neu.url} text={`Du bist zur Runde „${runde.name}“ in Duskledger eingeladen:`} />
							</section>
						{/key}
					{/if}
					{#if data.gm.darfEinladen}
						<form method="POST" action="?/einladen" class="stapel" {@attach enhance()}>
							<label>
								Für wen? <input name="notiz" maxlength="80" autocomplete="off" />
								<small>Nur als Notiz für dich, darf leer bleiben. Jeder Spieler braucht einen eigenen Link.</small>
							</label>
							{@render meldung('einladen')}
							<button class={{ haupt: !neu }}>Link erstellen</button>
						</form>
					{:else}
						<p class="leise">Der Admin hat dir das Leiten von Runden entzogen. Diese Runde behältst du, einladen kannst du niemanden mehr.</p>
					{/if}
					{#if data.gm.links.length}
						<ul>
							{#each data.gm.links as l (l.id)}
								<li>
									<span>{l.notiz ?? 'Ohne Notiz'} <small>offen bis {datum(l.ablauf)}</small></span>
									<form method="POST" action="?/widerrufen" {@attach enhance()}>
										<button name="id" value={l.id} aria-label="Link{l.notiz ? ` für ${l.notiz}` : ''} widerrufen">Widerrufen</button>
									</form>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</Klappe>
			<Klappe titel="Spieler" stand={String(data.mitglieder.length)} offen={form?.bereich === 'spieler'}>
				{@render meldung('spieler')}
				<ul>
					{#each data.mitglieder as m (m.id)}
						<li>
							<span>{m.name} <small>{m.charaktere.map((c) => c.name).join(', ') || 'noch kein Charakter'}</small></span>
							<button
								aria-label="{m.name} entfernen"
								onclick={() => {
									weg = m;
									entfernen = true;
								}}>Entfernen</button
							>
						</li>
					{:else}
						<li class="leise">Noch niemand. Lade deine Spieler mit einem Link ein.</li>
					{/each}
				</ul>
			</Klappe>
			<Klappe titel="Runde" offen={form?.bereich === 'runde'}>
				<div class="stapel">
					<form method="POST" action="?/name" class="stapel" {@attach enhance(() => ({ update }) => update({ reset: false }))}>
						<label>Name <input name="name" required maxlength="60" autocomplete="off" value={runde.name} /></label>
						{@render meldung('runde')}
						<button>Name speichern</button>
					</form>
					<button class="fehler" onclick={() => (beenden = true)}>Runde löschen</button>
				</div>
			</Klappe>
		</div>
	{:else}
		<p class="leise">Geleitet von {runde.gm}</p>

		<section class="karte">
			<h2>Deine Charaktere</h2>
			{#if drin.length}
				<ul>
					{#each drin as c (c.id)}
						<li>
							<a href="/charakter/{c.id}">{c.name}</a>
							<form method="POST" action="?/heraus" {@attach enhance()}>
								<button name="charakter" value={c.id} aria-label="{c.name} herausnehmen">Herausnehmen</button>
							</form>
						</li>
					{/each}
				</ul>
			{/if}
			{#if frei.length}
				<form method="POST" action="?/hinein" class="stapel" {@attach enhance()}>
					<label>
						{drin.length ? 'Noch einen Charakter hineinstellen' : 'Mit wem spielst du?'}
						<select name="charakter">
							{#each frei as c (c.id)}<option value={c.id}>{c.name}{c.runde ? ` (jetzt in „${c.runde}“)` : ''}</option>{/each}
						</select>
					</label>
					<button class={{ haupt: !drin.length }}>In die Runde stellen</button>
				</form>
			{:else if !drin.length}
				<p>Du hast noch keinen Charakter auf dem Server. Leg einen an oder importiere ihn, dann kannst du ihn hier in die Runde stellen.</p>
				<div class="knoepfe">
					<a class="knopf haupt" href="/import">Charakter importieren</a>
					<a class="knopf" href="/charakter/neu">Neu anlegen</a>
				</div>
			{/if}
			{@render meldung('charaktere')}
			<p class="leise">
				{runde.gm} sieht den ganzen Bogen, kann aber nichts ändern. Notizen und Geschichte bleiben privat, bis du sie freigibst. Mitspieler sehen nur Name, Volk und Klasse.
			</p>
		</section>

		<section class="karte">
			<h2>Mitspieler</h2>
			<ul>
				{#each data.mitglieder.filter((m) => m.id !== data.nutzer!.id) as m (m.id)}
					<li>
						<div>
							<strong>{m.name}</strong>
							{#each m.charaktere as c, i (i)}<small>{steckbrief(c)}</small>{:else}<small>noch kein Charakter</small>{/each}
						</div>
					</li>
				{:else}
					<li class="leise">Außer dir ist noch niemand dabei.</li>
				{/each}
			</ul>
		</section>

		<button onclick={() => (beenden = true)}>Runde verlassen</button>
	{/if}
</main>

<Dialog titel="{weg?.name} entfernen?" bind:offen={entfernen}>
	<p>Du siehst die Charaktere von {weg?.name} dann nicht mehr. Bei {weg?.name} bleiben sie erhalten.</p>
	<form method="POST" action="?/entfernen" class="knoepfe" {@attach enhance(() => ({ update }) => ((entfernen = false), update()))}>
		<button type="button" class="haupt" onclick={() => (entfernen = false)}>Behalten</button>
		<button name="id" value={weg?.id}>Entfernen</button>
	</form>
</Dialog>

<Dialog titel={runde.leite ? 'Runde löschen?' : 'Runde verlassen?'} bind:offen={beenden}>
	{#if runde.leite}
		<p>„{runde.name}“ verschwindet für alle, offene Einladungen gelten nicht mehr. Die Charaktere bleiben bei ihren Spielern.</p>
	{:else}
		<p>{runde.gm} sieht deine Charaktere dann nicht mehr. Zurück kommst du nur mit einem neuen Einladungslink.</p>
	{/if}
	<form method="POST" action={runde.leite ? '?/loeschen' : '?/verlassen'} class="knoepfe" {@attach enhance()}>
		<button type="button" class="haupt" onclick={() => (beenden = false)}>{runde.leite ? 'Behalten' : 'Bleiben'}</button>
		<button>{runde.leite ? 'Endgültig löschen' : 'Verlassen'}</button>
	</form>
</Dialog>

<style>
	.klappen {
		gap: 0;
		max-width: 44rem;
		padding: 0 1.25rem;
	}
	.neu {
		padding: 1rem;
		border-radius: 0.5rem;
		outline: 2px solid var(--gold);
	}
	h1 {
		overflow-wrap: anywhere;
	}
	h4 {
		margin: 0;
		font-size: 1rem;
	}
	ul {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 56px;
		padding-block: 0.4rem;
		overflow-wrap: anywhere;
	}
	li + li {
		border-top: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
	}
	li small {
		display: block;
	}
	li button {
		flex: none;
	}
	li a {
		display: flex;
		flex: 1;
		align-items: center;
		min-height: 44px;
	}
</style>
