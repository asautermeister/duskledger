# Duskledger

**Dein Charakterbogen für D&D 5e, auf deinem eigenen Server.** Trefferpunkte, Zauberplätze und Notizen am Spieltisch
führen, auf Handy und iPad. Fällt das WLAN aus, geht es einfach weiter. Gewürfelt wird selbst: Die App sagt nur, was.

![Der Bogen auf dem iPad, rechts daneben die Notizen](docs/bilder/ipad.webp)

> **English:** Self-hosted D&D 5e (2014 rules) character sheet for phone and iPad. Track hit points, spell slots,
> resources and notes at the table, even offline. Import and export characters as JSON. It never rolls dice for you.
> SvelteKit + SQLite, runs with Docker. Interface and documentation are in German.

## Am Spieltisch

| Kampf | Zauber | Werte | Notizen |
|:---:|:---:|:---:|:---:|
| <img src="docs/bilder/kampf.webp" alt="Trefferpunkte, Ressourcen und Trefferwürfel" width="200"> | <img src="docs/bilder/zauber.webp" alt="Zauber nach Grad mit Knopf zum Wirken" width="200"> | <img src="docs/bilder/werte.webp" alt="Attribute, Rettungswürfe und Fertigkeiten" width="200"> | <img src="docs/bilder/notizen.webp" alt="Leeres Notizblatt und ältere Notizen" width="200"> |

<sub>Alle Bilder zeigen einen erfundenen Charakter.</sub>

## Was sie kann

- **Kämpfen:** Schaden und Heilung eintippen, Ressourcen und Trefferwürfel abhaken, Zustände und Todesrettung,
  kurze und lange Rast. Jeder Schritt lässt sich zurücknehmen.
- **Zaubern:** „Wirken“ zieht den Platz ab und merkt sich die Konzentration, auch mit höherem Platz oder Paktplatz.
- **Werte ablesen:** Übungsbonus, Rettungswürfe, Fertigkeiten und Zauber-SG rechnet die App aus.
- **Regeln lesen:** Zauber, Zustände, Kampfregeln, Klassen, Waffen, Rüstungen und Ausrüstung aus dem freien SRD 5.1 auf Deutsch,
  durchsuchbar und direkt aus dem Bogen.
- **Aus dem Buch übernehmen (wahlfrei):** Seite fotografieren, Zauber, Merkmale und Gegenstände prüfen, fertig. Braucht einen eigenen
  [API-Schlüssel für Claude](docs/installation.md#buchseiten-fotografieren), ohne ihn fehlt nur diese Funktion.
- **Aufsteigen:** Die App zeigt, was auf der nächsten Stufe dazukommt: TP, Trefferwürfel, Zauberplätze und Merkmale aus dem SRD.
- **Mitschreiben:** Notizen speichern von selbst. Auf dem iPad stehen sie quer neben dem Bogen, mit großen Feldern
  für den Stift. Wer lieber mit der Hand schreibt oder eine Karte skizziert, nimmt eine Stiftseite.
- **Runden:** GMs laden ihre Spieler per Link ein, sehen TP, Konzentration und Zustände aller Charaktere und lesen in
  den Bögen mit. Ändern kann sie nur der Spieler.
- **Offline spielen:** Änderungen bleiben auf dem Gerät und werden abgeglichen, sobald der Server wieder da ist.
- **Mitnehmen:** lässt sich auf Handy und iPad als App auf den Home-Bildschirm legen.
- **Anmelden:** mit Name und Passwort, auf Wunsch auch mit [Pocket ID](docs/installation.md#anmelden-mit-pocket-id).

## Charakter aus dem Chat

Du musst den Bogen nicht abtippen. Lass dir im Claude-Chat einen Charakter erstellen, mit der
[Vorlage](docs/charakter-format.md#vorlage-für-den-chat) und dem [JSON-Schema](schema/charakter-v1.schema.json) im
Anhang. Die Antwort fügst du unter *Import* ein.

Nach einem Stufenaufstieg aktualisiert der Import den vorhandenen Charakter, die Notizen bleiben dabei erhalten.
Zum Ausprobieren gibt es [Mira](beispiele/mira.json) und [Borin](beispiele/borin.json). Jeder Charakter lässt sich
als Datei sichern.

## Ausprobieren

Ein Befehl genügt, Docker vorausgesetzt:

```bash
docker run --rm -it --init -p 127.0.0.1:3000:3000 -e ORIGIN=http://localhost:3000 ghcr.io/asautermeister/duskledger:main
```

<http://localhost:3000> öffnen und den Code aus dem Terminal eingeben. `Strg+C` beendet die App und **löscht alles
wieder**.

## Einrichten

Du brauchst einen Rechner mit Docker und einen Webserver mit HTTPS davor, zum Beispiel Caddy. Ohne HTTPS
funktioniert die App nicht offline.

**1. Dateien holen**

```bash
git clone https://github.com/asautermeister/duskledger.git
cd duskledger
cp .env.example .env && chmod 600 .env
```

**2. `.env` ausfüllen**

- `ORIGIN=https://duskledger.example.org`, die Adresse wie im Browser
- `HOST_PORT=3001`, falls der Port schon belegt ist, einen anderen

**3. Starten und den Code für die Einrichtung ablesen**

```bash
docker compose up -d
```

```bash
docker compose logs app
```

Dann den Block aus [`Caddyfile.example`](deploy/Caddyfile.example) in dein Caddyfile übernehmen und die Adresse im
Browser öffnen. Das erste Konto ist der Server-Admin. Er lädt GMs per Link ein.

Ausführlich, mit Updates, Backup und Wiederherstellen: [Installation und Betrieb](docs/installation.md).

## Datenschutz

Charaktere, Notizen und Konten liegen nur auf deinem Server und auf den Geräten, mit denen du dich anmeldest.
Abmelden löscht sie vom Gerät. Die App lädt keine Schriften, Skripte oder Tracker von außen.

Andere Konten sehen deine Charaktere nicht, auch der Admin nicht. Stellst du einen in eine Runde, liest deren GM mit.
Notizen und Geschichte bekommt der GM nur, wenn du sie freigibst. Mitspieler sehen Name, Volk und Klasse. Wer Zugriff auf
den Server selbst hat, könnte alles in der Datenbank und im Backup lesen.

Hat der Betreiber das Lesen von Buchseiten eingerichtet, geht jedes dafür gewählte Foto an Anthropic. Der Charakter selbst
geht nicht mit, und Duskledger speichert das Foto nicht.

## Dokumentation

| | |
|---|---|
| [Installation und Betrieb](docs/installation.md) | Einrichten, Updates, Backup, Pocket ID, Admin-Passwort vergessen |
| [Format `charakter-v1`](docs/charakter-format.md) | Aufbau der JSON-Datei, Vorlage für den Chat |
| [Regeln und Kontrollwerte](docs/regeln.md) | was die App berechnet, Quellen und Lizenzen |
| [Konzept](KONZEPT.md) | Entscheidungen, Datenmodell, Abgleich, Etappen |
| [Hinweise für Claude Code](CLAUDE.md) | Vorgaben und Arbeitsweise |

## Entwickeln

Braucht Node 24 oder neuer.

```bash
npm install
npm run dev
```

Vor einem Pull Request: `npm run schutz`, `npm run check`, `npm test` und `npm run build`.

## Lizenz

[Apache License 2.0](LICENSE). Inoffizielles Fanprojekt, nicht mit Wizards of the Coast verbunden. Das Repo enthält
keine Texte aus gekauften Regelbüchern. Dieses Werk
enthält Material aus dem Systemreferenzdokument 5.1 („SRD 5.1”) von Wizards of the Coast LLC, das unter
https://dnd.wizards.com/de/resources/systems-reference-document verfügbar ist. Das SRD 5.1 ist lizenziert gemäß der Lizenz
Creative Commons Namensnennung 4.0 International, die unter https://creativecommons.org/licenses/by/4.0/legalcode.de
verfügbar ist. Die Texte liegen in `src/lib/srd/`, ausgewählt und neu gegliedert. Die Schriften Cinzel und Fira Sans stehen unter der SIL Open Font License 1.1.
