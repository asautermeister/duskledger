import { redirect } from '@sveltejs/kit';
import { feld, versuche } from '#lib/server/formular.ts';
import { darfLeiten } from '#lib/server/konten.ts';
import { legeRundeAn, meineRunden } from '#lib/server/runden.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({ runden: meineRunden(locals.nutzer!.id), darfLeiten: darfLeiten(locals.nutzer) });

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const name = feld(await request.formData(), 'name');
		return versuche(() => redirect(303, `/runden/${legeRundeAn(locals.nutzer!.id, name)}`), { name });
	}
};
