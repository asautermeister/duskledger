#!/usr/bin/env bash
# Hält Duskledger auf dem Server aktuell, gedacht für die root-Crontab (siehe docs/installation.md).
# Holt neue Commits (für Änderungen an compose.yaml) und neue Images. Container starten nur neu, wenn sich etwas
# geändert hat. Ins Log kommt nur, was passiert ist, und Fehler.
set -euo pipefail
cd "$(dirname "$0")/.."
# cron hat einen sehr kurzen PATH, Docker als Snap (Ubuntu) liegt in /snap/bin
export PATH="$PATH:/usr/local/bin:/snap/bin"

# Nicht zweimal gleichzeitig laufen, falls ein Pull länger dauert als der Abstand
exec 9>/tmp/duskledger-update.lock
flock -n 9 || exit 0

# git läuft als Besitzer des Klons, sonst gehörten neue Dateien root
besitzer=$(stat -c %U .)
git_als_besitzer() {
	if [ "$(id -u)" = 0 ] && [ "$besitzer" != root ]; then
		sudo -u "$besitzer" -H git "$@"
	else
		git "$@"
	fi
}

# Gibt die Ausgabe eines Befehls nur bei einem Fehler aus
leise() {
	local ausgabe
	if ! ausgabe=$("$@" 2>&1); then
		echo "$(date -Is) Fehler bei: $*" >&2
		echo "$ausgabe" >&2
		return 1
	fi
}

# Container mit ihrem Image, daran sieht man hinterher, ob etwas neu gestartet wurde
laufende() {
	docker compose ps -q | xargs -r docker inspect -f '{{.Name}} {{.Image}}' | sort
}

vorher=$(laufende)
leise git_als_besitzer pull --ff-only
leise docker compose pull
leise docker compose up -d --remove-orphans
nachher=$(laufende)

if [ "$vorher" != "$nachher" ]; then
	docker image prune -f >/dev/null
	echo "$(date -Is) aktualisiert (Repo $(git_als_besitzer rev-parse --short HEAD)):"
	echo "$nachher" | sed 's/^/  /'
fi
