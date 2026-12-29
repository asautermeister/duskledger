import { z } from 'zod';

/**
 * Format `charakter-v1` prüfen. Verbindlich ist schema/charakter-v1.schema.json;
 * tests/schema.test.ts hält beide Fassungen gleich.
 */

export const ATTRIBUTE = ['STR', 'GES', 'KON', 'INT', 'WEI', 'CHA'] as const;
export type Attribut = (typeof ATTRIBUTE)[number];

export const FERTIGKEITEN = {
	Akrobatik: 'GES',
	'Arkane Kunde': 'INT',
	Athletik: 'STR',
	Auftreten: 'CHA',
	Einschüchtern: 'CHA',
	Ermittlungen: 'INT',
	Fingerfertigkeit: 'GES',
	Geschichte: 'INT',
	Heilkunde: 'WEI',
	Heimlichkeit: 'GES',
	'Motiv erkennen': 'WEI',
	'Mit Tieren umgehen': 'WEI',
	Naturkunde: 'INT',
	Religion: 'INT',
	Täuschen: 'CHA',
	Überlebenskunst: 'WEI',
	Überzeugen: 'CHA',
	Wahrnehmung: 'WEI'
} as const satisfies Record<string, Attribut>;
export type Fertigkeit = keyof typeof FERTIGKEITEN;
export const FERTIGKEIT_NAMEN = Object.keys(FERTIGKEITEN) as Fertigkeit[];

export const SELTENHEITEN = ['gewöhnlich', 'ungewöhnlich', 'selten', 'sehr selten', 'legendär', 'Artefakt'] as const;

const text = z.string();
const zahl = z.int();
const janein = z.boolean();
const attribut = z.enum(ATTRIBUTE);

function ausSchluesseln<K extends string, T extends z.ZodType>(schluessel: readonly K[], typ: T) {
	return Object.fromEntries(schluessel.map((s) => [s, typ])) as Record<K, T>;
}

/** Ein Eintrag in `ausruestung` */
export const gegenstandSchema = z.strictObject({
	name: text,
	menge: zahl.optional(),
	angelegt: janein.optional(),
	einstimmung: janein.optional(),
	eingestimmt: janein.optional(),
	seltenheit: z.enum(SELTENHEITEN).optional(),
	wirkung: z
		.strictObject({
			rk: zahl.optional(),
			rettungswuerfe: zahl.optional(),
			initiative: zahl.optional(),
			zauberSg: zahl.optional(),
			zauberangriff: zahl.optional(),
			fertigkeiten: z.strictObject(ausSchluesseln(FERTIGKEIT_NAMEN, zahl.optional())).optional(),
			vorteil: z
				.array(z.enum(FERTIGKEIT_NAMEN))
				.refine((l) => new Set(l).size === l.length, 'enthält einen Eintrag doppelt')
				.optional(),
			attribute: z.strictObject(ausSchluesseln(ATTRIBUTE, zahl.min(1).max(30).optional())).optional()
		})
		.optional(),
	notiz: text.optional()
});
export const zauberSchema = z.strictObject({
	name: text,
	grad: zahl.min(0).max(9),
	konzentration: janein.optional(),
	ritual: janein.optional(),
	zeit: text.optional(),
	reichweite: text.optional(),
	rettung: attribut.optional(),
	schaden: text.optional(),
	kurz: text.optional(),
	kostet: text.optional(),
	quelle: text.optional()
});
export const merkmalSchema = z.strictObject({ name: text, text, quelle: text.optional() });

export const charakterSchema = z.strictObject({
	format: z.literal('charakter-v1'),
	name: text.min(1).max(80),
	volk: text.max(80),
	klassen: z
		.array(
			z.strictObject({
				klasse: text,
				unterklasse: text.optional(),
				stufe: zahl.min(1).max(20),
				trefferwuerfel: z.literal([6, 8, 10, 12]).optional()
			})
		)
		.min(1)
		.max(12),
	hintergrund: text.optional(),
	gesinnung: text.optional(),
	gottheit: text.optional(),
	attribute: z.strictObject(ausSchluesseln(ATTRIBUTE, zahl.min(1).max(30))),
	rettungswuerfe: z
		.array(attribut)
		.refine((l) => new Set(l).size === l.length, 'enthält einen Eintrag doppelt')
		.optional(),
	fertigkeiten: z.strictObject(ausSchluesseln(FERTIGKEIT_NAMEN, z.enum(['geuebt', 'expertise']).optional())).optional(),
	alleskoenner: janein.optional(),
	rk: zahl.optional(),
	initiativeBonus: zahl.optional(),
	bewegung: text.optional(),
	// Beim Import darf hier eine einfache Zahl stehen
	tp: z.preprocess((v) => (typeof v === 'number' ? { max: v } : v), z.strictObject({ max: zahl.min(1) })),
	angriffe: z
		.array(
			z.strictObject({
				name: text,
				bonus: zahl,
				schaden: text.regex(/^\d+W\d+([+-]\d+)?$/, 'muss so aussehen: 1W8+3'),
				art: text.optional(),
				reichweite: text.optional(),
				notiz: text.optional()
			})
		)
		.optional(),
	trefferZusatz: z
		.array(z.strictObject({ name: text, schaden: text, art: text.optional(), kostet: text.optional(), notiz: text.optional() }))
		.optional(),
	ressourcen: z
		.array(z.strictObject({ name: text, max: zahl.min(1), wuerfel: text.optional(), erholung: z.enum(['kurz', 'lang', 'nie']) }))
		.optional(),
	zauber: z
		.strictObject({
			attribut: attribut.optional(),
			plaetze: z.array(zahl.min(0)).max(9).optional(),
			paktplaetze: z.strictObject({ grad: zahl, anzahl: zahl }).optional(),
			liste: z.array(zauberSchema).optional()
		})
		.optional(),
	merkmale: z.array(merkmalSchema).optional(),
	ausruestung: z.array(gegenstandSchema).optional(),
	muenzen: z.strictObject(ausSchluesseln(['PM', 'GM', 'EM', 'SM', 'KM'], zahl.optional())).optional(),
	sprachen: z.array(text).optional(),
	uebung: z.array(text).optional(),
	persoenlichkeit: z
		.strictObject({ wesen: text.optional(), ideal: text.optional(), bindung: text.optional(), schwaeche: text.optional() })
		.optional(),
	aussehen: text.optional(),
	geschichte: z.strictObject({ text, fuerGm: janein.optional() }).optional(),
	notizen: z
		.array(
			z.strictObject({
				id: text.optional(),
				titel: text,
				text,
				datum: text.optional(),
				fuerGm: janein.optional(),
				// Handschrift, siehe stift.ts
				striche: z.array(text.regex(/^[A-Za-z0-9_-]+$/, 'ist kein gültiger Strich')).optional()
			})
		)
		.optional(),
	portrait: text.regex(/^data:image\/(jpeg|png|webp);base64,/, 'muss ein eingebettetes Bild sein (JPEG, PNG oder WebP)').optional(),
	stand: z
		.strictObject({
			tp: zahl.optional(),
			tpTemporaer: zahl.optional(),
			plaetzeVerbraucht: z.array(zahl).optional(),
			paktVerbraucht: zahl.optional(),
			ressourcenVerbraucht: z.record(text, zahl).optional(),
			trefferwuerfelVerbraucht: z.record(text, zahl).optional(),
			konzentration: text.nullable().optional(),
			todeswuerfe: z.strictObject({ erfolge: zahl.optional(), fehlschlaege: zahl.optional() }).optional(),
			zustaende: z.array(text).optional()
		})
		.optional()
});

export type Charakter = z.output<typeof charakterSchema>;
export type Ausruestung = NonNullable<Charakter['ausruestung']>[number];
export type Wirkung = NonNullable<Ausruestung['wirkung']>;

export type Pruefung =
	| {
			ok: true;
			charakter: Charakter;
			/** unbekannte Felder, die nicht übernommen wurden */
			verworfen: string[];
			/** passt zum Format, sieht aber nach einem Versehen aus */
			hinweise: string[];
	  }
	| { ok: false; fehler: string[] };

type Pfad = readonly PropertyKey[];

/** ['klassen', 0, 'stufe'] → „klassen, 1. Eintrag, stufe“ */
const pfadText = (pfad: Pfad) => pfad.map((p) => (typeof p === 'number' ? `${p + 1}. Eintrag` : String(p))).join(', ');

const hole = (daten: unknown, pfad: Pfad) => pfad.reduce<unknown>((o, p) => (o as Record<PropertyKey, unknown> | undefined)?.[p], daten);

const TYPEN: Record<string, string> = {
	string: 'ein Text',
	number: 'eine ganze Zahl',
	int: 'eine ganze Zahl',
	boolean: 'true oder false',
	array: 'eine Liste [ … ]',
	object: 'ein Objekt { … }',
	record: 'ein Objekt { … }'
};

function meldung(i: z.core.$ZodIssue, daten: unknown): string {
	const wert = hole(daten, i.path);
	switch (i.code) {
		case 'invalid_type':
			return wert === undefined ? 'fehlt' : `muss ${TYPEN[i.expected] ?? i.expected} sein`;
		case 'invalid_value':
			return wert === undefined ? 'fehlt' : `muss ${i.values.length > 1 ? 'einer dieser Werte sein: ' : ''}${i.values.join(', ')}${i.values.length > 1 ? '' : ' sein'}`;
		case 'too_small':
			if (i.origin === 'string') return 'darf nicht leer sein';
			if (i.origin === 'array') return `braucht mindestens ${i.minimum} Eintrag`;
			return `muss mindestens ${i.minimum} sein`;
		case 'too_big':
			if (i.origin === 'string') return `darf höchstens ${i.maximum} Zeichen haben`;
			if (i.origin === 'array') return `darf höchstens ${i.maximum} Einträge haben`;
			return `darf höchstens ${i.maximum} sein`;
		case 'invalid_format':
		case 'custom':
			return i.message;
		default:
			return 'ist ungültig';
	}
}

function hinweiseZu(c: Charakter): string[] {
	const hinweise: string[] = [];
	const doppelt = (namen: string[]) => [...new Set(namen.filter((n, i) => namen.indexOf(n) !== i))];
	const ressourcen = (c.ressourcen ?? []).map((r) => r.name);

	for (const n of doppelt(ressourcen)) hinweise.push(`Ressource „${n}“ gibt es mehrfach, der Verbrauch lässt sich nicht trennen.`);
	for (const n of doppelt(c.klassen.map((k) => k.klasse))) hinweise.push(`Klasse „${n}“ gibt es mehrfach.`);
	for (const q of [...(c.trefferZusatz ?? []), ...(c.zauber?.liste ?? [])]) {
		if (q.kostet !== undefined && !ressourcen.includes(q.kostet)) {
			hinweise.push(`„${q.name}“ kostet „${q.kostet}“, diese Ressource gibt es nicht.`);
		}
	}
	const stufe = c.klassen.reduce((s, k) => s + k.stufe, 0);
	if (stufe > 20) hinweise.push(`Die Gesamtstufe ist ${stufe}, vorgesehen sind höchstens 20.`);
	return hinweise;
}

/** Bereits gelesene Daten prüfen. Die Eingabe bleibt unverändert. */
export function pruefeCharakter(eingabe: unknown): Pruefung {
	if (typeof eingabe !== 'object' || eingabe === null || Array.isArray(eingabe)) {
		return { ok: false, fehler: ['Das ist kein Charakter: Erwartet wird ein einzelnes Objekt { … }.'] };
	}
	const format = (eingabe as { format?: unknown }).format;
	if (format !== 'charakter-v1') {
		return {
			ok: false,
			fehler: [format === undefined ? 'format: fehlt, erwartet wird „charakter-v1“' : 'format: unbekannt, erwartet wird „charakter-v1“']
		};
	}

	const ergebnis = charakterSchema.safeParse(eingabe);
	if (ergebnis.success) return { ok: true, charakter: ergebnis.data, verworfen: [], hinweise: hinweiseZu(ergebnis.data) };

	const unbekannt = ergebnis.error.issues.filter((i) => i.code === 'unrecognized_keys');
	const fehler = ergebnis.error.issues.filter((i) => i.code !== 'unrecognized_keys');
	if (fehler.length) return { ok: false, fehler: fehler.map((i) => `${pfadText(i.path)}: ${meldung(i, eingabe)}`) };

	// Nur unbekannte Felder: in einer Kopie entfernen und den Rest übernehmen
	const kopie = structuredClone(eingabe);
	const verworfen: string[] = [];
	for (const i of unbekannt) {
		const stelle = hole(kopie, i.path) as Record<string, unknown>;
		for (const k of i.keys) {
			delete stelle[k];
			verworfen.push(pfadText([...i.path, k]));
		}
	}
	const charakter = charakterSchema.parse(kopie);
	return { ok: true, charakter, verworfen, hinweise: hinweiseZu(charakter) };
}

/** Eingefügten Text oder Dateiinhalt prüfen, auch als Codeblock mit Text drumherum aus dem Chat. */
export function leseCharakter(eingabe: string): Pruefung {
	const roh = eingabe.replace(/^\uFEFF/, '').trim();
	if (!roh) return { ok: false, fehler: ['Es ist kein Text da.'] };
	const block = roh.startsWith('{') ? null : roh.match(/```[a-z]*\s*\n([\s\S]*?)\n\s*```/i);
	let daten: unknown;
	try {
		daten = JSON.parse(block?.[1] ?? roh);
	} catch {
		return { ok: false, fehler: ['Das ist kein gültiges JSON. Vielleicht fehlt beim Kopieren der Anfang oder das Ende.'] };
	}
	return pruefeCharakter(daten);
}
