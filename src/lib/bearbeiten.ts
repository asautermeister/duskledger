import { ATTRIBUTE, pruefeCharakter, type Ausruestung, type Charakter } from './charakter.ts';
import { fuehreZusammen } from './abgleich.ts';
import { setzeGegenstand } from './gegenstaende.ts';
import { passeTpAn } from './import.ts';

/**
 * Charakter in der Maske bearbeiten. Reine Funktionen. In einem Entwurf dürfen Felder leer oder ungültig sein,
 * geprüft wird erst beim Speichern.
 */

type Zauberblock = NonNullable<Charakter['zauber']>;
type Pflicht<T, K extends keyof T> = T & { [P in K]-?: NonNullable<T[P]> };
/** Alle Listen und Gruppen sind da, damit sich die Felder binden lassen */
export type Entwurf = Pflicht<
	Omit<Charakter, 'zauber'>,
	| 'rettungswuerfe'
	| 'fertigkeiten'
	| 'angriffe'
	| 'trefferZusatz'
	| 'ressourcen'
	| 'merkmale'
	| 'ausruestung'
	| 'muenzen'
	| 'sprachen'
	| 'uebung'
	| 'persoenlichkeit'
	| 'geschichte'
> & { zauber: Pflicht<Omit<Zauberblock, 'paktplaetze'>, 'plaetze' | 'liste'> & { paktplaetze: { grad?: number; anzahl?: number } } };

export const leererCharakter = () =>
	({
		format: 'charakter-v1',
		name: '',
		volk: '',
		klassen: [{ klasse: '', stufe: 1, trefferwuerfel: 8 }],
		attribute: Object.fromEntries(ATTRIBUTE.map((a) => [a, 10])),
		tp: {}
	}) as unknown as Charakter;

export function alsEntwurf(c: Charakter): Entwurf {
	const e = structuredClone(c);
	return {
		...e,
		rettungswuerfe: e.rettungswuerfe ?? [],
		fertigkeiten: e.fertigkeiten ?? {},
		angriffe: e.angriffe ?? [],
		trefferZusatz: e.trefferZusatz ?? [],
		ressourcen: e.ressourcen ?? [],
		merkmale: e.merkmale ?? [],
		ausruestung: e.ausruestung ?? [],
		muenzen: e.muenzen ?? {},
		sprachen: e.sprachen ?? [],
		uebung: e.uebung ?? [],
		persoenlichkeit: e.persoenlichkeit ?? {},
		geschichte: e.geschichte ?? { text: '' },
		zauber: {
			...e.zauber,
			plaetze: Array.from({ length: 9 }, (_, i) => e.zauber?.plaetze?.[i] ?? 0),
			paktplaetze: e.zauber?.paktplaetze ?? {},
			liste: e.zauber?.liste ?? []
		}
	};
}

/** Leere Texte, Listen und Gruppen weglassen, denn im Format heißt „fehlt“ dasselbe */
function ohneLeeres(w: unknown): unknown {
	if (typeof w === 'string') return w.trim() || undefined;
	if (Array.isArray(w)) {
		const l = w.map(ohneLeeres).filter((x) => x !== undefined);
		return l.length ? l : undefined;
	}
	if (typeof w !== 'object' || w === null) return w ?? undefined;
	const felder = Object.entries(w).flatMap(([k, x]) => {
		const y = ohneLeeres(x);
		return y === undefined ? [] : [[k, y] as const];
	});
	return felder.length ? Object.fromEntries(felder) : undefined;
}

/** „1w8 + 3“ und „1d8+3“ → „1W8+3“ */
export const wuerfelText = (s: string) =>
	s
		.replace(/\s+/g, '')
		.replace(/(\d)[wd](?=\d)/gi, '$1W')
		.replace(/[−–]/g, '-');

type Lose = Record<string, unknown>;

/** Entwurf in die Form des Formats bringen. Das Ergebnis kann noch Fehler haben. */
export function bereinige(entwurf: Entwurf): unknown {
	const { stand, notizen, ...rest } = entwurf;
	const plaetze = rest.zauber.plaetze.map((n) => n ?? 0);
	while (plaetze.at(-1) === 0) plaetze.pop();
	const { paktplaetze, ...zauber } = rest.zauber;
	const c = (ohneLeeres({
		...rest,
		// Ein gerade angelegter, leer gebliebener Eintrag soll auffallen und nicht stillschweigend verschwinden
		...Object.fromEntries((['angriffe', 'trefferZusatz', 'ressourcen', 'merkmale', 'ausruestung'] as const).map((k) => [k, undefined])),
		geschichte: rest.geschichte.text.trim() ? rest.geschichte : undefined,
		zauber: { ...zauber, plaetze, liste: undefined, ...(paktplaetze.anzahl ? { paktplaetze } : {}) }
	}) ?? {}) as Lose;

	const liste = <T extends object>(l: T[], mach: (e: Lose) => Lose = (e) => e) => l.map((e) => mach((ohneLeeres(e) ?? {}) as Lose));
	const wurf = (e: Lose) => (typeof e.schaden === 'string' ? { ...e, schaden: wuerfelText(e.schaden) } : e);
	const listen = {
		angriffe: liste(rest.angriffe, wurf),
		trefferZusatz: liste(rest.trefferZusatz),
		ressourcen: liste(rest.ressourcen),
		merkmale: liste(rest.merkmale, (m) => ({ text: '', ...m })),
		ausruestung: liste(rest.ausruestung)
	};
	for (const [k, l] of Object.entries(listen)) if (l.length) c[k] = l;
	const zauberliste = liste(rest.zauber.liste);
	if (zauberliste.length) c.zauber = { ...(c.zauber as Lose | undefined), liste: zauberliste };

	c.klassen = liste(rest.klassen);
	c.volk ??= '';
	if (stand) c.stand = stand;
	if (notizen) c.notizen = notizen;
	return c;
}

const NAMEN: Record<string, string> = {
	name: 'Name', volk: 'Volk', klassen: 'Klassen', klasse: 'Klasse', unterklasse: 'Unterklasse', stufe: 'Stufe',
	attribute: 'Attribute', rk: 'RK', tp: 'TP', max: 'Anzahl', initiativeBonus: 'Bonus auf Initiative', angriffe: 'Angriffe',
	bonus: 'Bonus', schaden: 'Schaden', trefferZusatz: 'Zusatz nach dem Treffer', ressourcen: 'Ressourcen', erholung: 'Erholung',
	zauber: 'Zauber', plaetze: 'Zauberplätze', paktplaetze: 'Paktplätze', grad: 'Grad', anzahl: 'Anzahl', liste: 'Zauberliste',
	merkmale: 'Merkmale', text: 'Text', ausruestung: 'Ausrüstung', menge: 'Menge', muenzen: 'Münzen', portrait: 'Porträt',
	wirkung: 'Wirkung', rettungswuerfe: 'Rettungswürfe', initiative: 'Initiative', zauberSg: 'Zauber-SG', zauberangriff: 'Zauberangriff',
	fertigkeiten: 'Fertigkeiten'
};
/** „tp, max: fehlt“ → „TP: fehlt“ */
export const lesbar = (fehler: string) => {
	const [pfad, ...rest] = fehler.split(': ');
	return `${pfad.split(', ').map((p) => (Object.hasOwn(NAMEN, p) ? NAMEN[p] : p)).join(', ').replace('TP, Anzahl', 'TP')}: ${rest.join(': ')}`;
};

export type Fertig = { ok: true; charakter: Charakter } | { ok: false; fehler: string[] };

export function pruefeEntwurf(entwurf: Entwurf, vorher?: Charakter): Fertig {
	const p = pruefeCharakter(bereinige(entwurf));
	if (!p.ok) return { ok: false, fehler: p.fehler.map(lesbar) };
	const stand = vorher && passeTpAn(vorher, p.charakter.tp.max, p.charakter.stand);
	return { ok: true, charakter: stand ? { ...p.charakter, stand } : p.charakter };
}

/** Einen einzelnen Gegenstand aus dem Bogen heraus speichern. Ohne `stelle` kommt er neu dazu. */
export function pruefeGegenstand(c: Charakter, g: Ausruestung, stelle?: number): Fertig {
	const p = pruefeEntwurf(alsEntwurf(setzeGegenstand(c, g, stelle)), c);
	return p.ok ? p : { ok: false, fehler: p.fehler.map((f) => f.replace(/^Ausrüstung, \d+\. Eintrag, /, '')) };
}

/** Was in der Maske geändert wurde, in den jetzigen Stand übernehmen. Der kann sich inzwischen geändert haben. */
export const uebernimm = (basis: Charakter, bearbeitet: Charakter, jetzt: Charakter) => fuehreZusammen(basis, bearbeitet, jetzt).charakter;

function benenneSchluessel(o: Record<string, number> | undefined, alt: string, neu: string) {
	if (!o || !Object.hasOwn(o, alt) || Object.hasOwn(o, neu)) return;
	o[neu] = o[alt];
	delete o[alt];
}

/** Neuer Name einer Ressource: Verweise und Verbrauch ziehen mit. Ändert den Entwurf. */
export function benenneRessource(e: Entwurf, alt: string, neu: string) {
	// Gibt es den alten Namen noch einmal, gehören die Verweise vielleicht dorthin
	if (!alt || !neu || e.ressourcen.some((r) => r.name === alt)) return;
	for (const x of [...e.trefferZusatz, ...e.zauber.liste]) if (x.kostet === alt) x.kostet = neu;
	benenneSchluessel(e.stand?.ressourcenVerbraucht, alt, neu);
}

export function benenneKlasse(e: Entwurf, alt: string, neu: string) {
	if (!alt || !neu || e.klassen.some((k) => k.klasse === alt)) return;
	benenneSchluessel(e.stand?.trefferwuerfelVerbraucht, alt, neu);
}
