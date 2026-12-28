import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pruefeCharakter, type Charakter } from '#lib/charakter.ts';

export const lies = (pfad: string) => JSON.parse(readFileSync(new URL(`../${pfad}`, import.meta.url), 'utf8'));

/** Gültigen Charakter ohne Beanstandung laden, wahlweise mit geänderten Feldern */
export function lade(pfad: string, aenderung: object = {}): Charakter {
	const p = pruefeCharakter({ ...lies(pfad), ...aenderung });
	assert.ok(p.ok, p.ok ? '' : p.fehler.join('\n'));
	assert.deepEqual(p.verworfen, []);
	return p.charakter;
}
