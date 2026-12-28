<script lang="ts">
	import type { Snippet } from 'svelte';

	let { titel, offen = $bindable(), children }: { titel: string; offen: boolean; children: Snippet } = $props();
	const id = $props.id();
</script>

{#if offen}
	<dialog aria-labelledby={id} onclose={() => (offen = false)} {@attach (d) => d.showModal()}>
		<div class="stapel">
			<header>
				<h2 {id}>{titel}</h2>
				<button onclick={() => (offen = false)}>Schließen</button>
			</header>
			{@render children()}
		</div>
	</dialog>
{/if}

<style>
	dialog {
		width: min(100% - 2rem, 30rem);
		max-height: calc(100dvh - 2rem);
		padding: 1.25rem;
		color: var(--pergament);
		background: var(--violett);
		border: 1px solid var(--gedaempft);
		border-radius: 0.75rem;
	}
	dialog::backdrop {
		background: rgb(15 11 30 / 0.75);
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
</style>
