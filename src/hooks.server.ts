import type { Handle } from '@sveltejs/kit/hooks';

export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	response.headers.set('X-Robots-Tag', 'noindex, nofollow');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	// same-origin: fremde Seiten sehen später keine Einladungscodes. Nicht „no-referrer“,
	// dann schickt der Browser beim Absenden Origin: null und der CSRF-Schutz lehnt ab.
	response.headers.set('Referrer-Policy', 'same-origin');
	response.headers.set('X-Frame-Options', 'DENY');
	return response;
};
