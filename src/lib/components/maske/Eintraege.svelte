<script lang="ts" generics="T extends object">
	import { tick, untrack, type Snippet } from 'svelte';

	type Props = {
		titel: string;
		/** „Angriff“ für „Angriff hinzufügen“ */
		einzahl: string;
		eintraege: T[];
		name: (e: T) => string;
		/** Fehlt es, lässt sich nichts hinzufügen */
		neu?: () => T;
		/** Bleibt so viel übrig, lässt sich nichts mehr löschen */
		mindestens?: number;
		felder: Snippet<[T, number]>;
	};
	let { titel, einzahl, eintraege = $bindable(), name, neu, mindestens = 0, felder }: Props = $props();
	let liste: HTMLElement;

	async function dazu(neu: () => T) {
		eintraege.push(neu());
		await tick();
		const letzter = liste.querySelector<HTMLDetailsElement>(':scope > details:last-of-type');
		letzter?.querySelector('input')?.focus();
	}
	/** Neues und Unfertiges gleich aufklappen, danach bestimmt der Nutzer */
	const oeffneOhneNamen = (e: T) => (d: HTMLDetailsElement) => untrack(() => void (d.open ||= !name(e)));
	function hoch(i: number) {
		const [e] = eintraege.splice(i, 1);
		eintraege.splice(i - 1, 0, e);
	}
</script>

<section>
	<h3>{titel}</h3>
	<div bind:this={liste}>
		{#each eintraege as e, i (e)}
			<details {@attach oeffneOhneNamen(e)}>
				<summary>{name(e) || `${einzahl} ohne Namen`}</summary>
				<div class="felder">{@render felder(e, i)}</div>
				<div class="knoepfe">
					{#if i > 0}<button type="button" onclick={() => hoch(i)}>Nach oben</button>{/if}
					{#if eintraege.length > mindestens}<button type="button" onclick={() => eintraege.splice(i, 1)}>Entfernen</button>{/if}
				</div>
			</details>
		{/each}
	</div>
	{#if neu}<button type="button" onclick={() => dazu(neu)}>{einzahl} hinzufügen</button>{/if}
</section>

<style>
	section {
		display: grid;
		justify-items: start;
		gap: 0.5rem;
	}
	section > div {
		width: 100%;
	}
	h3 {
		margin: 0;
		font-size: 1.0625rem;
		color: var(--gedaempft);
	}
	details {
		border-bottom: 1px solid rgb(184 173 196 / 0.35);
	}
	details[open] {
		padding-bottom: 1rem;
	}
	summary {
		min-height: 46px;
		padding-block: 0.6rem;
		font-weight: 600;
		overflow-wrap: anywhere;
		cursor: pointer;
	}
	.felder {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
		gap: 0.75rem;
		margin-bottom: 0.75rem;
	}
	.felder :global(.breit) {
		grid-column: 1 / -1;
	}
</style>
