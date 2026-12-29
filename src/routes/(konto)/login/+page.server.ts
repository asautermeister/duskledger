import { redirect } from '@sveltejs/kit';
import { meldeAnMitLimit } from '#lib/server/anmeldung.ts';
import { anbieter } from '#lib/server/oidc.ts';
import { adresse, feld, versuche } from '#lib/server/formular.ts';
import { sicheresZiel, starteSitzung } from '#lib/server/sitzung.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const ziel = sicheresZiel(url.searchParams.get('ziel'));
	if (locals.nutzer) redirect(303, ziel);
	return { anbieter: anbieter()?.name ?? null, ziel, oidc: url.searchParams.get('oidc') };
};

export const actions: Actions = {
	default: async (event) => {
		const daten = await event.request.formData();
		const name = feld(daten, 'name');
		return versuche(
			async () => {
				starteSitzung(event.cookies, event.url, await meldeAnMitLimit(adresse(event), name, feld(daten, 'passwort')));
				redirect(303, sicheresZiel(event.url.searchParams.get('ziel')));
			},
			{ name }
		);
	}
};
