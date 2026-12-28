<svelte:head><title>Duskledger</title></svelte:head>

<main>
	<img src="/icon-512.png" alt="" width="160" height="160" />
	<h1>Duskledger</h1>
	<p>Dein Charakterbogen für den Spieltisch.</p>
	<p class="stand">Im Aufbau, hier gibt es noch nichts zu tun.</p>
</main>

<style>
	main {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: max(1.5rem, env(safe-area-inset-top)) 1.5rem max(1.5rem, env(safe-area-inset-bottom));
		text-align: center;
	}
	h1 {
		margin: 1.5rem 0 0.5rem;
		font-size: clamp(2.25rem, 10vw, 3.5rem);
		color: var(--gold);
	}
	p {
		margin: 0;
	}
	.stand {
		margin-top: 1.5rem;
		color: var(--gedaempft);
	}
</style>
