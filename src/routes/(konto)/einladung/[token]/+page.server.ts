import { redirect } from '@sveltejs/kit';
import { findeLink, loeseEin, trittBei } from '#lib/server/einladungen.ts';
import { feld, versuche } from '#lib/server/formular.ts';
import { Abgelehnt } from '#lib/server/konten.ts';
import { MIN_PASSWORT, passwortFehler } from '#lib/server/passwort.ts';
import { starteSitzung } from '#lib/server/sitzung.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const link = findeLink(params.token);
	return { link: link ? { art: link.art, person: link.person, ersteller: link.ersteller, runde: link.runde } : null, min: MIN_PASSWORT };
};

export const actions: Actions = {
	default: async ({ params, request, cookies, url, locals }) => {
		const daten = await request.formData();
		if (locals.nutzer && daten.has('beitreten')) {
			const ich = locals.nutzer.id;
			return versuche(() => redirect(303, `/runden/${trittBei(params.token, ich)}`), { name: '' });
		}
		const name = feld(daten, 'name');
		return versuche(
			async () => {
				const passwort = feld(daten, 'passwort');
				const fehler = passwortFehler(passwort, feld(daten, 'wiederholt'));
				if (fehler) throw new Abgelehnt(fehler);
				const link = findeLink(params.token);
				starteSitzung(cookies, url, await loeseEin(params.token, name, passwort));
				redirect(303, link?.runde_id ? `/runden/${link.runde_id}` : '/');
			},
			{ name }
		);
	}
};
