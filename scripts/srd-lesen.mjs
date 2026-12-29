// Liest Zauber, Zustände, Ausrüstung, Kampfregeln und Klassen aus dem deutschen SRD 5.1 (CC BY 4.0) nach src/lib/srd/.
// Vorher: pdftohtml -xml -i SRD_CC_v5.1_DE.pdf srd   (Paket poppler-utils, Quelle in docs/regeln.md)
// Aufruf: node scripts/srd-lesen.mjs srd.xml
// Die englischen Namen stehen nicht im PDF und bleiben aus der vorhandenen zauber.json erhalten.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ZIEL = new URL('../src/lib/srd/', import.meta.url);
const SEITEN = { listen: [114, 123], zauber: [123, 213], zustaende: [402, 403] };
// Schriften im PDF
const GROSS = new Set(['8', '12', '16']), NAME = '14', TITEL = '19', KOPF = '17', PUNKT = '23';
const TABELLE = new Set(['10', '20', '25', '33']);
/** Eigene Kennung für Zwischenüberschriften ohne Tabelle */
const ZWISCHEN = 'zwischen';
const FUSS = new Set(['0', '1', '2']);
/** Die Schrift der Fußzeile steht weiter oben auch in Spielwerten */
const FUSSZEILE = 1080;

const seiten = readFileSync(process.argv[2], 'utf8').split('<page number="').slice(1);
const klar = (s) =>
	s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\u00a0/g, ' ');

/** Zeilen in Lesereihenfolge: Seite, linke Spalte, rechte Spalte. `nur` wählt Textstücke einer Seite aus. */
function zeilen([von, bis], nur = () => true) {
	const alle = [];
	for (let s = von; s <= bis; s++) {
		const teile = [...seiten[s - 1].matchAll(/<text top="(\d+)" left="(\d+)" width="(\d+)" height="\d+" font="(\d+)"[^>]*>(.*?)<\/text>/g)]
			.map(([, top, left, breite, font, text]) => ({ top: +top, left: +left, breite: +breite, font, text: klar(text) }))
			.filter((t) => !(FUSS.has(t.font) && t.top > FUSSZEILE) && nur(t));
		for (const spalte of [teile.filter((t) => t.left < 460), teile.filter((t) => t.left >= 460)]) {
			const rand = spalte === undefined ? 0 : spalte.length && spalte[0].left >= 460 ? 493 : 86;
			let zeile;
			for (const t of spalte.sort((a, b) => a.top - b.top || a.left - b.left)) {
				if (zeile && t.top - zeile.top <= 5) zeile.teile.push(t);
				else alle.push((zeile = { top: t.top, seite: s, rand, teile: [t] }));
			}
		}
	}
	for (const z of alle) {
		z.teile.sort((a, b) => a.left - b.left);
		z.roh = z.teile.map((t) => t.text).join('');
		z.text = z.roh.replace(/\s+/g, ' ').trim();
		z.font = z.teile.find((t) => t.text.trim())?.font;
	}
	return alle.filter((z) => z.text);
}

const getrennt = new Set();
/** Zeilen verbinden. Ein Strich am Zeilenende vor Kleinbuchstaben ist eine Trennung, außer bei „Stärke- und“. */
function verbinde(a, b) {
	if (!a) return b;
	if (!/[a-zäöüß]-$/i.test(a)) return `${a} ${b}`;
	if (/^(und|oder|bzw)\b/.test(b)) return `${a} ${b}`;
	const ganz = /^[a-zäöüß]/.test(b) ? a.slice(0, -1) + b : a + b;
	getrennt.add(`${a.split(' ').at(-1)}|${b.split(' ')[0]}`);
	return ganz;
}

/** Nur wenige Einträge haben Tabellen. Ihre Spalten sind im PDF nicht sauber getrennt, darum stehen sie hier. */
const TABELLEN = {
	Ausspähung: [
		[['Wissen', 'Rettungswurf-Modifikator'], ['Aus zweiter Hand (du hast von dem Ziel gehört)', '+5'], ['Aus erster Hand (du hast das Ziel getroffen)', '+0'], ['Vertraut (du kennst das Ziel gut)', '−5']],
		[['Verbindung', 'Rettungswurf-Modifikator'], ['Abbild oder Porträt', '−2'], ['Eigentum oder Kleidungsstück', '−4'], ['Körperteil, Haarsträhne, Fingernagel oder dergleichen', '−10']]
	],
	Erschaffung: [
		[['Material', 'Wirkungsdauer'], ['Pflanzliches Material', '1 Tag'], ['Stein oder Kristall', '12 Stunden'], ['Edelmetalle', '1 Stunde'], ['Edelsteine', '10 Minuten'], ['Adamant oder Mithral', '1 Minute']]
	],
	'Gegenstände beleben': [
		[
			['Größe', 'TP', 'RK', 'Angriff', 'Str', 'Ges'],
			['Winzig', '20', '18', '+8 auf Treffer, 1W4+4 Schaden', '4', '18'],
			['Klein', '25', '16', '+6 auf Treffer, 1W8+2 Schaden', '6', '14'],
			['Mittelgroß', '40', '13', '+5 auf Treffer, 2W6+1 Schaden', '10', '12'],
			['Groß', '50', '10', '+6 auf Treffer, 2W10+2 Schaden', '14', '10'],
			['Riesig', '80', '10', '+8 auf Treffer, 2W12+4 Schaden', '18', '6']
		]
	],
	Teleportieren: [
		[
			['Vertrautheit', 'Unglück', 'Ähnliches Gebiet', 'Abseits des Zielorts', 'Am Zielort'],
			['Dauerhafter Kreis', '−', '−', '−', '1–100'],
			['Zugehöriger Gegenstand', '−', '−', '−', '1–100'],
			['Sehr vertraut', '1–5', '6–13', '14–24', '25–100'],
			['Beiläufig gesehen', '1–33', '34–43', '44–53', '54–100'],
			['Einmal gesehen', '1–43', '44–53', '54–73', '74–100'],
			['Beschreibung', '1–43', '44–53', '54–73', '74–100'],
			['Falscher Zielort', '1–50', '51–100', '−', '−']
		]
	],
	Wetterkontrolle: [
		[['Stufe', 'Bedingung'], ['1', 'Wolkenlos'], ['2', 'Leicht bewölkt'], ['3', 'Bewölkt oder Bodennebel'], ['4', 'Regen, Hagel oder Schnee'], ['5', 'Starkregen, Hagelsturm oder Schneesturm']],
		[['Stufe', 'Bedingung'], ['1', 'Unerträglich heiß'], ['2', 'Heiß'], ['3', 'Warm'], ['4', 'Kühl'], ['5', 'Kalt'], ['6', 'Arktisch kalt']],
		[['Stufe', 'Bedingung'], ['1', 'Flaute'], ['2', 'Mäßiger Wind'], ['3', 'Starker Wind'], ['4', 'Starke Böen'], ['5', 'Sturm']]
	],
	Wiedergeburt: [
		[
			['W100', 'Volk'], ['1–4', 'Drachenblütiger'], ['5–8', 'Dunkelelf'], ['9–14', 'Felsengnom'], ['15–22', 'Gebirgszwerg'], ['23–26', 'Halbelf'],
			['27–30', 'Halbork'], ['31–39', 'Hochelf'], ['40–48', 'Hügelzwerg'], ['49–56', 'Leichtfußhalbling'], ['57–76', 'Mensch'],
			['77–84', 'Stämmiger Halbling'], ['85–88', 'Tiefling'], ['89–96', 'Waldelf'], ['97–100', 'Waldgnom']
		]
	],
	Kreaturengröße: [
		[['Größe', 'Bereich'], ['Winzig', '0,75 m x 0,75 m'], ['Klein', '1,5 m x 1,5 m'], ['Mittelgroß', '1,5 m x 1,5 m'], ['Groß', '3 m x 3 m'], ['Riesig', '4,5 m x 4,5 m'], ['Gigantisch', '6 m x 6 m (oder mehr)']]
	],
	Verwirrung: [
		[
			['W10', 'Verhalten'],
			['1', 'Die Kreatur verwendet ihre gesamte Bewegungsrate, um sich in eine zufällige Richtung zu bewegen. Würfle dazu mit einem W8 und weise jeder Augenzahl eine Richtung zu. Die Kreatur führt in diesem Zug keine Aktion aus.'],
			['2–6', 'Die Kreatur bewegt sich nicht und führt in diesem Zug keine Aktion aus.'],
			['7–8', 'Die Kreatur muss ihre Aktion verwenden, um einen Nahkampfangriff gegen eine zufällig ausgewählte Kreatur in Reichweite auszuführen. Ist keine Kreatur in Reichweite, so unternimmt die Kreatur in ihrem Zug nichts.'],
			['9–10', 'Die Kreatur kann normal agieren und sich bewegen.']
		]
	],
	Erschöpfung: [
		[['Stufe', 'Effekt'], ['1', 'Nachteil bei Attributswürfen'], ['2', 'Halbe Bewegungsrate'], ['3', 'Nachteil bei Angriffs- und Rettungswürfen'], ['4', 'Halbes Trefferpunktemaximum'], ['5', 'Bewegungsrate auf 0 reduziert'], ['6', 'Tod']]
	]
};

function bloecke(name, zs) {
	const aus = [];
	let vorher;
	for (const z of zs) {
		const abstand = vorher && z.seite === vorher.seite && z.rand === vorher.rand ? z.top - vorher.top : 0;
		const letzter = aus.at(-1);
		if (TABELLE.has(z.font)) {
			if (letzter?.roh) letzter.roh.push(z);
			else aus.push({ roh: [z] });
		} else if (z.font === PUNKT) {
			const text = z.text.replace(/^•\s*/, '');
			if (letzter?.liste) letzter.liste.push(text);
			else aus.push({ liste: [text] });
		} else if (z.font === TITEL || z.font === ZWISCHEN) {
			aus.push({ titel: z.text, text: '' });
		} else if (z.font === KOPF) {
			const kopf = z.teile.filter((t) => t.font === KOPF).map((t) => t.text).join('').trim();
			aus.push({ titel: kopf.replace(/\s+/g, ' '), text: z.text.slice(kopf.length).trim() });
		} else {
			const neu = !letzter || letzter.roh || letzter.text === '' || /^\s{2}/.test(z.roh) || abstand > 22 || (letzter.liste && z.teile[0].left - z.rand < 8);
			if (neu) aus.push(z.text);
			else if (typeof letzter === 'string') aus[aus.length - 1] = verbinde(letzter, z.text);
			else if (letzter.liste) letzter.liste.push(verbinde(letzter.liste.pop(), z.text));
			else letzter.text = verbinde(letzter.text, z.text);
		}
		vorher = z;
	}
	const gefunden = aus.filter((b) => b.roh);
	const erwartet = TABELLEN[name] ?? [];
	// Stehen mehrere direkt untereinander, sind sie im PDF ein Stück
	const einStueck = gefunden.length === 1 && erwartet.length > 0;
	if (!einStueck && gefunden.length !== erwartet.length) throw new Error(`${name}: ${gefunden.length} Tabellen im PDF`);
	return aus.flatMap((b) => (b.roh ? (einStueck ? erwartet : [erwartet[gefunden.indexOf(b)]]).map((t) => ({ tabelle: t })) : [b]));
}

/** Einträge mit eigener Überschrift, danach der Text bis zur nächsten */
function eintraege(bereich) {
	const aus = [];
	for (const z of zeilen(bereich)) {
		const letzter = aus.at(-1);
		// Erschöpfung ist im PDF anders gesetzt: große Überschrift, der Text in der Schrift der Tabellen
		if (bereich === SEITEN.zustaende) {
			if (z.text === 'Erschöpfung') z.font = NAME;
			else if (z.font !== NAME && letzter?.name === 'Erschöpfung' && !/^(Stufe|\d) /.test(z.text)) z.font = 'text';
		}
		if (GROSS.has(z.font)) {
			// Überschrift des nächsten Kapitels
			if (letzter) break;
		} else if (z.font !== NAME) letzter?.zeilen.push(z);
		else if (letzter && !letzter.zeilen.length) letzter.name = verbinde(letzter.name, z.text);
		else aus.push({ name: z.text, zeilen: [] });
	}
	return aus;
}

const KLASSEN = { Barden: 'Barde', Druiden: 'Druide', Hexenmeisters: 'Hexenmeister', Klerikers: 'Kleriker', Magiers: 'Magier', Paladins: 'Paladin', Waldläufers: 'Waldläufer', Zauberers: 'Zauberer' };
const klassen = new Map();
let klasse;
for (const z of zeilen(SEITEN.listen)) {
	const neu = z.text.match(/^Zauber des (\S+)$/);
	if (neu) klasse = KLASSEN[neu[1]];
	else if (z.text.startsWith('Beschreibungen der')) break;
	else if (klasse && z.font !== NAME) klassen.set(z.text, [...(klassen.get(z.text) ?? []), klasse]);
}

const SCHULEN = ['Bann', 'Beschwörung', 'Erkenntnis', 'Hervorrufung', 'Illusion', 'Nekromantie', 'Verwandlung', 'Verzauberung'];
/** Fehler im PDF: Die Hütte steht in den Zauberlisten beim 3. Grad, und die englische Fassung nennt beides wie hier */
const BERICHTIGT = { 'Winzige Hütte': { grad: 3 }, 'Einfache Illusion': { schule: 'Illusion' } };
const FELDER = ['Zeitaufwand', 'Reichweite', 'Komponenten', 'Wirkungsdauer'];
const vorhanden = existsSync(new URL('zauber.json', ZIEL)) ? JSON.parse(readFileSync(new URL('zauber.json', ZIEL), 'utf8')) : [];

const zauber = eintraege(SEITEN.zauber).map(({ name, zeilen }) => {
	const art = zeilen[0].text.match(/^(?:(\S+)zauber (\d)\. Grades|Zaubertrick de[rs] (\S+?))( \(Ritual\))?$/);
	if (!art) throw new Error(`${name}: „${zeilen[0].text}“`);
	const werte = [];
	let i = 1;
	// Umbrochene Zeilen gehören zum Feld davor. Nach der Wirkungsdauer nur eingerückte, dann beginnt der Text
	for (; i < zeilen.length; i++) {
		const { text, rand, teile } = zeilen[i];
		const feld = FELDER[werte.length];
		if (feld && text.startsWith(`${feld}:`)) werte.push(text.slice(feld.length + 1).trim());
		else if (feld || (teile[0].left - rand >= 8 && !/^\s{2}/.test(zeilen[i].roh))) werte.push(verbinde(werte.pop(), text));
		else break;
	}
	if (werte.length !== 4) throw new Error(`${name}: ${werte.length} Kopfzeilen`);
	const [zeit, reichweite, komponenten, dauer] = werte;
	return {
		name,
		en: vorhanden.find((z) => z.name === name)?.en ?? '',
		grad: Number(art[2] ?? 0),
		schule: SCHULEN.find((s) => (art[1] ?? art[3]).startsWith(s)),
		...(art[4] ? { ritual: true } : {}),
		zeit,
		reichweite,
		komponenten,
		dauer,
		klassen: klassen.get(name) ?? [],
		...BERICHTIGT[name],
		text: bloecke(name, zeilen.slice(i))
	};
});
const zustaende = eintraege(SEITEN.zustaende).map(({ name, zeilen }) => ({ name, text: bloecke(name, zeilen) }));


// --- Ausrüstung ---
const buch = zeilen([65, 76]);
const NEBENTITEL = '13', PAKET = '28', GRUPPE = '27';
const UEBERSCHRIFT = new Set([...GROSS, NEBENTITEL, NAME]);
/** Fließtext zwischen zwei Überschriften, ohne die Tabellen, die auf denselben Seiten stehen */
function absaetze([von, font], [bis, fontBis], tabellenschrift = false) {
	const a = buch.findIndex((z) => z.text === von && z.font === font);
	const b = buch.findIndex((z, i) => i > a && z.text === bis && z.font === fontBis);
	if (a < 0 || b < 0) throw new Error(`Abschnitt „${von}“ nicht gefunden`);
	const teil = buch.slice(a + 1, b).filter((z) => tabellenschrift || !(TABELLE.has(z.font) || z.font === GRUPPE || z.font === TITEL));
	if (tabellenschrift) {
		for (const z of teil) {
			for (const t of z.teile) if (t.font === PAKET) t.font = KOPF;
			z.font = z.font === PAKET ? KOPF : 'text';
		}
	}
	const texte = new Map();
	// Nach einer Zwischenüberschrift gehört der Text nicht mehr zum letzten Stichwort
	const teile = [[]];
	for (const z of teil) UEBERSCHRIFT.has(z.font) ? teile.push([]) : teile.at(-1).push(z);
	for (const abschnitt of teile) {
		let name;
		for (const block of bloecke(von, abschnitt)) {
			if (block.titel) texte.set((name = block.titel.replace(/:$/, '')), [block.text]);
			else if (name) texte.get(name).push(block);
		}
	}
	return texte;
}

/** Tabellen laufen über die Spaltengrenze. Zellen trennt ein eigenes Textstück oder mindestens zwei Leerzeichen. */
function tabellenzeilen(orte) {
	const aus = [];
	for (const [seite, von, bis, links = 0, rechts = 999] of orte) {
		const teile = [...seiten[seite - 1].matchAll(/<text top="(\d+)" left="(\d+)" width="\d+" height="\d+" font="(\d+)"[^>]*>(.*?)<\/text>/g)]
			.map(([, top, left, font, text]) => ({ top: +top, left: +left, font, text: klar(text) }))
			.filter((t) => t.text.trim() && t.top >= von && t.top <= bis && t.left >= links && t.left < rechts && (TABELLE.has(t.font) || t.font === GRUPPE) && t.font !== '20')
			.sort((a, b) => a.top - b.top || a.left - b.left);
		let zeile;
		for (const t of teile) {
			if (!zeile || t.top - zeile.top > 5) aus.push((zeile = { top: t.top, gruppe: t.font === GRUPPE, stuecke: [] }));
			zeile.stuecke.push(t);
		}
	}
	const fertig = [];
	for (const z of aus) {
		const zellen = z.stuecke.sort((a, b) => a.left - b.left).flatMap((t) => t.text.trim().split(/\s{2,}/));
		if (z.gruppe) fertig.push({ gruppe: zellen.join(' ') });
		else if (zellen.length > 1) fertig.push({ zellen });
		// Umbruch: „(voll)“ steht unter dem Gewicht, alles andere unter dem Namen
		else if (zellen[0] === '(voll)') fertig.at(-1).zellen[2] += ' (voll)';
		else fertig.at(-1).zellen[0] += ` ${zellen[0]}`;
	}
	return fertig;
}
const wert = (s) => (s === '−' ? undefined : s);
const ohneLeere = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

const eigenschaftTexte = absaetze(['Waffeneigenschaften', NEBENTITEL], ['Improvisierte Waffen', NAME]);
const besondere = ['Lanze', 'Netz'];
const eigenschaften = [...eigenschaftTexte].filter(([n]) => !besondere.includes(n)).map(([name, text]) => ({ name, text }));

const ausruestung = [];
let gruppe;
for (const z of tabellenzeilen([[69, 575, 1050], [70, 115, 345]])) {
	if (z.gruppe) { gruppe = z.gruppe; continue; }
	const [name, kosten, schaden, gewicht, eigen] = z.zellen;
	ausruestung.push(ohneLeere({
		name, art: 'Waffe', gruppe, kosten, gewicht: wert(gewicht), schaden: wert(schaden),
		eigenschaften: wert(eigen)?.split(/, (?![^(]*\))/).map((e) => e[0].toUpperCase() + e.slice(1)),
		text: besondere.includes(name) ? eigenschaftTexte.get(name) : []
	}));
}

const ruestungTexte = absaetze(['Rüstung', '16'], ['Rüstung', TITEL]);
/** Was für alle Rüstungen einer Kategorie gilt, steht im PDF unter der Zwischenüberschrift */
const kategorie = Object.fromEntries(['Leichte Rüstung', 'Mittelschwere Rüstung', 'Schwere Rüstung'].map((k) => {
	const a = buch.findIndex((z) => z.text === k && z.font === NEBENTITEL);
	const b = buch.findIndex((z, i) => i > a && z.font === KOPF);
	return [k, bloecke(k, buch.slice(a + 1, b))];
}));
for (const z of tabellenzeilen([[67, 525, 810]])) {
	if (z.gruppe) { gruppe = z.gruppe; continue; }
	const [name, kosten, rk, staerke, heimlichkeit, gewicht] = z.zellen;
	const text = name === 'Schild' ? ruestungTexte.get('Schilde') : ruestungTexte.get(name);
	if (!text) throw new Error(`Rüstung ${name} ohne Text`);
	const zusatz = wert(staerke) ? [{ titel: `${staerke}:`, text: ruestungTexte.get('Schwere Rüstung')[0] }] : [];
	ausruestung.push(ohneLeere({ name, art: 'Rüstung', gruppe, kosten, gewicht, rk, staerke: wert(staerke), heimlichkeit: wert(heimlichkeit), text: [...(kategorie[gruppe] ?? []), ...zusatz, ...text] }));
}

/** Im PDF nur eingerückt: der erste Eintrag, der nicht mehr zur Gruppe gehört */
const GRUPPENENDE = new Set(['Behälter (Armbrustbolzen)', 'Eimer', 'Heiltrank', 'Öl (Flasche)', 'Kräuterkundeausrüstung', 'Navigationswerkzeuge']);
/** Stehen in der Tabelle beim Handwerkszeug, haben aber einen eigenen Text und gehören laut englischer Fassung nicht dazu */
const OHNE_GRUPPE = new Set(['Fälscherausrüstung', 'Verkleidungsausrüstung']);
const nurBuchstaben = (s) => s.toLowerCase().replace(/[^a-zäöüß]/g, '');
function gegenstaende(art, orte, texte) {
	const benutzt = new Set();
	gruppe = undefined;
	for (const z of tabellenzeilen(orte)) {
		if (z.gruppe) { gruppe = z.gruppe; continue; }
		const [name, kosten, gewicht] = z.zellen;
		if (kosten === '*') continue; // Fahrzeuge, siehe eigener Abschnitt im SRD
		if (GRUPPENENDE.has(name)) gruppe = undefined;
		const treffer = [...texte.keys()].filter((t) => t === gruppe || nurBuchstaben(name).startsWith(nurBuchstaben(t))).sort((a, b) => b.length - a.length)[0];
		if (treffer) benutzt.add(treffer);
		ausruestung.push(ohneLeere({ name, art, gruppe: OHNE_GRUPPE.has(name) ? undefined : gruppe, kosten, gewicht: wert(gewicht), text: texte.get(treffer) ?? [] }));
	}
	const uebrig = [...texte.keys()].filter((t) => !benutzt.has(t));
	if (uebrig.length) console.warn(`${art}: Text ohne Zeile in der Tabelle: ${uebrig.join(', ')}`);
}
gegenstaende('Ausrüstung', [[73, 140, 1050, 0, 460], [73, 115, 1050, 460]], absaetze(['Abenteurerausrüstung', '16'], ['Abenteurerausrüstung', TITEL]));
gegenstaende('Werkzeug', [[74, 590, 1050, 460], [75, 115, 310, 0, 460]], absaetze(['Werkzeuge', '16'], ['Reittiere und Fahrzeuge', '16']));
for (const [titel, text] of absaetze(['Ausrüstungspakete', '4'], ['Werkzeuge', '16'], true)) {
	const [, name, kosten] = titel.match(/^(.+) \((.+)\)$/);
	ausruestung.push({ name, art: 'Paket', kosten, text });
}

// --- Kampfregeln ---
/** Das ganze Kapitel „Der Kampf“, ein Eintrag je Überschrift. Kästen haben eine eigene Schrift für Überschrift und Text. */
const KASTEN = '4', KASTENPUNKT = '32', FETT = '22';
const kampfregeln = [];
let thema, regel;
let imKasten = false;
for (const z of zeilen([97, 108])) {
	if (GROSS.has(z.font) || z.font === NEBENTITEL || z.font === NAME || z.font === KASTEN) {
		if (GROSS.has(z.font)) thema = z.text;
		imKasten = z.font === KASTEN;
		// Zweizeilige Überschrift
		if (regel && !regel.zeilen.length && regel.font === z.font) regel.name = verbinde(regel.name, z.text);
		else kampfregeln.push((regel = { name: z.text, font: z.font, gruppe: thema, zeilen: [] }));
		continue;
	}
	const schritt = /^\d\. /.test(z.text) && (z.font === FETT || (imKasten && z.font === '20'));
	if (schritt) {
		for (const t of z.teile) if (t.font === z.font) t.font = KOPF;
		z.font = KOPF;
	} else if (imKasten) z.font = z.font === KASTENPUNKT ? PUNKT : 'text';
	regel.zeilen.push(z);
}
/** Satzfehler im PDF, jeder kommt genau einmal vor */
const SATZFEHLER = [
	['ausfü hren', 'ausführen'],
	['auf andere Weise bewegungsfähig wird', 'auf andere Weise bewegungsunfähig wird'],
	['zu verletzten Ein derartiger', 'zu verletzen. Ein derartiger'],
	['Dies Reaktion kann', 'Diese Reaktion kann']
];
const berichtige = (text, fehler) =>
	fehler.reduce((t, [falsch, richtig]) => {
		if (t.split(falsch).length !== 2) throw new Error(`„${falsch}“ steht nicht genau einmal im Text`);
		return t.replace(falsch, richtig);
	}, text);
const alsText = berichtige(
	JSON.stringify(kampfregeln.filter((k) => k.zeilen.length).map(({ name, gruppe, zeilen }) => ({ name, gruppe, text: bloecke(name, zeilen) }))),
	SATZFEHLER
);
const regeln = JSON.parse(alsText);

// --- Klassen ---
/** `ab`: Stufe, auf der die Unterklasse beginnt. `merkmale`: Lage der Spalte in der Stufentabelle. `werte`: die übrigen Spalten in ihrer Reihenfolge, `plaetze`: Zauberplätze ab Grad 1. */
const KLASSENKAPITEL = [
	{ name: 'Barbar', seiten: [8, 10], unterklasse: 'Pfad des Berserkers', ab: 3, merkmale: [110, 220], werte: ['Kampfrausch-Anzahl', 'Kampfrausch-Schaden'], plaetze: 0 },
	{ name: 'Barde', seiten: [11, 14], unterklasse: 'Schule des Wissens', ab: 3, merkmale: [100, 380], werte: ['Bekannte Zaubertricks', 'Bekannte Zauber'], plaetze: 9 },
	{ name: 'Druide', seiten: [15, 19], unterklasse: 'Zirkel des Landes', ab: 2, merkmale: [105, 410], werte: ['Bekannte Zaubertricks'], plaetze: 9 },
	{ name: 'Hexenmeister', seiten: [20, 26], unterklasse: 'Der Unhold', ab: 1, merkmale: [100, 310], werte: ['Bekannte Zaubertricks', 'Bekannte Zauber', 'Zauberplätze', 'Grad der Plätze', 'Bekannte Anrufungen'], plaetze: 0 },
	{ name: 'Kämpfer', seiten: [27, 29], unterklasse: 'Champion', ab: 3, merkmale: [125, 999], werte: [], plaetze: 0 },
	{ name: 'Kleriker', seiten: [30, 33], unterklasse: 'Domäne des Lebens', ab: 1, merkmale: [100, 440], werte: ['Bekannte Zaubertricks'], plaetze: 9 },
	{ name: 'Magier', seiten: [34, 37], unterklasse: 'Schule der Hervorrufungsmagie', ab: 2, merkmale: [120, 360], werte: ['Bekannte Zaubertricks'], plaetze: 9 },
	{ name: 'Mönch', seiten: [38, 41], unterklasse: 'Weg der Offenen Hand', ab: 3, merkmale: [470, 999], werte: ['Kampfkünste', 'Ki-Punkte', 'Ungerüstete Bewegung'], plaetze: 0 },
	{ name: 'Paladin', seiten: [42, 46], unterklasse: 'Schwur der Hingabe', ab: 3, merkmale: [130, 520], werte: [], plaetze: 5 },
	{ name: 'Schurke', seiten: [47, 49], unterklasse: 'Dieb', ab: 3, merkmale: [215, 999], werte: ['Hinterhältiger Angriff'], plaetze: 0 },
	{ name: 'Waldläufer', seiten: [50, 53], unterklasse: 'Jäger', ab: 3, merkmale: [110, 460], werte: ['Bekannte Zauber'], plaetze: 5 },
	{ name: 'Zauberer', seiten: [54, 57], unterklasse: 'Drakonische Blutlinie', ab: 1, merkmale: [165, 380], werte: ['Zaubereipunkte', 'Bekannte Zaubertricks', 'Bekannte Zauber'], plaetze: 9 }
];
/** Kleine Tabellen mit sauberen Spalten: Kopf und linker Rand jeder Spalte */
const zirkel = { kopf: ['Druidenstufe', 'Zauber des Zirkels'], x: [0, 90] };
const SPALTEN = {
	Tiergestalt: { kopf: ['Stufe', 'Max. HG', 'Einschränkungen', 'Beispiel'], x: [0, 50, 100, 260] },
	...Object.fromEntries(['Arktis', 'Gebirge', 'Grasland', 'Küste', 'Sumpf', 'Wald', 'Wüste'].map((n) => [n, zirkel])),
	'Erweiterte Zauberliste des Unholds': { kopf: ['Zaubergrad', 'Zauber'], x: [0, 70] },
	'Untote zerstören': { kopf: ['Klerikerstufe', 'Untote zerstören mit HG …'], x: [0, 80] },
	'Domänenzauber des Lebens': { kopf: ['Klerikerstufe', 'Zauber'], x: [0, 75] },
	'Schwurzauber der Hingabe': { kopf: ['Paladinstufe', 'Zauber'], x: [0, 85] },
	'Zauberplätze erschaffen': { kopf: ['Zauberplatzstufe', 'Zaubereipunktkosten'], x: [0, 70] },
	'Drakonische Abstammung': { kopf: ['Drache', 'Schadensart'], x: [0, 60] }
};
const IN_TABELLE = new Set([...TABELLE, GRUPPE]);

function stufentabelle(k) {
	const zellen = zeilen([k.seiten[0], k.seiten[0]], (t) => TABELLE.has(t.font));
	const teile = zellen.flatMap((z) => z.teile.map((t) => ({ ...t, top: z.top, rand: z.rand })));
	// Schmale Tabellen laufen in der rechten Spalte weiter, breite gehen über die ganze Seite
	const schmal = teile.some((t) => t.rand === 493 && /^\d+\. ?$/.test(t.text) && t.left < 530 && t.top < 400);
	const reihen = [];
	for (const t of schmal ? teile : teile.sort((a, b) => a.top - b.top || a.left - b.left)) {
		if (t.font === '20' || !t.text.trim()) continue;
		const x = t.left - (schmal ? t.rand : 86);
		if (x < 30 && /^\d+\. $/.test(t.text)) reihen.push({ stufe: parseInt(t.text), merkmale: '', rest: '' });
		const reihe = reihen.at(-1);
		if (x < 30) continue;
		if (x >= k.merkmale[0] && x < k.merkmale[1]) reihe.merkmale = verbinde(reihe.merkmale, t.text.trim());
		else reihe.rest += ` ${t.text}`;
	}
	return reihen.map(({ stufe, merkmale, rest }, i) => {
		const [bonus, ...werte] = rest.replace('Unbe-', 'Unbegrenzt').replace(' grenzt', '').replace(/(\+[\d,]+) (Meter|m)\b/, '$1_m').trim().split(/\s+/);
		if (stufe !== i + 1 || bonus !== `+${Math.floor((stufe - 1) / 4) + 2}` || werte.length !== k.werte.length + k.plaetze)
			throw new Error(`${k.name}, Stufe ${stufe}: ${rest}`);
		const plaetze = werte.slice(k.werte.length).filter((n) => n !== '−').map(Number);
		return {
			merkmale: merkmale === '−' ? [] : merkmale.split(/, (?![^(]*\))/),
			...(k.werte.length && { werte: Object.fromEntries(k.werte.map((n, j) => [n, werte[j].replace('_', ' ')])) }),
			...(plaetze.length && { plaetze })
		};
	});
}

/** Fließtext der Klasse in Lesereihenfolge, ohne die Stufentabelle */
function klassentext(k) {
	const [erste, letzte] = k.seiten;
	const titel = zeilen([erste, erste]).find((z) => z.font === TITEL && z.text === k.name);
	const ohne = (t) => !TABELLE.has(t.font) && !(t.font === TITEL && t.text.trim() === k.name);
	const breit = zeilen([erste, erste], (t) => TABELLE.has(t.font)).some((z) => z.rand === 493 && z.top > titel.top + 20);
	const start = breit
		? [...zeilen([erste, erste], (t) => ohne(t) && t.top < titel.top), ...zeilen([erste, erste], (t) => ohne(t) && t.top >= titel.top)]
		: zeilen([erste, erste], ohne);
	return [...start, ...zeilen([erste + 1, letzte])];
}

/** Wie `bloecke`, dazu Zwischenüberschriften und die Tabellen aus `SPALTEN` */
function klassenbloecke(name, zs) {
	const aus = [];
	let text = [];
	const fertig = () => {
		if (text.length) aus.push(...bloecke('', text));
		text = [];
	};
	for (let i = 0; i < zs.length; i++) {
		const z = zs[i];
		if (z.font !== TITEL) {
			text.push(z);
			continue;
		}
		fertig();
		const spalten = SPALTEN[z.text];
		if (!spalten) throw new Error(`${name}: Tabelle „${z.text}“ fehlt in SPALTEN`);
		const reihen = [];
		for (; IN_TABELLE.has(zs[i + 1]?.font); i++) {
			if (zs[i + 1].font === '20') continue;
			const reihe = spalten.x.map(() => '');
			for (const t of zs[i + 1].teile) {
				const von = spalten.x.findLastIndex((x) => t.left - z.rand >= x);
				if (t.text.trim()) t.text.trim().split(/\s{2,}/).forEach((stueck, j) => (reihe[von + j] = verbinde(reihe[von + j], stueck)));
			}
			// Ohne erste Spalte geht die Zeile darüber weiter
			if (reihe[0]) reihen.push(reihe);
			else reihe.forEach((stueck, j) => stueck && (reihen.at(-1)[j] = verbinde(reihen.at(-1)[j], stueck)));
		}
		aus.push({ titel: z.text, text: '' }, { tabelle: [spalten.kopf, ...reihen] });
	}
	fertig();
	// Satzfehler im PDF: Punkt statt Komma zwischen zwei Zaubern
	return JSON.parse(JSON.stringify(aus).replace('Hast. Tageslicht', 'Hast, Tageslicht'));
}

function kapitel(k) {
	const eintraege = [];
	let abschnitt, eintrag, imKasten;
	for (const z of klassentext(k)) {
		if (z.font === '12') continue;
		if (GROSS.has(z.font)) {
			abschnitt = z.text;
			// Die Einleitung der Anrufungen gehört zu ihrer Liste, sonst gäbe es den Namen doppelt
			const gruppe = z.text === 'Schauerliche Anrufungen' ? z.text : undefined;
			eintraege.push((eintrag = { name: z.text, font: z.font, gruppe, zeilen: [] }));
			continue;
		}
		const inUnterklasse = abschnitt === k.unterklasse;
		if (z.font === NEBENTITEL) {
			const gruppe = z.text === k.unterklasse ? k.unterklasse : undefined;
			if (gruppe || abschnitt === k.unterklasse) abschnitt = gruppe;
			eintraege.push((eintrag = { name: z.text, font: z.font, gruppe, zeilen: [] }));
			imKasten = false;
		} else if (z.font === KASTEN) {
			eintraege.push((eintrag = { name: z.text, font: z.font, zeilen: [] }));
			imKasten = true;
		} else if (z.font === NAME && !eintrag.zeilen.length && eintrag.font === NAME) {
			// Zweizeilige Überschrift
			eintrag.name = verbinde(eintrag.name, z.text);
		} else if (z.font === NAME && (inUnterklasse || abschnitt === 'Klassenmerkmale' && eintrag.font !== NEBENTITEL || abschnitt === 'Schauerliche Anrufungen')) {
			const gruppe = abschnitt === 'Klassenmerkmale' ? 'Grundlagen' : abschnitt;
			eintraege.push((eintrag = { name: z.text, font: z.font, gruppe, zeilen: [] }));
			imKasten = false;
		} else {
			if (z.font === NAME) z.font = ZWISCHEN;
			else if (imKasten) z.font = z.font === KASTENPUNKT ? PUNKT : z.font === PAKET ? KOPF : 'text';
			if (z.font === PAKET || (z.font === FETT && /^[^:]+:/.test(z.text))) {
				for (const t of z.teile) if (t.font === z.font) t.font = KOPF;
				z.font = KOPF;
			}
			if (imKasten && z.font === KOPF) for (const t of z.teile) if (t.font === PAKET) t.font = KOPF;
			eintrag.zeilen.push(z);
		}
	}
	const stufen = stufentabelle(k);
	/** Stufe, auf der es das Merkmal zum ersten Mal gibt. Merkmale der Unterklasse nennen sie im Text, sonst zählt deren Beginn. */
	const stufeVon = ({ name, gruppe }, text) => {
		if (gruppe === k.unterklasse) {
			// Die Zauber des Zirkels nennen die 9. Stufe nur als Beispiel
			const genannt = name === 'Zauber des Zirkels' ? '3' : JSON.stringify(text).match(/(\d+)\. Stufe/)?.[1];
			return name === gruppe ? k.ab : Number(genannt ?? k.ab);
		}
		const i = gruppe ? -1 : stufen.findIndex((s) => s.merkmale.some((m) => m.replace(/ \(.*/, '') === name));
		return i < 0 ? undefined : i + 1;
	};
	return {
		name: k.name,
		unterklasse: k.unterklasse,
		stufen,
		merkmale: eintraege
			.filter((e) => e.zeilen.length && e.name !== 'Klassenmerkmale')
			.map((e) => {
				const text = klassenbloecke(e.name, e.zeilen);
				const stufe = stufeVon(e, text);
				return { name: e.name, ...(e.gruppe && { gruppe: e.gruppe }), ...(stufe && { stufe }), text };
			})
			// „Kampfarchetypen“ ist erst ein Merkmal und später die Überschrift der Unterklassen, beides kommt zusammen
			.filter((m, i, alle) => {
				const erstes = alle.findIndex((n) => n.name === m.name && n.gruppe === m.gruppe);
				if (erstes < i) alle[erstes].text.push(...m.text);
				return erstes === i;
			})
	};
}
const kapitelListe = KLASSENKAPITEL.map(kapitel);

// --- Magische Gegenstände ---
const MAGISCH = [228, 280];
/** Tabellen je Gegenstand in ihrer Reihenfolge. Mit `doppelt` stehen zwei Tabellenhälften nebeneinander. */
const MAGIETABELLEN = {
	'Apparat der Krabbe': [{ kopf: ['Hebel', 'Oben', 'Unten'], x: [0, 40, 190] }],
	Bohnenbeutel: [{ kopf: ['W100', 'Effekt'], x: [0, 45] }],
	Drachenschuppenpanzer: [{ kopf: ['Drache', 'Resistenz'], x: [0, 45, 110, 190], doppelt: true }],
	'Eiserne Flasche': [{ kopf: ['W100', 'Inhalt'], x: [0, 45] }],
	'Elementarer Edelstein': [{ kopf: ['Edelstein', 'Beschworener Elementar'], x: [0, 125] }],
	Federfigur: [{ kopf: ['W100', 'Federfigur'], x: [0, 45, 110, 165], doppelt: true }],
	'Fliegender Teppich': [{ kopf: ['W100', 'Größe', 'Traglast', 'Flugbewegungsrate'], x: [0, 45, 140, 235] }],
	'Gürtel der Riesenstärke': [{ kopf: ['Typ', 'Stärke', 'Seltenheit'], x: [0, 100, 150] }],
	'Halskette der Gebetsperlen': [{ kopf: ['W20', 'Perlenart', 'Zauber'], x: [0, 45, 145] }],
	'Handbuch der Golems': [{ kopf: ['W20', 'Golem', 'Zeit', 'Kosten'], x: [0, 45, 130, 195] }],
	Heiltrank: [{ kopf: ['Trank der …', 'Seltenheit', 'Wiederhergestellte TP'], x: [0, 115, 210] }],
	'Horn von Walhalla': [{ kopf: ['W100', 'Hornart', 'Beschworene Berserker', 'Voraussetzung'], x: [0, 50, 120, 205] }],
	'Ifriti-Flasche': [{ kopf: ['W100', 'Effekt'], x: [0, 45] }],
	'Karten der Illusionen': [{ kopf: ['Spielkarte', 'Illusion'], x: [0, 85] }],
	'Kerze der Anrufung': [{ kopf: ['W20', 'Gesinnung'], x: [0, 45] }],
	'Ring der Sternschnuppen': [{ kopf: ['Kugeln', 'Blitzschaden'], x: [0, 55] }],
	'Ring des Widerstands': [{ kopf: ['W10', 'Schadensart', 'Edelstein'], x: [0, 35, 115] }],
	'Robe der nützlichen Dinge': [{ kopf: ['W100', 'Flicken'], x: [0, 45] }],
	'Rüstung des Widerstands': [{ kopf: ['W10', 'Schadensart'], x: [0, 35, 140, 170], doppelt: true }],
	Schicksalskarten: [{ kopf: ['Spielkarte', 'Karte'], x: [0, 95] }],
	'Sphäre des Nichts': [{ kopf: ['W100', 'Ergebnis'], x: [0, 45] }],
	'Stab der Macht': [{ kopf: ['Entfernung vom Ursprung', 'Schaden'], x: [0, 145] }],
	'Stab des Magus': [{ kopf: ['Entfernung vom Ursprung', 'Schaden'], x: [0, 145] }],
	'Trank der Riesenstärke': [{ kopf: ['Riesenart', 'Stärke', 'Seltenheit'], x: [0, 100, 150] }],
	'Trank des Widerstands': [{ kopf: ['W10', 'Schadensart'], x: [0, 35, 140, 170], doppelt: true }],
	Trickbeutel: Array(3).fill({ kopf: ['W8', 'Kreatur'], x: [0, 30] }),
	'Würfel der Kraft': [
		{ kopf: ['Seite', 'Ladungen', 'Effekt'], x: [0, 55, 100] },
		{ kopf: ['Zauber oder Gegenstand', 'Verlorene Ladungen'], x: [0, 145] }
	],
	Zauberschriftrolle: [{ kopf: ['Zauber', 'Seltenheit', 'Rettungswurf-SG', 'Angriffsbonus'], x: [0, 70, 195, 285] }],
	'Zauberstab des Wunders': [{ kopf: ['W100', 'Effekt'], x: [0, 45] }]
};
/** Spielwerte von Kreaturen: Name, Art und Werte haben eigene Schriften */
const KREATUR = '38', KREATURART = '36', WERT = '26', WERTKOPF = '29', AKTIONEN = '40';

function tabelleLesen(name, spalten, zs) {
	const reihen = [], danach = [];
	for (const z of zs) {
		if (z.font === '20') continue;
		if (z.text.startsWith('*')) {
			danach.push(z.text);
			continue;
		}
		const reihe = spalten.x.map(() => '');
		for (const t of z.teile) {
			if (!t.text.trim()) continue;
			const von = spalten.x.findLastIndex((x) => t.left - z.rand >= x);
			t.text.trim().split(/\s{2,}/).forEach((stueck, j) => {
				// Reicht der Text nicht bis zur nächsten Spalte, ist der Abstand nur Zufall
				const ziel = Math.min(von + j, spalten.x.length - 1);
				reihe[ziel] = verbinde(reihe[ziel], stueck);
			});
		}
		// Eine neue Reihe hat die erste Spalte und noch eine weitere, sonst geht die Reihe darüber weiter
		if (reihe[0] && reihe.slice(1).some(Boolean)) reihen.push(reihe);
		else if (reihen.length) reihe.forEach((stueck, j) => stueck && (reihen.at(-1)[j] = verbinde(reihen.at(-1)[j], stueck)));
		else throw new Error(`${name}: Tabelle beginnt mit „${z.text}“`);
	}
	const halb = spalten.x.length / 2;
	const fertig = spalten.doppelt ? [...reihen.map((r) => r.slice(0, halb)), ...reihen.map((r) => r.slice(halb)).filter((r) => r[0])] : reihen;
	return [{ tabelle: [spalten.kopf, ...fertig] }, ...danach];
}

function magischerText(name, zs) {
	const aus = [];
	const tabellen = [...(MAGIETABELLEN[name] ?? [])];
	let text = [];
	const fertig = () => {
		if (text.length) aus.push(...bloecke('', text));
		text = [];
	};
	for (let i = 0; i < zs.length; i++) {
		const z = zs[i];
		if (z.font === WERT && z.text.startsWith('STR')) {
			fertig();
			// „21 (+5)“ und „−“ sind im PDF durch große Lücken getrennt
			const werte = [];
			for (i++; zs[i] && !/^[A-ZÄÖÜ]/.test(zs[i].text); i++) werte.push(...zs[i].text.matchAll(/\d+ \([+−]\d+\)|\d+/g));
			i--;
			if (werte.length !== 6) throw new Error(`${name}: ${werte.length} Attribute`);
			aus.push({ tabelle: [['STR', 'GES', 'KON', 'INT', 'WEI', 'CHA'], werte.map(([w]) => w)] });
			continue;
		}
		if (IN_TABELLE.has(z.font) && !(z.font === GRUPPE && !text.length && !aus.length)) {
			fertig();
			const von = i;
			while (IN_TABELLE.has(zs[i + 1]?.font)) i++;
			const spalten = tabellen.shift();
			if (!spalten) throw new Error(`${name}: Tabelle fehlt in MAGIETABELLEN`);
			aus.push(...tabelleLesen(name, spalten, zs.slice(von, i + 1)));
			continue;
		}
		if (z.font === KREATUR || z.font === AKTIONEN) z.font = ZWISCHEN;
		else if (z.font === KREATURART) z.font = 'text';
		else if (z.font === WERT || z.font === WERTKOPF || (z.font === FETT && /^[^:]+:/.test(z.text))) {
			for (const t of z.teile) if (t.font === z.font) t.font = KOPF;
			z.font = KOPF;
		}
		text.push(z);
	}
	fertig();
	if (tabellen.length) throw new Error(`${name}: ${tabellen.length} Tabellen nicht gefunden`);
	return aus;
}

const magisch = [];
for (const z of zeilen(MAGISCH)) {
	if (GROSS.has(z.font)) {
		if (magisch.length) break;
		continue;
	}
	const letzter = magisch.at(-1);
	if (z.font === NAME) {
		if (letzter && !letzter.zeilen.length) letzter.name = verbinde(letzter.name, z.text);
		else magisch.push({ name: z.text, zeilen: [] });
	} else letzter?.zeilen.push(z);
}
const MAGIEFEHLER = [
	['Außerdem du bei Geschicklichkeitswürfen', 'Außerdem bist du bei Geschicklichkeitswürfen'],
	['zur Tarnung and die', 'zur Tarnung an die'],
	['senkrechen Oberfläche', 'senkrechten Oberfläche'],
	['in der Aura seit bei', 'in der Aura seid bei'],
	['diese dieses Stirnband', 'dieses Stirnband'],
	['warme Kleidung trägst, kann du', 'warme Kleidung trägst, kannst du'],
	['in Kontakt kommst, der', 'in Kontakt kommt, der'],
	['der einem Bonus von +3', 'der einen Bonus von +3'],
	['sechs verschiede Knöpfe', 'sechs verschiedene Knöpfe'],
	['Der Robe lässt', 'Die Robe lässt'],
	['diesen Ring trägst, kannst als Aktion', 'diesen Ring trägst, kannst du als Aktion'],
	['zwei weitere Karte ziehen', 'zwei weitere Karten ziehen']
];
const STUFEN = ['gewöhnlich', 'ungewöhnlich', 'selten', 'sehr selten', 'legendär'];
const SELTEN = /ungewöhnlich|gewöhnlich|sehr selten|selten|legendär|variiert/gi;

/**
 * Was ein Gegenstand an den Werten im Bogen ändert, von Hand aus dem Text darunter übertragen. Im Format charakter-v1.
 * Nur, was gilt, solange man ihn trägt oder hält. Bedingungen und alles ohne eigenes Feld stehen in `notiz`.
 */
const ALLE_FERTIGKEITEN = ['Akrobatik', 'Arkane Kunde', 'Athletik', 'Auftreten', 'Einschüchtern', 'Ermittlungen', 'Fingerfertigkeit', 'Geschichte', 'Heilkunde', 'Heimlichkeit', 'Motiv erkennen', 'Mit Tieren umgehen', 'Naturkunde', 'Religion', 'Täuschen', 'Überlebenskunst', 'Überzeugen', 'Wahrnehmung'];
const WIRKUNG = {
	'Anhänger der Gesundheit': { wirkung: { attribute: { KON: 19 } } },
	'Armschienen der Verteidigung': { wirkung: { rk: 2 }, notiz: 'Der Bonus gilt nur ohne Rüstung und Schild.' },
	'Augen des Adlers': { wirkung: { vorteil: ['Wahrnehmung'] }, notiz: 'Der Vorteil gilt nur beim Sehen.' },
	'Augen des präzisen Sehens': { wirkung: { vorteil: ['Ermittlungen'] }, notiz: 'Der Vorteil gilt nur beim Untersuchen aus nächster Nähe.' },
	Dämonenrüstung: { wirkung: { rk: 1 } },
	Drachenschuppenpanzer: { wirkung: { rk: 1 } },
	Elfenrüstung: { wirkung: { rk: 1 } },
	Elfenumhang: { wirkung: { vorteil: ['Heimlichkeit'] }, notiz: 'Wirkt nur mit aufgesetzter Kapuze.' },
	Glücksklinge: { wirkung: { rettungswuerfe: 1 } },
	'Handschuhe des Schwimmens und Kletterns': { notiz: '+5 auf Athletik beim Klettern und Schwimmen.' },
	'Ionenstein (Meisterschaft)': { notiz: 'Übungsbonus +1.' },
	'Ionenstein (Schutz)': { wirkung: { rk: 1 } },
	'Ionenstein (Agilität)': { notiz: 'GES +2, höchstens 20.' },
	'Ionenstein (Erkenntnis)': { notiz: 'WEI +2, höchstens 20.' },
	'Ionenstein (Führungskraft)': { notiz: 'CHA +2, höchstens 20.' },
	'Ionenstein (Standhaftigkeit)': { notiz: 'KON +2, höchstens 20.' },
	'Ionenstein (Stärke)': { notiz: 'STR +2, höchstens 20.' },
	'Ionenstein (Verstand)': { notiz: 'INT +2, höchstens 20.' },
	'Panzerhandschuhe der Ogerkraft': { wirkung: { attribute: { STR: 19 } } },
	'Pfeilfangender Schild': { notiz: 'RK +2 gegen Fernkampfangriffe.' },
	'Ring des Schutzes': { wirkung: { rk: 1, rettungswuerfe: 1 } },
	'Robe der Augen': { wirkung: { vorteil: ['Wahrnehmung'] }, notiz: 'Der Vorteil gilt nur beim Sehen.' },
	'Robe der Sterne': { wirkung: { rettungswuerfe: 1 } },
	'Robe des Erzmagiers': { wirkung: { zauberSg: 2, zauberangriff: 2 }, notiz: 'Ohne Rüstung ist die RK 15 + GES-Modifikator.' },
	'Stab der Macht': { wirkung: { rk: 2, rettungswuerfe: 2, zauberangriff: 2 } },
	'Stab der Waldlande': { wirkung: { zauberangriff: 2 } },
	'Stab des Magus': { wirkung: { zauberangriff: 2 } },
	// Initiative ist ein Geschicklichkeitswurf, also auch ein Attributswurf
	'Stein des Glücks (Glücksstein)': {
		wirkung: { rettungswuerfe: 1, initiative: 1, fertigkeiten: Object.fromEntries(ALLE_FERTIGKEITEN.map((f) => [f, 1])) }
	},
	'Stiefel der Elfen': { wirkung: { vorteil: ['Heimlichkeit'] }, notiz: 'Der Vorteil gilt nur, wenn es auf Geräusche ankommt.' },
	'Stirnband der Intelligenz': { wirkung: { attribute: { INT: 19 } } },
	'Talisman des absolut Bösen': { notiz: 'Zauberangriff +2 für böse Kleriker und Paladine.' },
	'Talisman des reinen Guten': { notiz: 'Zauberangriff +2 für gute Kleriker und Paladine.' },
	'Umhang der Fledermaus': { wirkung: { vorteil: ['Heimlichkeit'] } },
	'Umhang des Schutzes': { wirkung: { rk: 1, rettungswuerfe: 1 } },
	'Verzaubertes beschlagenes Leder': { wirkung: { rk: 1 } },
	'Zepter der Wachsamkeit': { wirkung: { vorteil: ['Wahrnehmung'] }, notiz: 'Auch Vorteil auf Initiative.' },
	Zwergengürtel: { notiz: 'KON +2, höchstens 20. Vorteil auf Überzeugen bei Zwergen.' },
	'Zwergische Ritterrüstung': { wirkung: { rk: 2 } }
};
/** Ausführungen, die sich nicht aus Kopfzeile oder Text ergeben: Name und Seltenheit, meist aus der Tabelle */
const riesen = (was, wirkt) => ([typ, staerke, seltenheit]) =>
	typ.replace(/riese$/, '').split('-/').map((art) => ({
		name: `${was} der ${art}riesenstärke`,
		seltenheit: seltenheit.toLowerCase(),
		...(wirkt ? { wirkung: { attribute: { STR: Number(staerke) } } } : { notiz: `Eine Stunde lang STR ${staerke}.` })
	}));
const AUSFUEHRUNGEN = {
	'Gürtel der Riesenstärke': riesen('Gürtel', true),
	'Trank der Riesenstärke': riesen('Trank'),
	Heiltrank: ([name, seltenheit, tp]) => [{ name: `Trank der ${name}`, seltenheit: seltenheit.toLowerCase(), notiz: `Stellt ${tp} TP wieder her.` }],
	Zauberschriftrolle: ([grad, seltenheit, sg, angriff]) => [
		{ name: `Zauberschriftrolle (${grad.replace('Grades', 'Grad')})`, seltenheit: seltenheit.toLowerCase(), notiz: `Rettungswurf-SG ${sg}, Angriff ${angriff}.` }
	]
};
const FESTE = {
	'Horn von Walhalla': [['Silber', 'selten'], ['Messing', 'selten'], ['Bronze', 'sehr selten'], ['Eisen', 'legendär']].map(([m, seltenheit]) => ({ name: `Horn von Walhalla (${m})`, seltenheit })),
	Kristallkugel: [
		{ name: 'Kristallkugel', seltenheit: 'sehr selten' },
		...['des Gedankenlesens', 'der Telepathie', 'des Wahren Blicks'].map((n) => ({ name: `Kristallkugel ${n}`, seltenheit: 'legendär' }))
	]
};
/** Womit „+1, +2 oder +3“ wirkt. Boni auf Angriff und Schaden stehen bei den Angriffen im Bogen. */
const BONUS = { Rüstung: 'rk', Schild: 'rk', 'Zauberstab des Kriegsmagiers': 'zauberangriff' };

function ausfuehrungen(name, kopf, text) {
	if (name.includes('+1')) {
		const grund = name.split(',')[0];
		return [...kopf.matchAll(/(ungewöhnlich|sehr selten|selten|legendär) \(\+(\d)\)/g)].map(([, seltenheit, n]) => ({
			name: `${grund} +${n}`,
			seltenheit,
			...(BONUS[grund] ? { wirkung: { [BONUS[grund]]: Number(n) } } : { notiz: `+${n} auf Angriff und Schaden.` })
		}));
	}
	if (AUSFUEHRUNGEN[name]) return text.find((b) => b.tabelle).tabelle.slice(1).flatMap(AUSFUEHRUNGEN[name]);
	if (FESTE[name]) return FESTE[name];
	if (!kopf.includes('variiert')) return [];
	return text.flatMap((b) => {
		const m = b.titel?.match(/^(.+) \((ungewöhnlich|sehr selten|selten|legendär)\):$/);
		return m ? [{ name: `${name} (${m[1]})`, seltenheit: m[2] }] : [];
	});
}

const mitWirkung = new Set();
const wirkungZu = (name) => (WIRKUNG[name] ? (mitWirkung.add(name), WIRKUNG[name]) : {});
let magie = magisch.map(({ name, zeilen }, i) => {
	// Kursiv unter dem Namen: „Rüstung (Schild), sehr selten (erfordert Einstimmung)“
	let kopf = '';
	let n = 0;
	const fertig = () => kopf.search(SELTEN) >= 0 && !/(,| oder)$/.test(kopf) && kopf.split('(').length === kopf.split(')').length;
	while (zeilen[n]?.teile.every((t) => t.font === '21' || !t.text.trim()) && (!fertig() || zeilen[n].text.startsWith('('))) kopf = verbinde(kopf, zeilen[n++].text);
	const [, kategorie, rest] = kopf.match(/^([^(,]+(?: \([^)]*\))?), (.*)$/) ?? [];
	if (!rest) throw new Error(`${name}: „${kopf}“`);
	const einstimmung = rest.match(/\(erfordert (.*)\)$/)?.[1];
	const text = magischerText(name, zeilen.slice(n));
	const arten = ausfuehrungen(name, kopf, text).map((a) => ({ ...a, ...wirkungZu(a.name) }));
	const selten = new Set(arten.length ? arten.map((a) => a.seltenheit) : rest.toLowerCase().match(SELTEN));
	const seltenheit = STUFEN.filter((s) => selten.delete(s));
	if (!seltenheit.length || selten.size) throw new Error(`${name}: Seltenheit in „${kopf}“`);
	// Zwei Gegenstände heißen im SRD gleich, der zweite heißt auf Englisch „Periapt of Health“
	const doppelt = magisch.findIndex((m) => m.name === name) < i;
	return {
		name: doppelt ? `${name} (gegen Krankheiten)` : name,
		kategorie,
		seltenheit,
		...(einstimmung ? { einstimmung } : {}),
		...(doppelt ? {} : wirkungZu(name)),
		...(arten.length ? { ausfuehrungen: arten } : {}),
		text
	};
});
if (mitWirkung.size !== Object.keys(WIRKUNG).length) throw new Error(`Ohne Gegenstand: ${Object.keys(WIRKUNG).filter((n) => !mitWirkung.has(n))}`);
magie = JSON.parse(berichtige(JSON.stringify(magie).replaceAll('Vergrößern/ Verk', 'Vergrößern/Verk'), MAGIEFEHLER));

for (const [datei, liste] of Object.entries({ zauber, zustaende, ausruestung, eigenschaften, kampfregeln: regeln, klassen: kapitelListe, magie })) {
	writeFileSync(new URL(`${datei}.json`, ZIEL), `[\n${liste.map((e) => JSON.stringify(e).replace(/(SG-\d+-) (?=[A-Z])/g, '$1')).join(',\n')}\n]\n`);
	console.log(`${datei}: ${liste.length}`);
}
if (process.env.TRENNUNGEN) console.log([...getrennt].join('  '));
