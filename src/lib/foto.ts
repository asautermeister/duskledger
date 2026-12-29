import { lesbar } from './bearbeiten.ts';
import { gegenstandSchema, merkmalSchema, pruefeCharakter, zauberSchema, type Ausruestung, type Charakter } from './charakter.ts';
import { schluessel } from './nachschlagen.ts';
import type { Zauber } from './spielstand.ts';

/** Einträge von einer fotografierten Buchseite, reine Funktionen. Gelesen wird sie in src/lib/server/foto.ts. */

export type Merkmal = NonNullable<Charakter['merkmale']>[number];
export type Fund = {
	zauber: Zauber[];
	merkmale: Merkmal[];
	gegenstaende: Ausruestung[];
	/** Namen von Einträgen, die auf dem Foto abgeschnitten oder schlecht lesbar sind */
	unsicher: string[];
};

/** Leere Texte, Listen und Gruppen und „nein“ weglassen, denn im Format heißt „fehlt“ dasselbe */
function ohneLeeres(e: object): Record<string, unknown> {
	const wert = (w: unknown): unknown => {
		if (typeof w === 'string') return w.trim() || undefined;
		if (Array.isArray(w)) return w.length ? w : undefined;
		if (typeof w === 'object' && w) {
			const o = ohneLeeres(w);
			return Object.keys(o).length ? o : undefined;
		}
		return w === false || w === null ? undefined : w;
	};
	return Object.fromEntries(Object.entries(e).flatMap(([k, w]) => (wert(w) === undefined ? [] : [[k, wert(w)]])));
}

/** Was die KI geliefert hat, in das Format des Charakters bringen. Unbrauchbare Einträge fallen weg. */
export function leseFund(roh: { zauber: object[]; merkmale: object[]; gegenstaende: object[]; unsicher: string[] }): Fund {
	const zauber = roh.zauber.flatMap((e) => {
		const p = zauberSchema.safeParse(ohneLeeres(e));
		return p.success ? [p.data] : [];
	});
	const merkmale = roh.merkmale.flatMap((e) => {
		const p = merkmalSchema.safeParse({ text: '', ...ohneLeeres(e) });
		return p.success ? [p.data] : [];
	});
	const gegenstaende = roh.gegenstaende.flatMap((e) => {
		const p = gegenstandSchema.safeParse(ohneLeeres(e));
		return p.success ? [p.data] : [];
	});
	const namen = [...zauber, ...merkmale, ...gegenstaende].map((e) => e.name);
	return { zauber, merkmale, gegenstaende, unsicher: roh.unsicher.filter((n) => namen.includes(n)) };
}

/** Zusätze in Klammern zählen mit: „Trank (klein)“ und „Trank (groß)“ sind zweierlei */
const kennung = (name: string) => schluessel(name.replace(/[()]/g, ' '));

/**
 * Gleichnamige Einträge werden ersetzt, neue kommen ans Ende. Der bisherige Name bleibt, denn Abgleich und
 * Konzentration hängen daran, ebenso Felder, die der neue Eintrag nicht hat, etwa `kostet` oder `angelegt`.
 */
function ergaenze<T extends { name: string }>(alt: T[], neu: T[]): T[] {
	const liste = [...alt];
	for (const n of neu) {
		const s = kennung(n.name);
		let da = false;
		liste.forEach((e, i) => {
			if (!s || kennung(e.name) !== s) return;
			da = true;
			liste[i] = { ...e, ...n, name: e.name };
		});
		if (!da) liste.push(n);
	}
	return liste;
}

export const gibtEsSchon = (liste: { name: string }[] | undefined, name: string) =>
	kennung(name) !== '' && (liste ?? []).some((e) => kennung(e.name) === kennung(name));

type Auswahl = Omit<Fund, 'unsicher'>;

export function uebernimmFund(c: Charakter, { zauber, merkmale, gegenstaende }: Auswahl): Charakter {
	return {
		...c,
		...(zauber.length && { zauber: { ...c.zauber, liste: ergaenze(c.zauber?.liste ?? [], zauber) } }),
		...(merkmale.length && { merkmale: ergaenze(c.merkmale ?? [], merkmale) }),
		...(gegenstaende.length && { ausruestung: ergaenze(c.ausruestung ?? [], gegenstaende) })
	};
}

/** Vom Spieler nachgebesserte Einträge vor dem Übernehmen prüfen */
export function pruefeAuswahl(c: Charakter, roh: Auswahl): { ok: true; auswahl: Auswahl } | { ok: false; fehler: string[] } {
	const auswahl = {
		zauber: roh.zauber.map((z) => ohneLeeres(z) as Zauber),
		merkmale: roh.merkmale.map((m) => ({ text: '', ...ohneLeeres(m) }) as Merkmal),
		gegenstaende: roh.gegenstaende.map((g) => ohneLeeres(g) as Ausruestung)
	};
	if ([...auswahl.zauber, ...auswahl.merkmale, ...auswahl.gegenstaende].some((e) => !e.name)) return { ok: false, fehler: ['Ein Eintrag hat noch keinen Namen.'] };
	const p = pruefeCharakter(uebernimmFund(c, auswahl));
	return p.ok ? { ok: true, auswahl } : { ok: false, fehler: p.fehler.map(lesbar) };
}
