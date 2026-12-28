import { redirect } from '@sveltejs/kit';
import { findeLink, loeseEin } from '#lib/server/einladungen.ts';
import { feld, versuche } from '#lib/server/formular.ts';
import { Abgelehnt } from '#lib/server/konten.ts';
import { MIN_PASSWORT, passwortFehler } from '#lib/server/passwort.ts';
import { starteSitzung } from '#lib/server/sitzung.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const link = findeLink(params.token);
	return { link: link ? { art: link.art, person: link.person, ersteller: link.ersteller } : null, min: MIN_PASSWORT };
};

export const actions: Actions = {
	default: async ({ params, request, cookies, url }) => {
		const daten = await request.formData();
		const name = feld(daten, 'name');
		return versuche(
			async () => {
				const passwort = feld(daten, 'passwort');
				const fehler = passwortFehler(passwort, feld(daten, 'wiederholt'));
				if (fehler) throw new Abgelehnt(fehler);
				starteSitzung(cookies, url, await loeseEin(params.token, name, passwort));
				redirect(303, '/');
			},
			{ name }
		);
	}
};
