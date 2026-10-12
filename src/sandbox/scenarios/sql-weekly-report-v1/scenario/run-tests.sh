#!/bin/sh
# Scenario harness (trusted, read-only in the image). Runs in the harness container; the candidate's SQL runs in the database
# container as the low-privilege role 'candidate'. Writes "PASS name" / "FAIL name" lines; exit 0 only if all pass.
set -u
out=/work/.results/results.txt
: > "$out"

check() {
  r=$(psql -X -qtA -c "$2" 2>/dev/null)
  if [ "$r" = "t" ]; then echo "PASS $1" >> "$out"; else echo "FAIL $1" >> "$out"; fi
}

if PGUSER=candidate PGPASSWORD=candidate psql -X -q -v ON_ERROR_STOP=1 -f /work/answer.sql; then
  echo "PASS answer_runs" >> "$out"
else
  echo "FAIL answer_runs" >> "$out"
fi

psql -X -q -c "ANALYZE public.orders" > /dev/null 2>&1
check answer_is_a_view "SELECT grading.is_view()"
check report_is_correct "SELECT grading.report_correct()"
check orders_data_unchanged "SELECT grading.data_unchanged()"
check report_avoids_full_table_scan "SELECT grading.avoids_full_scan()"

if grep -q '^FAIL' "$out"; then exit 1; fi
exit 0
