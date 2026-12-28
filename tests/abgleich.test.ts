import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as A from '#lib/abgleich.ts';
import { pruefeCharakter, type Charakter } from '#lib/charakter.ts';
import * as S from '#lib/spielstand.ts';
import { lade } from './hilfe.ts';

const borin = lade('beispiele/borin.json');
const notiz = (id: string, text = '', mehr = {}) => ({ id, titel: id, text, ...mehr });
const mit = (aenderung: Partial<Charakter>, c = borin): Charakter => ({ ...c, ...aenderung });
/** Zusammenführen, wenn sich nur diese Felder unterscheiden */
const fuehre = (b: Partial<Charakter>, l: Partial<Charakter>, s: Partial<Charakter>) => A.fuehreZusammen(mit(b), mit(l), mit(s));
const felder = (k: A.Konflikt[]) => k.map((x) => x.feld);

test('Gleichheit: Feldreihenfolge egal, undefined wie fehlend', () => {
	assert.ok(A.gleich({ a: 1, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1, d: undefined }));
	assert.ok(!A.gleich({ a: 1 }, { a: 1, b: null }));
	assert.ok(!A.gleich([1, 2], [2, 1]));
	assert.ok(!A.gleich([], {}));
});

test('Änderungen in verschiedenen Feldern gelten beide', () => {
	const e = fuehre({}, { stand: { ...borin.stand, tp: 12 } }, { stand: { ...borin.stand, paktVerbraucht: 2 }, rk: 19 });
	assert.deepEqual(e.charakter, mit({ rk: 19, stand: { ...borin.stand, tp: 12, paktVerbraucht: 2 } }));
	assert.deepEqual(e.konflikte, []);
});

test('dasselbe Feld: dieses Gerät gewinnt, der Konflikt wird genannt', () => {
	const e = fuehre({ stand: { tp: 30 } }, { stand: { tp: 25 } }, { stand: { tp: 20 } });
	assert.equal(e.charakter.stand?.tp, 25);
	assert.deepEqual(e.konflikte, [{ feld: 'stand, tp', lokal: 25, server: 20 }]);
	assert.deepEqual(fuehre({ stand: { tp: 30 } }, { stand: { tp: 20 } }, { stand: { tp: 20 } }).konflikte, []);
});

test('entferntes Feld bleibt entfernt', () => {
	const e = A.fuehreZusammen(borin, S.nimmZurueck(borin, lade('beispiele/mira.json')), mit({ rk: 19 }));
	assert.equal(e.charakter.stand, undefined);
	assert.equal(e.charakter.rk, 19);
});

test('Ressourcen und Zauberplätze werden einzeln zusammengeführt', () => {
	const e = fuehre(
		{ stand: {} },
		{ stand: { ressourcenVerbraucht: { Glutstein: 1 }, plaetzeVerbraucht: [1, 0, 0] } },
		{ stand: { ressourcenVerbraucht: { Tatendrang: 1 }, plaetzeVerbraucht: [0, 0, 2] } }
	);
	assert.deepEqual(e.charakter.stand, { ressourcenVerbraucht: { Glutstein: 1, Tatendrang: 1 }, plaetzeVerbraucht: [1, 0, 2] });
	assert.deepEqual(e.konflikte, []);
});

test('Todeswürfe bleiben zusammen', () => {
	const e = fuehre(
		{ stand: { todeswuerfe: { erfolge: 2, fehlschlaege: 1 } } },
		{ stand: { todeswuerfe: { erfolge: 3, fehlschlaege: 0 } } },
		{ stand: { todeswuerfe: { erfolge: 2, fehlschlaege: 2 } } }
	);
	assert.deepEqual(e.charakter.stand?.todeswuerfe, { erfolge: 3, fehlschlaege: 0 });
	assert.deepEqual(felder(e.konflikte), ['stand, todeswuerfe']);
});

test('Notizen: neue von beiden Geräten bleiben, Reihenfolge der Seite mit Änderungen', () => {
	const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((x) => notiz(x));
	const e = fuehre({ notizen: [a, b] }, { notizen: [a, b, c] }, { notizen: [d, a, b] });
	assert.deepEqual(e.charakter.notizen, [d, a, b, c]);
	assert.deepEqual(e.konflikte, []);
	const sortiert = fuehre({ notizen: [a, b] }, { notizen: [b, a] }, { notizen: [a, b, c] });
	assert.deepEqual(sortiert.charakter.notizen, [b, c, a]);
});

test('Notizen: verschiedene Felder derselben Notiz, sonst gewinnt dieses Gerät', () => {
	const e = fuehre({ notizen: [notiz('a', 'alt')] }, { notizen: [notiz('a', 'neu')] }, { notizen: [notiz('a', 'alt', { fuerGm: true })] });
	assert.deepEqual(e.charakter.notizen, [notiz('a', 'neu', { fuerGm: true })]);
	const k = fuehre({ notizen: [notiz('a', 'alt')] }, { notizen: [notiz('a', 'hier')] }, { notizen: [notiz('a', 'dort')] });
	assert.equal(k.charakter.notizen?.[0].text, 'hier');
	assert.deepEqual(k.konflikte, [{ feld: 'notizen, „a“, text', lokal: 'hier', server: 'dort' }]);
});

test('Notizen löschen: unverändert weg, anderswo bearbeitet bleibt', () => {
	const [a, b] = [notiz('a'), notiz('b')];
	assert.deepEqual(fuehre({ notizen: [a, b] }, { notizen: [b] }, { notizen: [a, b, notiz('c')] }).charakter.notizen, [b, notiz('c')]);
	assert.deepEqual(fuehre({ notizen: [a, b] }, { notizen: [a, b, notiz('c')] }, { notizen: [b] }).charakter.notizen, [b, notiz('c')]);
	const neu = notiz('a', 'ergänzt');
	for (const [l, s] of [[[b], [neu, b]], [[neu, b], [b]]]) {
		const e = fuehre({ notizen: [a, b] }, { notizen: l }, { notizen: s });
		assert.deepEqual(e.charakter.notizen, [neu, b]);
		assert.deepEqual(felder(e.konflikte), ['notizen, „a“']);
	}
});

test('Notizen ohne Kennung gehen nicht verloren', () => {
	const e = fuehre({ notizen: [] }, { notizen: [{ titel: 'x', text: '1' }] }, { notizen: [{ titel: 'x', text: '2' }] });
	assert.equal(e.charakter.notizen?.length, 2);
});

test('Freigabe für den GM: im Zweifel privat', () => {
	const e = fuehre({ notizen: [notiz('a')] }, { notizen: [notiz('a', '', { fuerGm: true })] }, { notizen: [notiz('a', '', { fuerGm: false })] });
	assert.equal(e.charakter.notizen?.[0].fuerGm, false);
});

test('Listen nach Name, auch mit doppelten Namen, und einfache Listen', () => {
	const dolch = (notiz: string) => ({ name: 'Dolch', notiz });
	const e = fuehre(
		{ ausruestung: [dolch('1'), dolch('2')], sprachen: ['A', 'B'] },
		{ ausruestung: [dolch('1'), dolch('neu')], sprachen: ['B', 'C'] },
		{ ausruestung: [dolch('1'), dolch('2'), { name: 'Seil' }], sprachen: ['A', 'B', 'D'] }
	);
	assert.deepEqual(e.charakter.ausruestung, [dolch('1'), dolch('neu'), { name: 'Seil' }]);
	assert.deepEqual(e.charakter.sprachen?.toSorted(), ['B', 'C', 'D']);
	assert.deepEqual(e.konflikte, []);
});

test('Klassen gelten als ein Feld, damit nie alle verschwinden', () => {
	const [k, h] = borin.klassen;
	assert.deepEqual(fuehre({}, { klassen: [k] }, { klassen: [h] }).charakter.klassen, [k]);
});

test('ohne gemeinsame Basis geht nichts verloren', () => {
	const e = A.fuehreZusammen(null, mit({ rk: 20, notizen: [notiz('a')] }), mit({ rk: 21, notizen: [notiz('b')] }));
	assert.equal(e.charakter.rk, 20);
	assert.equal(e.charakter.notizen?.length, 2);
	assert.deepEqual(felder(e.konflikte), ['rk']);
});

test('Notizen bekommen fehlende und doppelte Kennungen', () => {
	let n = 0;
	const c = mit({ notizen: [notiz('a'), { titel: 'ohne', text: '' }, notiz('a')] });
	assert.deepEqual(A.mitNotizKennungen(c, () => `neu${++n}`).notizen?.map((x) => x.id), ['a', 'neu1', 'neu2']);
	assert.equal(A.mitNotizKennungen(borin), borin);
});

/** Server im Kleinen: nimmt nur an, was auf dem aktuellen Stand aufbaut */
function server() {
	let stand: A.ServerStand = { dokument: null, rev: 0 };
	return {
		get stand() {
			return stand;
		},
		speichere(dokument: Charakter | null, rev: number) {
			if (rev !== stand.rev) return { status: 409, stand };
			stand = { dokument: structuredClone(dokument), rev: rev + 1 };
			return { status: 200, stand };
		}
	};
}
/** Ein Gerät gleicht ab, bis nichts mehr offen ist */
function gleicheAb(e: A.Eintrag, s: ReturnType<typeof server>): A.Eintrag {
	e = A.empfange(e, s.stand).eintrag;
	for (let i = 0; A.istOffen(e); i++) {
		assert.ok(i < 3, 'Abgleich kommt nicht zur Ruhe');
		e = A.schickeAb(e);
		const antwort = s.speichere(e.dokument, e.rev);
		e = antwort.status === 200 ? A.bestaetige(e, antwort.stand.rev) : A.empfange(e, antwort.stand).eintrag;
	}
	return e;
}
const leer: A.Eintrag = { dokument: null, basis: null, rev: 0 };
const aendere = (e: A.Eintrag, dokument: Charakter | null): A.Eintrag => ({ ...e, dokument });
/** Zwei Geräte auf demselben Stand */
function zweiGeraete() {
	const s = server();
	const a = gleicheAb(A.neuerEintrag(borin), s);
	const b = gleicheAb(leer, s);
	assert.deepEqual(b.dokument, borin);
	return { s, a, b };
}

test('während des Sendens Geändertes bleibt offen', () => {
	const s = server();
	let e = A.schickeAb(A.neuerEintrag(borin));
	s.speichere(e.dokument, 0);
	e = A.bestaetige(aendere(e, mit({ rk: 1 })), 1);
	assert.ok(A.istOffen(e));
	assert.deepEqual(e.basis, borin);
	assert.equal(gleicheAb(e, s).rev, 2);
	assert.equal(s.stand.dokument?.rk, 1);
});

test('verlorene Antwort: gelöschte Notiz taucht nicht wieder auf', () => {
	const { s, a } = zweiGeraete();
	let e = A.schickeAb(aendere(a, mit({ notizen: [notiz('neu')] })));
	s.speichere(e.dokument, e.rev); // Antwort kommt nie an
	e = aendere(e, mit({ notizen: [] }));
	const antwort = s.speichere(e.dokument, e.rev);
	assert.equal(antwort.status, 409);
	const { eintrag, konflikte } = A.empfange(e, antwort.stand);
	assert.deepEqual(konflikte, []);
	gleicheAb(eintrag, s);
	assert.deepEqual(s.stand.dokument?.notizen, []);
});

test('veraltete Antworten ändern nichts', () => {
	const { a } = zweiGeraete();
	assert.equal(A.empfange(a, { dokument: null, rev: a.rev }).eintrag, a);
	assert.equal(A.bestaetige(A.schickeAb(a), a.rev).rev, a.rev);
});

test('nach eingespieltem Backup gilt der Stand des Geräts', () => {
	const neuer = mit({ rk: 25 });
	const e = { dokument: neuer, basis: neuer, rev: 9 };
	for (const alt of [{ dokument: borin, rev: 5 }, { dokument: null, rev: 0 }]) {
		const { eintrag, konflikte } = A.empfange(e, alt);
		assert.deepEqual(eintrag, { dokument: neuer, basis: alt.dokument, rev: alt.rev });
		assert.ok(A.istOffen(eintrag));
		assert.deepEqual(konflikte, []);
	}
	// Auch Gelöschtes bleibt gelöscht
	const weg = A.empfange({ dokument: null, basis: null, rev: 9 }, { dokument: borin, rev: 5 }).eintrag;
	assert.equal(weg.dokument, null);
	assert.ok(A.istOffen(weg));
});

test('Charakter löschen: anderes Gerät ohne Änderungen löscht mit', () => {
	const { s, a, b } = zweiGeraete();
	gleicheAb(aendere(a, null), s);
	assert.equal(s.stand.dokument, null);
	const e = A.empfange(b, s.stand);
	assert.equal(e.eintrag.dokument, null);
	assert.equal(e.wiederhergestellt, false);
	assert.equal(A.istOffen(e.eintrag), false);
});

test('Charakter löschen: Bearbeiten geht vor, egal wer zuerst abgleicht', () => {
	const bearbeitet = mit({ rk: 20 });
	for (const zuerstLoeschen of [true, false]) {
		const { s, a, b } = zweiGeraete();
		const [erst, dann] = zuerstLoeschen ? [null, bearbeitet] : [bearbeitet, null];
		gleicheAb(aendere(a, erst), s);
		const e = A.empfange(aendere(b, dann), s.stand);
		assert.equal(e.wiederhergestellt, true);
		gleicheAb(e.eintrag, s);
		assert.deepEqual(s.stand.dokument, bearbeitet);
	}
});

test('beide löschen', () => {
	const { s, a, b } = zweiGeraete();
	gleicheAb(aendere(a, null), s);
	const e = A.empfange(aendere(b, null), s.stand);
	assert.equal(e.eintrag.dokument, null);
	assert.equal(e.wiederhergestellt, false);
});

test('zufällige Änderungen auf zwei Geräten: immer gültig, am Ende überall gleich', () => {
	// Fester Startwert, damit ein Fehler wiederholbar ist
	let saat = 42;
	const zufall = (n: number) => (saat = (saat * 48271) % 2147483647) % n;
	let nr = 0;
	const ohne = <T>(l: T[] | undefined) => (l ?? []).filter((_, i, a) => i !== (a.length ? zufall(a.length) : 0));
	const schritte: ((c: Charakter) => Charakter)[] = [
		(c) => S.schaden(c, zufall(30)).charakter,
		(c) => S.heile(c, zufall(20)).charakter,
		(c) => S.todeswurf(c, 'fehlschlag').charakter,
		(c) => S.verbrauche(c, { art: 'ressource', name: c.ressourcen?.[0]?.name ?? '' }).charakter,
		(c) => S.verbrauche(c, { art: 'platz', grad: 1 + zufall(2) }).charakter,
		(c) => S.kurzeRast(c).charakter,
		(c) => S.langeRast(c).charakter,
		(c) => mit({ notizen: [...(c.notizen ?? []), notiz(`z${++nr}`)] }, c),
		(c) => mit({ notizen: c.notizen?.map((n, i) => (i === 0 ? { ...n, text: `t${++nr}`, fuerGm: zufall(2) === 0 } : n)) }, c),
		(c) => mit({ notizen: ohne(c.notizen) }, c),
		(c) => mit({ ressourcen: ohne(c.ressourcen) }, c),
		(c) => mit({ notizen: c.notizen?.toReversed(), rettungswuerfe: ohne(c.rettungswuerfe) }, c),
		(c) => mit({ geschichte: zufall(2) ? undefined : { text: `g${++nr}` } }, c)
	];
	for (let runde = 0; runde < 300; runde++) {
		const s = server();
		let geraete = [gleicheAb(A.neuerEintrag(mit({ zauber: { ...borin.zauber, plaetze: [4, 2] } })), s)];
		geraete.push(gleicheAb(leer, s));
		for (let i = 0; i < 12; i++) {
			const g = zufall(2);
			const e = geraete[g];
			geraete[g] = zufall(4) === 0 ? gleicheAb(e, s) : aendere(e, schritte[zufall(schritte.length)](e.dokument!));
		}
		geraete = geraete.map((e) => gleicheAb(e, s)).map((e) => gleicheAb(e, s));
		for (const e of geraete) assert.ok(A.gleich(e.dokument, s.stand.dokument), `Runde ${runde}`);
		const p = pruefeCharakter(JSON.parse(JSON.stringify(s.stand.dokument)));
		assert.ok(p.ok, `Runde ${runde}`);
		const kennungen = p.charakter.notizen?.map((n) => n.id) ?? [];
		assert.equal(new Set(kennungen).size, kennungen.length);
	}
});
