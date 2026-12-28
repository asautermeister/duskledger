import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { berechne } from '#lib/werte.ts';
import { lade, lies } from './hilfe.ts';

// Echte Charaktere liegen nur beim Nutzer (siehe docs/regeln.md). Ohne den Ordner gibt es nichts zu prüfen.
const ordner = new URL('../privat/', import.meta.url);
const KONTROLLE = 'kontrollwerte.json';
const dateien = existsSync(ordner) ? readdirSync(ordner).filter((d) => d.endsWith('.json')) : [];
const erwartet = dateien.includes(KONTROLLE) ? lies(`privat/${KONTROLLE}`) : {};

for (const datei of dateien.filter((d) => d !== KONTROLLE)) {
	test(`privat/${datei}`, () => {
		const werte = berechne(lade(`privat/${datei}`));
		if (erwartet[datei]) assert.partialDeepStrictEqual(werte, erwartet[datei]);
	});
}
