import type { Charakter } from './charakter.ts';
import { findeKlasse, findeMerkmal, schluessel, type Klasse, type Klassenmerkmal, type Werk } from './nachschlagen.ts';
import { gesamtstufe, mitVorzeichen, modifikator, uebungsbonus } from './werte.ts';

/** Was auf der nächsten Stufe dazukommt. Reine Funktionen, eingetragen wird es in der Maske. */
export type Aenderung = { name: string; alt?: string; neu: string };
export type Aufstieg = {
	klasse: string;
	/** Stufe in dieser Klasse nach dem Aufstieg */
	stufe: number;
	werte: Aenderung[];
	/** Verbesserungen verweisen auf die Texte der Merkmale, die sie verbessern */
	merkmale: { name: string; texte: Klassenmerkmal[] }[];
	hinweise: string[];
};

/** „Verbesserungen: Erzfeind und Bevorzugtes Gelände“ und Ähnliches verweist auf Merkmale, die es schon gibt */
function texteZu(werk: Werk, k: Klasse, eintrag: string): Klassenmerkmal[] {
	const namen =
		eintrag === 'Auraverbesserungen'
			? ['Aura des Schutzes', 'Aura der Tapferkeit']
			: /^Verbesserung(en)?: /.test(eintrag)
				? eintrag.replace(/^[^:]+: /, '').split(' und ')
				: [eintrag, eintrag.replace(/^Verbesserte /, '')];
	return [...new Set(namen.flatMap((n) => findeMerkmal(werk, [k.name], n) ?? []))];
}

const zauberplaetze = (k: Klasse | undefined, stufe: number) => k?.stufen[stufe - 1]?.plaetze ?? [];

/** Je Klasse des Charakters eine Möglichkeit aufzusteigen. Leer auf der 20. Stufe. */
export function naechsteStufen(werk: Werk, c: Charakter): Aufstieg[] {
	const gesamt = gesamtstufe(c);
	if (gesamt >= 20) return [];
	const zauberklassen = c.klassen.filter((k) => findeKlasse(werk, k.klasse)?.stufen.some((s) => s.plaetze)).length;

	return c.klassen.map(({ klasse, unterklasse, stufe: alt, trefferwuerfel = 8 }) => {
		const stufe = alt + 1;
		const k = findeKlasse(werk, klasse);
		const jetzt = k?.stufen[alt - 1];
		const dann = k?.stufen[stufe - 1];
		const kon = modifikator(c.attribute.KON);
		const hinweise: string[] = [];

		const werte: Aenderung[] = [
			{
				name: 'TP dazu',
				neu: `1W${trefferwuerfel}${kon ? mitVorzeichen(kon) : ''} würfeln oder ${Math.max(1, trefferwuerfel / 2 + 1 + kon)} nehmen${kon < 0 ? ', mindestens 1' : ''}`
			},
			{ name: 'Trefferwürfel', alt: `${alt}W${trefferwuerfel}`, neu: `${stufe}W${trefferwuerfel}` }
		];
		const bonus = [uebungsbonus(gesamt), uebungsbonus(gesamt + 1)];
		if (bonus[0] !== bonus[1]) werte.push({ name: 'Übungsbonus', alt: `+${bonus[0]}`, neu: `+${bonus[1]}` });
		for (const [name, neu] of Object.entries(dann?.werte ?? {})) {
			const vorher = jetzt?.werte?.[name];
			if (neu !== vorher) werte.push({ name, alt: vorher === '−' ? undefined : vorher, neu });
		}
		if (zauberklassen > 1 && dann?.plaetze) hinweise.push('Mit mehreren Zauberklassen zählt für die Zauberplätze eine gemeinsame Tabelle. Sie fehlt hier.');
		else
			zauberplaetze(k, stufe).forEach((neu, i) => {
				const vorher = zauberplaetze(k, alt)[i];
				if (neu !== vorher) werte.push({ name: `Zauberplätze Grad ${i + 1}`, alt: vorher?.toString(), neu: String(neu) });
			});

		const merkmale: Aufstieg['merkmale'] = [];
		if (k && dann) {
			const eigene = dann.merkmale.filter((m) => !m.startsWith('Merkmal: '));
			merkmale.push(...eigene.map((name) => ({ name, texte: texteZu(werk, k, name) })));
			if (unterklasse && schluessel(unterklasse) === schluessel(k.unterklasse))
				merkmale.push(...k.merkmale.filter((m) => m.gruppe === k.unterklasse && m.stufe === stufe).map((m) => ({ name: m.name, texte: [m] })));
			// Auf der Stufe, auf der die Unterklasse beginnt, steht statt „Merkmal: …“ deren Auswahl in der Tabelle
			else if (eigene.length < dann.merkmale.length || (unterklasse && k.merkmale.some((m) => m.name === k.unterklasse && m.stufe === stufe)))
				hinweise.push(
					unterklasse
						? `Dazu kommt ein Merkmal von „${unterklasse}“. Die Unterklasse steht nicht im SRD, schau in deinem Buch nach.`
						: 'Dazu kommt ein Merkmal deiner Unterklasse. Im Bogen ist noch keine eingetragen.'
				);
		} else if (!k) hinweise.push(`„${klasse}“ steht nicht im SRD. Merkmale und Zauberplätze findest du in deinem Buch.`);

		return { klasse, stufe, werte, merkmale, hinweise };
	});
}
