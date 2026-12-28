<script lang="ts">
	import '@fontsource/cinzel/latin-600.css';
	import '@fontsource/cinzel/latin-ext-600.css';
	import '@fontsource/fira-sans/latin-400.css';
	import '@fontsource/fira-sans/latin-ext-400.css';
	import '@fontsource/fira-sans/latin-600.css';
	import '@fontsource/fira-sans/latin-ext-600.css';
	import '../app.css';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

{#if data.nutzer}
	<header>
		<a class="marke" href="/">Duskledger</a>
		<nav>
			{#if data.nutzer.rolle === 'admin'}<a href="/verwaltung">Verwaltung</a>{/if}
			<a href="/profil">Profil</a>
		</nav>
	</header>
{/if}

{@render children()}

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		padding: env(safe-area-inset-top) max(1rem, env(safe-area-inset-right)) 0 max(1rem, env(safe-area-inset-left));
		background: var(--violett);
	}
	nav {
		display: flex;
		gap: 1.25rem;
	}
	a {
		display: inline-flex;
		align-items: center;
		min-height: 52px;
		color: var(--pergament);
		text-decoration: none;
	}
	.marke {
		font: 600 1.25rem/1 var(--schrift-titel);
		color: var(--gold);
	}
</style>
