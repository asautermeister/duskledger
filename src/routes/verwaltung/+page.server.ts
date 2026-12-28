import { error, type RequestEvent } from '@sveltejs/kit';
import { erstelleReset, ladeGmEin, letzteLinks, TAGE, widerrufe } from '#lib/server/einladungen.ts';
import { feld, versuche } from '#lib/server/formular.ts';
import { alleKonten, holeKonto, setzeGesperrt, setzeRolle } from '#lib/server/konten.ts';
import type { Actions, PageServerLoad } from './$types';

/** hooks.server.ts prüft das schon, hier noch einmal, falls die Seite einmal umzieht */
function nurAdmin(locals: App.Locals) {
	if (locals.nutzer?.rolle !== 'admin') error(403);
	return locals.nutzer;
}

export const load: PageServerLoad = ({ locals }) => {
	nurAdmin(locals);
	return {
		// Hashes und Sitzungsversionen bleiben auf dem Server
		konten: alleKonten().map(({ id, name, rolle, gesperrt }) => ({ id, name, rolle, gesperrt: !!gesperrt })),
		links: letzteLinks().map(({ id, art, notiz, person, ablauf, benutzt_von, stand }) => ({ id, art, notiz, person, ablauf, benutzt_von, stand })),
		tage: TAGE
	};
};

const aktion =
	<T>(tu: (daten: FormData, admin: { id: number }, event: RequestEvent) => T) =>
	async (event: RequestEvent) => {
		const admin = nurAdmin(event.locals);
		const daten = await event.request.formData();
		return versuche(() => tu(daten, admin, event));
	};
const id = (daten: FormData) => Number(feld(daten, 'id'));

export const actions: Actions = {
	einladen: aktion((daten, admin, { url }) => ({
		neu: { art: 'gm' as const, name: feld(daten, 'notiz').trim(), url: `${url.origin}/einladung/${ladeGmEin(admin.id, feld(daten, 'notiz'))}` }
	})),
	reset: aktion((daten, admin, { url }) => {
		const token = erstelleReset(admin.id, id(daten));
		return { neu: { art: 'reset' as const, name: holeKonto(id(daten))!.name, url: `${url.origin}/einladung/${token}` } };
	}),
	widerrufen: aktion((daten) => widerrufe(id(daten))),
	rolle: aktion((daten) => setzeRolle(id(daten), feld(daten, 'rolle') === 'gm' ? 'gm' : 'spieler')),
	sperren: aktion((daten) => setzeGesperrt(id(daten), feld(daten, 'gesperrt') === '1'))
};
