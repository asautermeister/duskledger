import { attributWerte, bonusSumme, vorteile } from './gegenstaende.ts';
import { ATTRIBUTE, FERTIGKEITEN, FERTIGKEIT_NAMEN, type Attribut, type Charakter, type Fertigkeit } from './charakter.ts';

/** Abgeleitete Werte nach docs/regeln.md. Nichts davon wird gespeichert. */

export const modifikator = (wert: number) => Math.floor((wert - 10) / 2);

export const gesamtstufe = (c: Charakter) => c.klassen.reduce((summe, k) => summe + k.stufe, 0);

export const uebungsbonus = (stufe: number) => 2 + Math.floor((stufe - 1) / 4);

/** 3 → „+3“, -1 → „−1“ */
export const mitVorzeichen = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** Kritischer Treffer: nur die Würfel doppelt, „1W8+3“ → „2W8+3“ */
export const kritisch = (schaden: string) => schaden.replace(/(\d*)W(\d+)/g, (_, n: string, w: string) => `${2 * Number(n || 1)}W${w}`);

/** Was bei einer kurzen Rast zu würfeln ist: KON-Modifikator je Würfel dazu, „2W10+1W8+6“. Leer ohne Würfel. */
export function trefferwuerfelWurf(c: Charakter, anzahl: Record<string, number>): string {
	const gewaehlt = c.klassen.flatMap((k) => (anzahl[k.klasse] ? [{ n: anzahl[k.klasse], w: k.trefferwuerfel ?? 8 }] : []));
	const kon = modifikator(attributWerte(c).KON) * gewaehlt.reduce((summe, g) => summe + g.n, 0);
	return gewaehlt.map((g) => `${g.n}W${g.w}`).join('+') + (kon ? mitVorzeichen(kon) : '');
}

export function berechne(c: Charakter) {
	const stufe = gesamtstufe(c);
	const bonus = uebungsbonus(stufe);
	// Alleskönner: halber Bonus auf Attributswürfe ohne Übung, nicht auf Rettungswürfe
	const ungeuebt = c.alleskoenner ? Math.floor(bonus / 2) : 0;

	const attribute = attributWerte(c);
	const bonusRettung = bonusSumme(c, (w) => w.rettungswuerfe);
	const modifikatoren = Object.fromEntries(ATTRIBUTE.map((a) => [a, modifikator(attribute[a])])) as Record<Attribut, number>;
	const rettungswuerfe = Object.fromEntries(
		ATTRIBUTE.map((a) => [a, modifikatoren[a] + (c.rettungswuerfe?.includes(a) ? bonus : 0) + bonusRettung])
	) as Record<Attribut, number>;
	const fertigkeiten = Object.fromEntries(
		FERTIGKEIT_NAMEN.map((f) => {
			const art = c.fertigkeiten?.[f];
			const uebung = art === 'expertise' ? 2 * bonus : art === 'geuebt' ? bonus : ungeuebt;
			return [f, modifikatoren[FERTIGKEITEN[f]] + uebung + bonusSumme(c, (w) => w.fertigkeiten?.[f])];
		})
	) as Record<Fertigkeit, number>;

	const zauberattribut = c.zauber?.attribut;
	return {
		stufe,
		uebungsbonus: bonus,
		/** mit der Wirkung angelegter Gegenstände, wie alles hier */
		attribute,
		modifikatoren,
		rettungswuerfe,
		fertigkeiten,
		vorteile: vorteile(c),
		/** null, wenn keine eingetragen ist */
		rk: c.rk === undefined ? null : c.rk + bonusSumme(c, (w) => w.rk),
		initiative: modifikatoren.GES + ungeuebt + (c.initiativeBonus ?? 0) + bonusSumme(c, (w) => w.initiative),
		passiveWahrnehmung: 10 + fertigkeiten.Wahrnehmung,
		/** null ohne Zauberattribut */
		zauberSg: zauberattribut ? 8 + bonus + modifikatoren[zauberattribut] + bonusSumme(c, (w) => w.zauberSg) : null,
		zauberangriff: zauberattribut ? bonus + modifikatoren[zauberattribut] + bonusSumme(c, (w) => w.zauberangriff) : null,
		trefferwuerfel: c.klassen.map((k) => ({ klasse: k.klasse, anzahl: k.stufe, wuerfel: k.trefferwuerfel ?? 8 }))
	};
}

export type Werte = ReturnType<typeof berechne>;
