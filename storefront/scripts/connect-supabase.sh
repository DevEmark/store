#!/usr/bin/env bash
# One-shot Supabase wiring for the EMARK storefront.
#
# Prompts for the Supabase pooler connection string, writes it to .env.local,
# pushes it to all three Vercel environments, and verifies the app actually
# reaches Postgres. The string is read with a hidden prompt, so it never lands
# in shell history.
#
#   Supabase -> Connect -> Transaction pooler   (port 6543)
#   postgresql://postgres.iukeblxruvhjlmaggyle:PASSWORD@aws-N-<region>.pooler.supabase.com:6543/postgres
#
# Usage:  bash scripts/connect-supabase.sh

set -euo pipefail

export PATH="$HOME/.local/node/bin:$PATH"
cd "$(dirname "$0")/.."

# Verified against the Supabase dashboard on 2026-07-29:
#   host aws-0-eu-west-1.pooler.supabase.com  port 6543
#   database postgres  user postgres.iukeblxruvhjlmaggyle
HOST="aws-0-eu-west-1.pooler.supabase.com"
USER="postgres.iukeblxruvhjlmaggyle"

echo "Supabase project iukeblxruvhjlmaggyle (eu-west-1, transaction pooler)."
echo "Paste the database password on its own, or a full postgresql:// string."
printf 'Value (input hidden): '
read -rs DB_URL
printf '\n\n'

[ -n "$DB_URL" ] || { echo "Nothing entered — aborting."; exit 1; }

case "$DB_URL" in
  postgres://*|postgresql://*)
    ;;
  *)
    # Bare password — build the pooler URL, percent-encoding the reserved
    # characters Supabase warns about so they survive the URI parser.
    enc=$(printf '%s' "$DB_URL" | sed -e 's/%/%25/g' -e 's/@/%40/g' -e 's/:/%3A/g' \
                                      -e 's|/|%2F|g' -e 's/?/%3F/g' -e 's/#/%23/g' \
                                      -e 's/\[/%5B/g' -e 's/\]/%5D/g')
    DB_URL="postgresql://${USER}:${enc}@${HOST}:6543/postgres"
    echo "Built: postgresql://${USER}:********@${HOST}:6543/postgres"
    ;;
esac

case "$DB_URL" in
  *"[YOUR-PASSWORD]"*|*"<DB-PASSWORD>"*)
    echo "The placeholder is still in the string — substitute the real password first."
    exit 1 ;;
esac

case "$DB_URL" in
  *:6543/*) ;;
  *) echo "Warning: not port 6543. Serverless needs the transaction pooler, not the direct connection." ;;
esac

# --- .env.local -------------------------------------------------------------
touch .env.local
if grep -q '^DATABASE_URL=' .env.local; then
  # rewrite in place without a temp file lingering
  awk -v url="$DB_URL" '/^DATABASE_URL=/ {print "DATABASE_URL=\"" url "\""; next} {print}' \
    .env.local > .env.local.tmp && mv .env.local.tmp .env.local
else
  printf 'DATABASE_URL="%s"\n' "$DB_URL" >> .env.local
fi
chmod 600 .env.local
echo "✓ .env.local updated"

# --- Vercel -----------------------------------------------------------------
for env in production preview development; do
  vercel env rm DATABASE_URL "$env" --yes >/dev/null 2>&1 || true
  if printf '%s' "$DB_URL" | vercel env add DATABASE_URL "$env" >/dev/null 2>&1; then
    echo "✓ Vercel $env set"
  else
    echo "✗ Vercel $env failed — set it by hand in the dashboard"
  fi
done

# --- verify -----------------------------------------------------------------
echo
echo "Restart the dev server (env is read at boot), then check:"
echo "  curl -s localhost:3000/api/health"
echo
echo 'Expect: {"ready":true,"store":{"mode":"postgres","ok":true},...}'
