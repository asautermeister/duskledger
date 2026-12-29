<script lang="ts">
	import Dialog from '#lib/components/Dialog.svelte';
	import { ladeWerk, type Regel } from '#lib/nachschlagen.ts';
	import Text from './Text.svelte';

	/** Beim Öffnen aufgeklappt, weil am Tisch am häufigsten gefragt */
	const ZUERST = 'Aktionen im Kampf';

	let regeln = $state.raw<Regel[]>([]);
	ladeWerk().then((werk) => (regeln = werk.kampfregeln), () => {});
	let gruppen = $derived(
		[...new Set([ZUERST, ...regeln.map((r) => r.gruppe)])].map((g) => [g, regeln.filter((r) => r.gruppe === g)] as const)
	);
	let offen = $state(false);
</script>

{#if regeln.length}
	<button onclick={() => (offen = true)}>Kampfregeln</button>
	<Dialog titel="Kampfregeln" bind:offen>
		<div>
			{#each gruppen as [gruppe, liste] (gruppe)}
				<details class="gruppe" open={gruppe === ZUERST}>
					<summary>{gruppe}</summary>
					{#each liste as r (r.name)}
						{#if r.name === gruppe}
							<Text text={r.text} />
						{:else}
							<details>
								<summary>{r.name}</summary>
								<Text text={r.text} />
							</details>
						{/if}
					{/each}
				</details>
			{/each}
		</div>
	</Dialog>
{/if}

<style>
	details {
		border-bottom: 1px solid color-mix(in srgb, var(--gedaempft) 35%, transparent);
	}
	details details {
		margin-left: 0.75rem;
	}
	details details:last-child {
		border-bottom: 0;
	}
	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 46px;
		cursor: pointer;
		list-style: none;
		overflow-wrap: anywhere;
	}
	.gruppe > summary {
		font-weight: 600;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	summary::after {
		flex: none;
		width: 0.6rem;
		height: 0.6rem;
		margin-right: 0.2rem;
		content: '';
		border: solid var(--gold);
		border-width: 0 2px 2px 0;
		rotate: 45deg;
	}
	details[open] > summary::after {
		rotate: 225deg;
	}
</style>
