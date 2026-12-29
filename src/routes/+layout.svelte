<script lang="ts">
	import '@fontsource/cinzel/latin-600.css';
	import '@fontsource/cinzel/latin-ext-600.css';
	import '@fontsource/fira-sans/latin-400.css';
	import '@fontsource/fira-sans/latin-ext-400.css';
	import '@fontsource/fira-sans/latin-600.css';
	import '@fontsource/fira-sans/latin-ext-600.css';
	import '../app.css';
	import '../klassen.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
