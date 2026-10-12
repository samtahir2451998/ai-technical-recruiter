#!/bin/sh
# Scenario harness (trusted, read-only in the image). Writes "PASS name" / "FAIL name" lines; exit 0 only if all pass.
set -u
out=/work/.results/results.txt
: > "$out"
if PGUSER=candidate PGPASSWORD=candidate psql -X -q -v ON_ERROR_STOP=1 -f /work/answer.sql; then
  echo "PASS answer_runs" >> "$out"
else
  echo "FAIL answer_runs" >> "$out"
fi
check() {
  r=$(psql -X -qtA -c "$2" 2>/dev/null)
  if [ "$r" = "t" ]; then echo "PASS $1" >> "$out"; else echo "FAIL $1" >> "$out"; fi
}
check answer_is_a_view "SELECT EXISTS (SELECT 1 FROM pg_views WHERE schemaname = 'public' AND viewname = 'answer')"
check total_is_55 "SELECT (SELECT total FROM public.answer) = 55"
if grep -q '^FAIL' "$out"; then exit 1; fi
exit 0
