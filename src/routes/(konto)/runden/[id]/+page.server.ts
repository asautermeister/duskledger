import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { ladeInRundeEin, offeneRundenLinks, TAGE, widerrufe } from '#lib/server/einladungen.ts';
import { feld, versuche } from '#lib/server/formular.ts';
import { darfLeiten } from '#lib/server/konten.ts';
import * as R from '#lib/server/runden.ts';
import type { Actions, PageServerLoad } from './$types';

/** Unbekannte und fremde Runden sehen gleich aus */
function hole(params: { id: string }, locals: App.Locals) {
	const ich = locals.nutzer!.id;
	const runde = R.rundeFuer(Number(params.id), ich);
	if (!runde) error(404, 'Diese Runde gibt es nicht, oder du bist nicht mehr dabei.');
	return { runde, ich };
}

export const load: PageServerLoad = ({ params, locals }) => {
	const { runde, ich } = hole(params, locals);
	return {
		runde,
		mitglieder: R.mitglieder(runde.id),
		gm: runde.leite
			? {
					uebersicht: R.uebersichtFuerGm(runde.id, ich)!,
					portraits: R.portraits(runde.id, ich),
					links: offeneRundenLinks(runde.id).map(({ id, notiz, ablauf }) => ({ id, notiz, ablauf })),
					darfEinladen: darfLeiten(locals.nutzer),
					tage: TAGE.runde
				}
			: null,
		eigene: runde.leite ? [] : R.eigeneCharaktere(ich)
	};
};

type Bereich = 'charaktere' | 'einladen' | 'spieler' | 'runde';
/** `bereich` sagt der Seite, wo die Meldung hingehört */
const aktion =
	<T extends object | void>(bereich: Bereich, tu: (daten: FormData, runde: number, ich: number, event: RequestEvent) => T) =>
	async (event: RequestEvent<{ id: string }>) => {
		const { runde, ich } = hole(event.params, event.locals);
		const daten = await event.request.formData();
		return versuche(() => ({ bereich, ...(tu(daten, runde.id, ich, event) as T) }), { bereich });
	};
const nurGm = (runde: number, ich: number) => R.rundeFuer(runde, ich)?.leite || error(403);

export const actions: Actions = {
	einladen: aktion('einladen', (daten, runde, ich, { url }) => ({
		neu: { name: feld(daten, 'notiz').trim(), url: `${url.origin}/einladung/${ladeInRundeEin(ich, runde, feld(daten, 'notiz'))}` }
	})),
	widerrufen: aktion('einladen', (daten, runde, ich) => {
		nurGm(runde, ich);
		widerrufe(Number(feld(daten, 'id')), runde);
	}),
	entfernen: aktion('spieler', (daten, runde, ich) => R.entferne(runde, Number(feld(daten, 'id')), ich)),
	name: aktion('runde', (daten, runde, ich) => R.benenneRunde(runde, ich, feld(daten, 'name'))),
	loeschen: aktion('runde', (_daten, runde, ich) => {
		R.loescheRunde(runde, ich);
		redirect(303, '/runden');
	}),
	verlassen: aktion('runde', (_daten, runde, ich) => {
		R.entferne(runde, ich, ich);
		redirect(303, '/runden');
	}),
	hinein: aktion('charaktere', (daten, runde, ich) => R.stelleHinein(runde, ich, feld(daten, 'charakter'))),
	heraus: aktion('charaktere', (daten, runde, ich) => R.nimmHeraus(runde, ich, feld(daten, 'charakter')))
};
