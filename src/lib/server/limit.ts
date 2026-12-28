/** Limit für Fehlversuche, im Speicher. Ein Fenster beginnt mit dem ersten Versuch und dauert 15 Minuten. */
const FENSTER = 15 * 60_000;
const MAX_EINTRAEGE = 50_000;

export const ZU_VIELE = 'Zu viele Versuche. Bitte probiere es in 15 Minuten noch einmal.';

export function limit(max: number) {
	const zaehler = new Map<string, { n: number; bis: number }>();
	return {
		/** Vor dem Prüfen zählen, sonst kämen viele gleichzeitige Versuche durch */
		nimm(schluessel: string): boolean {
			const jetzt = Date.now();
			const z = zaehler.get(schluessel);
			if (z && z.bis > jetzt) return z.n < max && !!++z.n;
			zaehler.delete(schluessel);
			// Älteste zuerst weg, damit viele fremde Adressen nicht den Speicher füllen
			if (zaehler.size >= MAX_EINTRAEGE) zaehler.delete(zaehler.keys().next().value!);
			zaehler.set(schluessel, { n: 1, bis: jetzt + FENSTER });
			return true;
		},
		/** Der Versuch war erfolgreich und zählt nicht */
		gibZurueck(schluessel: string) {
			const z = zaehler.get(schluessel);
			if (z) z.n--;
		},
		vergiss: (schluessel: string) => void zaehler.delete(schluessel)
	};
}
