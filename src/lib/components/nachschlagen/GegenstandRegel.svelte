<script lang="ts">
	import type { Snippet } from 'svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import { findeGegenstand, ladeWerk, type Gegenstand, type Werk } from '#lib/nachschlagen.ts';
	import GegenstandEintrag from './GegenstandEintrag.svelte';

	/** Knopf zum Regeltext eines Gegenstands. Steht er nicht im SRD, erscheint nur `sonst`. */
	let { name, arten, children, sonst }: { name: string; arten?: Gegenstand['art'][]; children: Snippet; sonst?: Snippet } = $props();

	let werk = $state.raw<Werk>();
	ladeWerk().then((geladen) => (werk = geladen), () => {});
	let g = $derived(werk && findeGegenstand(werk, name, arten));
	let offen = $state(false);
</script>

{#if werk && g}
	<button class={{ schlicht: sonst }} aria-label="{name}: Regeltext" onclick={() => (offen = true)}>{@render children()}</button>
	<Dialog titel={g.name} bind:offen><div><span class="leise">{g.gruppe ?? g.art}</span><GegenstandEintrag {g} {werk} /></div></Dialog>
{:else}
	{@render sonst?.()}
{/if}

<style>
	button {
		color: var(--gold);
	}
	.schlicht {
		justify-content: start;
		/* 44 px zum Tippen, ohne die Zeile höher zu machen */
		margin-block: -0.65rem;
		padding: 0;
		color: inherit;
		text-align: left;
		text-decoration: underline;
		text-decoration-color: var(--gold);
		text-underline-offset: 0.25em;
		border: 0;
	}
</style>
