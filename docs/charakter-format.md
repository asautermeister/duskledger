# Format `charakter-v1`

Verbindlich ist `schema/charakter-v1.schema.json`. Kleinstes Beispiel: `beispiele/mira.json`,
vollständiges: `beispiele/borin.json`. Echte Charaktere bleiben in `privat/`.

- **Pflicht:** `format`, `name`, `volk`, `klassen`, `attribute`, `tp`. Alles andere darf fehlen.
- `tp` darf beim Import eine Zahl sein (`31`) und wird zu `{ "max": 31 }`.
- **Nicht speichern, was sich berechnen lässt** (Modifikatoren, Übungsbonus, SG, Fertigkeitswerte).
  Ausnahmen: `rk` und `angriffe[].bonus` stehen fertig drin, weil Rüstung und Waffen Sonderfälle haben.
- Würfel deutsch und ohne Leerzeichen: `1W8+3`.
- `kostet` verweist auf den Namen einer Ressource, z. B. Volkszauber mit 1× pro langer Rast.
- `erholung`: `kurz` (kurze **oder** lange Rast), `lang`, `nie`.
- `stand` ist der Spielstand. Fehlt er, ist alles voll.
- `fuerGm` fehlt = privat.
- Unbekannte Felder beim Import verwerfen und nennen, nicht abbrechen. Eine unbekannte Fertigkeit
  zählt als unbekanntes Feld.

## Vorlage für den Chat
> Erstelle einen D&D-5e-Charakter (Regeln 2014) als einen einzigen JSON-Block im Format `charakter-v1` nach dem
> angehängten Schema. Deutsche Begriffe, Zauber- und Merkmalstexte kurz und in eigenen Worten, nichts berechnen,
> was die App selbst berechnet.
