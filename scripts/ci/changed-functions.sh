#!/usr/bin/env bash
# Elenca le Edge Function da pubblicare tra due commit. Se cambia _shared, tutte.
set -euo pipefail
before="$1"; after="$2"
changed=$(git diff --name-only "$before" "$after" -- supabase/functions)
[ -z "$changed" ] && exit 0
if echo "$changed" | grep -q '^supabase/functions/_shared/'; then
  for d in supabase/functions/*/; do n=$(basename "$d"); [ "$n" != "_shared" ] && echo "$n"; done
else
  echo "$changed" | cut -d/ -f3 | sort -u | while read -r n; do [ -d "supabase/functions/$n" ] && echo "$n"; done
fi
