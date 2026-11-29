#!/usr/bin/env bash
# Isolated GitHub-runner PostgreSQL only. No provider calls, no hosted credentials.
set -euo pipefail
if [ "${GITHUB_ACTIONS:-}" != "true" ] || [ "${LOCAL_DB_URL:-}" != "postgresql://postgres:postgres@127.0.0.1:54322/postgres" ]; then
  echo 'Refusing to run outside the isolated GitHub local database.' >&2
  exit 1
fi
COURSE=e3200000-0000-4000-8000-000000009001
BATCH=e3200000-0000-4000-8000-000000009002
ENROLLMENT=e3200000-0000-4000-8000-000000009003
OUTBOX=e3200000-0000-4000-8000-000000009004
WORK="$(mktemp -d)"
PID1=""; PID2=""
cleanup() {
  exec 3>&- 2>/dev/null || true
  [ -n "$PID1" ] && kill "$PID1" 2>/dev/null || true
  [ -n "$PID2" ] && kill "$PID2" 2>/dev/null || true
  psql "$LOCAL_DB_URL" -v ON_ERROR_STOP=0 >/dev/null 2>&1 <<EOSQL
    UPDATE public.email_dispatch_control SET lease_token=NULL,lease_expires_at=NULL
      WHERE lease_token IN (SELECT id FROM public.email_dispatch_attempts WHERE outbox_id='$OUTBOX'::uuid);
    DELETE FROM public.email_dispatch_attempts WHERE outbox_id='$OUTBOX'::uuid;
    DELETE FROM public.email_outbox WHERE id='$OUTBOX'::uuid;
    DELETE FROM public.enrollments WHERE id='$ENROLLMENT'::uuid;
    DELETE FROM public.batches WHERE id='$BATCH'::uuid;
    DELETE FROM public.courses WHERE id='$COURSE'::uuid;
EOSQL
  rm -rf "$WORK"
}
trap cleanup EXIT
psql "$LOCAL_DB_URL" -v ON_ERROR_STOP=1 <<EOSQL
  INSERT INTO public.courses(id,slug,title,subtitle,category,summary,description,venue,status,published_at,provenance,is_dev_fixture,fixture_label)
  VALUES('$COURSE','email-concurrency','Email concurrency','Isolated concurrency fixture','Training','Concurrency fixture summary','Isolated email claim concurrency test','Dhaka','published',now(),'{"class":"B","verified":false,"source":"CI email concurrency fixture"}',true,'Email concurrency fixture');
  INSERT INTO public.batches(id,course_id,slug,batch_number,name,start_date,end_date,schedule_description,capacity,fee_poisha,venue,status,provenance,is_dev_fixture,fixture_label)
  VALUES('$BATCH','$COURSE','email-concurrency-batch',1,'Email concurrency',current_date+10,current_date+11,'Weekend sessions',10,0,'Dhaka','upcoming','{"class":"B","verified":false,"source":"CI email concurrency fixture"}',true,'Email concurrency fixture');
  INSERT INTO public.enrollments(id,public_ref,course_id,batch_id,full_name,email,phone,payment_method,payment_status,base_fee_poisha,payable_poisha,status,confirmed_at,is_dev_fixture,fixture_label)
  VALUES('$ENROLLMENT','LNA-W3C0-0001','$COURSE','$BATCH','Concurrency Fixture','concurrency@example.invalid','01799003901','free','not_required',0,0,'confirmed',now(),true,'Email concurrency fixture');
  INSERT INTO public.email_outbox(id,enrollment_id,template,recipient_email,idempotency_key,payload)
  VALUES('$OUTBOX','$ENROLLMENT','enrollment_confirmed_free','concurrency@example.invalid','ci:email-concurrency','{"payable_poisha":"0"}');
EOSQL
mkfifo "$WORK/first.fifo"
touch "$WORK/first.out" "$WORK/second.out"
psql "${LOCAL_DB_URL}?application_name=lna_email_first" -v ON_ERROR_STOP=1 -Atq < "$WORK/first.fifo" > "$WORK/first.out" &
PID1=$!
exec 3> "$WORK/first.fifo"
cat >&3 <<EOSQL
BEGIN;
SET LOCAL ROLE service_role;
SELECT public.claim_operational_email('$OUTBOX',false,0,0,0,0,1000)->>'status';
\echo FIRST_READY
EOSQL
READY=0
for _ in $(seq 1 50); do
  if grep -qx FIRST_READY "$WORK/first.out"; then READY=1; break; fi
  sleep 0.1
done
if [ "$READY" -ne 1 ]; then echo 'First claim did not reach the overlap point.' >&2; exit 1; fi
psql "${LOCAL_DB_URL}?application_name=lna_email_second" -v ON_ERROR_STOP=1 -Atq > "$WORK/second.out" <<EOSQL &
BEGIN;
SET LOCAL ROLE service_role;
SELECT public.claim_operational_email('$OUTBOX',false,0,0,0,0,1000)->>'status';
COMMIT;
EOSQL
PID2=$!
OVERLAP=0
for _ in $(seq 1 15); do
  WAITERS="$(psql "$LOCAL_DB_URL" -Atqc "SELECT count(*) FROM pg_stat_activity s WHERE application_name='lna_email_second' AND wait_event_type='Lock' AND EXISTS(SELECT 1 FROM pg_stat_activity f WHERE f.application_name='lna_email_first' AND f.pid=ANY(pg_blocking_pids(s.pid))); ")"
  if [ "${WAITERS:-0}" -ge 1 ]; then OVERLAP=1; break; fi
  if ! kill -0 "$PID2" 2>/dev/null; then break; fi
  sleep 0.1
done
if [ "$OVERLAP" -ne 1 ]; then echo 'No genuine concurrent lock wait was observed.' >&2; exit 1; fi
cat >&3 <<'EOSQL'
COMMIT;
\q
EOSQL
exec 3>&-
wait "$PID1" "$PID2"
PID1=""; PID2=""
grep -qx claimed "$WORK/first.out"
if ! grep -Eq '^(deferred|busy)$' "$WORK/second.out"; then
  echo 'Competing worker did not fail closed.' >&2; cat "$WORK/second.out"; exit 1
fi
ATTEMPTS="$(psql "$LOCAL_DB_URL" -Atqc "SELECT count(*) FROM public.email_dispatch_attempts WHERE outbox_id='$OUTBOX'::uuid;")"
if [ "$ATTEMPTS" -ne 1 ]; then echo "Expected one attempt, observed $ATTEMPTS" >&2; exit 1; fi
echo 'PASS: real overlapping workers created exactly one claim; no provider request was made.'
