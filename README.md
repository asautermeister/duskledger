# Duskledger

Selbst gehosteter Charakterbogen für D&D 5e (Regeln von 2014): Trefferpunkte, Zauberplätze und Notizen am
Spieltisch führen, auf Handy und iPad, auch offline.

> **In Planung.** Es gibt noch keinen lauffähigen Code. Hier liegen Konzept und Datenformat.

## Geplant für Version 1
- Charakterbogen mit TP, Zauberplätzen, Ressourcen, Rasten und Konzentration. Gewürfelt wird selbst, die App
  sagt nur, was
- Import und Export als JSON
- Notizen, einzeln für die Spielleitung freigebbar
- Runden: GMs laden ihre Spieler per Link ein und sehen deren Bögen lesend
- Betrieb ohne Verbindung mit späterem Abgleich
- Ein Docker-Container mit SQLite

## Unterlagen
- [Konzept](KONZEPT.md)
- [Format `charakter-v1`](docs/charakter-format.md) mit [JSON-Schema](schema/charakter-v1.schema.json) und
  [Beispiel](beispiele/mira.json)
- [Regeln und Kontrollwerte](docs/regeln.md)
- [Hinweise für Claude Code](CLAUDE.md)

## Lizenz
[Apache 2.0](LICENSE). Inoffizielles Fanprojekt, nicht mit Wizards of the Coast verbunden. Das Repo enthält keine
Texte aus Regelbüchern.
