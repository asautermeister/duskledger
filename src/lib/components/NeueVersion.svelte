<script lang="ts">
	import { onMount } from 'svelte';

	let wartet = $state.raw<ServiceWorker | null>(null);

	onMount(() => {
		const sw = navigator.serviceWorker;
		if (!sw) return;
		// Beim allerersten Besuch übernimmt der Service Worker von selbst, das ist keine neue Version
		let neuLaden = !!sw.controller;
		const uebernommen = () => (neuLaden ? location.reload() : (neuLaden = true));
		sw.addEventListener('controllerchange', uebernommen);
		void sw.ready.then((r) => {
			const pruefe = () => (wartet = r.waiting);
			pruefe();
			r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', pruefe));
		});
		return () => sw.removeEventListener('controllerchange', uebernommen);
	});
</script>

{#if wartet}
	<p class="karte" role="status">
		Es gibt eine neue Version.
		<button class="haupt" onclick={() => wartet?.postMessage('uebernehmen')}>Jetzt übernehmen</button>
	</p>
{/if}
