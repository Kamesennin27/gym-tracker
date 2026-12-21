#!/usr/bin/env bash
# Télécharge PostgREST (version utilisée par Supabase) pour les tests d'intégration, avec vérification d'empreinte.
set -euo pipefail
V=12.2.12
SUM=5de4092f1719da3353c40bf96c8dec6913f2254a7cd0b61cc05f233153b557d5
D="${HOME}/.cache/gt-postgrest"
[ -x "$D/postgrest" ] && "$D/postgrest" --version | grep -q "$V" && exit 0
mkdir -p "$D"
curl -fsSL -o "$D/pgrst.tar.xz" "https://github.com/PostgREST/postgrest/releases/download/v${V}/postgrest-v${V}-linux-static-x86-64.tar.xz"
echo "${SUM}  $D/pgrst.tar.xz" | sha256sum -c -
tar -xJf "$D/pgrst.tar.xz" -C "$D"
"$D/postgrest" --version
