<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Duskledger</title></svelte:head>

<main class="seite">
	<h1>Hallo {data.nutzer?.name}</h1>
	<p class="leise">Hier stehen bald deine Charaktere. Die App ist noch im Aufbau.</p>
</main>
