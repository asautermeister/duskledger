import { ATTRIBUTE, FERTIGKEIT_NAMEN, type Attribut, type Ausruestung, type Charakter, type Fertigkeit, type Wirkung } from './charakter.ts';

/** Gegenstände des Charakters und was sie an seinen Werten ändern. Reine Funktionen. */

/** Mehr lässt das Regelwerk nicht zu. Die App zählt nur mit, verbieten kann es der GM. */
export const MAX_EINSTIMMUNG = 3;

export const brauchtEinstimmung = (a: Ausruestung) => Boolean(a.einstimmung || a.eingestimmt);

/** Die Wirkung zählt nur angelegt und, falls nötig, eingestimmt */
export const wirkt = (a: Ausruestung) => Boolean(a.wirkung && a.angelegt && (!a.einstimmung || a.eingestimmt));

const aktive = (c: Charakter) => (c.ausruestung ?? []).filter(wirkt);

/** Boni aller Gegenstände, die gerade wirken */
export const bonusSumme = (c: Charakter, hole: (w: Wirkung) => number | undefined) =>
	aktive(c).reduce((summe, a) => summe + (hole(a.wirkung!) ?? 0), 0);

/** Attribute, angehoben auf den höchsten Wert aus einem Gegenstand. Wer schon mehr hat, behält es. */
export const attributWerte = (c: Charakter) =>
	Object.fromEntries(ATTRIBUTE.map((a) => [a, Math.max(c.attribute[a], ...aktive(c).map((g) => g.wirkung?.attribute?.[a] ?? 0))])) as Record<Attribut, number>;

/** Fertigkeiten mit Vorteil und woher er kommt */
export function vorteile(c: Charakter): Partial<Record<Fertigkeit, string[]>> {
	const alle: Partial<Record<Fertigkeit, string[]>> = {};
	for (const a of aktive(c)) for (const f of a.wirkung?.vorteil ?? []) (alle[f] ??= []).push(a.name);
	return alle;
}

export const eingestimmtAnzahl = (c: Charakter) => (c.ausruestung ?? []).filter((a) => a.eingestimmt).length;

const bonus = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** Wirkung in Worten, etwa „RK +1, Vorteil auf Heimlichkeit“. Leer ohne Wirkung. */
export function wirkungText(w: Wirkung | undefined): string {
	if (!w) return '';
	// Der Glücksstein hilft bei allem, das soll nicht 18 Einträge füllen
	const erster = w.fertigkeiten?.[FERTIGKEIT_NAMEN[0]];
	const gleich = FERTIGKEIT_NAMEN.every((f) => w.fertigkeiten?.[f] === erster) && erster;
	const zahlen: [string, number | undefined][] = [
		['RK', w.rk],
		['Rettungswürfe', w.rettungswuerfe],
		['Initiative', w.initiative],
		['Zauber-SG', w.zauberSg],
		['Zauberangriff', w.zauberangriff],
		...(gleich ? [['alle Fertigkeiten', gleich] as [string, number]] : FERTIGKEIT_NAMEN.map((f): [string, number | undefined] => [f, w.fertigkeiten?.[f]]))
	];
	return [
		...zahlen.flatMap(([name, n]) => (n ? [`${name} ${bonus(n)}`] : [])),
		...ATTRIBUTE.flatMap((a) => (w.attribute?.[a] ? [`${a} mindestens ${w.attribute[a]}`] : [])),
		...(w.vorteil?.length ? [`Vorteil auf ${w.vorteil.join(', ')}`] : [])
	].join(', ');
}

/** Ersetzen an einer Stelle oder ohne `stelle` hinten anfügen */
export function setzeGegenstand(c: Charakter, g: Ausruestung, stelle?: number): Charakter {
	const alle = c.ausruestung ?? [];
	return { ...c, ausruestung: stelle === undefined ? [...alle, g] : alle.with(stelle, g) };
}

export function entferneGegenstand(c: Charakter, stelle: number): Charakter {
	const { ausruestung = [], ...rest } = c;
	const bleibt = ausruestung.filter((_, i) => i !== stelle);
	return bleibt.length ? { ...rest, ausruestung: bleibt } : rest;
}
