import type { Ausruestung, Wirkung } from './charakter.ts';
import { klassenschluessel } from './klassen.ts';

/** Regeltexte aus dem deutschen SRD 5.1, siehe src/lib/srd/ und docs/regeln.md */
export type Block = string | { titel: string; text: string } | { liste: string[] } | { tabelle: string[][] };

export type ZauberText = {
	name: string;
	/** Englischer Name, falls der Bogen ihn benutzt */
	en: string;
	grad: number;
	schule: string;
	ritual?: true;
	zeit: string;
	reichweite: string;
	komponenten: string;
	dauer: string;
	klassen: string[];
	text: Block[];
};
export type ZustandText = { name: string; text: Block[] };
export type Gegenstand = {
	name: string;
	art: 'Waffe' | 'Rüstung' | 'Ausrüstung' | 'Werkzeug' | 'Paket';
	gruppe?: string;
	kosten: string;
	gewicht?: string;
	schaden?: string;
	/** Mit Zusatz, wie „Vielseitig (1W8)“ */
	eigenschaften?: string[];
	rk?: string;
	staerke?: string;
	heimlichkeit?: string;
	text: Block[];
};
type Seltenheit = NonNullable<Ausruestung['seltenheit']>;
/** `wirkung` und `notiz` hat scripts/srd-lesen.mjs aus dem Text übertragen, damit sie im Bogen zählen */
type Uebernahme = { wirkung?: Wirkung; notiz?: string };
export type Ausfuehrung = { name: string; seltenheit: Seltenheit } & Uebernahme;
export type Magisches = {
	name: string;
	/** Mit Zusatz, wie „Waffe (beliebiges Schwert)“ */
	kategorie: string;
	/** Mehrere, wenn sie von der Ausführung abhängt */
	seltenheit: Seltenheit[];
	/** Wie im SRD: „Einstimmung durch einen Paladin“ */
	einstimmung?: string;
	/** Etwa „Rüstung +1“ oder „Gürtel der Hügelriesenstärke“ */
	ausfuehrungen?: Ausfuehrung[];
	text: Block[];
} & Uebernahme;
export type Eigenschaft = { name: string; text: Block[] };
/** Kampfregel, `gruppe` ist der Abschnitt im SRD. Dessen Einleitung heißt wie der Abschnitt selbst. */
export type Regel = { name: string; gruppe: string; text: Block[] };
/** `gruppe`: „Grundlagen“, „Schauerliche Anrufungen“ oder die Unterklasse. `stufe`: ab wann es das Merkmal gibt. */
export type Klassenmerkmal = { name: string; gruppe?: string; stufe?: number; text: Block[] };
export type Klassenstufe = { merkmale: string[]; werte?: Record<string, string>; plaetze?: number[] };
export type Klasse = { name: string; unterklasse: string; stufen: Klassenstufe[]; merkmale: Klassenmerkmal[] };
export type Werk = {
	zauber: ZauberText[];
	zustaende: ZustandText[];
	ausruestung: Gegenstand[];
	eigenschaften: Eigenschaft[];
	magie: Magisches[];
	kampfregeln: Regel[];
	klassen: Klasse[];
};

let werk: Promise<Werk> | undefined;

/** Erst bei Bedarf laden. Offline liegt die Datei beim Service Worker. */
export function ladeWerk(): Promise<Werk> {
	werk ??= Promise.all([
		import('./srd/zauber.json'),
		import('./srd/zustaende.json'),
		import('./srd/ausruestung.json'),
		import('./srd/eigenschaften.json'),
		import('./srd/kampfregeln.json'),
		import('./srd/klassen.json'),
		import('./srd/magie.json')
	]).then(
		([z, s, a, e, r, k, m]) => ({
			zauber: z.default as ZauberText[],
			zustaende: s.default as ZustandText[],
			ausruestung: a.default as Gegenstand[],
			eigenschaften: e.default as Eigenschaft[],
			kampfregeln: r.default as Regel[],
			klassen: k.default as Klasse[],
			magie: m.default as Magisches[]
		}),
		(fehler) => {
			werk = undefined;
			throw fehler;
		}
	);
	return werk;
}

/** Schreibweisen angleichen: Groß und klein, Akzente, Bindestriche, Leerzeichen und Zusätze in Klammern zählen nicht */
export const schluessel = (name: string) =>
	name
		.replace(/\([^)]*\)/g, '')
		.toLowerCase()
		.replace(/ß/g, 'ss')
		.normalize('NFD')
		.replace(/[^a-z0-9]/g, '');

/** Namen aus anderen Ausgaben, die im SRD anders heißen */
const ANDERE_NAMEN: Record<string, string> = {
	'Kleine Illusion': 'Einfache Illusion',
	Nachricht: 'Botschaft',
	'Schauriger Strahl': 'Unheimlicher Strahl',
	'Tashas fürchterliches Gelächter': 'Fürchterlicher Lachanfall',
	'Bigbys Hand': 'Arkane Hand',
	"Bigby's Hand": 'Arkane Hand',
	'Mordenkainens Schwert': 'Arkanes Schwert',
	"Mordenkainen's Sword": 'Arkanes Schwert',
	"Nystul's Magic Aura": 'Magische Aura des Arkanisten'
};
const andere = new Map(Object.entries(ANDERE_NAMEN).map(([von, nach]) => [schluessel(von), nach]));
/** Im SRD fehlen die Namen der Magier: „Melfs Säurepfeil“ heißt dort „Säurepfeil“ */
const MAGIER = /^(Bigby|Drawmij|Evard|Leomund|Melf|Mordenkainen|Nystul|Otiluke|Otto|Rary|Tasha|Tenser)['’]?s\s+/i;

export function findeZauber(werk: Werk, name: string): ZauberText | undefined {
	const suche = (n: string) => {
		const s = schluessel(n);
		return s ? (werk.zauber.find((z) => schluessel(z.name) === s) ?? werk.zauber.find((z) => schluessel(z.en) === s)) : undefined;
	};
	return suche(name) ?? suche(andere.get(schluessel(name)) ?? name.replace(MAGIER, ''));
}

export function findeZustand(werk: Werk, name: string): ZustandText | undefined {
	const s = schluessel(name);
	// Im Spielstand steht „Erschöpfung 2“
	return werk.zustaende.find((z) => schluessel(z.name) === s || (s.startsWith('erschopf') && schluessel(z.name) === 'erschopfung'));
}

/** Geläufige Bezeichnungen, die im SRD anders heißen */
const ANDERE_GEGENSTAENDE: Record<string, string> = {
	Handarmbrust: 'Armbrust (Handarmbrust)',
	'Leichte Armbrust': 'Armbrust (leicht)',
	'Schwere Armbrust': 'Armbrust (schwer)',
	'Gepolsterte Rüstung': 'Gepolstert',
	Lederrüstung: 'Leder',
	'Beschlagene Lederrüstung': 'Beschlagenes Leder',
	Fellrüstung: 'Fell',
	'Feine Kleidung': 'Kleidung, fein',
	'Gewöhnliche Kleidung': 'Kleidung, gewöhnlich',
	Reisekleidung: 'Kleidung, für Reise',
	Kostüm: 'Kleidung, Kostüm',
	Diebeswerkzeuge: 'Diebeswerkzeug',
	Verkleidungsset: 'Verkleidungsausrüstung',
	Seidenseil: 'Seil, Seide (15 Meter)',
	Hanfseil: 'Seil (Hanf, 15 Meter)'
};
const andereGegenstaende = new Map(Object.entries(ANDERE_GEGENSTAENDE).map(([von, nach]) => [schluessel(von), nach]));
/** Mit dem Zusatz in Klammern, denn nur er unterscheidet die Armbrüste */
const ganz = (name: string) => schluessel(name.replace(/[()]/g, ' '));

/**
 * Gegenstand zu einem Namen aus dem Bogen. „Dolch (vergiftet)“, „Dolch +1“ und „Kraller (Dolch)“ finden den Dolch.
 * Passt ein Name auf mehrere Einträge, gibt es keinen Treffer.
 */
export function findeGegenstand(werk: Werk, name: string, arten?: Gegenstand['art'][]): Gegenstand | undefined {
	const liste = werk.ausruestung.filter((g) => !arten || arten.includes(g.art));
	const suche = (n: string) => {
		const nach = andereGegenstaende.get(schluessel(n)) ?? n;
		const genau = liste.find((g) => ganz(g.name) === ganz(nach));
		if (genau || !schluessel(nach)) return genau;
		const ohneZusatz = liste.filter((g) => schluessel(g.name) === schluessel(nach));
		return ohneZusatz.length === 1 ? ohneZusatz[0] : undefined;
	};
	const ohneBonus = name.replace(/\s*\+\d+$/, '');
	for (const n of [ohneBonus, ohneBonus.replace(/\([^)]*\)/g, ''), ...[...name.matchAll(/\(([^)]*)\)/g)].map((m) => m[1])]) {
		const treffer = n.trim() && suche(n);
		if (treffer) return treffer;
	}
	return undefined;
}

/** Magischer Gegenstand zu einem Namen aus dem Bogen, auch in einer Ausführung wie „Schild +1“ */
export function findeMagisches(werk: Werk, name: string): Magisches | undefined {
	const s = ganz(name);
	if (!s) return undefined;
	return (
		werk.magie.find((m) => ganz(m.name) === s || m.ausfuehrungen?.some((a) => ganz(a.name) === s)) ??
		werk.magie.find((m) => schluessel(m.name) === schluessel(name))
	);
}

/** Treffer im Namen, in der Kategorie oder in einer Ausführung, am Anfang des Namens zuerst */
export function sucheMagisches(werk: Werk, suche: string, seltenheit?: string): Magisches[] {
	const s = ganz(suche);
	const rang = (m: Magisches) => {
		if (ganz(m.name).startsWith(s)) return 0;
		if (ganz(m.name).includes(s) || m.ausfuehrungen?.some((a) => ganz(a.name).includes(s))) return 1;
		return ganz(m.kategorie).includes(s) ? 2 : 3;
	};
	return werk.magie.filter((m) => (!seltenheit || m.seltenheit.some((x) => x === seltenheit)) && rang(m) < 3).sort((a, b) => rang(a) - rang(b));
}

export const seltenheitText = (m: Magisches) => (m.seltenheit.length > 1 ? `${m.seltenheit[0]} bis ${m.seltenheit.at(-1)}` : m.seltenheit[0]);

export type Vorlage = { hinweis: string; gegenstand: Ausruestung };

/** Gegenstände, die sich in den Bogen übernehmen lassen, je Ausführung einer. Zuerst der Anfang des Namens, dann Magisches. */
export function sucheVorlagen(werk: Werk, suche: string): Vorlage[] {
	const s = ganz(suche);
	if (!s) return [];
	const magisch = werk.magie.flatMap((m) =>
		(m.ausfuehrungen ?? [{ name: m.name, seltenheit: m.seltenheit[0], wirkung: m.wirkung, notiz: m.notiz }]).map(
			({ name, seltenheit, wirkung, notiz }): Vorlage => ({
				hinweis: `${m.kategorie}, ${seltenheit}`,
				gegenstand: { name, angelegt: true, seltenheit, ...(m.einstimmung && { einstimmung: true }), ...(wirkung && { wirkung }), ...(notiz && { notiz }) }
			})
		)
	);
	const einfach = werk.ausruestung.map((g): Vorlage => ({ hinweis: g.gruppe ?? g.art, gegenstand: { name: g.name, angelegt: true } }));
	const rang = (v: Vorlage) => (ganz(v.gegenstand.name).startsWith(s) ? 0 : 1);
	return [...magisch, ...einfach].filter((v) => ganz(v.gegenstand.name).includes(s)).sort((a, b) => rang(a) - rang(b));
}

export const eigenschaftZu = (werk: Werk, name: string) => werk.eigenschaften.find((e) => e.name === name.replace(/ \(.*$/, ''));

export const sucheGegenstaende = (werk: Werk, suche: string, art?: string): Gegenstand[] => {
	const s = schluessel(suche);
	return werk.ausruestung.filter((g) => (!art || g.art === art) && (ganz(g.name).includes(s) || schluessel(g.gruppe ?? '').includes(s)));
};

/** Findet auch Zwischentitel wie „Einem Haltegriff entkommen“. Zuerst der Anfang des Namens, dann der Name, dann der Rest. */
export function sucheRegeln(werk: Werk, suche: string): Regel[] {
	const s = schluessel(suche);
	const rang = (r: Regel) => {
		const n = schluessel(r.name);
		if (n.startsWith(s)) return 0;
		if (n.includes(s)) return 1;
		return [r.gruppe, ...r.text.map((b) => (typeof b === 'object' && 'titel' in b ? b.titel : ''))].some((t) => schluessel(t).includes(s)) ? 2 : 3;
	};
	return werk.kampfregeln.filter((r) => rang(r) < 3).sort((a, b) => rang(a) - rang(b));
}

/** Klasse aus dem Bogen, auch in der weiblichen Form oder auf Englisch */
export function findeKlasse(werk: Werk, name: string): Klasse | undefined {
	const s = klassenschluessel(name);
	return s && werk.klassen.find((k) => klassenschluessel(k.name) === s);
}

/** Merkmal aus dem Bogen, gesucht nur in den Klassen des Charakters. Bei gleichem Namen gilt die Klasse vor der Unterklasse. */
export function findeMerkmal(werk: Werk, klassen: string[], name: string): Klassenmerkmal | undefined {
	const s = schluessel(name);
	const treffer = klassen.flatMap((k) => findeKlasse(werk, k)?.merkmale ?? []).filter((m) => m.gruppe !== 'Grundlagen' && schluessel(m.name) === s);
	return treffer.find((m) => !m.gruppe) ?? treffer[0];
}

/** Klassen mit den Merkmalen, die passen. Der Name der Klasse oder Unterklasse trifft alle ihre Merkmale. */
export function sucheMerkmale(werk: Werk, suche: string, klasse?: string): { klasse: Klasse; merkmale: Klassenmerkmal[] }[] {
	const s = schluessel(suche);
	return werk.klassen
		.filter((k) => !klasse || k.name === klasse)
		.map((k) => ({
			klasse: k,
			merkmale: schluessel(k.name).startsWith(s) ? k.merkmale : k.merkmale.filter((m) => schluessel(m.name).includes(s) || schluessel(m.gruppe ?? '').includes(s))
		}))
		.filter((k) => k.merkmale.length);
}

/** Zahlen einer Stufe, wie „Bekannte Zauber 6, Zauberplätze 4/2“. Was es noch nicht gibt, fehlt. */
export const stufenwerte = (s: Klassenstufe) =>
	[...Object.entries(s.werte ?? {}).filter(([, w]) => w !== '−').map(([name, w]) => `${name} ${w}`), ...(s.plaetze ? [`Zauberplätze ${s.plaetze.join('/')}`] : [])].join(', ');

export type Filter = { suche?: string; klasse?: string; grad?: number };

/** Treffer im Namen, die am Anfang passen zuerst */
export function sucheZauber(werk: Werk, { suche = '', klasse, grad }: Filter): ZauberText[] {
	const s = schluessel(suche);
	const rang = (z: ZauberText) => {
		const n = schluessel(z.name);
		if (n.startsWith(s)) return 0;
		return n.includes(s) || schluessel(z.en).includes(s) ? 1 : 2;
	};
	return werk.zauber
		.filter((z) => (!klasse || z.klassen.includes(klasse)) && (grad === undefined || z.grad === grad) && rang(z) < 2)
		.sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, 'de'));
}

export const gradText = (z: ZauberText) => `${z.grad ? `Grad ${z.grad}` : 'Zaubertrick'}, ${z.schule}${z.ritual ? ', Ritual' : ''}`;

