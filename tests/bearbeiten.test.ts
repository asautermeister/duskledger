import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alsEntwurf, benenneKlasse, benenneRessource, bereinige, leererCharakter, pruefeEntwurf, uebernimm, wuerfelText } from '#lib/bearbeiten.ts';
import { lade } from './hilfe.ts';

const borin = lade('beispiele/borin.json');
const mira = lade('beispiele/mira.json');

test('Öffnen und Speichern ohne Änderung lässt den Charakter gleich', () => {
	// Eine leere Liste ist dasselbe wie keine und fällt weg
	delete mira.zauber!.liste;
	for (const c of [borin, mira]) {
		const p = pruefeEntwurf(alsEntwurf(c), c);
		assert.ok(p.ok);
		assert.deepEqual(p.charakter, c);
	}
});

test('Neuer Charakter: Fehlendes wird mit lesbarem Feldnamen genannt', () => {
	const e = alsEntwurf(leererCharakter());
	const p = pruefeEntwurf(e);
	assert.ok(!p.ok);
	assert.deepEqual(p.fehler, ['Name: fehlt', 'Klassen, 1. Eintrag, Klasse: fehlt', 'TP: fehlt']);
	e.name = ' Tova ';
	e.klassen[0].klasse = 'Schurkin';
	e.tp = { max: 9 };
	const q = pruefeEntwurf(e);
	assert.ok(q.ok);
	assert.equal(q.charakter.name, 'Tova');
	assert.equal(q.charakter.zauber, undefined);
	assert.equal(q.charakter.volk, '');
});

test('Leer gebliebene Einträge fallen auf, statt zu verschwinden', () => {
	const e = alsEntwurf(borin);
	e.ausruestung.push({ name: '' });
	e.angriffe.push({ name: 'Dolch', bonus: 'viel' as unknown as number, schaden: '1w4 + 3' });
	const p = pruefeEntwurf(e);
	assert.ok(!p.ok);
	assert.deepEqual(p.fehler, ['Angriffe, 2. Eintrag, Bonus: muss eine ganze Zahl sein', 'Ausrüstung, 5. Eintrag, Name: fehlt']);
});

test('Würfel werden in die Schreibweise des Formats gebracht', () => {
	assert.deepEqual(['1w8 + 3', '2d6−1', '1W10'].map(wuerfelText), ['1W8+3', '2W6-1', '1W10']);
});

test('Umbenennen nimmt Verweise und Verbrauch mit', () => {
	const e = alsEntwurf(borin);
	e.ressourcen[2].name = 'Funkenstein';
	benenneRessource(e, 'Glutstein', 'Funkenstein');
	assert.equal(e.trefferZusatz[0].kostet, 'Funkenstein');
	assert.deepEqual(e.stand?.ressourcenVerbraucht, { Funkenstein: 2 });
	e.klassen[0].klasse = 'Ritter';
	benenneKlasse(e, 'Kämpfer', 'Ritter');
	assert.deepEqual(e.stand?.trefferwuerfelVerbraucht, { Ritter: 1 });
});

test('Leere Paktplätze und Zauberplätze am Ende fallen weg', () => {
	const e = alsEntwurf(borin);
	e.zauber.paktplaetze.anzahl = undefined;
	e.zauber.plaetze[1] = 2;
	const c = bereinige(e) as typeof borin;
	assert.equal(c.zauber?.paktplaetze, undefined);
	assert.deepEqual(c.zauber?.plaetze, [0, 2]);
});

test('Mehr maximale TP kommen auch zu den aktuellen dazu', () => {
	const e = alsEntwurf(borin);
	e.tp.max = 55;
	const p = pruefeEntwurf(e, borin);
	assert.ok(p.ok);
	assert.equal(p.charakter.stand?.tp, 39);
});

test('Was während des Bearbeitens anderswo passiert, bleibt erhalten', () => {
	const e = alsEntwurf(borin);
	e.rk = 19;
	const p = pruefeEntwurf(e, borin);
	assert.ok(p.ok);
	const jetzt = { ...borin, bewegung: '9 m', stand: { ...borin.stand, tp: 12 } };
	assert.deepEqual(uebernimm(borin, p.charakter, jetzt), { ...jetzt, rk: 19 });
});
