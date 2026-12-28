import assert from 'node:assert/strict';
import { test } from 'node:test';
import { berechne, kritisch, mitVorzeichen, modifikator, trefferwuerfelWurf, uebungsbonus } from '#lib/werte.ts';
import { lade } from './hilfe.ts';

test('Modifikator rundet immer ab', () => {
	assert.deepEqual([1, 8, 9, 10, 11, 12, 20, 30].map(modifikator), [-5, -1, -1, 0, 0, 1, 5, 10]);
});

test('Übungsbonus steigt auf Stufe 5, 9, 13 und 17', () => {
	assert.deepEqual([1, 4, 5, 8, 9, 12, 13, 16, 17, 20].map(uebungsbonus), [2, 2, 3, 3, 4, 4, 5, 5, 6, 6]);
});

test('Mira: Kontrollwerte aus docs/regeln.md', () => {
	const w = berechne(lade('beispiele/mira.json'));
	assert.equal(w.uebungsbonus, 2);
	assert.equal(w.initiative, 3);
	assert.equal(w.passiveWahrnehmung, 14);
	assert.equal(w.zauberSg, 12);
	assert.equal(w.zauberangriff, 4);
	assert.deepEqual(w.rettungswuerfe, { STR: 3, GES: 5, KON: 1, INT: 0, WEI: 2, CHA: -1 });
	assert.equal(w.fertigkeiten.Wahrnehmung, 4);
	assert.equal(w.fertigkeiten.Heimlichkeit, 5);
});

test('Borin: Kontrollwerte mit zwei Klassen', () => {
	const w = berechne(lade('beispiele/borin.json'));
	assert.equal(w.stufe, 5);
	assert.equal(w.uebungsbonus, 3);
	assert.equal(w.initiative, 1);
	assert.equal(w.passiveWahrnehmung, 14);
	assert.equal(w.zauberSg, 13);
	assert.equal(w.zauberangriff, 5);
	assert.deepEqual(w.rettungswuerfe, { STR: 6, GES: 1, KON: 5, INT: 0, WEI: 1, CHA: 2 });
	assert.equal(w.fertigkeiten.Heimlichkeit, 1);
	assert.deepEqual(w.trefferwuerfel, [
		{ klasse: 'Kämpfer', anzahl: 3, wuerfel: 10 },
		{ klasse: 'Hexenmeister', anzahl: 2, wuerfel: 8 }
	]);
});

test('Expertise zählt den Übungsbonus doppelt', () => {
	const w = berechne(lade('beispiele/mira.json', { fertigkeiten: { Heimlichkeit: 'expertise' } }));
	assert.equal(w.fertigkeiten.Heimlichkeit, 7);
});

test('Alleskönner: halber Bonus nur auf Ungeübtes und Initiative, nicht auf Rettungswürfe', () => {
	// Stufe 5 mit Bonus +3, die Hälfte abgerundet ist 1
	const c = lade('beispiele/borin.json');
	const ohne = berechne(c);
	const mit = berechne({ ...c, alleskoenner: true });
	assert.equal(mit.fertigkeiten.Heimlichkeit, ohne.fertigkeiten.Heimlichkeit + 1);
	assert.equal(mit.fertigkeiten.Athletik, ohne.fertigkeiten.Athletik);
	assert.equal(mit.initiative, ohne.initiative + 1);
	assert.deepEqual(mit.rettungswuerfe, ohne.rettungswuerfe);
	const ungeuebt = berechne({ ...c, alleskoenner: true, fertigkeiten: {} });
	assert.equal(ungeuebt.passiveWahrnehmung, 12);
});

test('Bonus auf Initiative, fehlendes Zauberattribut, W8 als Standard', () => {
	const w = berechne(lade('beispiele/mira.json', { initiativeBonus: 5, zauber: undefined, klassen: [{ klasse: 'Barde', stufe: 1 }] }));
	assert.equal(w.initiative, 8);
	assert.equal(w.zauberSg, null);
	assert.equal(w.zauberangriff, null);
	assert.equal(w.trefferwuerfel[0].wuerfel, 8);
});

test('Kritischer Treffer verdoppelt nur Würfel', () => {
	assert.equal(kritisch('1W8+3'), '2W8+3');
	assert.equal(kritisch('10W6'), '20W6');
	assert.equal(kritisch('W6 + 2W4-1'), '2W6 + 4W4-1');
	assert.equal(kritisch('5'), '5');
});

test('Vorzeichen', () => assert.deepEqual([3, 0, -1].map(mitVorzeichen), ['+3', '+0', '−1']));

test('Kurze Rast: KON-Modifikator zählt je Trefferwürfel', () => {
	const borin = lade('beispiele/borin.json');
	assert.equal(trefferwuerfelWurf(borin, { Kämpfer: 2, Hexenmeister: 1 }), '2W10+1W8+6');
	assert.equal(trefferwuerfelWurf(borin, { Kämpfer: 1 }), '1W10+2');
	assert.equal(trefferwuerfelWurf(borin, {}), '');
	assert.equal(trefferwuerfelWurf({ ...borin, attribute: { ...borin.attribute, KON: 8 } }, { Kämpfer: 2 }), '2W10−2');
	assert.equal(trefferwuerfelWurf({ ...borin, attribute: { ...borin.attribute, KON: 10 } }, { Kämpfer: 2 }), '2W10');
});
