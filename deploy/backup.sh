#!/bin/sh
# Nächtliches Backup: konsistente Kopie der SQLite-Datei, gepackt.
# Läuft im Container "backup" (siehe compose.yaml). Sofort sichern: backup.sh now
set -eu
KEEP_DAYS="${BACKUP_KEEP_DAYS:-30}"
AT="${BACKUP_TIME:-03:45}"

# Verkettet mit &&, weil „set -e“ in einer Funktion hinter „||“ nicht gilt. Alte Backups gehen erst nach einem
# gelungenen neuen weg.
run_backup() {
	ziel="/backups/duskledger-$(date +%Y-%m-%d_%H%M%S).db"
	sqlite3 /data/duskledger.db ".timeout 5000" ".backup '$ziel.teil'" &&
		[ "$(sqlite3 "$ziel.teil" 'PRAGMA integrity_check')" = ok ] &&
		gzip -c "$ziel.teil" > "$ziel.gz.teil" &&
		mv "$ziel.gz.teil" "$ziel.gz" &&
		rm -f "$ziel.teil"* &&
		find /backups -name 'duskledger-*.db.gz' -mtime +"$KEEP_DAYS" -delete &&
		echo "$(date -Iseconds) Backup ok: ${ziel##*/}.gz" && return 0
	rm -f "$ziel.teil"* "$ziel.gz.teil"
	echo "$(date -Iseconds) Backup FEHLGESCHLAGEN" >&2
	return 1
}

umask 077
if [ "${1:-}" = now ]; then
	run_backup
	exit
fi

echo "Backup-Dienst gestartet, täglich um $AT"
while true; do
	if [ "$(date +%H:%M)" = "$AT" ]; then
		run_backup || true
		sleep 61
	fi
	sleep 30
done
