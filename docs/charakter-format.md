# Format `charakter-v1`

Verbindlich ist `schema/charakter-v1.schema.json`. Kleinstes Beispiel: `beispiele/mira.json`,
vollständiges: `beispiele/borin.json`. Echte Charaktere bleiben in `privat/`.

- **Pflicht:** `format`, `name`, `volk`, `klassen`, `attribute`, `tp`. Alles andere darf fehlen.
- `tp` darf beim Import eine Zahl sein (`31`) und wird zu `{ "max": 31 }`.
- **Nicht speichern, was sich berechnen lässt** (Modifikatoren, Übungsbonus, SG, Fertigkeitswerte).
  Ausnahmen: `rk` und `angriffe[].bonus` stehen fertig drin, weil Rüstung und Waffen Sonderfälle haben.
- `ausruestung[].wirkung` ist, was ein Gegenstand an den Werten ändert. Sie zählt nur mit `angelegt: true` und, falls
  `einstimmung` gesetzt ist, mit `eingestimmt: true`. `rk` und `attribute` des Charakters bleiben ohne diese Wirkung,
  sonst zählt sie doppelt. `angriffe[].bonus` und `tp` ändert sie nicht, dort steht alles fertig drin.
  Was in kein Feld passt, kommt in `notiz`. Ladungen sind eine eigene Ressource.
- Würfel deutsch und ohne Leerzeichen: `1W8+3`.
- `kostet` verweist auf den Namen einer Ressource, z. B. Volkszauber mit 1× pro langer Rast.
- `erholung`: `kurz` (kurze **oder** lange Rast), `lang`, `nie`.
- `stand` ist der Spielstand. Fehlt er, ist alles voll.
- `fuerGm` fehlt = privat.
- `notizen[].striche` ist Handschrift aus der App. Im Chat weglassen, beim Aktualisieren bleibt sie erhalten.
- Unbekannte Felder beim Import verwerfen und nennen, nicht abbrechen. Eine unbekannte Fertigkeit
  zählt als unbekanntes Feld.

## Beispiel für einen Gegenstand
```json
{
  "name": "Elfenumhang",
  "angelegt": true,
  "einstimmung": true,
  "eingestimmt": true,
  "seltenheit": "ungewöhnlich",
  "wirkung": { "vorteil": ["Heimlichkeit"] },
  "notiz": "Mit hochgezogener Kapuze bin ich schwerer zu sehen."
}
```
Weitere Wirkungen: `rk`, `rettungswuerfe`, `initiative`, `zauberSg`, `zauberangriff` (Bonus als Zahl), `fertigkeiten`
(`{ "Heimlichkeit": 5 }`) und `attribute` (`{ "STR": 19 }`, hebt an, senkt nie).

## Vorlage für den Chat
> Erstelle einen D&D-5e-Charakter (Regeln 2014) als einen einzigen JSON-Block im Format `charakter-v1` nach dem
> angehängten Schema. Deutsche Begriffe, Zauber- und Merkmalstexte kurz und in eigenen Worten, nichts berechnen,
> was die App selbst berechnet.
