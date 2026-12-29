<script lang="ts">
	import { enhance } from '$app/forms';
	import Gruppe from '#lib/components/Gruppe.svelte';
	import Klappe from '#lib/components/Klappe.svelte';
	import LinkTeilen from '#lib/components/LinkTeilen.svelte';
	import { ROLLEN } from '#lib/rollen.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let neu = $derived(form && 'neu' in form ? form.neu : null);
	const datum = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
	let offene = $derived(data.links.filter((l) => l.stand === 'offen').length);
	// Das Ergebnis steht oben, der Knopf dazu vielleicht weit unten
	const zeige = (knoten: HTMLElement) => knoten.scrollIntoView({ block: 'nearest' });
</script>

<svelte:head><title>Verwaltung – Duskledger</title></svelte:head>

<main class="seite">
	<h1>Verwaltung</h1>

	{#if form && 'fehler' in form}<p class="fehler" role="alert" {@attach zeige}>{form.fehler}</p>{/if}

	{#if neu}
		{#key neu.url}
			<section class="karte neu" role="status" {@attach zeige}>
				<h2>{neu.art === 'reset' ? `Neues Passwort für ${neu.name}` : `Einladung${neu.name ? ` für ${neu.name}` : ''}`}</h2>
				<p>Schicke diesen Link weiter. Er gilt {data.tage[neu.art]} Tage.</p>
				<LinkTeilen
					url={neu.url}
					text={neu.art === 'reset' ? 'Hier kannst du ein neues Passwort für Duskledger festlegen:' : 'Du bist als GM zu Duskledger eingeladen:'}
				/>
			</section>
		{/key}
	{/if}

	<Gruppe titel="Einladungen">
		<Klappe titel="GM einladen">
			<form method="POST" action="?/einladen" class="stapel" {@attach enhance()}>
				<label>Für wen? <input name="notiz" maxlength="80" autocomplete="off" /><small>Nur als Notiz für dich, darf leer bleiben.</small></label>
				<button class="haupt">Link erstellen</button>
			</form>
		</Klappe>
		{#if data.links.length}
			<Klappe titel="Links" stand={offene ? `${offene} offen` : 'keiner offen'}>
				<ul>
					{#each data.links as l (l.id)}
						<li>
							<div>
								<strong>{l.art === 'reset' ? `Neues Passwort für ${l.person}` : `GM-Einladung${l.notiz ? ` für ${l.notiz}` : ''}`}</strong>
								<span class="leise">
									{l.stand === 'offen' ? `offen bis ${datum(l.ablauf)}` : l.stand === 'benutzt' ? `benutzt von ${l.benutzt_von}` : l.stand}
								</span>
							</div>
							{#if l.stand === 'offen'}
								<form method="POST" action="?/widerrufen" {@attach enhance()}>
									<input type="hidden" name="id" value={l.id} />
									<button>Widerrufen</button>
								</form>
							{/if}
						</li>
					{/each}
				</ul>
			</Klappe>
		{/if}
	</Gruppe>

	<Gruppe titel="Konten">
		{#each data.konten as k (k.id)}
			<Klappe titel={k.name} stand={k.gesperrt ? 'gesperrt' : ROLLEN[k.rolle]} warnt={k.gesperrt}>
				{#if k.rolle === 'admin'}
					<p class="leise">Das Admin-Konto lässt sich hier nicht ändern. Name und Passwort stehen im <a href="/profil">Profil</a>.</p>
				{:else}
					<form method="POST" class="knoepfe" {@attach enhance()}>
						<input type="hidden" name="id" value={k.id} />
						{#if k.gesperrt}
							<button formaction="?/sperren" name="gesperrt" value="0">Entsperren</button>
						{:else}
							<button formaction="?/rolle" name="rolle" value={k.rolle === 'gm' ? 'spieler' : 'gm'}>
								{k.rolle === 'gm' ? 'Zum Spieler machen' : 'Zum GM machen'}
							</button>
							<button formaction="?/reset">Neues Passwort</button>
							<button formaction="?/sperren" name="gesperrt" value="1">Sperren</button>
						{/if}
					</form>
				{/if}
			</Klappe>
		{/each}
	</Gruppe>
</main>

<style>
	.neu {
		outline: 2px solid var(--gold);
	}
	ul {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		padding: 0.75rem 0;
		overflow-wrap: anywhere;
	}
	li + li {
		border-top: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
	}
</style>
