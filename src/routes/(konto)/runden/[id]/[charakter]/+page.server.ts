import { error } from '@sveltejs/kit';
import { bogenFuerGm, rundeFuer } from '#lib/server/runden.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, locals }) => {
	const ich = locals.nutzer!.id;
	const stand = bogenFuerGm(Number(params.id), ich, params.charakter);
	if (!stand) error(404, 'Diesen Charakter gibt es in der Runde nicht.');
	return { runde: rundeFuer(Number(params.id), ich)!, stand };
};
