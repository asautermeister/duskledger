#!/bin/sh
# Bricht ab, wenn private Dateien im Repo oder irgendwo in seiner Historie liegen
# (auch hinzugefügt und wieder gelöscht: im öffentlichen Repo bliebe das lesbar).
# START.md, .env und compose.override.yaml gelten in jedem Ordner.
set -eu
cd "$(git rev-parse --show-toplevel)"

if [ "$(git rev-parse --is-shallow-repository)" = true ]; then
	echo "Schutz: Historie unvollständig, bitte ganz holen (fetch-depth: 0)." >&2
	exit 1
fi

dateien=$( { git ls-files; git log -m --format= --name-only HEAD; } | sort -u)
treffer=$(printf '%s\n' "$dateien" |
	grep -iE '^"?(privat|entwurf)/|(^"?|/)(START\.md|\.env(\.[^/]*)?|compose\.override\.yaml)"?$' |
	grep -vE '(^|/)\.env\.example$' || true)

if [ -n "$treffer" ]; then
	echo "Schutz: Diese Dateien dürfen nicht ins Repo:" >&2
	printf '%s\n' "$treffer" >&2
	exit 1
fi
echo "Schutz: keine privaten Dateien im Repo."
