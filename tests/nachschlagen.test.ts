import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findeZauber, findeZustand, sucheZauber, type Block, type Werk } from '#lib/nachschlagen.ts';
import { ZUSTAENDE } from '#lib/spielstand.ts';
import { lies } from './hilfe.ts';

const werk: Werk = { zauber: lies('src/lib/srd/zauber.json'), zustaende: lies('src/lib/srd/zustaende.json') };
const saetze = (text: Block[]) =>
	text.flatMap((b) => (typeof b === 'string' ? [b] : 'titel' in b ? [b.titel, b.text] : 'liste' in b ? b.liste : b.tabelle.flat()));

test('alle Zauber des SRD sind da und vollständig', () => {
	assert.equal(werk.zauber.length, 319);
	assert.equal(new Set(werk.zauber.map((z) => z.name)).size, 319);
	assert.equal(new Set(werk.zauber.map((z) => z.en)).size, 319);
	for (const z of werk.zauber) {
		for (const feld of [z.en, z.schule, z.zeit, z.reichweite, z.komponenten, z.dauer]) assert.ok(feld, z.name);
		assert.ok(z.grad >= 0 && z.grad <= 9 && z.klassen.length && z.text.length, z.name);
	}
});

test('beim Auslesen bleiben keine Reste aus dem PDF hängen', () => {
	for (const { name, text } of [...werk.zauber, ...werk.zustaende]) {
		const alles = saetze(text).filter(Boolean).join(' ');
		assert.doesNotMatch(alles, /Systemreferenzdokument|Wiederverkauf|[•<>]|&\w+;|\s{2}/, name);
		// Trennung am Zeilenende, erlaubt ist nur „Stärke- und Geschicklichkeitswurf“
		assert.doesNotMatch(alles, /[a-zäöüß]- (?!und |oder |bzw)[a-zäöü]/, name);
	}
});

test('jeder Zustand aus der Kampfansicht hat einen Regeltext', () => {
	for (const z of [...ZUSTAENDE, 'Erschöpfung 2']) assert.ok(findeZustand(werk, z), z);
	assert.equal(findeZustand(werk, 'Verflucht'), undefined);
});

test('Zauber aus dem Bogen finden, auch mit anderer Schreibweise', () => {
	for (const [name, erwartet] of [
		['Feuerball', 'Feuerball'],
		['feuerball (Grad 5)', 'Feuerball'],
		['Fireball', 'Feuerball'],
		['Massen-heilendes Wort', 'Massen-Heilendes Wort'],
		['Melfs Säurepfeil', 'Säurepfeil'],
		["Leomund's Tiny Hut", 'Winzige Hütte'],
		['Kleine Illusion', 'Einfache Illusion'],
		['Falsches Licht', undefined],
		['', undefined]
	] as const) {
		assert.equal(findeZauber(werk, name)?.name, erwartet, name);
	}
});

test('Suche: Anfang des Namens zuerst, Klasse und Grad schränken ein', () => {
	assert.equal(sucheZauber(werk, { suche: 'licht' })[0].name, 'Licht');
	assert.ok(sucheZauber(werk, { suche: 'kaltekegel' }).some((z) => z.name === 'Kältekegel'));
	const barde = sucheZauber(werk, { klasse: 'Barde', grad: 0 });
	assert.ok(barde.length && barde.every((z) => z.grad === 0 && z.klassen.includes('Barde')));
	assert.equal(sucheZauber(werk, {}).length, 319);
	assert.deepEqual(sucheZauber(werk, { suche: 'gibtesnicht' }), []);
});
