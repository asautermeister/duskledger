/**
 * Handschrift als Striche. Reine Funktionen, gezeichnet wird in Stiftseite.svelte und Stiftblatt.svelte.
 *
 * Eine Seite ist immer BREITE Einheiten breit und wächst nach unten. Ein Strich ist ein kurzer Text (siehe `kodiere`),
 * denn alle Striche liegen im Charakter und werden mit ihm übertragen. Der Text ist zugleich seine Kennung: So
 * lassen sich Striche von zwei Geräten zusammenführen.
 */

export const BREITE = 2000;
/** Weiter unten wird nichts gezeichnet, auch nicht aus einem Import */
export const MAX_HOEHE = 20_000;
export const MAX_DRUCK = 7;

/** x, y in Einheiten der Seite und Druck von 0 bis MAX_DRUCK, alles ganze Zahlen */
export type Punkt = readonly [x: number, y: number, druck: number];
export type Pfad = { breite: number; d: string };
export type Strich = { punkte: Punkt[]; pfade: Pfad[]; oben: number; unten: number };

const ZEICHEN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const WERT = new Map([...ZEICHEN].map((z, i) => [z, i]));

/** Ganze Zahl mit Vorzeichen, je Zeichen 5 Bit und die Angabe, ob noch eines folgt. −16 bis 15 passt in ein Zeichen. */
function zahl(n: number): string {
	let rest = n < 0 ? -2 * n - 1 : 2 * n;
	let text = '';
	do {
		text += ZEICHEN[(rest % 32) + (rest >= 32 ? 32 : 0)];
		rest = Math.floor(rest / 32);
	} while (rest);
	return text;
}

/** Je Punkt der Abstand zum vorigen (x, y) und ein Zeichen für den Druck */
export function kodiere(punkte: readonly Punkt[]): string {
	let [x, y] = [0, 0];
	return punkte
		.map(([px, py, druck]) => {
			const text = zahl(px - x) + zahl(py - y) + ZEICHEN[druck];
			[x, y] = [px, py];
			return text;
		})
		.join('');
}

/** Liest so weit, wie der Text gültig ist. Aus einem Import kann alles Mögliche kommen. */
export function dekodiere(text: string): Punkt[] {
	const punkte: Punkt[] = [];
	let i = 0;
	const lies = () => {
		let n = 0;
		for (let stelle = 1; stelle < 32 ** 5; stelle *= 32) {
			const w = WERT.get(text[i++]);
			if (w === undefined) return NaN;
			n += (w % 32) * stelle;
			if (w < 32) return n % 2 ? -(n + 1) / 2 : n / 2;
		}
		return NaN;
	};
	let [x, y] = [0, 0];
	while (i < text.length) {
		x += lies();
		y += lies();
		const druck = WERT.get(text[i++]) ?? NaN;
		if (!(x >= 0 && x <= BREITE && y >= 0 && y <= MAX_HOEHE && druck <= MAX_DRUCK)) break;
		punkte.push([x, y, druck]);
	}
	return punkte;
}

function abstand(x: number, y: number, [ax, ay]: Punkt, [bx, by]: Punkt): number {
	const [dx, dy] = [bx - ax, by - ay];
	const laenge = dx * dx + dy * dy;
	const t = laenge ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / laenge)) : 0;
	return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/**
 * Punkte weglassen, ohne die man keinen Unterschied sieht (Ramer-Douglas-Peucker). Der Stift liefert bis zu 240 je
 * Sekunde, übrig bleibt etwa ein Zehntel. Eine Einheit ist auf dem iPad rund ein Drittel Bildpunkt.
 */
export function vereinfache(punkte: readonly Punkt[], toleranz = 1): Punkt[] {
	if (punkte.length < 3) return [...punkte];
	const behalten = new Set([0, punkte.length - 1]);
	const offen: [number, number][] = [[0, punkte.length - 1]];
	for (let s = offen.pop(); s; s = offen.pop()) {
		const [von, bis] = s;
		let [weitester, weite] = [0, toleranz];
		for (let i = von + 1; i < bis; i++) {
			const [x, y, druck] = punkte[i];
			// Auch wo sich nur der Druck ändert, braucht es einen Punkt
			const erwartet = punkte[von][2] + ((punkte[bis][2] - punkte[von][2]) * (i - von)) / (bis - von);
			const w = Math.max(abstand(x, y, punkte[von], punkte[bis]), Math.abs(druck - erwartet) / 1.5);
			if (w > weite) [weitester, weite] = [i, w];
		}
		if (!weitester) continue;
		behalten.add(weitester);
		offen.push([von, weitester], [weitester, bis]);
	}
	return punkte.filter((_, i) => behalten.has(i));
}

export const strichbreite = (druck: number) => 3 + druck * 1.1;

/** Linienzüge für SVG, ein neuer, wo sich die Breite ändert. Runde Enden verdecken den Übergang. */
export function pfade(punkte: readonly Punkt[]): Pfad[] {
	if (!punkte.length) return [];
	const [[x, y, druck], ...rest] = punkte;
	if (!rest.length) return [{ breite: strichbreite(druck), d: `M${x} ${y}l0 0` }];
	const ergebnis: Pfad[] = [];
	let vorher = punkte[0];
	let letzter = -1;
	for (const p of rest) {
		if (p[2] !== letzter) ergebnis.push({ breite: strichbreite(p[2]), d: `M${vorher[0]} ${vorher[1]}` });
		ergebnis[ergebnis.length - 1].d += `L${p[0]} ${p[1]}`;
		letzter = p[2];
		vorher = p;
	}
	return ergebnis;
}

const gelesen = new Map<string, Strich>();
/** Fertig zum Zeichnen. Gemerkt, weil sich bei jedem neuen Strich die ganze Liste ändert. */
export function leseStrich(text: string): Strich {
	let s = gelesen.get(text);
	if (!s) {
		const punkte = dekodiere(text);
		const y = punkte.map((p) => p[1]);
		s = { punkte, pfade: pfade(punkte), oben: y.length ? y.reduce((a, b) => Math.min(a, b)) : 0, unten: y.reduce((a, b) => Math.max(a, b), 0) };
		if (gelesen.size > 10_000) gelesen.clear();
		gelesen.set(text, s);
	}
	return s;
}

/** Trifft der Radierer an dieser Stelle den Strich? */
export function trifft({ punkte, oben, unten }: Strich, x: number, y: number, radius: number): boolean {
	if (y < oben - radius || y > unten + radius) return false;
	return punkte.some((p, i) => abstand(x, y, punkte[Math.max(0, i - 1)], p) <= radius);
}

/** Bereich von oben nach unten, in dem etwas steht */
export function ausschnitt(striche: readonly string[]): { oben: number; unten: number } {
	const da = striche.map(leseStrich).filter((s) => s.punkte.length);
	if (!da.length) return { oben: 0, unten: 0 };
	return { oben: da.reduce((m, s) => Math.min(m, s.oben), MAX_HOEHE), unten: da.reduce((m, s) => Math.max(m, s.unten), 0) };
}

/** Höhe beim Schreiben: Unter der letzten Zeile bleibt immer Platz */
export const schreibhoehe = (striche: readonly string[]) =>
	Math.min(MAX_HOEHE, Math.max(1400, Math.ceil((ausschnitt(striche).unten + 500) / 100) * 100));

/** Noch nicht gespeicherte Striche: `true` heißt gezeichnet, `false` radiert */
export type Strichaenderung = ReadonlyMap<string, boolean>;

/** Nur die eigenen Striche ändern, die von einem anderen Gerät bleiben */
export function wendeAn(striche: readonly string[] | undefined, aenderung: Strichaenderung): string[] | undefined {
	const alle = new Set(striche);
	for (const [s, da] of aenderung) {
		if (da) alle.add(s);
		else alle.delete(s);
	}
	return alle.size ? [...alle] : undefined;
}
