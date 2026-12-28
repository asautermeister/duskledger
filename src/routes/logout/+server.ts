import { redirect } from '@sveltejs/kit';
import { beendeSitzung } from '#lib/server/sitzung.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ cookies }) => {
	beendeSitzung(cookies);
	redirect(303, '/login');
};
