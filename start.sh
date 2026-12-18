#!/usr/bin/env bash
# Démarre PharmaConnect.
# Backend : le MÊME que ShopX (mon-backend sur 127.0.0.1:8001, Reverb 8080),
#           démarré ici seulement s'il ne tourne pas déjà. La base « pharmaconnect »
#           est choisie par l'en-tête X-App envoyé par ce site.
# Site    : http://127.0.0.1:3001
# Ctrl+C arrête ce que ce script a démarré. Journaux : .logs/ à côté de ce script.
#
#   ./start.sh          mode développement : chaque modification s'affiche tout de suite, pages plus lentes
#   ./start.sh rapide   site compilé une fois (1 à 3 min au démarrage), pages bien plus rapides ;
#                       à relancer après une modification du code du site

set -u
MODE="${1:-dev}"
# Chemins relatifs à ce script : mon-backend est rangé à côté de pharma-connect.
FRONT="$(cd "$(dirname "$0")" && pwd)"
BACK="$(dirname "$FRONT")/mon-backend"
LOGS="$FRONT/.logs"
mkdir -p "$LOGS"

up() { curl -s -o /dev/null --max-time 2 "$1"; }

pids=()
stop() {
  echo
  echo "Arrêt…"
  kill "${pids[@]}" 2>/dev/null
  wait 2>/dev/null
  exit 0
}
trap stop INT TERM

cd "$BACK" || exit 1
php artisan config:clear >/dev/null

if up http://127.0.0.1:8001/up; then
  echo "Backend déjà démarré sur 8001 (ShopX) : on le réutilise. Pour le redémarrer (réglages .env) : pkill -f 'artisan serve' puis relancez ce script."
else
  php artisan serve --host=127.0.0.1 --port=8001 >"$LOGS/backend.log" 2>&1 & pids+=($!)
fi

if (exec 3<>/dev/tcp/127.0.0.1/8080) 2>/dev/null; then
  echo "Reverb déjà démarré sur 8080 : on le réutilise (redémarrez-le une fois pour charger l'app PharmaConnect)."
else
  php artisan reverb:start >"$LOGS/reverb.log" 2>&1 & pids+=($!)
fi

# Ancien site PharmaConnect encore lancé (port 3000 ou 3001) : on l'arrête.
pkill -f "$FRONT/node_modules/.bin/next (dev|start)" 2>/dev/null
sleep 1
cd "$FRONT" || exit 1
if [ "$MODE" = "rapide" ]; then
  echo "Compilation du site (1 à 3 minutes)…"
  if ! npm run build >"$LOGS/build.log" 2>&1; then
    echo "  ✗ La compilation a échoué — voir $LOGS/build.log :"
    tail -n 15 "$LOGS/build.log" | sed 's/^/      /'
    stop
  fi
  npm run start >"$LOGS/front.log" 2>&1 & pids+=($!)
else
  npm run dev >"$LOGS/front.log" 2>&1 & pids+=($!)
fi

check() {
  local name=$1 url=$2 log=$3
  for _ in $(seq 1 40); do
    if up "$url"; then echo "  ✓ $name"; return; fi
    sleep 0.5
  done
  echo "  ✗ $name ne répond pas — voir $log :"
  tail -n 8 "$log" 2>/dev/null | sed 's/^/      /'
}

echo "Démarrage…"
check "Backend (base pharmaconnect)  http://127.0.0.1:8001" "http://127.0.0.1:8001/up" "$LOGS/backend.log"
check "Site PharmaConnect            http://127.0.0.1:3001" "http://127.0.0.1:3001" "$LOGS/front.log"
echo
echo "Ouvrez http://127.0.0.1:3001  —  Ctrl+C pour arrêter."
wait
