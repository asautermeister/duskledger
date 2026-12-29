import { merkmalSchema, pruefeCharakter, zauberSchema, type Charakter } from './charakter.ts';
import { schluessel } from './nachschlagen.ts';
import type { Zauber } from './spielstand.ts';

/** Einträge von einer fotografierten Buchseite, reine Funktionen. Gelesen wird sie in src/lib/server/foto.ts. */

export type Merkmal = NonNullable<Charakter['merkmale']>[number];
export type Fund = {
	zauber: Zauber[];
	merkmale: Merkmal[];
	/** Namen von Einträgen, die auf dem Foto abgeschnitten oder schlecht lesbar sind */
	unsicher: string[];
};

/** Leere Texte und „nein“ weglassen, denn im Format heißt „fehlt“ dasselbe */
const ohneLeeres = (e: object) =>
	Object.fromEntries(
		Object.entries(e)
			.map(([k, w]) => [k, typeof w === 'string' ? w.trim() : w] as const)
			.filter(([, w]) => w !== '' && w !== false && w !== undefined && w !== null)
	);

/** Was die KI geliefert hat, in das Format des Charakters bringen. Unbrauchbare Einträge fallen weg. */
export function leseFund(roh: { zauber: object[]; merkmale: object[]; unsicher: string[] }): Fund {
	const zauber = roh.zauber.flatMap((e) => {
		const p = zauberSchema.safeParse(ohneLeeres(e));
		return p.success ? [p.data] : [];
	});
	const merkmale = roh.merkmale.flatMap((e) => {
		const p = merkmalSchema.safeParse({ text: '', ...ohneLeeres(e) });
		return p.success ? [p.data] : [];
	});
	const namen = [...zauber, ...merkmale].map((e) => e.name);
	return { zauber, merkmale, unsicher: roh.unsicher.filter((n) => namen.includes(n)) };
}

/**
 * Gleichnamige Einträge werden ersetzt, neue kommen ans Ende. Der bisherige Name bleibt, denn Abgleich und
 * Konzentration hängen daran, ebenso Felder, die der neue Eintrag nicht hat, etwa `kostet`.
 */
function ergaenze<T extends { name: string }>(alt: T[], neu: T[]): T[] {
	const liste = [...alt];
	for (const n of neu) {
		const s = schluessel(n.name);
		let da = false;
		liste.forEach((e, i) => {
			if (!s || schluessel(e.name) !== s) return;
			da = true;
			liste[i] = { ...e, ...n, name: e.name };
		});
		if (!da) liste.push(n);
	}
	return liste;
}

export const gibtEsSchon = (liste: { name: string }[] | undefined, name: string) =>
	schluessel(name) !== '' && (liste ?? []).some((e) => schluessel(e.name) === schluessel(name));

type Auswahl = Pick<Fund, 'zauber' | 'merkmale'>;

export function uebernimmFund(c: Charakter, { zauber, merkmale }: Auswahl): Charakter {
	return {
		...c,
		...(zauber.length && { zauber: { ...c.zauber, liste: ergaenze(c.zauber?.liste ?? [], zauber) } }),
		...(merkmale.length && { merkmale: ergaenze(c.merkmale ?? [], merkmale) })
	};
}

/** Vom Spieler nachgebesserte Einträge vor dem Übernehmen prüfen */
export function pruefeAuswahl(c: Charakter, roh: Auswahl): { ok: true; auswahl: Auswahl } | { ok: false; fehler: string[] } {
	const auswahl = {
		zauber: roh.zauber.map((z) => ohneLeeres(z) as Zauber),
		merkmale: roh.merkmale.map((m) => ({ text: '', ...ohneLeeres(m) }) as Merkmal)
	};
	if ([...auswahl.zauber, ...auswahl.merkmale].some((e) => !e.name)) return { ok: false, fehler: ['Ein Eintrag hat noch keinen Namen.'] };
	const p = pruefeCharakter(uebernimmFund(c, auswahl));
	return p.ok ? { ok: true, auswahl } : { ok: false, fehler: p.fehler };
}
