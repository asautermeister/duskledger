<script lang="ts">
	import type { Bogen } from '#lib/bogen.svelte.ts';
	import type { Charakter } from '#lib/charakter.ts';
	import Dialog from '#lib/components/Dialog.svelte';
	import Text from '#lib/components/nachschlagen/Text.svelte';
	import { findeZustand, ladeWerk, type Werk, type ZustandText } from '#lib/nachschlagen.ts';
	import { beendeKonzentration, leseStand } from '#lib/spielstand.ts';

	/** Ohne `bogen` nur zum Lesen */
	let { bogen, c }: { bogen?: Bogen; c: Charakter } = $props();
	let s = $derived(leseStand(c));
	let werk = $state.raw<Werk>();
	// Ohne Nachschlagewerk stehen die Zustände als einfacher Text da
	ladeWerk().then((geladen) => (werk = geladen), () => {});
	let regel = $state.raw<ZustandText>();
</script>

{#if s.konzentration}
	<div class="konzentration">
		<span>Konzentration: <strong>{s.konzentration}</strong></span>
		{#if bogen}<button onclick={() => bogen?.tue(`Konzentration auf „${s.konzentration}“ beendet`, beendeKonzentration)}>Beenden</button>{/if}
	</div>
{/if}
{#if s.zustaende.length}
	<div class="zustaende">
		<span>Zustände:</span>
		{#each s.zustaende as name (name)}
			{const treffer = $derived(werk && findeZustand(werk, name))}
			{#if treffer}<button aria-label="{name}: Regeltext" onclick={() => (regel = treffer)}>{name}</button>{:else}<strong>{name}</strong>{/if}
		{/each}
	</div>
{/if}
{#if regel}
	<Dialog titel={regel.name} bind:offen={() => true, () => (regel = undefined)}><div><Text text={regel.text} /></div></Dialog>
{/if}

<style>
	.konzentration {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-inline: -1rem;
		min-height: 46px;
		padding: 0.15rem 0.25rem 0.15rem 1rem;
		color: var(--mitternacht);
		background: var(--lila-hell);
	}
	.konzentration span {
		min-width: 0;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}
	.konzentration button {
		flex: none;
		padding-inline: 0.75rem;
		color: inherit;
		border: 0;
		text-decoration: underline;
	}
	.zustaende {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		column-gap: 0.75rem;
		min-height: 44px;
		margin-top: 0.5rem;
		color: var(--glut-hell);
	}
	.zustaende button {
		padding: 0;
		color: inherit;
		border: 0;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
	@container bogen (min-width: 50rem) {
		.konzentration {
			margin: 0.75rem 0 0;
			border-radius: 0.5rem;
		}
	}
</style>
