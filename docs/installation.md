# Installation und Betrieb

[← Zurück zur Übersicht](../README.md)

Ein Container mit SQLite, davor ein vorhandener Webserver mit HTTPS (hier Caddy). Ohne HTTPS funktioniert der
Betrieb ohne Verbindung nicht. Die Domain muss schon auf den Server zeigen.

## Einrichten

```bash
git clone https://github.com/asautermeister/duskledger.git
cd duskledger
cp .env.example .env && chmod 600 .env
sudo ss -tlnp | grep ':3001 '     # keine Ausgabe: Port ist frei
nano .env                         # ORIGIN und bei Bedarf HOST_PORT
docker compose pull
docker compose up -d
curl -sIL http://127.0.0.1:3001/login | grep HTTP     # zuletzt 200
```

Den Block aus [`deploy/Caddyfile.example`](../deploy/Caddyfile.example) ins Caddyfile übernehmen, Domain und Port
anpassen und Caddy neu laden.

Danach die Adresse im Browser öffnen. Der Code für die Einrichtung steht im Log und wechselt bei jedem Neustart:

```bash
docker compose logs app | grep Einrichtung
```

Das erste Konto ist der Server-Admin.

## Aktualisieren

```bash
git pull && docker compose pull && docker compose up -d
```

Automatisch alle 15 Minuten geht es über die Crontab von root, denn Docker braucht root. Im geklonten Ordner einmal
ausführen:

```bash
(sudo crontab -l 2>/dev/null; echo "*/15 * * * * $PWD/deploy/update-on-server.sh >> /var/log/duskledger-update.log 2>&1") | sudo crontab -
```

Das Log `/var/log/duskledger-update.log` nennt nur Updates und Fehler. Abschalten: die Zeile mit `sudo crontab -e`
löschen.

Jeder Merge auf `main` ergibt ein neues Image. Zurück auf einen älteren Stand: `DUSKLEDGER_IMAGE` in `.env`. Hat die
neuere Version die Datenbank schon umgestellt, startet die ältere nicht mehr. Dann hilft nur ein Backup von vorher.

## Backup

Der Container `backup` legt jede Nacht um 03:45 eine geprüfte Kopie der Datenbank nach `backups/` und behält sie
30 Tage. Sofort sichern:

```bash
docker compose exec backup /backup.sh now
```

Dafür muss die App laufen. Die Kopien liegen auf demselben Rechner. Den Ordner deshalb zusätzlich woanders hin spiegeln.

## Wiederherstellen

```bash
docker compose stop app
gunzip -c backups/duskledger-DATUM.db.gz > /tmp/duskledger.db
docker compose run --rm --no-deps -T --user node --entrypoint sh app -c \
  'cat > /data/neu.db && rm -f /data/duskledger.db-wal /data/duskledger.db-shm && mv /data/neu.db /data/duskledger.db' \
  < /tmp/duskledger.db
rm /tmp/duskledger.db
docker compose start app
```

## Anmelden mit Pocket ID

Optional, zusätzlich zum Passwort. Geht auch mit anderen Anbietern, die OpenID Connect sprechen.

1. In Pocket ID einen OIDC-Client anlegen, mit der Callback-URL `https://duskledger.example.org/login/oidc/callback`
   (deine Adresse aus `ORIGIN`). PKCE darf eingeschaltet sein. Ist der Client auf Gruppen beschränkt, müssen deine Spieler in einer davon sein.
2. `OIDC_ISSUER` (Adresse von Pocket ID, ohne `/` am Ende), `OIDC_CLIENT_ID` und `OIDC_CLIENT_SECRET` in `.env`
   eintragen, dann `docker compose up -d`.
3. Mit dem Passwort anmelden und unter *Profil* → *Pocket ID* verknüpfen.

Neue Konten entstehen so nicht, dafür braucht es weiter eine Einladung. Der Container muss Pocket ID unter der Adresse
aus `OIDC_ISSUER` erreichen. Klappt etwas nicht, steht der Grund in `docker compose logs app`.

Wechselt die Adresse von Pocket ID, gelten die Verknüpfungen nicht mehr. Dann mit dem Passwort anmelden und neu
verknüpfen.

## Buchseiten fotografieren

Optional. Die App liest Zauber, Merkmale und Gegenstände von einem Foto, über die Claude API von Anthropic. Ohne Schlüssel fehlt der
Knopf, alles andere bleibt gleich.

1. Unter <https://platform.claude.com> ein Konto anlegen, Guthaben kaufen und einen API-Schlüssel erstellen. Ein Claude-Abo
   reicht dafür nicht. Dort am besten auch ein Ausgabenlimit setzen, denn alle Konten der App nutzen diesen Schlüssel.
2. `ANTHROPIC_API_KEY` in `.env` eintragen, dann `docker compose up -d`.
3. Im Bogen unter *Zauber* oder *Mehr* auf *Aus Buchseite hinzufügen* tippen.

Voreingestellt ist `claude-haiku-5-5`, geschätzt unter einem Cent je Seite. Liest es zu ungenau, trägt man bei `FOTO_MODELL` ein
stärkeres Modell ein, zum Beispiel `claude-opus-5-6` (geschätzt 5 bis 10 Cent). [Aktuelle Preise](https://platform.claude.com/docs/en/about-claude/pricing).

Je Konto gehen 30 Fotos in 15 Minuten. Klappt etwas nicht, steht der Grund in `docker compose logs app`.

## Admin-Passwort vergessen

`ADMIN_RESET=1` in `.env` setzen, `docker compose up -d`, den Link aus `docker compose logs app` öffnen, die Zeile
wieder entfernen und noch einmal `docker compose up -d`.
