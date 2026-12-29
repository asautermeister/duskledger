import type { Charakter } from './charakter.ts';
import { klassenText } from './import.ts';
import { klassenfarbe } from './klassen.ts';
import { leseStand } from './spielstand.ts';
import { berechne } from './werte.ts';

/** Was andere in der Runde von einem Charakter sehen. Der Server wendet das an, bevor etwas hinausgeht. */

/** Bogen für den GM: Notizen und Geschichte nur, wenn der Spieler sie freigegeben hat. Fehlt die Angabe, ist es privat. */
export function sichtFuerGm(c: Charakter): Charakter {
	const { notizen, geschichte, ...rest } = c;
	const frei = notizen?.filter((n) => n.fuerGm === true);
	return { ...rest, ...(geschichte?.fuerGm === true && { geschichte }), ...(frei?.length && { notizen: frei }) };
}

/** Eine Zeile in der Übersicht des GM */
export function kurzfassung(c: Charakter) {
	const s = leseStand(c);
	return {
		name: c.name,
		volk: c.volk,
		klassen: klassenText(c),
		klasse: klassenfarbe(c),
		rk: c.rk ?? null,
		passiv: berechne(c).passiveWahrnehmung,
		tpMax: c.tp.max,
		...s
	};
}
export type Kurzfassung = ReturnType<typeof kurzfassung> & { id: string; spieler: string };
/** `spieler` zählt auch die, die noch keinen Charakter hineingestellt haben */
export type Uebersicht = { charaktere: Kurzfassung[]; spieler: number };
export type Bogenstand = { dokument: Charakter; rev: number; spieler: string };

/** Mehr sehen Mitspieler voneinander nicht */
export const steckbrief = (c: Charakter) => ({ name: c.name, volk: c.volk, klassen: klassenText(c) });
