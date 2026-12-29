import assert from 'node:assert/strict';
import { test } from 'node:test';
import { naechsteStufen } from '#lib/aufstieg.ts';
import type { Charakter } from '#lib/charakter.ts';
import type { Werk } from '#lib/nachschlagen.ts';
import { lies } from './hilfe.ts';

const werk = { klassen: lies('src/lib/srd/klassen.json') } as Werk;
const mit = (klassen: Charakter['klassen'], KON = 12) =>
	({ format: 'charakter-v1', name: 'Test', volk: 'Mensch', klassen, tp: { max: 10 }, attribute: { STR: 10, GES: 10, KON, INT: 10, WEI: 10, CHA: 10 } }) as Charakter;
const werte = (c: Charakter, i = 0) => Object.fromEntries(naechsteStufen(werk, c)[i].werte.map((w) => [w.name, w.alt ? `${w.alt} → ${w.neu}` : w.neu]));

test('Bardin 5 → 6 mit Unterklasse aus dem SRD', () => {
	const c = mit([{ klasse: 'Bardin', unterklasse: 'Schule des Wissens', stufe: 5, trefferwuerfel: 8 }]);
	assert.deepEqual(werte(c), {
		'TP dazu': '1W8+1 würfeln oder 6 nehmen',
		Trefferwürfel: '5W8 → 6W8',
		'Bekannte Zauber': '8 → 9',
		'Zauberplätze Grad 3': '2 → 3'
	});
	const [a] = naechsteStufen(werk, c);
	assert.deepEqual(a.merkmale.map((m) => m.name), ['Bannlied', 'Zusätzliche magische Geheimnisse']);
	assert.deepEqual(a.hinweise, []);
});

test('Unterklasse, die nicht im SRD steht, oder keine', () => {
	const [fremd] = naechsteStufen(werk, mit([{ klasse: 'Barde', unterklasse: 'Schule der Suppe', stufe: 5 }]));
	assert.deepEqual(fremd.merkmale.map((m) => m.name), ['Bannlied']);
	assert.match(fremd.hinweise[0], /„Schule der Suppe“/);
	const [beginn] = naechsteStufen(werk, mit([{ klasse: 'Barde', unterklasse: 'Schule der Suppe', stufe: 2 }]));
	assert.equal(beginn.hinweise.length, 1);
	const [ohne] = naechsteStufen(werk, mit([{ klasse: 'Barde', stufe: 5 }]));
	assert.match(ohne.hinweise[0], /noch keine/);
	const [normal] = naechsteStufen(werk, mit([{ klasse: 'Barde', unterklasse: 'Schule der Suppe', stufe: 6 }]));
	assert.deepEqual([normal.merkmale, normal.hinweise], [[], []]);
});

test('Übungsbonus nach Gesamtstufe, neue Grade, niedrige Konstitution', () => {
	const w = werte(mit([{ klasse: 'Magier', stufe: 4, trefferwuerfel: 6 }], 6));
	assert.equal(w['Übungsbonus'], '+2 → +3');
	assert.equal(w['Zauberplätze Grad 3'], '2');
	assert.equal(w['TP dazu'], '1W6−2 würfeln oder 2 nehmen, mindestens 1');
	assert.equal(werte(mit([{ klasse: 'Barbar', stufe: 19, trefferwuerfel: 12 }]))['Kampfrausch-Anzahl'], '6 → Unbegrenzt');
});

test('mehrere Klassen: jede einzeln, gemeinsame Plätze nur als Hinweis', () => {
	const c = mit([{ klasse: 'Barde', stufe: 4 }, { klasse: 'Kleriker', stufe: 1 }, { klasse: 'Alchemistin', stufe: 1 }]);
	const [barde, , fremd] = naechsteStufen(werk, c);
	assert.ok(!barde.werte.some((w) => w.name.startsWith('Zauberplätze')) && barde.hinweise.length === 1);
	assert.match(fremd.hinweise[0], /nicht im SRD/);
	assert.equal(werte(mit([{ klasse: 'Barde', stufe: 4 }, { klasse: 'Schurke', stufe: 1 }]))['Zauberplätze Grad 3'], '2');
	assert.deepEqual(naechsteStufen(werk, mit([{ klasse: 'Barde', stufe: 15 }, { klasse: 'Schurke', stufe: 5 }])), []);
});

test('jede Klasse und Stufe: alle Merkmale haben einen Text', () => {
	for (const k of werk.klassen)
		for (let stufe = 1; stufe < 20; stufe++) {
			const [a] = naechsteStufen(werk, mit([{ klasse: k.name, unterklasse: k.unterklasse, stufe }]));
			for (const m of a.merkmale) assert.ok(m.texte.length, `${k.name} ${stufe + 1}: ${m.name}`);
			assert.equal(new Set(a.merkmale.map((m) => m.name)).size, a.merkmale.length);
			assert.deepEqual(a.hinweise, []);
			if (k.stufen[stufe].merkmale.some((m) => m.startsWith('Merkmal: '))) assert.ok(a.merkmale.some((m) => m.texte[0].gruppe === k.unterklasse), `${k.name} ${stufe + 1}`);
		}
});
