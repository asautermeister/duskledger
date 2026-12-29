import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export const datenOrdner = () => path.resolve(process.env.DATA_DIR || './data');

/** Nur anhängen, nie ändern: Die Nummer in der Datenbank zählt, wie viele davon schon gelaufen sind. */
const migrationen: string[] = [
	// 1: Konten und Einladungen. Zeiten sind Millisekunden wie Date.now()
	`
	CREATE TABLE persons (
		id INTEGER PRIMARY KEY AUTOINCREMENT, -- nie neu vergeben: alte Cookies dürfen auf niemand anderen zeigen
		name TEXT NOT NULL,
		name_key TEXT NOT NULL UNIQUE, -- zum Vergleichen, siehe namensSchluessel()
		rolle TEXT NOT NULL CHECK (rolle IN ('admin', 'gm', 'spieler')),
		passwort_hash TEXT,
		gesperrt INTEGER NOT NULL DEFAULT 0,
		sitzungsversion INTEGER NOT NULL DEFAULT 0,
		angelegt_am INTEGER NOT NULL
	);
	CREATE TABLE invites (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		token_hash TEXT NOT NULL UNIQUE, -- der Link selbst wird nirgends gespeichert
		art TEXT NOT NULL,
		notiz TEXT, -- für wen der Link gedacht ist
		person_id INTEGER REFERENCES persons(id), -- nur bei reset
		ersteller_id INTEGER REFERENCES persons(id), -- leer: vom Server selbst (ADMIN_RESET)
		erstellt_am INTEGER NOT NULL,
		ablauf INTEGER NOT NULL,
		benutzt_am INTEGER,
		benutzt_von INTEGER REFERENCES persons(id),
		widerrufen_am INTEGER
	);
	`,
	// 2: Charaktere. Gelöschte bleiben ohne Dokument stehen, damit andere Geräte davon erfahren
	`
	CREATE TABLE charaktere (
		id TEXT PRIMARY KEY, -- UUID aus dem Browser
		besitzer_id INTEGER NOT NULL REFERENCES persons(id),
		dokument TEXT, -- JSON im Format charakter-v1, NULL = gelöscht
		rev INTEGER NOT NULL
	);
	CREATE INDEX charaktere_besitzer ON charaktere(besitzer_id);
	`,
	// 3: Runden. Der GM steht in runden, nicht unter den Mitgliedern
	`
	CREATE TABLE runden (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		gm_id INTEGER NOT NULL REFERENCES persons(id),
		angelegt_am INTEGER NOT NULL
	);
	CREATE INDEX runden_gm ON runden(gm_id);
	CREATE TABLE runde_mitglieder (
		runde_id INTEGER NOT NULL REFERENCES runden(id) ON DELETE CASCADE,
		person_id INTEGER NOT NULL REFERENCES persons(id),
		PRIMARY KEY (runde_id, person_id)
	) WITHOUT ROWID;
	CREATE INDEX runde_mitglieder_person ON runde_mitglieder(person_id);
	ALTER TABLE charaktere ADD COLUMN runde_id INTEGER REFERENCES runden(id) ON DELETE SET NULL;
	CREATE INDEX charaktere_runde ON charaktere(runde_id);
	ALTER TABLE invites ADD COLUMN runde_id INTEGER REFERENCES runden(id) ON DELETE CASCADE; -- nur bei runde
	CREATE INDEX invites_runde ON invites(runde_id);
	`,
	// 4: Anmeldung über Pocket ID. Aussteller und Kennung zusammen, denn die Kennung gilt nur bei ihrem Aussteller
	`
	ALTER TABLE persons ADD COLUMN oidc TEXT;
	CREATE UNIQUE INDEX persons_oidc ON persons(oidc);
	`
];

function oeffne() {
	const ordner = datenOrdner();
	fs.mkdirSync(ordner, { recursive: true });
	const db = new Database(path.join(ordner, 'duskledger.db'));
	db.pragma('journal_mode = WAL');
	db.pragma('foreign_keys = ON');
	db.pragma('busy_timeout = 5000');
	const stand = db.pragma('user_version', { simple: true }) as number;
	if (stand > migrationen.length) {
		throw new Error(`Die Datenbank ist neuer (${stand}) als dieses Programm (${migrationen.length}). Bitte die neuere Version starten.`);
	}
	for (let i = stand; i < migrationen.length; i++) {
		db.transaction(() => {
			db.exec(migrationen[i]);
			db.pragma(`user_version = ${i + 1}`);
		})();
	}
	return db;
}

let instanz: Database.Database | undefined;
export const db = () => (instanz ??= oeffne());
