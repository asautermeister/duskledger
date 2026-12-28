import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { istOffen, neuerEintrag, type Eintrag, type ServerStand } from '#lib/abgleich.ts';
import { Abgemeldet, gleicheAlleAb, NichtErreichbar, type Ablage, type Frage } from '#lib/abgleicher.ts';
import type { Charakter } from '#lib/charakter.ts';
import { lade } from './hilfe.ts';

const borin = lade('beispiele/borin.json');
const mira = lade('beispiele/mira.json');

function geraet(): Ablage & { karte: Map<string, Eintrag> } {
	const karte = new Map<string, Eintrag>();
	return {
		karte,
		alle: async () => new Map(karte),
		aendere: async (id, tu) => {
			const neu = tu(karte.get(id));
			if (neu) karte.set(id, structuredClone(neu));
			else karte.delete(id);
			return neu;
		}
	};
}

/** Verhält sich wie src/routes/api/charaktere, geprüft in schnittstelle.test.ts */
function server() {
	const daten = new Map<string, ServerStand>();
	const anfragen: string[] = [];
	const frage: Frage = async (methode, pfad, koerper) => {
		anfragen.push(methode);
		const id = pfad.split('/')[3];
		if (!id) return { status: 200, daten: [...daten].map(([id, s]) => ({ id, rev: s.rev })) };
		const stand = daten.get(id);
		if (methode === 'GET') return stand ? { status: 200, daten: stand } : { status: 404, daten: { fehler: [] } };
		if (koerper!.rev !== (stand?.rev ?? 0)) return { status: 409, daten: stand ?? { dokument: null, rev: 0 } };
		const rev = (stand?.rev ?? 0) + 1;
		daten.set(id, { dokument: structuredClone(koerper!.dokument), rev });
		return { status: 200, daten: { rev } };
	};
	return { daten, anfragen, frage };
}
const aendere = (g: Ablage, id: string, c: Partial<Charakter> | null) =>
	g.aendere(id, (e) => ({ ...e!, dokument: c && { ...e!.dokument!, ...c } }));

test('mehrere Charaktere hin und auf das zweite Gerät, danach nur noch die Übersicht', async () => {
	const [a, b, s] = [geraet(), geraet(), server()];
	const [x, y] = [crypto.randomUUID(), crypto.randomUUID()];
	await a.aendere(x, () => neuerEintrag(borin));
	await a.aendere(y, () => neuerEintrag(mira));
	await gleicheAlleAb(a, s.frage);
	assert.ok([...a.karte.values()].every((e) => !istOffen(e)));
	await gleicheAlleAb(b, s.frage);
	assert.deepEqual(b.karte.get(x)?.dokument, borin);
	assert.deepEqual(b.karte.get(y)?.dokument, mira);
	s.anfragen.length = 0;
	await gleicheAlleAb(b, s.frage);
	assert.deepEqual(s.anfragen, ['GET']);
});

test('Konflikte und Wiederherstellen werden gemeldet, Löschen kommt an', async () => {
	const [a, b, s] = [geraet(), geraet(), server()];
	const id = crypto.randomUUID();
	await a.aendere(id, () => neuerEintrag(borin));
	await gleicheAlleAb(a, s.frage);
	await gleicheAlleAb(b, s.frage);
	await aendere(a, id, { rk: 19 });
	await aendere(b, id, { rk: 20 });
	await gleicheAlleAb(a, s.frage);
	const e = await gleicheAlleAb(b, s.frage);
	assert.deepEqual(e.zusammengefuehrt, [{ id, konflikte: [{ feld: 'rk', lokal: 20, server: 19 }], wiederhergestellt: false }]);
	await gleicheAlleAb(a, s.frage);
	assert.equal(a.karte.get(id)?.dokument?.rk, 20);

	await aendere(a, id, null);
	await gleicheAlleAb(a, s.frage);
	await aendere(b, id, { rk: 21 });
	assert.equal((await gleicheAlleAb(b, s.frage)).zusammengefuehrt[0].wiederhergestellt, true);
	await gleicheAlleAb(a, s.frage);
	assert.equal(a.karte.get(id)?.dokument?.rk, 21);
	await aendere(a, id, null);
	await gleicheAlleAb(a, s.frage);
	await gleicheAlleAb(b, s.frage);
	assert.equal(b.karte.get(id)?.dokument, null);
});

test('Eingabe während der Übertragung geht nicht verloren', async () => {
	const [a, s] = [geraet(), server()];
	const id = crypto.randomUUID();
	await a.aendere(id, () => neuerEintrag(borin));
	let einmal = true;
	await gleicheAlleAb(a, async (...x) => {
		if (x[0] === 'PUT' && einmal) {
			einmal = false;
			await aendere(a, id, { rk: 11 });
		}
		return s.frage(...x);
	});
	assert.equal(a.karte.get(id)?.dokument?.rk, 11);
	assert.equal(s.daten.get(id)?.dokument?.rk, 11);
});

test('Verbindung bricht nach dem Speichern ab: beim nächsten Mal kein Konflikt', async () => {
	const [a, s] = [geraet(), server()];
	const id = crypto.randomUUID();
	await a.aendere(id, () => neuerEintrag(borin));
	const abbruch: Frage = async (...x) => {
		const antwort = await s.frage(...x);
		if (x[0] === 'PUT') throw new NichtErreichbar();
		return antwort;
	};
	await assert.rejects(gleicheAlleAb(a, abbruch), NichtErreichbar);
	assert.ok(istOffen(a.karte.get(id)!));
	await aendere(a, id, { rk: 12 });
	assert.deepEqual((await gleicheAlleAb(a, s.frage)).zusammengefuehrt, []);
	assert.equal(s.daten.get(id)?.dokument?.rk, 12);
});

test('offline angelegt und wieder gelöscht hinterlässt nichts', async () => {
	const [a, s] = [geraet(), server()];
	const id = crypto.randomUUID();
	await a.aendere(id, () => neuerEintrag(borin));
	await aendere(a, id, null);
	await gleicheAlleAb(a, s.frage);
	assert.equal(a.karte.size, 0);
	assert.equal(s.daten.size, 0);
});

test('Server verliert alles: das Gerät lädt seinen Stand wieder hoch', async () => {
	const [a, s] = [geraet(), server()];
	const id = crypto.randomUUID();
	await a.aendere(id, () => neuerEintrag(borin));
	await gleicheAlleAb(a, s.frage);
	s.daten.clear();
	await gleicheAlleAb(a, s.frage);
	assert.deepEqual(s.daten.get(id)?.dokument, borin);
});

test('ein abgelehnter Charakter hält die anderen nicht auf', async () => {
	const [a, s] = [geraet(), server()];
	const [x, y] = [crypto.randomUUID(), crypto.randomUUID()];
	await a.aendere(x, () => neuerEintrag(borin));
	await a.aendere(y, () => neuerEintrag(mira));
	const e = await gleicheAlleAb(a, async (m, pfad, d) =>
		m === 'PUT' && pfad.endsWith(x) ? { status: 413, daten: { fehler: ['zu groß'] } } : s.frage(m, pfad, d)
	);
	assert.deepEqual(e.abgelehnt, [{ id: x, fehler: ['zu groß'] }]);
	assert.ok(istOffen(a.karte.get(x)!));
	assert.deepEqual(s.daten.get(y)?.dokument, mira);
});

test('abgemeldet oder Serverfehler: Änderungen bleiben auf dem Gerät', async () => {
	const a = geraet();
	const id = crypto.randomUUID();
	await a.aendere(id, () => neuerEintrag(borin));
	await assert.rejects(gleicheAlleAb(a, async () => ({ status: 401, daten: {} })), Abgemeldet);
	await assert.rejects(gleicheAlleAb(a, async () => ({ status: 502, daten: {} })), NichtErreichbar);
	assert.deepEqual(a.karte.get(id)?.dokument, borin);
	assert.ok(istOffen(a.karte.get(id)!));
});
