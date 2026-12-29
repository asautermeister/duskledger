import type { Charakter } from './charakter.ts';
import { leseStand } from './spielstand.ts';

type Notiz = NonNullable<Charakter['notizen']>[number];

/** Notizen aus dem Import: gleiche Kennung ersetzt, inhaltlich gleiche ohne Kennung nicht doppeln, Rest dazu */
function vereineNotizen(alt: Notiz[], neu: Notiz[]): Notiz[] {
	const ersetzt = alt.map((a) => neu.find((n) => n.id !== undefined && n.id === a.id) ?? a);
	const dazu = neu.filter((n) => !ersetzt.includes(n) && !(n.id === undefined && alt.some((a) => a.titel === n.titel && a.text === n.text)));
	return [...ersetzt, ...dazu];
}

/** Neue TP einer Stufe kommen auch zu den aktuellen dazu, aber nicht bei 0 TP */
export function passeTpAn(alt: Charakter, max: number, stand: Charakter['stand']): Charakter['stand'] {
	if (stand?.tp === undefined || max === alt.tp.max) return stand;
	const { tp } = leseStand(alt);
	const mehr = max - alt.tp.max;
	return { ...stand, tp: tp > 0 && mehr > 0 ? tp + mehr : Math.min(tp, max) };
}

/**
 * Vorhandenen Charakter mit einem Import aktualisieren, etwa nach einem Stufenaufstieg im Chat. Porträt und
 * Spielstand bleiben, wenn der Import sie nicht enthält, Notizen gehen nie verloren.
 */
export function aktualisiere(alt: Charakter, neu: Charakter): Charakter {
	const ergebnis = { ...neu };
	if (!neu.portrait && alt.portrait) ergebnis.portrait = alt.portrait;
	if (alt.notizen) ergebnis.notizen = vereineNotizen(alt.notizen, neu.notizen ?? []);
	if (!neu.stand) ergebnis.stand = passeTpAn(alt, neu.tp.max, alt.stand);
	if (!ergebnis.stand) delete ergebnis.stand;
	return ergebnis;
}

/** Felder, die der alte Stand hat und das Ergebnis nicht mehr */
export const entfaellt = (alt: Charakter, ergebnis: Charakter) =>
	(Object.keys(alt) as (keyof Charakter)[]).filter((k) => alt[k] !== undefined && ergebnis[k] === undefined);

export const klassenText = (c: Charakter) => c.klassen.map((k) => `${k.klasse} ${k.stufe}`).join(', ');

/** „Borin Aschenhall“ → „borin-aschenhall.json“ */
export function dateiname(c: Charakter) {
	const umlaute: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
	const name = c.name
		.normalize('NFC')
		.toLowerCase()
		.replace(/[äöüß]/g, (z) => umlaute[z])
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
	return `${name || 'charakter'}.json`;
}

export const alsText = (c: Charakter) => `${JSON.stringify(c, null, 2)}\n`;
