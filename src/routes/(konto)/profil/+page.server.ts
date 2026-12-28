import { feld, versuche } from '#lib/server/formular.ts';
import { Abgelehnt, aenderePasswort, benenneUm, meldeGeraeteAb } from '#lib/server/konten.ts';
import { limit, ZU_VIELE } from '#lib/server/limit.ts';
import { MIN_PASSWORT, passwortFehler } from '#lib/server/passwort.ts';
import { starteSitzung } from '#lib/server/sitzung.ts';
import type { Actions, PageServerLoad } from './$types';

/** Auch an einem fremden, noch angemeldeten Gerät soll niemand das Passwort durchprobieren */
const passwortLimit = limit(10);

export const load: PageServerLoad = () => ({ min: MIN_PASSWORT });

export const actions: Actions = {
	name: async ({ request, locals }) => {
		const daten = await request.formData();
		return versuche(
			() => {
				benenneUm(locals.nutzer!.id, feld(daten, 'name'));
				return { bereich: 'name', erfolg: 'Name gespeichert.' };
			},
			{ bereich: 'name' }
		);
	},
	passwort: async ({ request, locals, cookies, url }) => {
		const daten = await request.formData();
		return versuche(
			async () => {
				const id = locals.nutzer!.id;
				const neu = feld(daten, 'passwort');
				const fehler = passwortFehler(neu, feld(daten, 'wiederholt'));
				if (fehler) throw new Abgelehnt(fehler);
				if (!passwortLimit.nimm(String(id))) throw new Abgelehnt(ZU_VIELE);
				const konto = await aenderePasswort(id, feld(daten, 'bisher'), neu);
				passwortLimit.vergiss(String(id));
				starteSitzung(cookies, url, konto);
				return { bereich: 'passwort', erfolg: 'Passwort gespeichert. Andere Geräte sind abgemeldet.' };
			},
			{ bereich: 'passwort' }
		);
	},
	geraete: ({ locals, cookies, url }) => {
		starteSitzung(cookies, url, meldeGeraeteAb(locals.nutzer!.id));
		return { bereich: 'geraete', erfolg: 'Alle anderen Geräte sind abgemeldet.' };
	}
};
