import type { Charakter } from './charakter.ts';

/** Deutsche Namen in beiden Formen, dazu die englischen aus dem SRD. Die Farben dazu stehen in src/klassen.css. */
const NAMEN = {
	barbar: ['barbar', 'barbarin', 'barbarian'],
	barde: ['barde', 'bardin', 'bard'],
	druide: ['druide', 'druidin', 'druid'],
	hexenmeister: ['hexenmeister', 'hexenmeisterin', 'warlock'],
	kaempfer: ['kämpfer', 'kämpferin', 'fighter'],
	kleriker: ['kleriker', 'klerikerin', 'cleric'],
	magier: ['magier', 'magierin', 'wizard'],
	moench: ['mönch', 'mönchin', 'nonne', 'monk'],
	paladin: ['paladin', 'paladina', 'paladinin'],
	schurke: ['schurke', 'schurkin', 'rogue'],
	waldlaeufer: ['waldläufer', 'waldläuferin', 'ranger'],
	zauberer: ['zauberer', 'zauberin', 'sorcerer']
} as const;

export type Klassenfarbe = keyof typeof NAMEN;
export const KLASSENFARBEN = Object.keys(NAMEN) as Klassenfarbe[];

const NACH_NAME = new Map<string, Klassenfarbe>(KLASSENFARBEN.flatMap((k) => NAMEN[k].map((name) => [name, k] as const)));

/** „Bardin“ und „bard“ → `barde`. Für unbekannte Klassen `undefined`. */
export const klassenschluessel = (name: string) => NACH_NAME.get(name.trim().normalize('NFC').toLowerCase());

/**
 * Farbschema eines Charakters: Die Klasse mit der höchsten Stufe zählt, bei Gleichstand die zuerst genannte.
 * Für unbekannte Klassen `undefined`, dann bleiben die Farben der App.
 */
export function klassenfarbe(c: Pick<Charakter, 'klassen'>): Klassenfarbe | undefined {
	const haupt = c.klassen.reduce((a, b) => (b.stufe > a.stufe ? b : a));
	return klassenschluessel(haupt.klasse);
}
