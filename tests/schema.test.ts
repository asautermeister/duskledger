import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { charakterSchema } from '#lib/charakter.ts';
import { lies } from './hilfe.ts';

/**
 * schema/charakter-v1.schema.json ist verbindlich, die App prüft mit Zod.
 * Beide werden auf dieselbe Form gebracht und verglichen, damit sie nicht auseinanderlaufen.
 */
type S = Record<string, any>;
const amtlich: S = lies('schema/charakter-v1.schema.json');

function form(s: S, pfad = ''): unknown {
	if (s.$ref) return form(amtlich.$defs[s.$ref.split('/').pop()], pfad);
	// Zahl oder Objekt: die Umwandlung prüft tests/charakter.test.ts
	if (s.oneOf) return form(s.oneOf.find((o: S) => o.type === 'object'), pfad);
	// Zod schreibt „Text oder null“ als anyOf
	if (s.anyOf) return { typ: s.anyOf.map((o: S) => o.type).sort() };
	if (Array.isArray(s.type)) return { typ: [...s.type].sort() };
	if (s.const !== undefined) return { werte: [s.const] };
	if (s.enum) return { werte: [...s.enum].sort() };
	if (s.type === 'object') {
		let felder: S = s.properties ?? {};
		if (s.patternProperties) {
			const [typ] = Object.values(s.patternProperties);
			felder = Object.fromEntries(s.required.map((k: string) => [k, typ]));
		} else if (s.propertyNames?.enum || s.propertyNames?.$ref) {
			const namen = s.propertyNames.$ref ? amtlich.$defs[s.propertyNames.$ref.split('/').pop()] : s.propertyNames;
			felder = Object.fromEntries(namen.enum.map((k: string) => [k, s.additionalProperties]));
		} else if (typeof s.additionalProperties === 'object') {
			return { typ: 'object', beliebig: form(s.additionalProperties, `${pfad}.*`) };
		} else {
			assert.equal(s.additionalProperties, false, `${pfad}: unbekannte Felder müssen verboten sein`);
		}
		return {
			typ: 'object',
			pflicht: [...(s.required ?? [])].sort(),
			felder: Object.fromEntries(Object.keys(felder).sort().map((k) => [k, form(felder[k], `${pfad}.${k}`)]))
		};
	}
	const grenze = (n?: number) => (n === undefined || Math.abs(n) === Number.MAX_SAFE_INTEGER ? undefined : n);
	return {
		typ: s.type,
		eintraege: s.items && form(s.items, `${pfad}[]`),
		min: grenze(s.minimum),
		max: grenze(s.maximum),
		laenge: [s.minLength, s.maxLength, s.minItems, s.maxItems],
		muster: s.pattern && new RegExp(s.pattern).source
	};
}

test('Zod und JSON-Schema beschreiben dasselbe Format', () => {
	assert.deepEqual(form(z.toJSONSchema(charakterSchema)), form(amtlich));
});

test('das vollständige Beispiel nutzt jedes Feld der obersten Ebene', () => {
	assert.deepEqual(Object.keys(lies('beispiele/borin.json')).sort(), Object.keys(amtlich.properties).sort());
});
