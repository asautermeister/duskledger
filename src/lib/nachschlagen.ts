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
export type Werk = { zauber: ZauberText[]; zustaende: ZustandText[] };

let werk: Promise<Werk> | undefined;

/** Erst bei Bedarf laden. Offline liegt die Datei beim Service Worker. */
export function ladeWerk(): Promise<Werk> {
	werk ??= Promise.all([import('./srd/zauber.json'), import('./srd/zustaende.json')]).then(
		([z, s]) => ({ zauber: z.default as ZauberText[], zustaende: s.default as ZustandText[] }),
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

