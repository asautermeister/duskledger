import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pruefeCharakter, type Charakter } from '#lib/charakter.ts';
import * as S from '#lib/spielstand.ts';
import { lade } from './hilfe.ts';

/** Tief einfrieren: Schreibt eine Funktion in den übergebenen Charakter, bricht der Test ab */
function frier<T>(o: T): T {
	if (typeof o === 'object' && o !== null) Object.values(Object.freeze(o)).forEach(frier);
	return o;
}
const mira = (stand?: object, mehr: object = {}) => frier(lade('beispiele/mira.json', { ...mehr, ...(stand && { stand }) }));
const borin = (stand?: object, mehr: object = {}) => frier(lade('beispiele/borin.json', { ...mehr, ...(stand && { stand }) }));
const zauber = (c: Charakter, name: string) => c.zauber!.liste!.find((z) => z.name === name)!;
const tw = (klasse: string) => ({ art: 'trefferwuerfel', klasse }) as const;
const ressource = (name: string) => ({ art: 'ressource', name }) as const;

test('ohne Spielstand ist alles voll', () => {
	const c = mira();
	assert.deepEqual(S.leseStand(c), {
		tp: 28,
		tpTemporaer: 0,
		todeswuerfe: { erfolge: 0, fehlschlaege: 0 },
		lage: 'wach',
		konzentration: null,
		zustaende: []
	});
	assert.deepEqual(S.leseVorrat(c, { art: 'platz', grad: 1 }), { max: 3, verbraucht: 0, frei: 3 });
	assert.deepEqual(S.leseVorrat(c, ressource('gibt es nicht')), { max: 0, verbraucht: 0, frei: 0 });
});

test('unmögliche Werte werden beim Lesen begrenzt', () => {
	const c = mira({ tp: 99, tpTemporaer: -3, plaetzeVerbraucht: [7, 2] });
	assert.equal(S.leseStand(c).tp, 28);
	assert.equal(S.leseStand(c).tpTemporaer, 0);
	assert.equal(S.leseVorrat(c, { art: 'platz', grad: 1 }).frei, 0);
	assert.equal(S.leseVorrat(c, { art: 'platz', grad: 2 }).max, 0);
});

test('Schaden zieht zuerst temporäre TP ab', () => {
	const c = borin({ tp: 31, tpTemporaer: 4 });
	assert.deepEqual(S.schaden(c, 3).charakter.stand, { tp: 31, tpTemporaer: 1 });
	assert.deepEqual(S.schaden(c, 10).charakter.stand, { tp: 25, tpTemporaer: 0 });
});

test('Schaden schreibt nur betroffene Felder', () => {
	assert.deepEqual(S.schaden(mira(), 5).charakter.stand, { tp: 23 });
});

test('leere, negative und krumme Eingaben', () => {
	const c = mira();
	for (const n of [0, -5, NaN]) assert.equal(S.schaden(c, n).charakter, c);
	assert.equal(S.leseStand(S.schaden(c, 2.9).charakter).tp, 26);
});

test('Konzentration bei Schaden: SG 10 oder halber Schaden, auch wenn temporäre TP ihn abfangen', () => {
	const c = borin({ konzentration: 'Schutz vor Gut und Böse', tpTemporaer: 25 });
	assert.match(S.schaden(c, 5).hinweise[0], /SG 10\b/);
	assert.match(S.schaden(c, 21).hinweise[0], /SG 10\b/);
	assert.match(S.schaden(c, 22).hinweise[0], /SG 11\b/);
	assert.equal(S.leseStand(S.schaden(c, 22).charakter).konzentration, 'Schutz vor Gut und Böse');
	assert.deepEqual(S.schaden(mira(), 5).hinweise, []);
});

test('bei 0 TP bewusstlos, Konzentration endet, alte Todeswürfe zählen nicht', () => {
	const c = borin({ tp: 5, konzentration: 'Magie entdecken', todeswuerfe: { erfolge: 2, fehlschlaege: 2 } });
	const { charakter, hinweise } = S.schaden(c, 5);
	assert.deepEqual(charakter.stand, { tp: 0, konzentration: null, todeswuerfe: { erfolge: 0, fehlschlaege: 0 } });
	assert.equal(S.leseStand(charakter).lage, 'stirbt');
	assert.equal(hinweise.length, 2);
});

test('sofort tot, wenn der Rest die maximalen TP erreicht', () => {
	const c = mira({ tp: 10 });
	assert.equal(S.leseStand(S.schaden(c, 37).charakter).lage, 'stirbt');
	assert.equal(S.leseStand(S.schaden(c, 38).charakter).lage, 'tot');
	const unten = mira({ tp: 0 });
	assert.equal(S.leseStand(S.schaden(unten, 27).charakter).lage, 'stirbt');
	assert.equal(S.leseStand(S.schaden(unten, 28).charakter).lage, 'tot');
});

test('Schaden bei 0 TP: ein Fehlschlag, kritisch zwei', () => {
	const c = mira({ tp: 0, todeswuerfe: { erfolge: 1, fehlschlaege: 0 } });
	assert.deepEqual(S.schaden(c, 1).charakter.stand?.todeswuerfe, { erfolge: 1, fehlschlaege: 1 });
	const zwei = S.schaden(c, 1, true).charakter;
	assert.deepEqual(zwei.stand?.todeswuerfe, { erfolge: 1, fehlschlaege: 2 });
	assert.equal(S.leseStand(S.schaden(zwei, 1, true).charakter).lage, 'tot');
	// Von temporären TP ganz abgefangen
	assert.equal(S.leseStand(S.schaden(mira({ tp: 0, tpTemporaer: 5 }), 5).charakter).todeswuerfe.fehlschlaege, 0);
});

test('Schaden beendet „stabil“ und zählt von vorn', () => {
	const c = mira({ tp: 0, todeswuerfe: { erfolge: 3, fehlschlaege: 0 } });
	assert.equal(S.leseStand(c).lage, 'stabil');
	assert.deepEqual(S.schaden(c, 1).charakter.stand?.todeswuerfe, { erfolge: 0, fehlschlaege: 1 });
});

test('Heilung geht bis zum Maximum und setzt Todeswürfe zurück', () => {
	assert.deepEqual(S.heile(mira({ tp: 20 }), 50).charakter.stand, { tp: 28 });
	const voll = mira();
	assert.equal(S.heile(voll, 5).charakter, voll);
	const wach = S.heile(mira({ tp: 0, todeswuerfe: { erfolge: 1, fehlschlaege: 2 }, konzentration: 'Alt' }), 4).charakter;
	assert.deepEqual(wach.stand, { tp: 4, todeswuerfe: { erfolge: 0, fehlschlaege: 0 }, konzentration: null });
	const tot = S.heile(mira({ tp: 0, todeswuerfe: { fehlschlaege: 3 } }), 1);
	assert.equal(S.leseStand(tot.charakter).lage, 'wach');
	assert.equal(tot.hinweise.length, 1);
});

test('temporäre TP ersetzen, nicht addieren', () => {
	assert.equal(S.leseStand(S.setzeTemporaereTp(borin({ tpTemporaer: 4 }), 6)).tpTemporaer, 6);
});

test('Todesrettungswürfe', () => {
	const c = mira({ tp: 0 });
	const nach = (...w: S.Todeswurf[]) => S.leseStand(w.reduce((d, x) => S.todeswurf(d, x).charakter, c));
	assert.deepEqual(nach('erfolg', 'fehlschlag').todeswuerfe, { erfolge: 1, fehlschlaege: 1 });
	assert.equal(nach('fehlschlag', 'erfolg', 'erfolg', 'erfolg').lage, 'stabil');
	assert.equal(nach('eins').todeswuerfe.fehlschlaege, 2);
	assert.equal(nach('fehlschlag', 'fehlschlag', 'eins').lage, 'tot');
	assert.equal(nach('fehlschlag', 'zwanzig').tp, 1);
	// Danach zählt kein Wurf mehr
	assert.equal(nach('eins', 'eins', 'zwanzig').lage, 'tot');
	assert.equal(S.todeswurf(mira(), 'fehlschlag').charakter.stand, undefined);
	assert.equal(S.leseStand(S.stabilisiere(c).charakter).lage, 'stabil');
});

test('verbrauchen und zurücknehmen für jeden Vorrat', () => {
	const c = borin({}, { zauber: { plaetze: [4, 2], paktplaetze: { grad: 1, anzahl: 2 } } });
	for (const v of [{ art: 'platz', grad: 2 }, { art: 'pakt' }, ressource('Glutstein'), tw('Kämpfer')] as S.Vorrat[]) {
		const { max } = S.leseVorrat(c, v);
		const leer = S.verbrauche(c, v, max).charakter;
		assert.equal(S.leseVorrat(leer, v).frei, 0, v.art);
		const zuviel = S.verbrauche(leer, v);
		assert.equal(zuviel.charakter, leer);
		assert.match(zuviel.hinweise[0], /nur noch 0/);
		assert.equal(S.leseVorrat(S.gibZurueck(leer, v), v).frei, 1, v.art);
		assert.equal(S.leseVorrat(S.gibZurueck(leer, v, 99), v).frei, max, v.art);
		assert.ok(pruefeCharakter(leer).ok);
	}
	assert.deepEqual(S.verbrauche(c, { art: 'platz', grad: 2 }).charakter.stand, { plaetzeVerbraucht: [0, 1] });
	assert.equal(S.verbrauche(c, { art: 'platz', grad: 3 }).charakter, c);
});

test('letzte Aktion zurücknehmen lässt neue Notizen stehen', () => {
	const vorher = mira();
	const nachher = { ...S.schaden(vorher, 5).charakter, notizen: [{ titel: 'Neu', text: '' }] };
	const zurueck = S.nimmZurueck(nachher, vorher);
	assert.equal('stand' in zurueck, false);
	assert.equal(zurueck.notizen?.length, 1);
	const alt = borin();
	assert.deepEqual(S.nimmZurueck(S.langeRast(alt).charakter, alt), alt);
});

test('Wirkweisen: Zaubertrick, Pakt vor Platz, höhere Grade, Ritual, Ressource', () => {
	const c = borin();
	assert.deepEqual(S.wirkweisen(c, zauber(c, 'Schauriger Strahl')), [{ art: 'frei' }]);
	assert.deepEqual(S.wirkweisen(c, zauber(c, 'Höllischer Tadel')), [{ art: 'pakt' }]);
	// Der Zauber hängt an der Linse, also kein Ritual und kein Platz
	assert.deepEqual(S.wirkweisen(c, zauber(c, 'Magie entdecken')), [ressource('Runenlinse')]);
	assert.deepEqual(S.wirkweisen(borin({ paktVerbraucht: 2 }), zauber(c, 'Höllischer Tadel')), []);

	const d = mira({ plaetzeVerbraucht: [4] }, { zauber: { plaetze: [4, 3, 2], paktplaetze: { grad: 2, anzahl: 1 } } });
	assert.deepEqual(S.wirkweisen(d, { name: 'Alarm', grad: 1, ritual: true }), [
		{ art: 'pakt' },
		{ art: 'platz', grad: 2 },
		{ art: 'platz', grad: 3 },
		{ art: 'ritual' }
	]);
	assert.deepEqual(S.wirkweisen(d, { name: 'Groß', grad: 3 }), [{ art: 'platz', grad: 3 }]);
});

test('Wirken zieht ab und setzt Konzentration', () => {
	const c = borin();
	const linse = S.wirke(c, zauber(c, 'Magie entdecken'), ressource('Runenlinse'));
	assert.equal(S.leseVorrat(linse.charakter, ressource('Runenlinse')).frei, 0);
	assert.equal(S.leseStand(linse.charakter).konzentration, 'Magie entdecken');
	assert.match(linse.hinweise[0], /Schutz vor Gut und Böse/);
	// Ohne Konzentration läuft die alte weiter
	const tadel = S.wirke(c, zauber(c, 'Höllischer Tadel'), { art: 'pakt' });
	assert.equal(S.leseStand(tadel.charakter).konzentration, 'Schutz vor Gut und Böse');
	assert.equal(S.leseVorrat(tadel.charakter, { art: 'pakt' }).frei, 0);
	assert.equal(S.leseStand(S.beendeKonzentration(c)).konzentration, null);

	const alarm = { name: 'Alarm', grad: 1, ritual: true };
	const m = mira();
	assert.equal(S.wirke(m, alarm, { art: 'ritual' }).charakter, m);
	assert.deepEqual(S.wirke(m, alarm, { art: 'platz', grad: 1 }).charakter.stand, { plaetzeVerbraucht: [1] });
});

test('Wirken ohne passenden Platz oder bei 0 TP ändert nichts', () => {
	const c = mira();
	for (const [d, mit] of [
		[c, { art: 'platz', grad: 1 }],
		[c, { art: 'frei' }],
		[mira({ tp: 0 }), { art: 'platz', grad: 1 }]
	] as [Charakter, S.Wirkweise][]) {
		const e = S.wirke(d, { name: 'Groß', grad: 2 }, mit);
		assert.equal(e.charakter, d);
		assert.equal(e.hinweise.length, 1);
	}
});

test('kurze Rast: Pakt und kurze Ressourcen, Trefferwürfel und TP nach Eingabe', () => {
	const c = borin({
		tp: 20,
		paktVerbraucht: 2,
		ressourcenVerbraucht: { 'Zweiter Atem': 1, Glutstein: 2 },
		trefferwuerfelVerbraucht: { Kämpfer: 1 },
		konzentration: 'Schutz vor Gut und Böse'
	});
	assert.deepEqual(S.kurzeRast(c, { Kämpfer: 1, Hexenmeister: 1 }, 14).charakter.stand, {
		tp: 34,
		paktVerbraucht: 0,
		ressourcenVerbraucht: { 'Zweiter Atem': 0, Glutstein: 2 },
		trefferwuerfelVerbraucht: { Kämpfer: 2, Hexenmeister: 1 },
		konzentration: 'Schutz vor Gut und Böse'
	});
	const zuviel = S.kurzeRast(c, { Hexenmeister: 1, Kämpfer: 3 }, 14);
	assert.equal(zuviel.charakter, c);
	assert.match(zuviel.hinweise[0], /Kämpfer: nur noch 2/);
});

test('kurze Rast füllt normale Zauberplätze nicht', () => {
	assert.equal(S.leseVorrat(S.kurzeRast(mira({ plaetzeVerbraucht: [2] })).charakter, { art: 'platz', grad: 1 }).frei, 1);
});

test('lange Rast: alles außer „nie“, halbe Trefferwürfel, größte zuerst', () => {
	const c = borin(
		{
			tp: 3,
			tpTemporaer: 4,
			plaetzeVerbraucht: [2],
			paktVerbraucht: 1,
			ressourcenVerbraucht: { Atem: 1, Stein: 2, Ladung: 3 },
			trefferwuerfelVerbraucht: { Kämpfer: 1, Hexenmeister: 2 },
			konzentration: 'Magie entdecken',
			zustaende: ['Erschöpfung 2']
		},
		{
			zauber: { plaetze: [2], paktplaetze: { grad: 1, anzahl: 2 } },
			ressourcen: [
				{ name: 'Atem', max: 1, erholung: 'kurz' },
				{ name: 'Stein', max: 3, erholung: 'lang' },
				{ name: 'Ladung', max: 5, erholung: 'nie' }
			]
		}
	);
	const { charakter, hinweise } = S.langeRast(c);
	assert.deepEqual(charakter.stand, {
		tp: 47,
		tpTemporaer: 0,
		plaetzeVerbraucht: [0],
		paktVerbraucht: 0,
		ressourcenVerbraucht: { Atem: 0, Stein: 0, Ladung: 3 },
		// Stufe 5: zwei zurück, erst der W10
		trefferwuerfelVerbraucht: { Kämpfer: 0, Hexenmeister: 1 },
		konzentration: null,
		zustaende: ['Erschöpfung 2']
	});
	assert.match(hinweise[0], /Erschöpfung/);
});

test('lange Rast gibt mindestens einen Trefferwürfel zurück', () => {
	const c = mira({ trefferwuerfelVerbraucht: { Barde: 1 } }, { klassen: [{ klasse: 'Barde', stufe: 1 }] });
	assert.equal(S.leseVorrat(S.langeRast(c).charakter, tw('Barde')).frei, 1);
});

test('Rast bei 0 TP und im Tod', () => {
	const unten = S.langeRast(mira({ tp: 0 }));
	assert.equal(S.leseStand(unten.charakter).tp, 28);
	assert.match(unten.hinweise[0], /mindestens 1 TP/);
	const tot = mira({ tp: 0, todeswuerfe: { fehlschlaege: 3 } });
	assert.equal(S.langeRast(tot).charakter, tot);
	assert.equal(S.kurzeRast(tot, {}, 5).charakter, tot);
});

test('eine Rast ohne Verbrauch ändert nichts', () => {
	const c = mira();
	assert.equal(S.langeRast(c).charakter, c);
	assert.equal(S.kurzeRast(c).charakter, c);
});

test('Wirken nennt, was zu würfeln ist', () => {
	const c = borin({}, { zauber: { attribut: 'CHA', plaetze: [2, 1], paktplaetze: { grad: 2, anzahl: 1 }, liste: [] } });
	const z = { name: 'Funkenregen', grad: 1, rettung: 'GES', schaden: '2W6' } as const;
	assert.deepEqual(S.wirke(c, z, { art: 'platz', grad: 1 }).hinweise, ['GES-Rettungswurf der Ziele gegen SG 13.', 'Würfle 2W6 Schaden.']);
	for (const mit of [{ art: 'platz', grad: 2 }, { art: 'pakt' }] as const) {
		assert.equal(S.wirke(c, z, mit).hinweise[1], 'Würfle 2W6 Schaden (gilt für Grad 1, mit Grad 2 vielleicht mehr).');
	}
	assert.deepEqual(S.wirke(c, { name: 'Licht', grad: 0 }, { art: 'frei' }).hinweise, []);
	assert.deepEqual(S.wirke(c, { ...z, konzentration: true }, { art: 'platz', grad: 1 }).hinweise.length, 2);
});

test('Zustände setzen und beenden, Erschöpfung in Stufen', () => {
	const c = borin({ zustaende: ['Liegend', 'Erschöpft'] });
	assert.equal(S.leseErschoepfung(c), 1);
	assert.deepEqual(S.setzeErschoepfung(c, 3).stand?.zustaende, ['Liegend', 'Erschöpfung 3']);
	assert.deepEqual(S.setzeErschoepfung(c, 0).stand?.zustaende, ['Liegend']);
	assert.equal(S.setzeZustand(c, 'Liegend', true), c);
	assert.equal(S.setzeZustand(c, '  ', true), c);
	assert.deepEqual(S.setzeZustand(c, 'Liegend', false).stand?.zustaende, ['Erschöpft']);
	assert.deepEqual(S.setzeZustand(mira(), 'Blind', true).stand, { zustaende: ['Blind'] });
});
