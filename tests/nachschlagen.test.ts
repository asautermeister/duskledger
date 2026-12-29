import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eigenschaftZu, findeGegenstand, findeKlasse, findeMerkmal, findeZauber, findeZustand, stufenwerte, sucheGegenstaende, sucheMerkmale, sucheRegeln, sucheZauber, type Block, type Werk } from '#lib/nachschlagen.ts';
import { ZUSTAENDE } from '#lib/spielstand.ts';
import { lies } from './hilfe.ts';

const werk: Werk = {
	zauber: lies('src/lib/srd/zauber.json'),
	zustaende: lies('src/lib/srd/zustaende.json'),
	ausruestung: lies('src/lib/srd/ausruestung.json'),
	eigenschaften: lies('src/lib/srd/eigenschaften.json'),
	kampfregeln: lies('src/lib/srd/kampfregeln.json'),
	klassen: lies('src/lib/srd/klassen.json')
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
	for (const { name, text } of [...werk.zauber, ...werk.zustaende, ...werk.ausruestung, ...werk.eigenschaften, ...werk.kampfregeln, ...werk.klassen.flatMap((k) => k.merkmale)]) {
		const alles = saetze(text).filter(Boolean).join(' ');
		assert.doesNotMatch(alles, /Systemreferenzdokument|Wiederverkauf|[•<>]|&\w+;|\s{2}/, name);
		// Trennung am Zeilenende, erlaubt ist nur „Stärke- und Geschicklichkeitswurf“ oder „weder Flug- noch Schwimmbewegungsrate“
		assert.doesNotMatch(alles, /[a-zäöüß]- (?!und |oder |noch |bzw)[a-zäöü]/, name);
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

test('Klassen: 12 mit je 20 Stufen, jedes Merkmal der Tabelle hat einen Text', () => {
	assert.equal(werk.klassen.length, 12);
	// So heißen Verbesserungen in den Tabellen, der Text steht beim ursprünglichen Merkmal
	const verbessert = /^(Merkmal: |Verbesser|Auraverbesserungen)/;
	for (const k of werk.klassen) {
		assert.equal(k.stufen.length, 20, k.name);
		const namen = k.merkmale.map((m) => `${m.gruppe}/${m.name}`);
		assert.equal(new Set(namen).size, namen.length, k.name);
		for (const [i, s] of k.stufen.entries())
			for (const m of s.merkmale.filter((m) => !verbessert.test(m))) {
				const text = findeMerkmal(werk, [k.name], m);
				assert.ok(text?.stufe && text.stufe <= i + 1, `${k.name} ${i + 1}: ${m}`);
			}
		const unterklasse = k.merkmale.filter((m) => m.gruppe === k.unterklasse);
		assert.ok(unterklasse.length >= 5 && unterklasse.every((m) => m.stufe), k.name);
		for (const m of k.merkmale) {
			assert.ok(m.text.length, m.name);
			for (const b of m.text) if (typeof b === 'string' && !b.startsWith('Voraussetzung')) assert.match(b, /^[A-ZÄÖÜ„].*([.:“)!?]|modifikator)$/, m.name);
		}
	}
});

test('Zauberplätze: Vollzauberer gleich, Halbzauberer ab Stufe 2', () => {
	const plaetze = (name: string, stufe: number) => findeKlasse(werk, name)?.stufen[stufe - 1].plaetze;
	for (const name of ['Barde', 'Druide', 'Kleriker', 'Magier', 'Zauberer']) {
		assert.deepEqual(plaetze(name, 6), [4, 3, 3], name);
		assert.deepEqual(plaetze(name, 20), [4, 3, 3, 3, 3, 2, 2, 1, 1], name);
	}
	for (const name of ['Paladin', 'Waldläufer']) {
		assert.equal(plaetze(name, 1), undefined, name);
		assert.deepEqual(plaetze(name, 20), [4, 3, 3, 3, 2], name);
	}
	assert.equal(findeKlasse(werk, 'Hexenmeister')?.stufen[10].werte?.['Zauberplätze'], '3');
});

test('Klassen und Merkmale aus dem Bogen finden', () => {
	assert.equal(findeKlasse(werk, 'Bardin')?.name, 'Barde');
	assert.equal(findeKlasse(werk, 'Rogue')?.name, 'Schurke');
	assert.equal(findeKlasse(werk, 'Alchemistin'), undefined);
	assert.equal(findeMerkmal(werk, ['Bardin'], 'Bardische Inspiration (W8)')?.stufe, 1);
	assert.equal(findeMerkmal(werk, ['Magier', 'Bardin'], 'Schneidende Worte')?.gruppe, 'Schule des Wissens');
	assert.equal(findeMerkmal(werk, ['Magier'], 'Bardische Inspiration'), undefined);
	assert.equal(findeMerkmal(werk, ['Barde'], 'Übung'), undefined);
	assert.equal(findeMerkmal(werk, ['Hexenmeister'], 'Schauerliche Anrufungen')?.stufe, 2);
	assert.deepEqual(sucheMerkmale(werk, 'alleskonner').map((k) => [k.klasse.name, k.merkmale.length]), [['Barde', 1]]);
	assert.equal(sucheMerkmale(werk, '', 'Mönch').length, 1);
	assert.deepEqual(sucheMerkmale(werk, 'gibtesnicht'), []);
	assert.equal(stufenwerte(findeKlasse(werk, 'Barde')!.stufen[2]), 'Bekannte Zaubertricks 2, Bekannte Zauber 6, Zauberplätze 4/2');
	assert.equal(stufenwerte(findeKlasse(werk, 'Mönch')!.stufen[0]), 'Kampfkünste 1W4');
});
