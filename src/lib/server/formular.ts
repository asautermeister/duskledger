import { fail, type ActionFailure } from '@sveltejs/kit';
import { Abgelehnt } from './konten.ts';

/** Text aus einem Formularfeld, Fehlendes und Dateien werden leer */
export const feld = (daten: FormData, name: string) => {
	const wert = daten.get(name);
	return typeof wert === 'string' ? wert : '';
};

/** Führt eine Aktion aus. Abgelehntes erscheint als Meldung im Formular, alles andere ist ein echter Fehler. */
export async function versuche<T, W extends object>(
	aktion: () => T | Promise<T>,
	werte: W = {} as W
): Promise<T | ActionFailure<W & { fehler: string }>> {
	try {
		return await aktion();
	} catch (e) {
		if (e instanceof Abgelehnt) return fail(400, { ...werte, fehler: e.message });
		throw e;
	}
}

/** Adresse des Geräts. Hinter Caddy muss dafür ADDRESS_HEADER gesetzt sein. */
export function adresse(event: { getClientAddress: () => string }) {
	try {
		return event.getClientAddress();
	} catch {
		return 'unbekannt';
	}
}
