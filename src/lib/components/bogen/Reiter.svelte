<script module lang="ts">
	const REITER = {
		kampf: { name: 'Kampf', bild: 'M5 19 19 5M19 5h-5M19 5v5M5 14l5 5M3 21l3-3' },
		zauber: { name: 'Zauber', bild: 'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z' },
		werte: { name: 'Werte', bild: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z' },
		notizen: { name: 'Notizen', bild: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6' },
		mehr: { name: 'Mehr', bild: 'M4 7h16M4 12h16M4 17h16' }
	};
	export type ReiterName = keyof typeof REITER;
	export const istReiter = (s: string): s is ReiterName => Object.hasOwn(REITER, s);
	const alle = Object.entries(REITER) as [ReiterName, (typeof REITER)[ReiterName]][];
</script>

<script lang="ts">
	import { replaceState } from '$app/navigation';

	let { offen = $bindable(), ohneNotizen = false }: { offen: ReiterName; ohneNotizen?: boolean } = $props();
	let sichtbar = $derived(ohneNotizen ? alle.filter(([id]) => id !== 'notizen') : alle);

	function waehle(id: ReiterName) {
		if (id !== offen) scrollTo(0, 0);
		offen = id;
		// Bleibt so nach dem Neuladen und nach dem Bearbeiten offen
		replaceState(`#${id}`, {});
	}
</script>

<nav aria-label="Bogen">
	{#each sichtbar as [id, r] (id)}
		<button aria-current={id === offen ? 'page' : undefined} onclick={() => waehle(id)}>
			<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d={r.bild} />
			</svg>
			{r.name}
		</button>
	{/each}
</nav>

<style>
	nav {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(0, 1fr);
		margin-inline: -1rem;
		padding: 0.15rem 0.5rem calc(0.15rem + env(safe-area-inset-bottom));
		background: var(--violett);
	}
	button {
		flex-direction: column;
		gap: 0.15rem;
		min-height: 56px;
		padding: 0;
		font-size: 0.875rem;
		line-height: 1.2;
		color: var(--gedaempft);
		border: 0;
	}
	button[aria-current] {
		color: var(--gold);
	}
</style>
