import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eigenschaftZu, findeGegenstand, findeZauber, findeZustand, sucheGegenstaende, sucheRegeln, sucheZauber, type Block, type Werk } from '#lib/nachschlagen.ts';
import { ZUSTAENDE } from '#lib/spielstand.ts';
import { lies } from './hilfe.ts';

const werk: Werk = {
	zauber: lies('src/lib/srd/zauber.json'),
	zustaende: lies('src/lib/srd/zustaende.json'),
	ausruestung: lies('src/lib/srd/ausruestung.json'),
	eigenschaften: lies('src/lib/srd/eigenschaften.json'),
	kampfregeln: lies('src/lib/srd/kampfregeln.json')
};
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
	for (const { name, text } of [...werk.zauber, ...werk.zustaende, ...werk.ausruestung, ...werk.eigenschaften, ...werk.kampfregeln]) {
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

test('Ausrüstung ist vollständig, jede Waffeneigenschaft ist erklärt', () => {
	const anzahl = (art: string) => werk.ausruestung.filter((g) => g.art === art).length;
	assert.deepEqual(['Waffe', 'Rüstung', 'Ausrüstung', 'Werkzeug', 'Paket'].map(anzahl), [37, 13, 99, 35, 7]);
	for (const g of werk.ausruestung) {
		assert.match(g.kosten, /^[\d.]+ [GSK]M$/, g.name);
		if (g.gewicht) assert.match(g.gewicht, /^[\d,]+ k?g( \(voll\))?$/, g.name);
		if (g.art === 'Waffe' && g.name !== 'Netz') assert.match(g.schaden ?? '', /^\d+(W\d+)? (Hieb|Stich|Wucht)$/, g.name);
		if (g.art === 'Rüstung') assert.ok(g.rk, g.name);
		for (const e of g.eigenschaften ?? []) assert.ok(eigenschaftZu(werk, e), `${g.name}: ${e}`);
	}
});

test('Gegenstände aus dem Bogen finden', () => {
	for (const [name, erwartet] of [
		['Rapier', 'Rapier'],
		['Kraller (Dolch)', 'Dolch'],
		['Dolch (vergiftet)', 'Dolch'],
		['Handarmbrust', 'Armbrust (Handarmbrust)'],
		['Lederrüstung', 'Leder'],
		['Armbrustbolzen', 'Armbrustbolzen (20)'],
		['Säure', 'Säure (Phiole)'],
		['Armbrust', undefined],
		['Seltsamer Ring', undefined],
		['', undefined]
	] as const) {
		assert.equal(findeGegenstand(werk, name)?.name, erwartet, name);
	}
	assert.equal(findeGegenstand(werk, 'Fackel', ['Waffe']), undefined);
});

test('Suche nach Ausrüstung kennt auch die Gruppe', () => {
	assert.ok(sucheGegenstaende(werk, 'musikinstrument').some((g) => g.name === 'Laute'));
	assert.ok(sucheGegenstaende(werk, '', 'Waffe').every((g) => g.art === 'Waffe'));
});

test('Kampfregeln: alle Abschnitte des Kapitels, jede Regel mit ganzem Text', () => {
	assert.deepEqual([...new Set(werk.kampfregeln.map((r) => r.gruppe))], [
		'Der Kampfablauf',
		'Bewegung und Positionierung',
		'Aktionen im Kampf',
		'Einen Angriff ausführen',
		'Deckung',
		'Schaden und Heilung',
		'Berittener Kampf',
		'Unterwasserkampf'
	]);
	assert.equal(new Set(werk.kampfregeln.map((r) => r.name)).size, werk.kampfregeln.length);
	const aktionen = werk.kampfregeln.filter((r) => r.gruppe === 'Aktionen im Kampf' && r.name !== r.gruppe).map((r) => r.name);
	assert.deepEqual(aktionen, ['Angriff', 'Ausweichen', 'Gegenstand verwenden', 'Helfen', 'Rückzug', 'Spurt', 'Suchen', 'Verstecken', 'Vorbereiten', 'Zauber wirken']);
	for (const r of werk.kampfregeln) {
		assert.ok(r.text.length, r.name);
		for (const b of r.text) if (typeof b === 'string') assert.match(b, /^[A-ZÄÖÜ].*[.:“)]$/, r.name);
	}
	// Darauf verweist die Kampfansicht
	assert.ok(werk.kampfregeln.some((r) => r.name === 'Todesrettungswürfe'));
});

test('Suche nach Kampfregeln: Name zuerst, dann Abschnitt und Zwischentitel', () => {
	assert.equal(sucheRegeln(werk, 'deckung')[0].name, 'Deckung');
	assert.deepEqual(sucheRegeln(werk, 'haltegriff').map((r) => r.name), ['Ringen']);
	assert.equal(sucheRegeln(werk, 'angriff')[0].name, 'Angriff');
	assert.equal(sucheRegeln(werk, '').length, werk.kampfregeln.length);
	assert.deepEqual(sucheRegeln(werk, 'gibtesnicht'), []);
});
