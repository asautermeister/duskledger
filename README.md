# Duskledger

Selbst gehosteter Charakterbogen für D&D 5e (Regeln von 2014): Trefferpunkte, Zauberplätze und Notizen am
Spieltisch führen, auf Handy und iPad, auch offline.

> **Im Aufbau.** Bisher gibt es nur das Grundgerüst mit einer Startseite, noch keine Funktionen.

## Geplant für Version 1
- Charakterbogen mit TP, Zauberplätzen, Ressourcen, Rasten und Konzentration. Gewürfelt wird selbst, die App
  sagt nur, was
- Import und Export als JSON
- Notizen, einzeln für die Spielleitung freigebbar
- Runden: GMs laden ihre Spieler per Link ein und sehen deren Bögen lesend
- Betrieb ohne Verbindung mit späterem Abgleich
- Ein Docker-Container mit SQLite

## Unterlagen
- [Installation, Aktualisieren und Backup](docs/installation.md)
- [Konzept](KONZEPT.md)
- [Format `charakter-v1`](docs/charakter-format.md) mit [JSON-Schema](schema/charakter-v1.schema.json) und
  [Beispiel](beispiele/mira.json)
- [Regeln und Kontrollwerte](docs/regeln.md)
- [Hinweise für Claude Code](CLAUDE.md)

## Entwickeln
Braucht Node 24 oder neuer.

```bash
npm install
npm run dev
```

Prüfen: `npm run schutz`, `npm run check`, `npm test`, `npm run build`.

## Lizenz
[Apache 2.0](LICENSE). Inoffizielles Fanprojekt, nicht mit Wizards of the Coast verbunden. Das Repo enthält keine
Texte aus Regelbüchern. Die Schriften Cinzel und Fira Sans stehen unter der SIL Open Font License 1.1.
