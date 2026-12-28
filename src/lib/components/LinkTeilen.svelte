<script lang="ts">
	import { onMount } from 'svelte';

	let { url, text }: { url: string; text: string } = $props();
	let kannTeilen = $state(false);
	let kopiert = $state(false);
	let feld: HTMLInputElement;

	onMount(() => (kannTeilen = typeof navigator.share === 'function'));

	async function teile() {
		try {
			await navigator.share({ title: 'Duskledger', text, url });
		} catch {
			// abgebrochen
		}
	}
	async function kopiere() {
		try {
			await navigator.clipboard.writeText(url);
			kopiert = true;
		} catch {
			// Ohne HTTPS gibt es keine Zwischenablage: markieren, dann geht es von Hand
			feld.select();
		}
	}
</script>

<div class="stapel">
	<label>Link <input bind:this={feld} readonly value={url} onfocus={(e) => e.currentTarget.select()} /></label>
	<div class="knoepfe">
		{#if kannTeilen}<button type="button" class="haupt" onclick={teile}>Teilen</button>{/if}
		<button type="button" class={{ haupt: !kannTeilen }} onclick={kopiere}>{kopiert ? 'Kopiert' : 'Kopieren'}</button>
	</div>
	<p class="leise">Der Link wird nur jetzt angezeigt und funktioniert einmal.</p>
</div>

<style>
	.knoepfe {
		display: flex;
		gap: 0.5rem;
	}
</style>
