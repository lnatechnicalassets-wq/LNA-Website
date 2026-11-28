-- W4 linked admission lifecycle candidate. Apply only after local DB regression gates.
-- Financial owner stays immutable; each move creates a distinct enrollment with zero new collection.
BEGIN;
ALTER TABLE public.enrollments
  ADD COLUMN moved_from_id uuid REFERENCES public.enrollments(id) ON DELETE RESTRICT,
  ADD COLUMN collection_origin_id uuid REFERENCES public.enrollments(id) ON DELETE RESTRICT,
  ADD COLUMN moved_at timestamptz,
  ADD COLUMN moved_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  ADD COLUMN move_reason text;
ALTER TABLE public.enrollments
  DROP CONSTRAINT enrollments_status_valid,
  ADD CONSTRAINT enrollments_status_valid CHECK (status IN
    ('application_in_process','pending','confirmed','review_hold','expired','cancelled','moved')),
  ADD CONSTRAINT enrollments_move_links CHECK (
    (moved_from_id IS NULL AND collection_origin_id IS NULL) OR
    (moved_from_id IS NOT NULL AND collection_origin_id IS NOT NULL AND moved_from_id<>id AND collection_origin_id<>id)),
  ADD CONSTRAINT enrollments_move_metadata CHECK (
    (status='moved' AND moved_at IS NOT NULL AND moved_by IS NOT NULL AND move_reason IS NOT NULL
      AND char_length(btrim(move_reason)) BETWEEN 1 AND 500 AND confirmed_at IS NOT NULL AND hold_expires_at IS NULL)
    OR (status<>'moved' AND moved_at IS NULL AND moved_by IS NULL AND move_reason IS NULL)),
  DROP CONSTRAINT enrollments_payment_amount_consistency,
  ADD CONSTRAINT enrollments_payment_amount_consistency CHECK (
    (collection_origin_id IS NOT NULL AND base_fee_poisha=0 AND discount_amount_poisha=0 AND payable_poisha=0)
    OR (collection_origin_id IS NULL AND ((payment_method IN ('free','full_fee_waiver') AND payable_poisha=0)
      OR (payment_method IN ('bkash','bank_transfer','cash') AND payable_poisha>0)))),
  DROP CONSTRAINT enrollments_staff_collection_shape,
  ADD CONSTRAINT enrollments_staff_collection_shape CHECK (
    (collection_origin_id IS NOT NULL AND staff_payment_details IS NULL)
    OR (collection_origin_id IS NULL AND ((staff_payment_details IS NULL AND payment_method NOT IN ('cash','full_fee_waiver')) OR
      (staff_payment_details IS NOT NULL AND jsonb_typeof(staff_payment_details)='object'
        AND (staff_payment_details->>'collected_poisha')::bigint IS NOT DISTINCT FROM payable_poisha
        AND (staff_payment_details->>'adjusted_poisha')::bigint IS NOT DISTINCT FROM base_fee_poisha
        AND (staff_payment_details->>'waiver_poisha')::bigint IS NOT DISTINCT FROM discount_amount_poisha
        AND coalesce(staff_payment_details->>'kind','') IN ('free','cash','bkash','bank_transfer','full_fee_waiver','partial_fee_waiver'))))),
  ADD CONSTRAINT enrollments_linked_collection_shape CHECK (
    collection_origin_id IS NULL OR (status IN ('confirmed','moved','cancelled') AND confirmed_at IS NOT NULL
      AND hold_expires_at IS NULL AND submitted_payment_ref IS NULL AND staff_payment_details IS NULL
      AND staff_payment_recorded_by IS NULL AND staff_payment_reviewed_by IS NULL AND NOT applicant_payment_submitted
      AND ((payment_method IN ('free','full_fee_waiver') AND payment_status='not_required')
        OR (payment_method IN ('bkash','bank_transfer','cash') AND payment_status='verified' AND verified_at IS NOT NULL))));
-- A previously verified manual payment remains verified on its moved source.
ALTER TABLE public.enrollments DROP CONSTRAINT enrollments_staff_payment_review_consistent,
  ADD CONSTRAINT enrollments_staff_payment_review_consistent CHECK (
    (NOT applicant_payment_submitted AND staff_payment_recorded_by IS NULL AND staff_payment_reviewed_by IS NULL)
    OR (
      ((NOT applicant_payment_submitted AND staff_payment_recorded_by IS NOT NULL AND payment_method IN ('bkash','bank_transfer'))
        OR (applicant_payment_submitted AND staff_payment_recorded_by IS NULL AND payment_method='bkash' AND payable_poisha>0))
      AND submitted_payment_ref IS NOT NULL AND hold_expires_at IS NULL
      AND ((staff_payment_reviewed_by IS NULL AND status='application_in_process' AND payment_status='pending_verification' AND confirmed_at IS NULL AND verified_at IS NULL)
        OR (staff_payment_reviewed_by IS NOT NULL AND status IN ('confirmed','cancelled','moved') AND payment_status='verified' AND confirmed_at IS NOT NULL AND verified_at IS NOT NULL)
        OR (staff_payment_reviewed_by IS NOT NULL AND status='cancelled' AND payment_status='rejected' AND confirmed_at IS NULL AND verified_at IS NULL))
    ));
CREATE UNIQUE INDEX idx_enrollments_move_predecessor ON public.enrollments(moved_from_id) WHERE moved_from_id IS NOT NULL;
CREATE INDEX idx_enrollments_collection_origin ON public.enrollments(collection_origin_id) WHERE collection_origin_id IS NOT NULL;
CREATE UNIQUE INDEX idx_enrollments_one_confirmed_lineage ON public.enrollments((coalesce(collection_origin_id,id))) WHERE status='confirmed';

-- Restrict direct writes as well as the staff RPC. Do not let a legacy caller
-- repurpose a moved source, introduce a new collection on a child or delete lineage.
CREATE FUNCTION public.guard_admission_lineage() RETURNS trigger LANGUAGE plpgsql
SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_previous public.enrollments%ROWTYPE; v_origin public.enrollments%ROWTYPE;
BEGIN
  IF TG_OP='DELETE' THEN
    IF OLD.status='moved' OR OLD.moved_from_id IS NOT NULL THEN
      RAISE foreign_key_violation USING MESSAGE='ADMISSION_LINEAGE_PROTECTED'; END IF;
    RETURN OLD;
  END IF;
  IF TG_OP='UPDATE' THEN
    IF NEW.moved_from_id IS DISTINCT FROM OLD.moved_from_id OR NEW.collection_origin_id IS DISTINCT FROM OLD.collection_origin_id THEN
      RAISE check_violation USING MESSAGE='ADMISSION_LINEAGE_IMMUTABLE'; END IF;
    IF OLD.status='moved' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.moved_at IS DISTINCT FROM OLD.moved_at
      OR NEW.moved_by IS DISTINCT FROM OLD.moved_by OR NEW.move_reason IS DISTINCT FROM OLD.move_reason) THEN
      RAISE check_violation USING MESSAGE='MOVED_ADMISSION_TERMINAL'; END IF;
    IF NEW.status='moved' AND OLD.status NOT IN ('confirmed','moved') THEN
      RAISE check_violation USING MESSAGE='MOVE_REQUIRES_CONFIRMED'; END IF;
    IF OLD.status='moved' OR NEW.status='moved' OR OLD.collection_origin_id IS NOT NULL THEN
      IF ROW(NEW.batch_id,NEW.course_id,NEW.public_ref,NEW.payment_method,NEW.payment_status,NEW.submitted_payment_ref,
        NEW.base_fee_poisha,NEW.discount_amount_poisha,NEW.payable_poisha,NEW.currency,NEW.staff_payment_details,
        NEW.staff_payment_recorded_by,NEW.staff_payment_reviewed_by,NEW.applicant_payment_submitted,
        NEW.confirmed_at,NEW.verified_at,NEW.is_dev_fixture,NEW.fixture_label)
        IS DISTINCT FROM ROW(OLD.batch_id,OLD.course_id,OLD.public_ref,OLD.payment_method,OLD.payment_status,OLD.submitted_payment_ref,
        OLD.base_fee_poisha,OLD.discount_amount_poisha,OLD.payable_poisha,OLD.currency,OLD.staff_payment_details,
        OLD.staff_payment_recorded_by,OLD.staff_payment_reviewed_by,OLD.applicant_payment_submitted,
        OLD.confirmed_at,OLD.verified_at,OLD.is_dev_fixture,OLD.fixture_label) THEN
        RAISE check_violation USING MESSAGE='ADMISSION_COLLECTION_IMMUTABLE'; END IF;
      IF OLD.collection_origin_id IS NOT NULL AND OLD.status='cancelled' AND NEW.status<>OLD.status THEN
        RAISE check_violation USING MESSAGE='CANCELLED_LINKED_ADMISSION_TERMINAL'; END IF;
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.status='moved' THEN RAISE check_violation USING MESSAGE='MOVE_REQUIRES_EXISTING_ADMISSION'; END IF;
  IF NEW.moved_from_id IS NULL AND NEW.collection_origin_id IS NULL THEN RETURN NEW; END IF;
  SELECT * INTO v_previous FROM public.enrollments WHERE id=NEW.moved_from_id FOR SHARE;
  IF NOT FOUND THEN RAISE foreign_key_violation USING MESSAGE='MOVE_SOURCE_MISSING'; END IF;
  SELECT * INTO v_origin FROM public.enrollments WHERE id=NEW.collection_origin_id FOR SHARE;
  IF NOT FOUND THEN RAISE foreign_key_violation USING MESSAGE='COLLECTION_ORIGIN_MISSING'; END IF;
  IF NEW.status<>'confirmed' OR v_previous.status<>'moved' OR v_previous.archived_at IS NOT NULL
    OR v_origin.status<>'moved' OR v_origin.collection_origin_id IS NOT NULL
    OR coalesce(v_previous.collection_origin_id,v_previous.id) IS DISTINCT FROM v_origin.id
    OR NEW.batch_id=v_previous.batch_id OR NEW.course_id<>v_previous.course_id OR NEW.course_id<>v_origin.course_id
    OR NEW.full_name IS DISTINCT FROM v_previous.full_name OR NEW.email IS DISTINCT FROM v_previous.email
    OR NEW.phone IS DISTINCT FROM v_previous.phone OR NEW.answers IS DISTINCT FROM v_previous.answers
    OR NEW.program_questions_snapshot IS DISTINCT FROM v_previous.program_questions_snapshot
    OR NEW.program_questions_version IS DISTINCT FROM v_previous.program_questions_version
    OR NEW.payment_method IS DISTINCT FROM v_origin.payment_method OR NEW.payment_status IS DISTINCT FROM v_origin.payment_status
    OR NEW.currency IS DISTINCT FROM v_origin.currency OR NEW.verified_at IS DISTINCT FROM v_origin.verified_at OR NEW.is_dev_fixture IS DISTINCT FROM v_origin.is_dev_fixture
    OR NEW.fixture_label IS DISTINCT FROM v_previous.fixture_label THEN
    RAISE check_violation USING MESSAGE='INVALID_ADMISSION_LINEAGE'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_admission_lineage_guard BEFORE INSERT OR UPDATE OR DELETE ON public.enrollments
  FOR EACH ROW EXECUTE FUNCTION public.guard_admission_lineage();

-- A move must commit with a child; an incomplete direct update cannot strand a student.
CREATE FUNCTION public.check_admission_move_child() RETURNS trigger LANGUAGE plpgsql
SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.enrollments WHERE id=NEW.id AND status='moved')
    AND NOT EXISTS (SELECT 1 FROM public.enrollments WHERE moved_from_id=NEW.id) THEN
    RAISE check_violation USING MESSAGE='MOVED_ADMISSION_REQUIRES_CHILD'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER trg_admission_move_child AFTER INSERT OR UPDATE ON public.enrollments
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.status='moved')
  EXECUTE FUNCTION public.check_admission_move_child();

-- New payment attempts must never target a moved source or an inherited collection.
-- Existing attempts on the original financial record may still be reconciled.
CREATE FUNCTION public.guard_linked_payment_attempt() RETURNS trigger LANGUAGE plpgsql
SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_enrollment public.enrollments%ROWTYPE;
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.enrollment_id IS DISTINCT FROM OLD.enrollment_id THEN
      RAISE check_violation USING MESSAGE='PAYMENT_ATTEMPT_OWNER_IMMUTABLE'; END IF;
    RETURN NEW;
  END IF;
  SELECT * INTO v_enrollment FROM public.enrollments WHERE id=NEW.enrollment_id FOR SHARE;
  IF FOUND AND (v_enrollment.status='moved' OR v_enrollment.collection_origin_id IS NOT NULL) THEN
    RAISE check_violation USING MESSAGE='LINKED_ADMISSION_NO_NEW_COLLECTION'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_linked_payment_attempt BEFORE INSERT OR UPDATE OF enrollment_id ON public.payment_attempts
  FOR EACH ROW EXECUTE FUNCTION public.guard_linked_payment_attempt();
REVOKE ALL ON FUNCTION public.guard_admission_lineage(),public.check_admission_move_child(),public.guard_linked_payment_attempt()
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.guard_admission_lineage(),public.check_admission_move_child(),public.guard_linked_payment_attempt() TO service_role;


CREATE OR REPLACE FUNCTION public.capture_enrollment_question_version()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE v_questions jsonb; v_version integer; v_question jsonb; v_answer jsonb; v_text text;
BEGIN
  -- The lineage guard validated the historical snapshot against its source.
  IF NEW.moved_from_id IS NOT NULL THEN RETURN NEW; END IF;
  SELECT application_questions, application_questions_version INTO v_questions,v_version
  FROM public.courses WHERE id=NEW.course_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ENROLLMENT_COURSE_NOT_FOUND' USING ERRCODE='23503'; END IF;
  IF v_questions IS NOT NULL THEN
    IF NEW.program_questions_snapshot IS DISTINCT FROM v_questions THEN
      RAISE EXCEPTION 'STALE_APPLICATION_QUESTIONS';
    END IF;
    IF jsonb_typeof(NEW.answers) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_APPLICATION_ANSWERS'; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_object_keys(NEW.answers) AS answer_key(key)
      WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_questions) AS question(value) WHERE question.value->>'id'=answer_key.key)) THEN
      RAISE EXCEPTION 'INVALID_APPLICATION_ANSWERS';
    END IF;
    FOR v_question IN SELECT value FROM jsonb_array_elements(v_questions) LOOP
      v_answer := NEW.answers->(v_question->>'id');
      v_text := btrim(coalesce(v_answer #>> '{}',''));
      IF (v_answer IS NOT NULL AND jsonb_typeof(v_answer) IS DISTINCT FROM 'string')
        OR ((v_question->>'required')::boolean AND v_text='')
        OR char_length(v_text)>2000
        OR (v_question->>'type'='select' AND v_text<>'' AND NOT ((v_question->'options') ? v_text)) THEN
        RAISE EXCEPTION 'INVALID_APPLICATION_ANSWERS';
      END IF;
    END LOOP;
  END IF;
  NEW.program_questions_version := v_version;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.link_confirmed_student() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public
AS $$
DECLARE
  v_student_id uuid;
  v_email text := lower(trim(new.email::text));
BEGIN
  IF EXISTS (SELECT 1 FROM public.student_enrollment_links WHERE enrollment_id=NEW.id) THEN RETURN NEW; END IF;
  IF NEW.moved_from_id IS NOT NULL THEN
    SELECT student_id INTO v_student_id FROM public.student_enrollment_links WHERE enrollment_id=NEW.moved_from_id;
    IF NOT FOUND THEN RAISE foreign_key_violation USING MESSAGE='MOVE_STUDENT_LINK_MISSING'; END IF;
    INSERT INTO public.student_enrollment_links(enrollment_id,student_id) VALUES(NEW.id,v_student_id);
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM public.student_enrollment_links WHERE enrollment_id = new.id) THEN RETURN new; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('lna:student:' || v_email || ':' || new.phone, 0));
  SELECT student_id INTO v_student_id FROM public.student_contacts WHERE email = v_email AND phone = new.phone;
  IF v_student_id IS NULL THEN
    INSERT INTO public.students (full_name, email, phone, university)
    VALUES (left(trim(new.full_name), 120), v_email, new.phone,
      CASE WHEN jsonb_typeof(new.answers->'university') = 'string' THEN left(nullif(trim(new.answers->>'university'), ''), 200) END)
    RETURNING id INTO v_student_id;
    INSERT INTO public.student_contacts (email, phone, student_id) VALUES (v_email, new.phone, v_student_id);
  END IF;
  INSERT INTO public.student_enrollment_links (enrollment_id, student_id) VALUES (new.id, v_student_id)
    ON CONFLICT (enrollment_id) DO NOTHING;
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.capture_payment_receipt()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_course text;
  v_batch text;
  v_test boolean;
  v_trx_id text;
  v_manual_reference text;
  v_issued_at timestamptz;
BEGIN
  IF NEW.collection_origin_id IS NOT NULL THEN RETURN NEW; END IF;
  IF NEW.status <> 'confirmed' OR NEW.payment_status <> 'verified'
     OR NEW.payable_poisha <= 0 OR NEW.confirmed_at IS NULL OR NEW.verified_at IS NULL
     OR NEW.payment_method NOT IN ('bkash','bank_transfer','cash') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.status = 'confirmed' AND OLD.payment_status = 'verified' THEN RETURN NEW; END IF;
  END IF;

  IF NEW.payment_method = 'bkash' AND NEW.staff_payment_details IS NULL
     AND NEW.staff_payment_recorded_by IS NULL AND NOT NEW.applicant_payment_submitted THEN
    SELECT pa.trx_id INTO v_trx_id
    FROM public.payment_attempts pa
    WHERE pa.enrollment_id = NEW.id AND pa.status = 'validated'
      AND pa.trx_id = NEW.submitted_payment_ref
      AND pa.validated_amount_poisha = NEW.payable_poisha AND pa.currency = 'BDT';
    IF v_trx_id IS NULL THEN RETURN NEW; END IF;
  ELSE
    v_manual_reference := NULLIF(btrim(NEW.submitted_payment_ref), '');
  END IF;

  SELECT title INTO STRICT v_course FROM public.courses WHERE id=NEW.course_id;
  SELECT name INTO STRICT v_batch FROM public.batches WHERE id=NEW.batch_id;
  v_test := NEW.is_dev_fixture OR EXISTS (
    SELECT 1 FROM public.payment_attempts pa WHERE pa.enrollment_id=NEW.id
      AND (pa.bkash_sandbox_v2 OR pa.payment_id LIKE 'MOCKPAY-%')
  );
  v_issued_at := clock_timestamp();
  INSERT INTO public.payment_receipts(enrollment_id, snapshot, created_at)
  VALUES (NEW.id, jsonb_strip_nulls(jsonb_build_object(
    'receipt_number', 'LNA-R-' || regexp_replace(NEW.public_ref, '^LNA-', ''),
    'public_ref', NEW.public_ref,
    'full_name', NEW.full_name,
    'course_title', v_course,
    'batch_name', v_batch,
    'confirmed_at', NEW.confirmed_at,
    'issued_at', v_issued_at,
    'collected_poisha', NEW.payable_poisha::text,
    'base_fee_poisha', NEW.base_fee_poisha::text,
    'adjustment_poisha', NEW.discount_amount_poisha::text,
    'adjustment_kind', CASE WHEN NEW.discount_amount_poisha > 0 THEN
      CASE WHEN NEW.staff_payment_details->>'kind' = 'partial_fee_waiver' THEN 'partial_waiver'
           ELSE 'discount' END
    END,
    'payment_method', NEW.payment_method,
    'transaction_id', v_trx_id,
    'payment_reference', v_manual_reference,
    'is_test', v_test
  )), v_issued_at) ON CONFLICT(enrollment_id) DO NOTHING;
  RETURN NEW;
END $$;


-- Supersede only never-dispatched confirmations. Preserve potentially sent evidence.
ALTER TABLE public.email_outbox DROP CONSTRAINT email_outbox_status_valid,
  ADD CONSTRAINT email_outbox_status_valid CHECK (status IN ('pending','sent','failed','superseded'));


CREATE OR REPLACE FUNCTION public.claim_confirmation_email(p_id uuid,p_live boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_row public.email_outbox%ROWTYPE; v_receipt jsonb; v_enrollment public.enrollments%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.email_outbox WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','missing'); END IF;
  IF v_row.status='sent' THEN RETURN jsonb_build_object('status','sent','provider_message_id',v_row.provider_message_id); END IF;
  IF v_row.status='superseded' THEN RETURN jsonb_build_object('status','ineligible'); END IF;
  IF v_row.template NOT IN ('enrollment_confirmed_paid','enrollment_confirmed_free') THEN
    RETURN jsonb_build_object('status','unsupported'); END IF;
  IF v_row.dispatch_expires_at>now() OR v_row.next_dispatch_at>now() OR v_row.retry_count>=5
    OR (v_row.status='failed' AND v_row.first_dispatch_at IS NULL)
    OR v_row.first_dispatch_at<now()-interval '20 hours' THEN RETURN jsonb_build_object('status','deferred'); END IF;
  SELECT * INTO v_enrollment FROM public.enrollments WHERE id=v_row.enrollment_id;
  IF NOT FOUND OR v_enrollment.collection_origin_id IS NOT NULL OR v_enrollment.status<>'confirmed' OR v_enrollment.archived_at IS NOT NULL
    OR lower(v_enrollment.email::text)<>lower(v_row.recipient_email::text) THEN
    RETURN jsonb_build_object('status','ineligible'); END IF;
  IF v_row.template='enrollment_confirmed_paid' THEN
    SELECT snapshot INTO v_receipt FROM public.payment_receipts WHERE enrollment_id=v_row.enrollment_id;
    IF v_receipt IS NULL OR v_enrollment.payment_status<>'verified'
      OR v_receipt->>'collected_poisha' IS DISTINCT FROM v_row.payload->>'payable_poisha' THEN
      RETURN jsonb_build_object('status','receipt_missing'); END IF;
  ELSIF v_enrollment.payable_poisha<>0 THEN RETURN jsonb_build_object('status','ineligible'); END IF;
  IF p_live AND (v_enrollment.is_dev_fixture OR coalesce((v_receipt->>'is_test')::boolean,false)) THEN
    RETURN jsonb_build_object('status','test_record'); END IF;
  -- 75 confirmation first attempts per rolling day; recovery independently reserves 25.
  IF p_live AND v_row.first_dispatch_at IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('lna_confirmation_daily_quota'));
    IF (SELECT count(*) FROM public.email_outbox WHERE first_dispatch_at>=now()-interval '24 hours')>=75 THEN
      RETURN jsonb_build_object('status','quota'); END IF;
  END IF;
  UPDATE public.email_outbox SET dispatch_token=gen_random_uuid(), dispatch_expires_at=now()+interval '2 minutes',
    first_dispatch_at=coalesce(first_dispatch_at,now()) WHERE id=p_id RETURNING * INTO v_row;
  RETURN jsonb_build_object('status','claimed','outbox',to_jsonb(v_row),'receipt',v_receipt);
END $$;

CREATE OR REPLACE FUNCTION public.get_staff_admission_management(p_actor_id uuid,p_enrollment_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_enrollment public.enrollments%ROWTYPE; v_batch public.batches%ROWTYPE; v_course public.courses%ROWTYPE;
  v_destinations jsonb; v_history jsonb; v_lineage jsonb; v_origin public.enrollments%ROWTYPE;
BEGIN
  PERFORM public.require_staff_actor(p_actor_id,ARRAY['admin','super_admin'],'STAFF_ENROLLMENT_FORBIDDEN');
  SELECT * INTO v_enrollment FROM public.enrollments WHERE id=p_enrollment_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO v_origin FROM public.enrollments WHERE id=coalesce(v_enrollment.collection_origin_id,v_enrollment.id);
  SELECT * INTO v_batch FROM public.batches WHERE id=v_enrollment.batch_id;
  SELECT * INTO v_course FROM public.courses WHERE id=v_enrollment.course_id;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'revision',b.updated_at,
    'start_date',b.start_date,'fee_poisha',coalesce(b.discount_fee_poisha,b.fee_poisha)::text,
    'remaining',CASE WHEN b.capacity IS NULL THEN NULL ELSE greatest(0,b.capacity-b.historical_enrolled_count-public.count_batch_active_seats(b.id)) END)
    ORDER BY b.start_date,b.id),'[]'::jsonb) INTO v_destinations
  FROM public.batches b WHERE b.course_id=v_enrollment.course_id AND b.id<>v_enrollment.batch_id
    AND v_enrollment.status='confirmed' AND v_enrollment.archived_at IS NULL
    AND v_course.status='published' AND v_course.archived_at IS NULL
    AND public.batch_intake_allowed(b,true) AND b.is_dev_fixture=v_batch.is_dev_fixture;
  SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.created_at DESC,h.id DESC),'[]'::jsonb) INTO v_history
  FROM (SELECT id,action,reason,created_at,before_state,after_state FROM public.audit_events
    WHERE target_entity='enrollments' AND target_id=v_enrollment.id::text
      AND action IN ('staff_cancelled_admission','staff_transferred_admission')
    ORDER BY created_at DESC,id DESC LIMIT 50) h;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'public_ref',e.public_ref,'batch_name',b.name,
    'status',e.status,'new_collection_poisha',e.payable_poisha::text,'moved_from_id',e.moved_from_id)
    ORDER BY e.created_at,e.id),'[]'::jsonb) INTO v_lineage
  FROM public.enrollments e JOIN public.batches b ON b.id=e.batch_id
  WHERE e.id=v_origin.id OR e.collection_origin_id=v_origin.id;
  RETURN jsonb_build_object('id',v_enrollment.id,'public_ref',v_enrollment.public_ref,
    'full_name',v_enrollment.full_name,'course_title',v_course.title,'batch_name',v_batch.name,
    'revision',v_enrollment.updated_at,'status',v_enrollment.status,'payment_status',v_enrollment.payment_status,
    'payable_poisha',v_enrollment.payable_poisha::text,'archived',v_enrollment.archived_at IS NOT NULL,
    'collection_origin_id',v_origin.id,'collection_poisha',v_origin.payable_poisha::text,
    'lineage',v_lineage,'destinations',v_destinations,'history',v_history);
END; $$;

CREATE OR REPLACE FUNCTION public.manage_staff_admission_lifecycle(
  p_actor_id uuid,p_enrollment_id uuid,p_revision timestamptz,p_operation text,
  p_reason text,p_destination_id uuid,p_destination_revision timestamptz,p_attested boolean
) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public SET lock_timeout='3s' AS $$
DECLARE v_enrollment public.enrollments%ROWTYPE; v_source public.batches%ROWTYPE;
  v_destination public.batches%ROWTYPE; v_course public.courses%ROWTYPE; v_student uuid;
  v_before jsonb; v_after jsonb;
  v_source_fee bigint; v_destination_fee bigint;
  v_origin_id uuid; v_origin public.enrollments%ROWTYPE; v_new_id uuid; v_moved_at timestamptz;
  v_ref text; v_chars text:=''; v_entropy bytea; v_seed bigint:=0; v_i integer;
BEGIN
  PERFORM public.require_staff_actor(p_actor_id,ARRAY['admin','super_admin'],'STAFF_ENROLLMENT_FORBIDDEN');
  IF p_operation IS NULL OR p_operation NOT IN ('cancel','transfer') OR p_attested IS DISTINCT FROM true
    OR char_length(btrim(coalesce(p_reason,''))) NOT BETWEEN 1 AND 500 THEN RETURN 'INVALID'; END IF;
  -- Lock the immutable financial owner and current enrollment in stable order.
  SELECT coalesce(collection_origin_id,id) INTO v_origin_id FROM public.enrollments WHERE id=p_enrollment_id;
  IF NOT FOUND THEN RETURN 'NOT_FOUND'; END IF;
  PERFORM 1 FROM public.enrollments WHERE id IN (p_enrollment_id,v_origin_id) ORDER BY id FOR UPDATE;
  SELECT * INTO v_enrollment FROM public.enrollments WHERE id=p_enrollment_id;
  SELECT * INTO v_origin FROM public.enrollments WHERE id=v_origin_id;
  IF NOT FOUND OR v_enrollment.archived_at IS NOT NULL THEN RETURN 'NOT_FOUND'; END IF;
  IF v_enrollment.updated_at IS DISTINCT FROM p_revision THEN RETURN 'STALE'; END IF;
  IF v_enrollment.status IN ('cancelled','moved') THEN RETURN 'NOT_ELIGIBLE'; END IF;
  -- A manual payment must be verified or rejected before cancellation; do not hide unresolved proof.
  IF (v_enrollment.applicant_payment_submitted OR v_enrollment.staff_payment_recorded_by IS NOT NULL)
    AND v_enrollment.payment_status IN ('pending_verification','review_hold') THEN RETURN 'MANUAL_REVIEW_REQUIRED'; END IF;
  -- Serialize against claims. Never cancel a message that may have been accepted by the provider.
  PERFORM 1 FROM public.email_outbox WHERE enrollment_id=v_enrollment.id
    AND template IN ('enrollment_confirmed_paid','enrollment_confirmed_free') ORDER BY id FOR UPDATE NOWAIT;
  IF EXISTS (SELECT 1 FROM public.email_outbox WHERE enrollment_id=v_enrollment.id
    AND template IN ('enrollment_confirmed_paid','enrollment_confirmed_free') AND status IN ('pending','failed')
    AND (status='failed' OR first_dispatch_at IS NOT NULL OR dispatch_token IS NOT NULL OR dispatch_expires_at IS NOT NULL
      OR provider_message_id IS NOT NULL OR sent_at IS NOT NULL OR retry_count>0 OR last_error IS NOT NULL)) THEN RETURN 'CONFIRMATION_PENDING'; END IF;
  IF p_operation='transfer' THEN
    IF v_enrollment.status<>'confirmed' OR p_destination_id IS NULL OR p_destination_id=v_enrollment.batch_id THEN RETURN 'NOT_ELIGIBLE'; END IF;
    -- Settlement may lock attempts before enrollment. NOWAIT avoids reverse-order deadlocks.
    PERFORM 1 FROM public.payment_attempts WHERE enrollment_id=v_origin.id ORDER BY id FOR UPDATE NOWAIT;
    IF EXISTS (SELECT 1 FROM public.payment_attempts WHERE enrollment_id=v_origin.id
      AND (status IN ('initiated','pending','review_hold') OR sandbox_refund_state IS NOT NULL)) THEN RETURN 'PAYMENT_UNRESOLVED'; END IF;
    IF v_origin.archived_at IS NOT NULL OR v_origin.payment_status NOT IN ('verified','not_required') THEN RETURN 'PAYMENT_UNRESOLVED'; END IF;
    IF v_origin.payment_method IN ('bkash','bank_transfer','cash') AND (v_origin.payment_status<>'verified'
      OR v_origin.verified_at IS NULL OR v_origin.payable_poisha<=0 OR NOT EXISTS (
        SELECT 1 FROM public.payment_receipts r WHERE r.enrollment_id=v_origin.id
          AND r.snapshot->>'collected_poisha'=v_origin.payable_poisha::text
          AND r.snapshot->>'public_ref'=v_origin.public_ref AND r.snapshot->>'payment_method'=v_origin.payment_method)) THEN
      RETURN 'RECEIPT_RECONCILIATION_REQUIRED'; END IF;
  END IF;
  -- Sorted batch locks serialize transfers with each other and with ordinary admissions/settlement.
  PERFORM 1 FROM public.batches WHERE id IN (v_enrollment.batch_id,p_destination_id) ORDER BY id FOR UPDATE;
  SELECT * INTO v_source FROM public.batches WHERE id=v_enrollment.batch_id;
  SELECT * INTO v_course FROM public.courses WHERE id=v_enrollment.course_id FOR SHARE;
  SELECT student_id INTO v_student FROM public.student_enrollment_links WHERE enrollment_id=v_enrollment.id;
  IF v_student IS NOT NULL AND EXISTS (SELECT 1 FROM public.student_completions sc
      WHERE sc.student_id=v_student AND sc.course_id=v_enrollment.course_id AND (sc.batch_id=v_source.id OR sc.batch_id IS NULL)) THEN
    RETURN 'COMPLETION_PROTECTED'; END IF;
  v_before:=jsonb_build_object('status',v_enrollment.status,'batch_id',v_source.id,'batch_name',v_source.name,
    'payment_status',v_enrollment.payment_status,'payable_poisha',v_enrollment.payable_poisha::text);
  IF p_operation='cancel' THEN
    IF p_destination_id IS NOT NULL OR p_destination_revision IS NOT NULL THEN RETURN 'INVALID'; END IF;
    UPDATE public.email_outbox SET status='superseded',last_error='ADMISSION_CANCELLED'
      WHERE enrollment_id=v_enrollment.id AND template IN ('enrollment_confirmed_paid','enrollment_confirmed_free')
        AND status IN ('pending','failed');
    UPDATE public.enrollments SET status='cancelled',hold_expires_at=NULL WHERE id=v_enrollment.id;
    v_after:=v_before||jsonb_build_object('status','cancelled');
    PERFORM public.record_staff_audit_event(p_actor_id,ARRAY['admin','super_admin'],
      'staff_cancelled_admission','enrollments',v_enrollment.id::text,'batch',v_source.id,NULL,btrim(p_reason),v_before,v_after);
    RETURN 'OK';
  END IF;
  SELECT * INTO v_destination FROM public.batches WHERE id=p_destination_id;
  IF NOT FOUND OR v_destination.course_id<>v_enrollment.course_id OR v_destination.is_dev_fixture IS DISTINCT FROM v_source.is_dev_fixture
    OR v_course.status<>'published' OR v_course.archived_at IS NOT NULL OR NOT public.batch_intake_allowed(v_destination,true) THEN RETURN 'BATCH_CLOSED'; END IF;
  IF v_destination.updated_at IS DISTINCT FROM p_destination_revision THEN RETURN 'STALE_BATCH'; END IF;
  -- Classify both advertised batch fees and the recorded admission type. A later
  -- price edit must not turn a free registration into a paid one, or vice versa.
  v_source_fee:=coalesce(v_source.discount_fee_poisha,v_source.fee_poisha);
  v_destination_fee:=coalesce(v_destination.discount_fee_poisha,v_destination.fee_poisha);
  IF (v_source_fee=0) IS DISTINCT FROM (v_destination_fee=0)
    OR (v_enrollment.payment_method='free') IS DISTINCT FROM (v_destination_fee=0) THEN
    RETURN 'FEE_CLASS_REVIEW_REQUIRED';
  END IF;
  IF v_destination.capacity IS NOT NULL AND public.count_batch_active_seats(v_destination.id)>=v_destination.capacity-v_destination.historical_enrolled_count THEN RETURN 'BATCH_FULL'; END IF;
  IF EXISTS (SELECT 1 FROM public.enrollments e WHERE e.batch_id=v_destination.id AND e.id<>v_enrollment.id
      AND (lower(btrim(e.email::text))=lower(btrim(v_enrollment.email::text)) OR e.phone=v_enrollment.phone)
      AND (e.status IN ('confirmed','application_in_process','pending','review_hold') OR
        (e.status IN ('expired','cancelled','moved') AND EXISTS (SELECT 1 FROM public.payment_attempts pa WHERE pa.enrollment_id=e.id AND pa.status IN ('initiated','pending','review_hold'))))) THEN RETURN 'DUPLICATE_ENROLLMENT'; END IF;
  IF v_student IS NOT NULL AND EXISTS (SELECT 1 FROM public.student_enrollment_links l JOIN public.enrollments e ON e.id=l.enrollment_id
      WHERE l.student_id=v_student AND e.batch_id=v_destination.id AND e.status IN ('confirmed','pending','application_in_process','review_hold')) THEN RETURN 'DUPLICATE_ENROLLMENT'; END IF;
  IF v_student IS NULL AND NOT v_enrollment.is_dev_fixture THEN RETURN 'STUDENT_LINK_REQUIRED'; END IF;
  -- Create a new 40-bit Crockford reference. The old reference remains a moved record.
  v_entropy:=extensions.gen_random_bytes(5);
  FOR v_i IN 0..4 LOOP v_seed:=v_seed*256+get_byte(v_entropy,v_i); END LOOP;
  FOR v_i IN 1..8 LOOP
    v_chars:=substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ',(v_seed%32)::integer+1,1)||v_chars;
    v_seed:=v_seed/32;
  END LOOP;
  v_ref:='LNA-'||substr(v_chars,1,4)||'-'||substr(v_chars,5,4);
  v_new_id:=gen_random_uuid(); v_moved_at:=clock_timestamp();
  UPDATE public.email_outbox SET status='superseded',last_error='ADMISSION_MOVED'
    WHERE enrollment_id=v_enrollment.id AND template IN ('enrollment_confirmed_paid','enrollment_confirmed_free')
      AND status IN ('pending','failed');
  UPDATE public.enrollments SET status='moved',moved_at=v_moved_at,moved_by=p_actor_id,
    move_reason=btrim(p_reason),hold_expires_at=NULL WHERE id=v_enrollment.id;
  INSERT INTO public.enrollments(id,public_ref,course_id,batch_id,full_name,email,phone,answers,
    program_questions_snapshot,program_questions_version,payment_method,payment_status,
    base_fee_poisha,discount_amount_poisha,payable_poisha,currency,status,verified_at,confirmed_at,
    policy_accepted_at,is_dev_fixture,fixture_label,moved_from_id,collection_origin_id,created_at,updated_at)
  VALUES(v_new_id,v_ref,v_enrollment.course_id,v_destination.id,v_enrollment.full_name,v_enrollment.email,
    v_enrollment.phone,v_enrollment.answers,v_enrollment.program_questions_snapshot,v_enrollment.program_questions_version,
    v_origin.payment_method,v_origin.payment_status,0,0,0,v_origin.currency,'confirmed',v_origin.verified_at,v_moved_at,
    v_enrollment.policy_accepted_at,v_enrollment.is_dev_fixture,v_enrollment.fixture_label,v_enrollment.id,v_origin.id,v_moved_at,v_moved_at);
  v_after:=v_before||jsonb_build_object('status','moved','batch_id',v_destination.id,'batch_name',v_destination.name,
    'destination_enrollment_id',v_new_id,'destination_public_ref',v_ref,'destination_status','confirmed',
    'collection_origin_id',v_origin.id,'new_collection_poisha','0','original_collection_poisha',v_origin.payable_poisha::text,
    'source_fee_poisha',v_source_fee::text,
    'destination_fee_poisha',v_destination_fee::text,
    'advertised_fee_difference_poisha',(v_destination_fee-v_source_fee)::text,
    'automatic_charge_or_refund',false);
  PERFORM public.record_staff_audit_event(p_actor_id,ARRAY['admin','super_admin'],
    'staff_transferred_admission','enrollments',v_enrollment.id::text,'batch',v_source.id,v_destination.id,btrim(p_reason),v_before,v_after);
  RETURN 'OK';
EXCEPTION WHEN lock_not_available OR deadlock_detected THEN RETURN 'BUSY';
  WHEN unique_violation THEN RETURN 'DUPLICATE_ENROLLMENT';
END; $$;

CREATE OR REPLACE FUNCTION public.admission_delete_eligibility(p_record public.enrollments)
RETURNS text LANGUAGE sql STABLE SET search_path = pg_catalog, public
AS $$
  SELECT CASE
    WHEN p_record.status='moved' OR p_record.collection_origin_id IS NOT NULL THEN 'payment_protected'
    WHEN EXISTS (
      SELECT 1 FROM public.payment_attempts attempt
      WHERE attempt.enrollment_id = p_record.id AND NOT public.is_mock_admission_payment(attempt)
    ) THEN 'payment_protected'
    WHEN NOT p_record.is_dev_fixture
      AND (
        p_record.payment_status IN ('verified', 'review_hold')
        OR p_record.verified_at IS NOT NULL
        OR p_record.submitted_payment_ref IS NOT NULL
        OR p_record.staff_payment_recorded_by IS NOT NULL
        OR (p_record.status = 'confirmed' AND p_record.payable_poisha > 0)
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.payment_attempts attempt
        WHERE attempt.enrollment_id = p_record.id AND public.is_mock_admission_payment(attempt)
          AND attempt.trx_id IS NOT NULL AND p_record.payment_method = 'bkash'
          AND p_record.staff_payment_recorded_by IS NULL
          AND upper(btrim(p_record.submitted_payment_ref)) = attempt.trx_id
      )
    THEN 'payment_protected'
    ELSE 'eligible'
  END;
$$;

CREATE OR REPLACE FUNCTION public.issue_application_recovery(p_email text,p_email_key text,p_reference text,p_token_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_contacts jsonb;
BEGIN
  IF coalesce(char_length(p_email),0) NOT BETWEEN 5 AND 160 OR p_email<>lower(btrim(p_email))
     OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR coalesce(p_email_key,'') !~ '^[a-f0-9]{24}$' OR coalesce(p_token_hash,'') !~ '^[a-f0-9]{64}$'
     OR (p_reference IS NOT NULL AND p_reference !~ '^LNA-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$') THEN RETURN false; END IF;
  -- Single short transaction serializes delivery allowance across all server instances.
  -- Reserve most of the daily transactional-email allowance for confirmations.
  PERFORM pg_advisory_xact_lock(hashtextextended('lna:application-recovery:delivery-budget',0));
  DELETE FROM public.application_recovery_requests WHERE created_at<now()-interval '24 hours';
  IF EXISTS (SELECT 1 FROM public.application_recovery_requests WHERE email_key=p_email_key AND created_at>now()-interval '10 minutes')
    OR (SELECT count(*) FROM public.application_recovery_requests)>=25 THEN RETURN false; END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',e.id,'version',e.recovery_contact_version,
    'student_id',e.student_id,'student_version',e.student_version) ORDER BY e.created_at DESC,e.id),'[]'::jsonb)
  INTO v_contacts FROM (
    -- Unlinked applications use their own address; confirmed linked records use the current
    -- student address, not stale email aliases or historical payment/email snapshots.
    SELECT e.id,e.recovery_contact_version,e.created_at,NULL::uuid AS student_id,NULL::bigint AS student_version
    FROM public.enrollments e WHERE lower(btrim(e.email::text))=p_email
      AND e.archived_at IS NULL AND NOT e.is_dev_fixture AND (p_reference IS NULL OR EXISTS (SELECT 1 FROM public.enrollments requested
        WHERE requested.public_ref=p_reference AND coalesce(requested.collection_origin_id,requested.id)=coalesce(e.collection_origin_id,e.id)))
      AND NOT EXISTS (SELECT 1 FROM public.student_enrollment_links l WHERE l.enrollment_id=e.id)
    UNION ALL
    SELECT e.id,e.recovery_contact_version,e.created_at,s.id,s.recovery_contact_version
    FROM public.students s JOIN public.student_enrollment_links l ON l.student_id=s.id
    JOIN public.enrollments e ON e.id=l.enrollment_id
    WHERE lower(btrim(s.email))=p_email AND s.archived_at IS NULL AND e.archived_at IS NULL
      AND NOT e.is_dev_fixture AND (p_reference IS NULL OR EXISTS (SELECT 1 FROM public.enrollments requested
        WHERE requested.public_ref=p_reference AND coalesce(requested.collection_origin_id,requested.id)=coalesce(e.collection_origin_id,e.id)))
    ORDER BY created_at DESC,id LIMIT 20
  ) e;
  IF jsonb_array_length(v_contacts)=0 THEN RETURN false; END IF;
  INSERT INTO public.application_recovery_requests(token_hash,email_key,contacts) VALUES(p_token_hash,p_email_key,v_contacts);
  RETURN true;
END; $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
