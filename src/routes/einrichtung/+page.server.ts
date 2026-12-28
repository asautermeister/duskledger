import { redirect } from '@sveltejs/kit';
import { brauchtEinrichtung, codeStimmt, legeAdminAn } from '#lib/server/einrichtung.ts';
import { adresse, feld, versuche } from '#lib/server/formular.ts';
import { Abgelehnt } from '#lib/server/konten.ts';
import { limit, ZU_VIELE } from '#lib/server/limit.ts';
import { MIN_PASSWORT, passwortFehler } from '#lib/server/passwort.ts';
import { starteSitzung } from '#lib/server/sitzung.ts';
import type { Actions, PageServerLoad } from './$types';

const codeLimit = limit(20);

export const load: PageServerLoad = () => {
	if (!brauchtEinrichtung()) redirect(303, '/');
	return { min: MIN_PASSWORT };
};

export const actions: Actions = {
	default: async (event) => {
		if (!brauchtEinrichtung()) redirect(303, '/');
		const daten = await event.request.formData();
		const name = feld(daten, 'name');
		return versuche(
			async () => {
				if (!codeLimit.nimm(adresse(event))) throw new Abgelehnt(ZU_VIELE);
				if (!codeStimmt(feld(daten, 'code'))) throw new Abgelehnt('Der Code stimmt nicht. Er steht im Log des Containers.');
				codeLimit.gibZurueck(adresse(event));
				const passwort = feld(daten, 'passwort');
				const fehler = passwortFehler(passwort, feld(daten, 'wiederholt'));
				if (fehler) throw new Abgelehnt(fehler);
				starteSitzung(event.cookies, event.url, await legeAdminAn(name, passwort));
				redirect(303, '/');
			},
			{ name }
		);
	}
};
