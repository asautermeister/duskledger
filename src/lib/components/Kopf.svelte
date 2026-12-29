<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ROLLEN } from '#lib/rollen.ts';

	let { rolle, children }: { rolle: keyof typeof ROLLEN; children?: Snippet } = $props();
</script>

<header>
	<a class="marke" href="/">Duskledger</a>
	{@render children?.()}
	<!-- Ganz neu laden: Offline zeigt der Service Worker dann seinen Hinweis statt eines Fehlers -->
	<nav data-sveltekit-reload>
		<a class="runden" href="/runden">Runden</a>
		{#if rolle === 'admin'}<a href="/verwaltung">Verwaltung</a>{/if}
		<a href="/profil">Profil</a>
	</nav>
</header>

<style>
	header {
		display: flex;
		align-items: center;
		column-gap: 0.75rem;
		padding: env(safe-area-inset-top) max(1rem, env(safe-area-inset-right)) 0 max(1rem, env(safe-area-inset-left));
		background: var(--violett);
	}
	nav {
		display: flex;
		gap: 1rem;
		margin-left: auto;
	}
	a {
		display: inline-flex;
		align-items: center;
		min-height: 52px;
		color: var(--pergament);
		text-decoration: none;
	}
	/* Auf dem Handy ist kein Platz, dort steht der Link unter den Charakteren */
	@media (max-width: 40rem) {
		.runden {
			display: none;
		}
	}
	.marke {
		font: 600 clamp(1.05rem, 4.4vw, 1.25rem)/1 var(--schrift-titel);
		color: var(--gold);
	}
</style>
