-- Isolated pgTAP verification for versioned pricing, booking obligations, balance settlement, and RLS.
BEGIN;
SELECT plan(42);

-- RLS & privilege boundaries
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.batch_pricing_versions'::regclass), 'batch_pricing_versions has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.enrollment_financial_agreements'::regclass), 'enrollment_financial_agreements has RLS enabled');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.payment_collections'::regclass), 'payment_collections has RLS enabled');
SELECT ok(
  NOT has_table_privilege('anon', 'public.enrollment_financial_agreements', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.enrollment_financial_agreements', 'SELECT'),
  'Browser roles cannot read enrollment_financial_agreements'
);
SELECT ok(
  NOT has_table_privilege('anon', 'public.payment_collections', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.payment_collections', 'SELECT'),
  'Browser roles cannot read payment_collections'
);
SELECT ok(
  NOT has_table_privilege('service_role', 'public.payment_collections', 'UPDATE')
  AND NOT has_table_privilege('service_role', 'public.payment_collections', 'DELETE'),
  'payment_collections are append-only for service_role'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.start_balance_settlement_attempt(uuid,bigint)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.start_balance_settlement_attempt(uuid,bigint)', 'EXECUTE'),
  'Browser roles cannot execute start_balance_settlement_attempt'
);

-- Setup synthetic course, batch, and staff actor
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES ('f3400000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff-pr34@example.invalid', '', now(), '{}', '{}', now(), now());

INSERT INTO public.profiles (id, email, full_name, role, account_state)
VALUES ('f3400000-0000-4000-8000-000000000001', 'staff-pr34@example.invalid', 'Finance Admin', 'super_admin', 'active');

INSERT INTO public.courses (id, slug, title, subtitle, category, summary, description, venue, status, published_at, provenance)
VALUES ('f3400000-0000-4000-8000-000000000002', 'pr34-course', 'PR34 Course', 'Subtitle for PR34 course', 'Career', 'Summary for PR34 course', 'Detailed description for isolated PR34 financial testing', 'Dhaka', 'published', now(), '{"class":"B","verified":false,"source":"pgTAP fixture"}');

INSERT INTO public.batches (id, course_id, slug, batch_number, name, start_date, end_date, schedule_description, capacity, fee_poisha, discount_fee_poisha, status, venue, accept_applications, provenance)
VALUES ('f3400000-0000-4000-8000-000000000003', 'f3400000-0000-4000-8000-000000000002', 'pr34-batch-1', 1, 'PR34 Batch 1', current_date + 10, current_date + 40, 'Weekend sessions', 20, 1250000, 750000, 'open_for_enrollment', 'Dhaka', true, '{"class":"B","verified":false,"source":"pgTAP fixture"}');

SET LOCAL ROLE service_role;

-- 1. Reject live booking publish without balance_due_at
SELECT is(
  public.publish_batch_pricing_version(
    'f3400000-0000-4000-8000-000000000001',
    'f3400000-0000-4000-8000-000000000003',
    1250000, 750000, NULL, now() + interval '5 days',
    true, 100000, NULL, true,
    false, NULL, NULL, NULL,
    'Missing deadline check', true
  )->>'code',
  'BOOKING_DEADLINE_REQUIRED',
  'Live booking configuration requires balance_due_at'
);

-- 2. Publish valid versioned pricing with balance_due_at and installments disabled
SELECT is(
  public.publish_batch_pricing_version(
    'f3400000-0000-4000-8000-000000000001',
    'f3400000-0000-4000-8000-000000000003',
    1250000, 750000, NULL, now() + interval '5 days',
    true, 100000, now() + interval '15 days', true,
    false, NULL, NULL, NULL,
    'Early bird booking launch', true
  )->>'ok',
  'true',
  'Valid versioned pricing publishes cleanly'
);

-- 3. Disabled installment option must be rejected by server RPC
SELECT is(
  public.start_public_enrollment_v2(
    'pr34-course', 'pr34-batch-1', 'LNA-PR34-0001', 'Disabled Installment', 'inst@example.invalid', '01799003401',
    '{}', '[]', NULL, 750000, 350000, 'installment', 'hosted', true
  )->>'code',
  'INSTALLMENTS_DISABLED',
  'Disabled installment creation rejected on server'
);

-- 4. Client amount tampering must be rejected
SELECT is(
  public.start_public_enrollment_v2(
    'pr34-course', 'pr34-batch-1', 'LNA-PR34-0001', 'Tamper Test', 'tamper@example.invalid', '01799003402',
    '{}', '[]', NULL, 750000, 50000, 'booking', 'hosted', true
  )->>'code',
  'FEE_CHANGED',
  'Tampered booking amount rejected by server'
);

-- 5. Early-bird booking checkout creation (BDT 1,000 today on BDT 7,500 agreement)
SELECT is(
  public.start_public_enrollment_v2(
    'pr34-course', 'pr34-batch-1', 'LNA-PR34-0002', 'Booking Student', 'booking@example.invalid', '01799003403',
    '{}', '[]', NULL, 750000, 100000, 'booking', 'hosted', true
  )->>'ok',
  'true',
  'Booking enrollment starts with 100000 payable today'
);

UPDATE public.payment_attempts
SET payment_id = 'PAY-PR34-BOOKING', status = 'pending'
WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002');

-- 6. Confirming booking marks booking_confirmed + 650000 outstanding, NOT verified/fully paid
SELECT is(
  (SELECT public.confirm_payment(id, 'PAY-PR34-BOOKING', 'TRX-PR34-0001', 100000, 'BDT', '0000', 'Completed')->>'collection_kind'
   FROM public.payment_attempts WHERE payment_id = 'PAY-PR34-BOOKING'),
  'booking',
  'First verified payment records booking collection'
);
SELECT is((SELECT payment_status FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002'), 'booking_confirmed', 'Enrollment payment_status is booking_confirmed, not verified');
SELECT is((SELECT financial_status FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 'booking_confirmed', 'Agreement financial_status is booking_confirmed');
SELECT is((SELECT verified_paid_poisha FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 100000::bigint, 'Verified paid is 100000 poisha');
SELECT is((SELECT outstanding_poisha FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 650000::bigint, 'Outstanding balance is 650000 poisha');
SELECT is((SELECT agreed_total_fee_poisha FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 750000::bigint, 'Agreed total fee locked at 750000 poisha');

-- 7. Duplicate callback idempotency does not double-credit booking
SELECT is(
  (SELECT public.confirm_payment(id, 'PAY-PR34-BOOKING', 'TRX-PR34-0001', 100000, 'BDT', '0000', 'Completed')->>'already_validated'
   FROM public.payment_attempts WHERE payment_id = 'PAY-PR34-BOOKING'),
  'true',
  'Replayed booking callback is idempotent'
);
SELECT is((SELECT verified_paid_poisha FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 100000::bigint, 'Replay does not double credit paid total');

-- 8. Subsequent admin price hike + expired offer does NOT inflate booked student's agreed 750000 fee
SELECT is(
  public.publish_batch_pricing_version(
    'f3400000-0000-4000-8000-000000000001',
    'f3400000-0000-4000-8000-000000000003',
    1250000, NULL, NULL, NULL,
    false, NULL, NULL, true,
    false, NULL, NULL, NULL,
    'Early bird ended -> regular 12500', true
  )->>'ok',
  'true',
  'Admin updates batch pricing to regular 12500'
);
SELECT is((SELECT agreed_total_fee_poisha FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 750000::bigint, 'Existing student agreement keeps 750000 after price increase');
SELECT is((SELECT outstanding_poisha FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 650000::bigint, 'Existing student balance remains 650000');

-- 9. Remaining balance settlement succeeds without creating a second application
SELECT is(
  public.start_balance_settlement_attempt(
    (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002'),
    650000
  )->>'amount_poisha',
  '650000',
  'Balance settlement attempt quotes exact 650000 remaining balance'
);

-- Concurrent duplicate balance attempt must be blocked while unresolved attempt exists
SELECT is(
  public.start_balance_settlement_attempt(
    (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002'),
    650000
  )->>'code',
  'PAYMENT_UNRESOLVED',
  'Concurrent balance settlement blocked while pending attempt exists'
);

UPDATE public.payment_attempts
SET payment_id = 'PAY-PR34-BAL', status = 'pending'
WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')
  AND attempt_kind = 'balance_settlement';

SELECT is(
  (SELECT public.confirm_payment(id, 'PAY-PR34-BAL', 'TRX-PR34-0002', 650000, 'BDT', '0000', 'Completed')->>'collection_kind'
   FROM public.payment_attempts WHERE payment_id = 'PAY-PR34-BAL'),
  'balance_settlement',
  'Balance payment confirms cleanly'
);
SELECT is((SELECT payment_status FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002'), 'verified', 'Full settlement updates payment_status to verified');
SELECT is((SELECT financial_status FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 'fully_paid', 'Agreement reaches fully_paid');
SELECT is((SELECT outstanding_poisha FROM public.enrollment_financial_agreements WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 0::bigint, 'Outstanding balance drops to 0');
SELECT is((SELECT count(*) FROM public.payment_collections WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')), 2::bigint, 'Two separate immutable collections recorded (booking + balance)');

-- 10. Post-cutoff unpaid retry re-quote requirement check
INSERT INTO public.enrollments (id, public_ref, course_id, batch_id, full_name, email, phone, payment_method, payment_status, base_fee_poisha, discount_amount_poisha, payable_poisha, status, hold_expires_at)
VALUES ('f3400000-0000-4000-8000-000000000010', 'LNA-PR34-0003', 'f3400000-0000-4000-8000-000000000002', 'f3400000-0000-4000-8000-000000000003', 'Cutoff Retry', 'cutoff@example.invalid', '01799003404', 'bkash', 'pending_verification', 1250000, 500000, 750000, 'pending', now() + interval '20 minutes');
UPDATE public.enrollment_financial_agreements
SET pricing_tier = 'early_bird', payment_option = 'booking', initial_payable_poisha = 100000, financial_status = 'payment_failed'
WHERE enrollment_id = 'f3400000-0000-4000-8000-000000000010';

SELECT is(
  public.retry_enrollment_payment_v2('LNA-PR34-0003', NULL)->>'code',
  'QUOTE_EXPIRED',
  'Unpaid retry after offer expiry requires re-quoting regular fee'
);
SELECT is(
  public.retry_enrollment_payment_v2('LNA-PR34-0003', 1250000)->>'amount_poisha',
  '1250000',
  'Re-quoted regular retry creates attempt at 1250000 after explicit acceptance'
);

-- 11. Collection receipt snapshots capture sequential distinct numbers, kinds, and agreed balances
SELECT is(
  (SELECT count(DISTINCT receipt_number) FROM public.payment_collections WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')),
  2::bigint,
  'Each verified collection issues a distinct canonical receipt number'
);
SELECT is(
  (SELECT receipt_snapshot->>'outstanding_poisha' FROM public.payment_collections WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002') AND collection_seq = 1),
  '650000',
  'Booking receipt snapshot preserves 650000 remaining balance due'
);
SELECT is(
  (SELECT receipt_snapshot->>'outstanding_poisha' FROM public.payment_collections WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002') AND collection_seq = 2),
  '0',
  'Balance settlement receipt snapshot preserves 0 remaining balance due'
);

-- 12. Historical legacy enrollment insert automatically initializes compatible financial agreement via trigger
INSERT INTO public.enrollments (id, public_ref, course_id, batch_id, full_name, email, phone, payment_method, payment_status, base_fee_poisha, discount_amount_poisha, payable_poisha, status, confirmed_at)
VALUES ('f3400000-0000-4000-8000-000000000011', 'LNA-PR34-0004', 'f3400000-0000-4000-8000-000000000002', 'f3400000-0000-4000-8000-000000000003', 'Legacy Sync Student', 'legacy@example.invalid', '01799003405', 'bkash', 'verified', 750000, 0, 750000, 'confirmed', now());
SELECT is(
  (SELECT financial_status || ':' || outstanding_poisha::text FROM public.enrollment_financial_agreements WHERE enrollment_id = 'f3400000-0000-4000-8000-000000000011'),
  'fully_paid:0',
  'Legacy verified enrollment automatically creates fully_paid financial agreement with 0 outstanding'
);

-- 13. Red-team ON DELETE CASCADE & staff purge protection for bookings, full payments, receipts & collections
SELECT is(
  (SELECT public.admission_delete_eligibility(e) FROM public.enrollments e WHERE e.public_ref = 'LNA-PR34-0002'),
  'payment_protected',
  'Verified paid enrollment with collections/receipts is payment_protected in delete eligibility'
);

INSERT INTO auth.users (id, email)
VALUES ('f3400000-0000-4000-8000-000000000099', 'super-admin-pr34@example.invalid')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.profiles (id, email, full_name, role, account_state)
VALUES ('f3400000-0000-4000-8000-000000000099', 'super-admin-pr34@example.invalid', 'Red Team Super Admin', 'super_admin', 'active')
ON CONFLICT (id) DO NOTHING;

-- Confirmed booking (BDT 1,000 paid, BDT 6,500 due) with linked student profile
SELECT is(
  (SELECT public.start_public_enrollment_v2(
    'pr34-course', 'pr34-batch-1', 'LNA-PR34-0005', 'Booking Purge Guard', 'booking-guard@example.invalid', '01799003406',
    '{}', '[]', NULL, 1250000, 1250000, 'full', 'hosted', true
  )->>'ok'),
  'true',
  'Starts enrollment for red-team cascade purge test'
);
UPDATE public.enrollments
SET payment_status = 'booking_confirmed', verified_at = now(), confirmed_at = now(), status = 'confirmed'
WHERE public_ref = 'LNA-PR34-0005';
UPDATE public.enrollment_financial_agreements
SET verified_paid_poisha = 100000, outstanding_poisha = 1150000, financial_status = 'booking_confirmed'
WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0005');

INSERT INTO public.students (id, full_name, email, phone)
VALUES ('f3400000-0000-4000-8000-000000000077', 'Booking Guard Student', 'booking-guard@example.invalid', '01799003406');
INSERT INTO public.student_contacts (student_id, email, phone)
VALUES ('f3400000-0000-4000-8000-000000000077', 'booking-guard@example.invalid', '01799003406');
INSERT INTO public.student_enrollment_links (student_id, enrollment_id)
VALUES ('f3400000-0000-4000-8000-000000000077', (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0005'));

SELECT is(
  (SELECT public.purge_staff_admission('f3400000-0000-4000-8000-000000000099', id, updated_at, public_ref)
   FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002'),
  'PAYMENT_PROTECTED',
  'Super Admin cannot purge fully paid enrollment with collections/receipts'
);
SELECT is(
  (SELECT public.purge_staff_student('f3400000-0000-4000-8000-000000000099', id, updated_at, email)
   FROM public.students WHERE id = 'f3400000-0000-4000-8000-000000000077'),
  'PAYMENT_PROTECTED',
  'Super Admin student purge refuses to delete a linked booking_confirmed agreement'
);

-- Even if marked is_dev_fixture + archived, an agreement with verified_paid_poisha > 0 blocks purge_staff_dev_admission
INSERT INTO public.enrollments (id, public_ref, course_id, batch_id, full_name, email, phone, payment_method, payment_status, base_fee_poisha, payable_poisha, status, archived_at, is_dev_fixture, fixture_label)
VALUES ('f3400000-0000-4000-8000-000000000012', 'LNA-PR34-0006', 'f3400000-0000-4000-8000-000000000002', 'f3400000-0000-4000-8000-000000000003', 'Dev Paid Guard', 'dev-paid-guard@example.invalid', '01799003407', 'bkash', 'pending_verification', 1250000, 1250000, 'cancelled', now(), true, 'red-team fixture');
UPDATE public.enrollment_financial_agreements
SET verified_paid_poisha = 100000, outstanding_poisha = 1150000, financial_status = 'booking_confirmed'
WHERE enrollment_id = 'f3400000-0000-4000-8000-000000000012';

SELECT is(
  (SELECT public.purge_staff_dev_admission('f3400000-0000-4000-8000-000000000099', id, updated_at, public_ref)
   FROM public.enrollments WHERE public_ref = 'LNA-PR34-0006'),
  'PROTECTED',
  'Dev fixture purge cannot delete an archived record when financial agreement has paid balance'
);

SELECT ok(
  NOT has_table_privilege('service_role', 'public.enrollments', 'DELETE')
  AND NOT has_table_privilege('service_role', 'public.enrollment_financial_agreements', 'DELETE')
  AND NOT has_table_privilege('service_role', 'public.payment_collections', 'DELETE')
  AND NOT has_table_privilege('service_role', 'public.payment_receipts', 'DELETE')
  AND EXISTS (SELECT 1 FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')
  AND (SELECT count(*) FROM public.payment_collections WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')) = 2
  AND EXISTS (SELECT 1 FROM public.payment_receipts WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = 'LNA-PR34-0002')),
  'Direct DELETE remains revoked and verified paid enrollment, agreement, collections, and receipt survive intact'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
