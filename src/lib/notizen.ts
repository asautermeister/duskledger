import type { Charakter } from './charakter.ts';

/** Notizen eines Charakters ändern. Reine Funktionen, Fehlendes heißt immer: privat. */

export type Notiz = NonNullable<Charakter['notizen']>[number];
export type NotizTeil = Partial<Omit<Notiz, 'id'>>;

const zwei = (n: number) => String(n).padStart(2, '0');
/** Kalendertag am Gerät. `toISOString` läge abends um einen Tag daneben. */
export const heute = (d = new Date()) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;

/** „2026-01-17“ → „17.1.2026“, alles andere bleibt, wie es ist */
export function datumText(datum: string | undefined): string {
	const m = datum?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	return m ? `${Number(m[3])}.${Number(m[2])}.${m[1]}` : (datum ?? '');
}

export const istLeer = (n: Pick<Notiz, 'titel' | 'text'>) => !n.titel.trim() && !n.text.trim();

/** Ohne Titel steht die erste Zeile da */
export function ueberschrift(n: Pick<Notiz, 'titel' | 'text'>): string {
	const erste = n.titel.trim() || (n.text.trim().split('\n')[0] ?? '');
	return erste.length > 60 ? `${erste.slice(0, 59).trimEnd()}…` : erste || 'Leere Notiz';
}

/** Neueste zuerst, am selben Tag die zuletzt angelegte. Ohne Datum steht am Ende. */
export const sortiere = (notizen: readonly Notiz[]): Notiz[] =>
	notizen
		.map((n, i) => ({ n, i }))
		.sort((a, b) => (b.n.datum ?? '').localeCompare(a.n.datum ?? '') || b.i - a.i)
		.map(({ n }) => n);

/**
 * Nur die genannten Felder ändern, damit andere Geräte ihre Änderungen behalten. Gibt es die Notiz nicht (mehr),
 * wird sie angelegt: Beim Schreiben darf nichts verloren gehen.
 */
export function schreibeNotiz(c: Charakter, id: string, teil: NotizTeil, ersatz: Notiz): Charakter {
	const alle = c.notizen ?? [];
	const da = alle.some((n) => n.id === id);
	return { ...c, notizen: da ? alle.map((n) => (n.id === id ? { ...n, ...teil } : n)) : [...alle, { ...ersatz, ...teil, id }] };
}

export function loescheNotiz(c: Charakter, id: string): Charakter {
	const notizen = c.notizen?.filter((n) => n.id !== id);
	return notizen?.length === c.notizen?.length ? c : { ...c, notizen };
}
