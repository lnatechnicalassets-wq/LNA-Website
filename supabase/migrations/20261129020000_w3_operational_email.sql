-- W3-T02/T03/T04, EML-01/02/03/04/06. Provider acceptance is NOT delivery.
-- Apply with dispatch disabled; activate only after isolated validation and provider checks.
BEGIN;
ALTER TABLE public.email_outbox
  DROP CONSTRAINT email_outbox_template_valid,
  DROP CONSTRAINT email_outbox_status_valid,
  ADD CONSTRAINT email_outbox_template_valid CHECK (template IN (
    'enrollment_confirmed_paid','enrollment_confirmed_free','enrollment_review_hold',
    'application_recovery','admission_moved','admission_cancelled')),
  ADD CONSTRAINT email_outbox_status_valid CHECK (status IN ('pending','sending','sent','failed','unknown','superseded')),
  ADD COLUMN priority smallint GENERATED ALWAYS AS (CASE
    WHEN template IN ('enrollment_confirmed_paid','enrollment_confirmed_free') THEN 10
    WHEN template='application_recovery' THEN 20 ELSE 30 END) STORED,
  ADD COLUMN retryable boolean NOT NULL DEFAULT false,
  ADD COLUMN contact_snapshot jsonb,
  ADD COLUMN recovery_token_hash text,
  ADD COLUMN private_payload text,
  ADD COLUMN message_ciphertext text,
  ADD COLUMN message_expires_at timestamptz,
  ADD COLUMN delivery_status text CHECK (delivery_status IN ('accepted','delayed','delivered','failed','bounced','complained','suppressed')),
  ADD COLUMN delivery_occurred_at timestamptz,
  ADD COLUMN replaces_id uuid REFERENCES public.email_outbox(id) ON DELETE RESTRICT,
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN review_reason text,
  ADD CONSTRAINT email_outbox_ciphertext_size CHECK (octet_length(message_ciphertext)<=360000 AND octet_length(private_payload)<=4096),
  ADD CONSTRAINT email_outbox_recovery_hash_valid CHECK (recovery_token_hash IS NULL OR recovery_token_hash ~ '^[a-f0-9]{64}$');
CREATE UNIQUE INDEX idx_email_outbox_single_replacement ON public.email_outbox(replaces_id) WHERE replaces_id IS NOT NULL;
CREATE INDEX idx_email_outbox_priority_due ON public.email_outbox(priority,next_dispatch_at,created_at,id) WHERE status IN ('pending','failed');
CREATE INDEX idx_email_outbox_provider_id ON public.email_outbox(provider_message_id) WHERE provider_message_id IS NOT NULL;

CREATE TABLE public.email_dispatch_attempts (
  id uuid PRIMARY KEY,
  outbox_id uuid NOT NULL REFERENCES public.email_outbox(id) ON DELETE RESTRICT,
  mode text NOT NULL CHECK(mode IN ('live','mock')),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  request_started_at timestamptz,
  finished_at timestamptz,
  outcome text NOT NULL DEFAULT 'claimed' CHECK(outcome IN ('claimed','accepted','failed','unknown','preparation_failed')),
  provider_message_id text,
  error_code text CHECK(error_code IS NULL OR error_code ~ '^[A-Z0-9_]{1,100}$')
);
CREATE INDEX idx_email_attempt_budget ON public.email_dispatch_attempts(claimed_at) WHERE mode='live';
CREATE INDEX idx_email_attempt_outbox ON public.email_dispatch_attempts(outbox_id,claimed_at DESC);
CREATE TABLE public.email_provider_events (
  event_id text PRIMARY KEY CHECK(char_length(event_id) BETWEEN 1 AND 200),
  provider_message_id text NOT NULL CHECK(char_length(provider_message_id) BETWEEN 1 AND 200),
  event_type text NOT NULL CHECK(event_type IN ('email.sent','email.delivered','email.delivery_delayed','email.failed','email.bounced','email.complained','email.suppressed')),
  occurred_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_email_events_message ON public.email_provider_events(provider_message_id,occurred_at);
CREATE TABLE public.email_recipient_suppressions (
  recipient_email extensions.citext PRIMARY KEY,
  reason text NOT NULL CHECK(reason IN ('bounced','complained','suppressed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.email_dispatch_control (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  lease_token uuid,
  lease_expires_at timestamptz,
  next_allowed_at timestamptz NOT NULL DEFAULT '-infinity',
  last_worker_at timestamptz
);
INSERT INTO public.email_dispatch_control(singleton) VALUES(true);
ALTER TABLE public.email_dispatch_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_provider_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_recipient_suppressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_dispatch_control ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_dispatch_attempts,public.email_provider_events,public.email_recipient_suppressions,public.email_dispatch_control FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE ON public.email_dispatch_attempts TO service_role;
GRANT SELECT,INSERT ON public.email_provider_events,public.email_recipient_suppressions TO service_role;
GRANT SELECT,UPDATE ON public.email_dispatch_control TO service_role;

CREATE FUNCTION public.email_contact_snapshot(p_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
  SELECT jsonb_build_object('id',e.id,'version',e.recovery_contact_version::text,
    'student_id',s.id,'student_version',s.recovery_contact_version::text,
    'email',lower(btrim(coalesce(s.email,e.email::text))), 'name',coalesce(s.full_name,e.full_name))
  FROM public.enrollments e LEFT JOIN public.student_enrollment_links l ON l.enrollment_id=e.id
  LEFT JOIN public.students s ON s.id=l.student_id
  WHERE e.id=p_id AND e.archived_at IS NULL AND (l.student_id IS NULL OR s.archived_at IS NULL)
$$;
CREATE FUNCTION public.email_contact_matches(p_snapshot jsonb,p_recipient text) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  RETURN coalesce(p_snapshot=public.email_contact_snapshot((p_snapshot->>'id')::uuid)
    AND lower(btrim(p_recipient))=p_snapshot->>'email',false);
EXCEPTION WHEN invalid_text_representation THEN RETURN false;
END $$;
CREATE FUNCTION public.capture_email_contact() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  IF NEW.template<>'application_recovery' THEN
    NEW.contact_snapshot:=public.email_contact_snapshot(NEW.enrollment_id);
    IF NEW.contact_snapshot IS NOT NULL THEN
      NEW.recipient_email:=NEW.contact_snapshot->>'email';
      NEW.payload:=NEW.payload || jsonb_build_object('full_name',NEW.contact_snapshot->>'name');
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_capture_email_contact BEFORE INSERT ON public.email_outbox FOR EACH ROW EXECUTE FUNCTION public.capture_email_contact();
UPDATE public.email_outbox SET contact_snapshot=public.email_contact_snapshot(enrollment_id),
  delivery_status=CASE WHEN status='sent' THEN 'accepted' ELSE NULL END;
-- Legacy errors did not distinguish rejection from timeout. Do not guess or replay them.
UPDATE public.email_outbox SET status='unknown',retryable=false,last_error='LEGACY_SEND_REQUIRES_REVIEW'
WHERE status IN ('pending','failed') AND first_dispatch_at IS NOT NULL;

CREATE FUNCTION public.email_eligibility(p_id uuid,p_live boolean) RETURNS text
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE o public.email_outbox%ROWTYPE; e public.enrollments%ROWTYPE; r jsonb; valid_contacts integer;
BEGIN
  SELECT * INTO o FROM public.email_outbox WHERE id=p_id;
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF EXISTS(SELECT 1 FROM public.email_recipient_suppressions WHERE recipient_email=o.recipient_email) THEN RETURN 'recipient_suppressed'; END IF;
  IF o.template='application_recovery' THEN
    IF o.created_at<now()-interval '24 hours' THEN RETURN 'expired_recovery'; END IF;
    SELECT count(*) INTO valid_contacts FROM public.application_recovery_requests req,
      LATERAL jsonb_to_recordset(req.contacts) a(id uuid,version bigint,student_id uuid,student_version bigint)
      JOIN public.enrollments en ON en.id=a.id AND en.recovery_contact_version=a.version
      LEFT JOIN public.student_enrollment_links l ON l.enrollment_id=en.id
      LEFT JOIN public.students s ON s.id=l.student_id
      WHERE req.token_hash=o.recovery_token_hash AND req.used_at IS NULL
        AND en.archived_at IS NULL AND NOT en.is_dev_fixture
        AND l.student_id IS NOT DISTINCT FROM a.student_id
        AND (a.student_id IS NULL OR (s.archived_at IS NULL AND s.recovery_contact_version=a.student_version))
        AND lower(btrim(coalesce(s.email,en.email::text)))=lower(o.recipient_email::text);
    IF valid_contacts=0 THEN RETURN 'contact_changed'; END IF;
    IF o.message_expires_at IS NOT NULL AND o.message_expires_at<=now() THEN RETURN 'expired_recovery'; END IF;
    RETURN 'eligible';
  END IF;
  SELECT * INTO e FROM public.enrollments WHERE id=o.enrollment_id;
  IF NOT FOUND OR NOT public.email_contact_matches(o.contact_snapshot,o.recipient_email::text) THEN RETURN 'contact_changed'; END IF;
  IF p_live AND e.is_dev_fixture THEN RETURN 'test_record'; END IF;
  IF o.template IN ('enrollment_confirmed_paid','enrollment_confirmed_free') THEN
    IF e.status<>'confirmed' OR e.collection_origin_id IS NOT NULL THEN RETURN 'admission_ineligible'; END IF;
    IF o.template='enrollment_confirmed_paid' THEN
      SELECT snapshot INTO r FROM public.payment_receipts WHERE enrollment_id=e.id;
      IF r IS NULL OR e.payment_status<>'verified' OR r->>'collected_poisha' IS DISTINCT FROM o.payload->>'payable_poisha' THEN RETURN 'receipt_missing'; END IF;
      IF p_live AND coalesce((r->>'is_test')::boolean,false) THEN RETURN 'test_record'; END IF;
    ELSIF e.payable_poisha<>0 THEN RETURN 'admission_ineligible'; END IF;
  ELSIF o.template='admission_moved' THEN
    IF e.status<>'confirmed' OR e.moved_from_id IS NULL THEN RETURN 'admission_ineligible'; END IF;
  ELSIF o.template='admission_cancelled' THEN
    IF e.status<>'cancelled' THEN RETURN 'admission_ineligible'; END IF;
  ELSE RETURN 'unsupported'; END IF;
  RETURN 'eligible';
END $$;

CREATE FUNCTION public.expire_email_claims() RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE expired public.email_outbox%ROWTYPE;
BEGIN
  -- One consistent order: global lease -> outbox -> attempt. Skip a busy message
  -- rather than deadlocking with a contact/lifecycle transaction.
  PERFORM 1 FROM public.email_dispatch_control WHERE singleton FOR UPDATE;
  FOR expired IN SELECT * FROM public.email_outbox
    WHERE status='sending' AND dispatch_expires_at<=now() ORDER BY id FOR UPDATE SKIP LOCKED LOOP
    UPDATE public.email_dispatch_attempts SET outcome='unknown',finished_at=now(),error_code='EMAIL_LEASE_EXPIRED'
      WHERE id=expired.dispatch_token AND outcome='claimed';
    UPDATE public.email_outbox SET status='unknown',retryable=false,last_error='EMAIL_LEASE_EXPIRED' WHERE id=expired.id;
    UPDATE public.email_dispatch_control SET lease_token=NULL,lease_expires_at=NULL
      WHERE singleton AND lease_token=expired.dispatch_token;
  END LOOP;
END $$;
CREATE FUNCTION public.list_operational_email_ids(p_limit integer DEFAULT 8) RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  PERFORM public.expire_email_claims();
  UPDATE public.email_dispatch_control SET last_worker_at=now() WHERE singleton;
  RETURN QUERY SELECT o.id FROM public.email_outbox o
    WHERE (o.status='pending' OR (o.status='failed' AND o.retryable)) AND o.retry_count<5
      AND o.next_dispatch_at<=now() AND public.email_eligibility(o.id,true)='eligible'
    ORDER BY o.priority,o.created_at,o.id LIMIT least(greatest(coalesce(p_limit,8),1),8);
END $$;

CREATE FUNCTION public.claim_operational_email(p_id uuid,p_live boolean,p_daily integer,p_monthly integer,
  p_recovery_daily integer,p_notice_daily integer,p_interval_ms integer) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public SET lock_timeout='2s' AS $$
DECLARE o public.email_outbox%ROWTYPE; c public.email_dispatch_control%ROWTYPE; v_id uuid; v_student uuid;
  token uuid; eligible text; used_day bigint; used_month bigint; used_kind bigint;
BEGIN
  IF p_live IS NULL OR (p_live AND (p_daily IS NULL OR p_monthly IS NULL OR p_recovery_daily IS NULL OR p_notice_daily IS NULL
    OR p_daily<1 OR p_monthly<1 OR p_daily>p_monthly OR p_recovery_daily<0 OR p_notice_daily<0
    OR p_recovery_daily+p_notice_daily>=p_daily OR p_interval_ms IS NULL OR p_interval_ms NOT BETWEEN 1000 AND 60000)) THEN
    RETURN jsonb_build_object('status','configuration_required'); END IF;
  -- Enrollment first matches lifecycle lock order; serialized outbox claims follow.
  SELECT enrollment_id INTO v_id FROM public.email_outbox WHERE id=p_id;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','missing'); END IF;
  PERFORM 1 FROM public.enrollments WHERE id=v_id FOR SHARE;
  SELECT student_id INTO v_student FROM public.student_enrollment_links WHERE enrollment_id=v_id;
  IF v_student IS NOT NULL THEN PERFORM 1 FROM public.students WHERE id=v_student FOR SHARE; END IF;
  SELECT * INTO c FROM public.email_dispatch_control WHERE singleton FOR UPDATE;
  PERFORM public.expire_email_claims();
  SELECT * INTO c FROM public.email_dispatch_control WHERE singleton;
  SELECT * INTO o FROM public.email_outbox WHERE id=p_id FOR UPDATE;
  IF o.status='sent' THEN RETURN jsonb_build_object('status','sent','provider_message_id',o.provider_message_id); END IF;
  IF o.status='sending' OR (c.lease_expires_at>now()) OR (p_live AND c.next_allowed_at>now()) THEN RETURN jsonb_build_object('status','deferred'); END IF;
  IF o.status NOT IN ('pending','failed') OR (o.status='failed' AND NOT o.retryable) OR o.retry_count>=5 OR o.next_dispatch_at>now() THEN RETURN jsonb_build_object('status','review_or_deferred'); END IF;
  eligible:=public.email_eligibility(o.id,p_live);
  IF eligible<>'eligible' THEN RETURN jsonb_build_object('status',eligible); END IF;
  IF p_live AND EXISTS(SELECT 1 FROM public.email_outbox q WHERE q.priority<o.priority
    AND (q.status='pending' OR (q.status='failed' AND q.retryable)) AND q.retry_count<5
    AND q.next_dispatch_at<=now() AND public.email_eligibility(q.id,true)='eligible') THEN
    RETURN jsonb_build_object('status','higher_priority_pending'); END IF;
  IF p_live THEN
    -- Conservative rolling windows; never infer the provider's calendar reset or remaining quota.
    SELECT count(*) FILTER (WHERE a.claimed_at>=now()-interval '24 hours'),count(*) INTO used_day,used_month
      FROM public.email_dispatch_attempts a WHERE a.mode='live' AND a.claimed_at>=now()-interval '31 days';
    -- Include legacy submissions that predate this queue so migration does not reset the budget.
    used_day:=used_day+(SELECT count(*) FROM public.email_outbox x WHERE x.first_dispatch_at>=now()-interval '24 hours'
      AND NOT EXISTS(SELECT 1 FROM public.email_dispatch_attempts a WHERE a.outbox_id=x.id));
    used_month:=used_month+(SELECT count(*) FROM public.email_outbox x WHERE x.first_dispatch_at>=now()-interval '31 days'
      AND NOT EXISTS(SELECT 1 FROM public.email_dispatch_attempts a WHERE a.outbox_id=x.id));
    SELECT count(*) INTO used_kind FROM public.email_dispatch_attempts a JOIN public.email_outbox x ON x.id=a.outbox_id
      WHERE a.mode='live' AND a.claimed_at>=now()-interval '24 hours' AND x.priority=o.priority;
    IF used_day>=p_daily OR used_month>=p_monthly OR (o.priority=20 AND used_kind>=p_recovery_daily)
      OR (o.priority=30 AND used_kind>=p_notice_daily) THEN RETURN jsonb_build_object('status','quota_deferred'); END IF;
  END IF;
  token:=gen_random_uuid();
  IF o.template='application_recovery' AND o.message_ciphertext IS NULL THEN
    UPDATE public.application_recovery_requests SET expires_at=now()+interval '20 minutes' WHERE token_hash=o.recovery_token_hash AND used_at IS NULL;
  END IF;
  UPDATE public.email_outbox SET status='sending',dispatch_token=token,dispatch_expires_at=now()+interval '2 minutes'
    WHERE id=o.id RETURNING * INTO o;
  INSERT INTO public.email_dispatch_attempts(id,outbox_id,mode) VALUES(token,o.id,CASE WHEN p_live THEN 'live' ELSE 'mock' END);
  UPDATE public.email_dispatch_control SET lease_token=token,lease_expires_at=o.dispatch_expires_at,
    next_allowed_at=CASE WHEN p_live THEN now()+make_interval(secs=>p_interval_ms::double precision/1000) ELSE now() END WHERE singleton;
  RETURN jsonb_build_object('status','claimed','outbox',to_jsonb(o));
EXCEPTION WHEN lock_not_available OR deadlock_detected THEN RETURN jsonb_build_object('status','busy');
END $$;

CREATE FUNCTION public.prepare_operational_email(p_id uuid,p_token uuid,p_ciphertext text,p_expires_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE o public.email_outbox%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.email_outbox WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR o.status<>'sending' OR o.dispatch_token IS DISTINCT FROM p_token OR o.dispatch_expires_at<=now() THEN RETURN NULL; END IF;
  IF o.message_ciphertext IS NOT NULL THEN RETURN o.message_ciphertext; END IF;
  IF p_ciphertext IS NULL OR p_ciphertext !~ '^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'
    OR octet_length(p_ciphertext)>360000 OR p_expires_at IS NULL OR p_expires_at<=now() OR p_expires_at>now()+interval '21 hours' THEN RETURN NULL; END IF;
  UPDATE public.email_outbox SET message_ciphertext=p_ciphertext,message_expires_at=p_expires_at WHERE id=p_id;
  RETURN p_ciphertext;
END $$;
CREATE FUNCTION public.begin_operational_email_request(p_id uuid,p_token uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public SET lock_timeout='2s' AS $$
DECLARE o public.email_outbox%ROWTYPE; v_id uuid; v_live boolean;
BEGIN
  SELECT enrollment_id INTO v_id FROM public.email_outbox WHERE id=p_id;
  PERFORM 1 FROM public.enrollments WHERE id=v_id FOR SHARE;
  SELECT * INTO o FROM public.email_outbox WHERE id=p_id FOR UPDATE;
  SELECT mode='live' INTO v_live FROM public.email_dispatch_attempts WHERE id=p_token AND outbox_id=p_id;
  IF NOT FOUND OR o.status<>'sending' OR o.dispatch_token IS DISTINCT FROM p_token OR o.dispatch_expires_at<=now()
    OR o.message_ciphertext IS NULL OR o.message_expires_at<=now() OR public.email_eligibility(o.id,v_live)<>'eligible' THEN RETURN false; END IF;
  UPDATE public.email_dispatch_attempts SET request_started_at=now() WHERE id=p_token AND request_started_at IS NULL AND outcome='claimed';
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.email_outbox SET first_dispatch_at=coalesce(first_dispatch_at,now()) WHERE id=p_id;
  RETURN true;
END $$;

CREATE FUNCTION public.refresh_email_delivery(p_provider_id text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_type text; v_at timestamptz; v_state text;
BEGIN
  -- Terminal negative evidence cannot be overwritten by a late sent/delay event.
  SELECT event_type,occurred_at INTO v_type,v_at FROM public.email_provider_events WHERE provider_message_id=p_provider_id
    ORDER BY CASE event_type WHEN 'email.complained' THEN 70 WHEN 'email.suppressed' THEN 60 WHEN 'email.bounced' THEN 50
      WHEN 'email.failed' THEN 40 WHEN 'email.delivered' THEN 30 WHEN 'email.delivery_delayed' THEN 20 ELSE 10 END DESC,
      occurred_at DESC,event_id DESC LIMIT 1;
  IF NOT FOUND THEN RETURN; END IF;
  v_state:=CASE v_type WHEN 'email.sent' THEN 'accepted' WHEN 'email.delivery_delayed' THEN 'delayed' ELSE substr(v_type,7) END;
  UPDATE public.email_outbox SET delivery_status=v_state,delivery_occurred_at=v_at WHERE provider_message_id=p_provider_id;
  IF v_state IN ('bounced','complained','suppressed') THEN
    INSERT INTO public.email_recipient_suppressions(recipient_email,reason)
      SELECT DISTINCT recipient_email,v_state FROM public.email_outbox WHERE provider_message_id=p_provider_id
      ON CONFLICT(recipient_email) DO NOTHING;
  END IF;
END $$;
CREATE FUNCTION public.finish_operational_email(p_id uuid,p_token uuid,p_outcome text,p_provider_id text,p_error text,p_retryable boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE o public.email_outbox%ROWTYPE; a public.email_dispatch_attempts%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.email_dispatch_control WHERE singleton FOR UPDATE;
  SELECT * INTO o FROM public.email_outbox WHERE id=p_id FOR UPDATE;
  SELECT * INTO a FROM public.email_dispatch_attempts WHERE id=p_token AND outbox_id=p_id FOR UPDATE;
  IF NOT FOUND OR o.id IS NULL OR p_outcome IS NULL OR p_outcome NOT IN ('accepted','failed','unknown','preparation_failed') OR p_retryable IS NULL
    OR (p_error IS NOT NULL AND p_error !~ '^[A-Z0-9_]{1,100}$') THEN RETURN false; END IF;
  IF o.status='sent' THEN RETURN p_outcome='accepted' AND o.provider_message_id IS NOT DISTINCT FROM p_provider_id; END IF;
  IF o.dispatch_token IS DISTINCT FROM p_token OR o.status NOT IN ('sending','unknown') THEN RETURN false; END IF;
  IF p_outcome='accepted' AND (p_provider_id IS NULL OR char_length(p_provider_id) NOT BETWEEN 1 AND 200) THEN RETURN false; END IF;
  IF p_outcome='preparation_failed' AND a.request_started_at IS NOT NULL THEN RETURN false; END IF;
  UPDATE public.email_dispatch_attempts SET finished_at=now(),outcome=p_outcome,provider_message_id=p_provider_id,error_code=p_error WHERE id=p_token;
  UPDATE public.email_outbox SET status=CASE WHEN p_outcome='accepted' THEN 'sent' WHEN p_outcome='unknown' THEN 'unknown' ELSE 'failed' END,
    provider_message_id=CASE WHEN p_outcome='accepted' THEN p_provider_id ELSE provider_message_id END,
    sent_at=CASE WHEN p_outcome='accepted' THEN now() ELSE sent_at END,
    delivery_status=CASE WHEN p_outcome='accepted' THEN coalesce(delivery_status,'accepted') ELSE delivery_status END,
    dispatch_token=NULL,dispatch_expires_at=NULL,
    retryable=p_outcome='failed' AND p_retryable,
    retry_count=retry_count+CASE WHEN p_outcome='accepted' THEN 0 ELSE 1 END,
    last_error=CASE WHEN p_outcome='accepted' THEN NULL ELSE coalesce(p_error,'EMAIL_OUTCOME_UNKNOWN') END,
    next_dispatch_at=now()+make_interval(mins=>least(60,5*(1<<least(retry_count,4)))) WHERE id=p_id;
  UPDATE public.email_dispatch_control SET lease_token=NULL,lease_expires_at=NULL WHERE singleton AND lease_token=p_token;
  IF p_outcome='accepted' THEN
    IF o.status='unknown' THEN
      UPDATE public.email_outbox SET status='superseded',retryable=false,last_error='ORIGINAL_PROVIDER_ACCEPTED'
        WHERE replaces_id=o.id AND status IN ('pending','failed') AND first_dispatch_at IS NULL;
    END IF;
    PERFORM public.refresh_email_delivery(p_provider_id);
  END IF;
  RETURN true;
END $$;

CREATE FUNCTION public.record_email_delivery(p_event_id text,p_provider_id text,p_type text,p_occurred_at timestamptz,p_outbox_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE o public.email_outbox%ROWTYPE; reconciled_id uuid;
BEGIN
  PERFORM 1 FROM public.email_dispatch_control WHERE singleton FOR UPDATE;
  IF p_event_id IS NULL OR char_length(p_event_id) NOT BETWEEN 1 AND 200 OR p_provider_id IS NULL
    OR char_length(p_provider_id) NOT BETWEEN 1 AND 200 OR p_occurred_at IS NULL OR p_occurred_at>now()+interval '5 minutes'
    OR p_type IS NULL OR p_type NOT IN ('email.sent','email.delivered','email.delivery_delayed','email.failed','email.bounced','email.complained','email.suppressed') THEN RETURN false; END IF;
  INSERT INTO public.email_provider_events(event_id,provider_message_id,event_type,occurred_at)
    VALUES(p_event_id,p_provider_id,p_type,p_occurred_at) ON CONFLICT(event_id) DO NOTHING;
  IF NOT FOUND THEN
    RETURN EXISTS(SELECT 1 FROM public.email_provider_events WHERE event_id=p_event_id
      AND provider_message_id=p_provider_id AND event_type=p_type AND occurred_at=p_occurred_at);
  END IF;
  -- Signed outbox tag can reconcile a webhook that raced ahead of the API response.
  IF p_outbox_id IS NOT NULL THEN
    SELECT * INTO o FROM public.email_outbox WHERE id=p_outbox_id FOR UPDATE;
    IF FOUND AND o.provider_message_id IS NULL AND o.message_ciphertext IS NOT NULL
      AND EXISTS(SELECT 1 FROM public.email_dispatch_attempts WHERE outbox_id=o.id AND mode='live' AND request_started_at IS NOT NULL)
      AND o.status IN ('sending','unknown','failed') THEN
      reconciled_id:=o.id;
      UPDATE public.email_outbox SET status='sent',provider_message_id=p_provider_id,sent_at=coalesce(sent_at,p_occurred_at),
        retryable=false,last_error=NULL,dispatch_token=NULL,dispatch_expires_at=NULL,delivery_status='accepted' WHERE id=o.id;
      UPDATE public.email_dispatch_attempts SET outcome='accepted',provider_message_id=p_provider_id,finished_at=now(),error_code=NULL
        WHERE id=o.dispatch_token AND request_started_at IS NOT NULL;
      UPDATE public.email_dispatch_control SET lease_token=NULL,lease_expires_at=NULL WHERE singleton AND lease_token=o.dispatch_token;
    END IF;
  END IF;
  -- Stop an unstarted replacement only when this event newly resolves an uncertain
  -- original. Do not cancel an intentional resend of a previously accepted message.
  UPDATE public.email_outbox replacement SET status='superseded',retryable=false,last_error='ORIGINAL_PROVIDER_ACCEPTED'
    WHERE replacement.status IN ('pending','failed') AND replacement.first_dispatch_at IS NULL
      AND replacement.replaces_id=reconciled_id;
  PERFORM public.refresh_email_delivery(p_provider_id);
  RETURN true;
END $$;

-- Recovery tokens are encrypted in the queue and become usable only when claimed.
CREATE FUNCTION public.queue_application_recovery(p_id uuid,p_email text,p_email_key text,p_reference text,p_token_hash text,p_private_payload text,p_limit integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_contacts jsonb;
BEGIN
  IF coalesce(char_length(p_email),0) NOT BETWEEN 5 AND 160 OR p_email<>lower(btrim(p_email))
     OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR coalesce(p_email_key,'') !~ '^[a-f0-9]{24}$' OR coalesce(p_token_hash,'') !~ '^[a-f0-9]{64}$'
     OR (p_reference IS NOT NULL AND p_reference !~ '^LNA-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$') THEN RETURN false; END IF;
  IF p_id IS NULL OR p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 10000
    OR p_private_payload IS NULL OR p_private_payload !~ '^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'
    OR octet_length(p_private_payload)>4096 THEN RETURN false; END IF;
  -- Cooldown and queue bound are shared across instances; send budgets are claimed later.
  PERFORM pg_advisory_xact_lock(hashtextextended('lna:application-recovery:delivery-budget',0));
  IF EXISTS (SELECT 1 FROM public.application_recovery_requests WHERE email_key=p_email_key AND created_at>now()-interval '10 minutes')
    OR (SELECT count(*) FROM public.application_recovery_requests WHERE created_at>=now()-interval '24 hours')>=p_limit THEN RETURN false; END IF;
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
  INSERT INTO public.application_recovery_requests(token_hash,email_key,contacts,expires_at) VALUES(p_token_hash,p_email_key,v_contacts,now());
  INSERT INTO public.email_outbox(id,enrollment_id,template,recipient_email,idempotency_key,payload,recovery_token_hash,private_payload)
    VALUES(p_id,(v_contacts->0->>'id')::uuid,'application_recovery',p_email,'recovery:'||p_id::text,'{}',p_token_hash,p_private_payload);
  RETURN true;
END; $$;

-- Preserve financial lifecycle code; update only its email-attempt guard.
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
  IF EXISTS(SELECT 1 FROM public.email_outbox WHERE enrollment_id=v_enrollment.id
      AND status='sending' AND dispatch_expires_at>now()) THEN RETURN 'CONFIRMATION_PENDING'; END IF;
  -- A manual payment must be verified or rejected before cancellation; do not hide unresolved proof.
  IF (v_enrollment.applicant_payment_submitted OR v_enrollment.staff_payment_recorded_by IS NOT NULL)
    AND v_enrollment.payment_status IN ('pending_verification','review_hold') THEN RETURN 'MANUAL_REVIEW_REQUIRED'; END IF;
  -- Serialize against claims. Never cancel a message that may have been accepted by the provider.
  PERFORM 1 FROM public.email_outbox WHERE enrollment_id=v_enrollment.id
    AND template IN ('enrollment_confirmed_paid','enrollment_confirmed_free') ORDER BY id FOR UPDATE NOWAIT;
  IF EXISTS (SELECT 1 FROM public.email_outbox WHERE enrollment_id=v_enrollment.id
    AND template IN ('enrollment_confirmed_paid','enrollment_confirmed_free')
    AND ((status='sending' AND dispatch_expires_at>now()) OR (status IN ('pending','failed')
      AND NOT EXISTS(SELECT 1 FROM public.email_dispatch_attempts a WHERE a.outbox_id=email_outbox.id AND a.outcome IN ('failed','preparation_failed'))
      AND (status='failed' OR first_dispatch_at IS NOT NULL OR dispatch_token IS NOT NULL OR dispatch_expires_at IS NOT NULL
        OR provider_message_id IS NOT NULL OR sent_at IS NOT NULL OR retry_count>0 OR last_error IS NOT NULL)))) THEN RETURN 'CONFIRMATION_PENDING'; END IF;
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

-- Unknown sends remain evidence, not an admission/contact state lock.
CREATE OR REPLACE FUNCTION public.correct_staff_admission_contact(p_actor uuid,p_id uuid,p_revision timestamptz,
  p_name text,p_email text,p_phone text,p_reason text,p_attested boolean)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public SET lock_timeout='2s' AS $$
DECLARE v_old public.enrollments%ROWTYPE; v_student public.students%ROWTYPE; v_link uuid;
  v_email text:=lower(btrim(p_email)); v_name text:=btrim(p_name); v_claim uuid;
BEGIN
  PERFORM public.require_staff_actor(p_actor,ARRAY['admin','super_admin'],'STAFF_ENROLLMENT_FORBIDDEN');
  IF p_attested IS DISTINCT FROM true OR coalesce(char_length(btrim(p_reason)),0) NOT BETWEEN 1 AND 500
     OR coalesce(char_length(v_name),0) NOT BETWEEN 2 AND 120 OR coalesce(char_length(v_email),0) NOT BETWEEN 5 AND 160
     OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR coalesce(p_phone,'') !~ '^01[3-9][0-9]{8}$' THEN RETURN 'INVALID'; END IF;
  SELECT * INTO v_old FROM public.enrollments WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR v_old.archived_at IS NOT NULL THEN RETURN 'NOT_FOUND'; END IF;
  IF v_old.updated_at IS DISTINCT FROM p_revision THEN RETURN 'STALE'; END IF;
  IF v_old.full_name=v_name AND lower(v_old.email::text)=v_email AND v_old.phone=p_phone THEN RETURN 'OK'; END IF;
  IF v_old.status IN ('pending','review_hold') OR EXISTS (SELECT 1 FROM public.payment_attempts WHERE enrollment_id=p_id AND status IN ('initiated','pending','review_hold'))
     OR EXISTS (SELECT 1 FROM public.email_outbox WHERE enrollment_id=p_id AND status='sending' AND dispatch_expires_at>now()) THEN RETURN 'WORK_IN_PROGRESS'; END IF;
  -- Serialize contact uniqueness with intake and transfer operations on the batch.
  PERFORM 1 FROM public.batches WHERE id=v_old.batch_id FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.enrollments e WHERE e.batch_id=v_old.batch_id AND e.id<>p_id
    AND (lower(e.email::text)=v_email OR e.phone=p_phone)
    AND (e.status IN ('application_in_process','pending','confirmed','review_hold') OR EXISTS (
      SELECT 1 FROM public.payment_attempts pa WHERE pa.enrollment_id=e.id AND pa.status IN ('initiated','pending','review_hold')))) THEN RETURN 'DUPLICATE'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('lna:student:'||v_email||':'||p_phone,0));
  SELECT student_id INTO v_claim FROM public.student_contacts WHERE email=v_email AND phone=p_phone;
  SELECT student_id INTO v_link FROM public.student_enrollment_links WHERE enrollment_id=p_id;
  IF v_link IS NOT NULL THEN
    SELECT * INTO v_student FROM public.students WHERE id=v_link FOR SHARE;
    IF v_student.archived_at IS NOT NULL OR v_claim IS DISTINCT FROM v_link OR v_student.email<>v_email OR v_student.phone<>p_phone THEN RETURN 'STUDENT_CONTACT_FIRST'; END IF;
  ELSIF EXISTS (SELECT 1 FROM public.student_contacts WHERE email=lower(v_old.email::text) AND phone=v_old.phone AND student_id IS DISTINCT FROM v_claim) THEN
    RETURN 'DUPLICATE';
  END IF;
  UPDATE public.enrollments SET full_name=v_name,email=v_email,phone=p_phone WHERE id=p_id;
  PERFORM public.record_staff_audit_event(p_actor,ARRAY['admin','super_admin'],'staff_corrected_admission_contact','enrollments',p_id::text,
    'batch',v_old.batch_id,NULL,btrim(p_reason),
    jsonb_build_object('full_name',v_old.full_name,'email',v_old.email::text,'phone',v_old.phone),
    jsonb_build_object('full_name',v_name,'email',v_email,'phone',p_phone));
  RETURN 'OK';
EXCEPTION WHEN lock_not_available OR deadlock_detected THEN RETURN 'BUSY';
  WHEN unique_violation THEN RETURN 'DUPLICATE';
END; $$;

CREATE FUNCTION public.manage_staff_admission_with_notice(p_actor_id uuid,p_enrollment_id uuid,p_revision timestamptz,
  p_operation text,p_reason text,p_destination_id uuid,p_destination_revision timestamptz,p_attested boolean,p_notify boolean)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public SET lock_timeout='3s' AS $$
DECLARE result text; e public.enrollments%ROWTYPE; src public.enrollments%ROWTYPE; c public.courses%ROWTYPE; b public.batches%ROWTYPE; v_id uuid;
BEGIN
  IF p_notify IS NULL THEN RETURN 'INVALID'; END IF;
  result:=public.manage_staff_admission_lifecycle(p_actor_id,p_enrollment_id,p_revision,p_operation,p_reason,p_destination_id,p_destination_revision,p_attested);
  IF result<>'OK' THEN RETURN result; END IF;
  UPDATE public.email_outbox SET status='superseded',retryable=false,last_error='ADMISSION_STATE_CHANGED'
    WHERE enrollment_id=p_enrollment_id AND template IN ('admission_moved','admission_cancelled')
      AND status IN ('pending','failed');
  IF NOT p_notify THEN RETURN result; END IF;
  SELECT * INTO src FROM public.enrollments WHERE id=p_enrollment_id;
  IF p_operation='transfer' THEN SELECT * INTO e FROM public.enrollments WHERE moved_from_id=src.id;
  ELSE e:=src; END IF;
  SELECT * INTO c FROM public.courses WHERE id=e.course_id;
  SELECT * INTO b FROM public.batches WHERE id=e.batch_id;
  INSERT INTO public.email_outbox(enrollment_id,template,recipient_email,idempotency_key,payload)
    VALUES(e.id,CASE WHEN p_operation='transfer' THEN 'admission_moved' ELSE 'admission_cancelled' END,e.email,
      'notice:'||p_operation||':'||src.id::text,
      jsonb_build_object('public_ref',e.public_ref,'full_name',e.full_name,'course_title',c.title,'batch_name',b.name,
        'start_date',b.start_date,'venue',coalesce(b.venue,c.venue),'previous_public_ref',src.public_ref))
    ON CONFLICT(idempotency_key) DO NOTHING RETURNING id INTO v_id;
  IF v_id IS NOT NULL THEN
    PERFORM public.record_staff_audit_event(p_actor_id,ARRAY['admin','super_admin'],'staff_queued_admission_notice','email_outbox',v_id::text,
      'batch',e.batch_id,NULL,'Notice explicitly selected with admission change',NULL,jsonb_build_object('template',p_operation,'enrollment_id',e.id));
  END IF;
  RETURN result;
END $$;

CREATE FUNCTION public.reconcile_email_contact(p_enrollment_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public SET lock_timeout='2s' AS $$
DECLARE o public.email_outbox%ROWTYPE; current_contact jsonb; v_new uuid;
BEGIN
  current_contact:=public.email_contact_snapshot(p_enrollment_id);
  FOR o IN SELECT * FROM public.email_outbox WHERE enrollment_id=p_enrollment_id
      AND template<>'application_recovery' AND status IN ('pending','failed','sending') ORDER BY id FOR UPDATE NOWAIT LOOP
    IF public.email_contact_matches(o.contact_snapshot,o.recipient_email::text) THEN CONTINUE; END IF;
    IF o.status='sending' AND o.dispatch_expires_at>now() THEN RAISE EXCEPTION 'EMAIL_CONTACT_BUSY' USING ERRCODE='55P03'; END IF;
    IF o.status='sending' THEN
      UPDATE public.email_outbox SET status='unknown',retryable=false,last_error='EMAIL_CONTACT_CHANGED_DURING_UNKNOWN_SEND' WHERE id=o.id;
      CONTINUE;
    END IF;
    -- Unclassified legacy evidence is never automatically recreated.
    IF o.first_dispatch_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.email_dispatch_attempts a
        WHERE a.outbox_id=o.id AND a.outcome IN ('failed','preparation_failed')) THEN CONTINUE; END IF;
    UPDATE public.email_outbox SET status='superseded',retryable=false,last_error='EMAIL_CONTACT_SUPERSEDED' WHERE id=o.id;
    IF current_contact IS NOT NULL THEN
      INSERT INTO public.email_outbox(enrollment_id,template,recipient_email,idempotency_key,payload,replaces_id)
        VALUES(o.enrollment_id,o.template,current_contact->>'email','contact:'||o.id::text||':'||gen_random_uuid()::text,o.payload,o.id)
        ON CONFLICT(replaces_id) WHERE replaces_id IS NOT NULL DO NOTHING RETURNING id INTO v_new;
      INSERT INTO public.audit_events(actor_role,action,target_entity,target_id,audit_scope,batch_id,after_state)
        VALUES('system','email_contact_reconciled','email_outbox',o.id::text,'batch',(SELECT batch_id FROM public.enrollments WHERE id=o.enrollment_id),jsonb_build_object('replacement_id',v_new,'enrollment_id',o.enrollment_id));
    END IF;
  END LOOP;
END $$;
CREATE FUNCTION public.reconcile_email_contact_trigger() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE v_id uuid;
BEGIN
  IF NEW.recovery_contact_version=OLD.recovery_contact_version THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME='enrollments' THEN PERFORM public.reconcile_email_contact(NEW.id);
  ELSE
    FOR v_id IN SELECT enrollment_id FROM public.student_enrollment_links WHERE student_id=NEW.id ORDER BY enrollment_id LOOP
      PERFORM public.reconcile_email_contact(v_id);
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_reconcile_enrollment_email AFTER UPDATE OF email,phone,full_name,archived_at ON public.enrollments
  FOR EACH ROW EXECUTE FUNCTION public.reconcile_email_contact_trigger();
CREATE TRIGGER trg_reconcile_student_email AFTER UPDATE OF email,phone,full_name,archived_at ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.reconcile_email_contact_trigger();

CREATE FUNCTION public.read_live_payment_receipt(p_enrollment_id uuid,p_version bigint,p_student_id uuid,p_student_version bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE contact jsonb; receipt jsonb;
BEGIN
  contact:=public.email_contact_snapshot(p_enrollment_id);
  IF contact IS NULL OR contact->>'version' IS DISTINCT FROM p_version::text
    OR contact->>'student_id' IS DISTINCT FROM p_student_id::text
    OR contact->>'student_version' IS DISTINCT FROM p_student_version::text THEN RETURN NULL; END IF;
  SELECT r.snapshot INTO receipt FROM public.payment_receipts r JOIN public.enrollments e ON e.id=r.enrollment_id
    WHERE e.id=p_enrollment_id AND e.collection_origin_id IS NULL AND NOT e.is_dev_fixture
      AND NOT coalesce((r.snapshot->>'is_test')::boolean,false) AND e.payment_status='verified';
  RETURN receipt;
END $$;
CREATE FUNCTION public.redeem_application_recovery_with_receipts(p_token_hash text) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb; scopes jsonb;
BEGIN
  result:=public.redeem_application_recovery(p_token_hash);
  IF result IS NULL THEN RETURN NULL; END IF;
  -- Only records authorized by the consumed token can mint a receipt grant. Financial owner
  -- must share the currently verified contact; the original immutable receipt is returned.
  SELECT coalesce(jsonb_agg(jsonb_build_object('reference',e.public_ref,'scope',jsonb_build_object(
    'enrollment_id',origin.id,'version',contact->>'version','student_id',contact->>'student_id','student_version',contact->>'student_version'))),'[]'::jsonb)
    INTO scopes FROM jsonb_array_elements(result->'applications') authorized
    JOIN public.enrollments e ON e.public_ref=authorized->>'reference'
    JOIN public.enrollments origin ON origin.id=coalesce(e.collection_origin_id,e.id)
    JOIN public.payment_receipts receipt ON receipt.enrollment_id=origin.id
    CROSS JOIN LATERAL (SELECT public.email_contact_snapshot(origin.id) AS contact) owner_contact
    WHERE contact IS NOT NULL AND contact->>'email'=(public.email_contact_snapshot(e.id)->>'email')
      AND NOT origin.is_dev_fixture AND NOT coalesce((receipt.snapshot->>'is_test')::boolean,false)
      AND origin.payment_status='verified';
  RETURN result || jsonb_build_object('receipt_scopes',scopes);
END $$;

CREATE FUNCTION public.list_staff_email_queue(p_actor uuid,p_status text DEFAULT '',p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE rows jsonb; total bigint;
BEGIN
  PERFORM public.require_staff_actor(p_actor,ARRAY['admin','super_admin'],'STAFF_EMAIL_FORBIDDEN');
  IF p_status IS NULL OR p_status NOT IN ('','pending','sending','sent','failed','unknown','superseded','attention') THEN RAISE EXCEPTION 'EMAIL_FILTER_INVALID'; END IF;
  PERFORM public.expire_email_claims();
  SELECT count(*) INTO total FROM public.email_outbox o WHERE p_status='' OR o.status=p_status
    OR (p_status='attention' AND (o.status IN ('unknown','failed') OR o.delivery_status IN ('bounced','complained','suppressed','failed')
      OR (o.status='pending' AND public.email_eligibility(o.id,true)<>'eligible')));
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC,x.id),'[]'::jsonb) INTO rows FROM (
    SELECT o.id,o.enrollment_id,e.public_ref,o.template,o.recipient_email::text AS recipient_email,o.status,o.delivery_status,
      o.delivery_occurred_at,o.retry_count,o.retryable,o.last_error,o.provider_message_id,o.sent_at,o.created_at,o.updated_at,
      o.reviewed_at,o.review_reason,o.replaces_id,
      public.email_eligibility(o.id,true) AS eligibility,
      (SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.claimed_at DESC),'[]'::jsonb) FROM (
        SELECT claimed_at,request_started_at,finished_at,outcome,mode,error_code,provider_message_id FROM public.email_dispatch_attempts
          WHERE outbox_id=o.id ORDER BY claimed_at DESC LIMIT 10) a) AS attempts
    FROM public.email_outbox o JOIN public.enrollments e ON e.id=o.enrollment_id
    WHERE p_status='' OR o.status=p_status OR (p_status='attention' AND (o.status IN ('unknown','failed')
      OR o.delivery_status IN ('bounced','complained','suppressed','failed')
      OR (o.status='pending' AND public.email_eligibility(o.id,true)<>'eligible')))
    ORDER BY o.created_at DESC,o.id LIMIT 25 OFFSET least(greatest(coalesce(p_offset,0),0),100000)
  ) x;
  RETURN jsonb_build_object('rows',rows,'total',total,'last_worker_at',(SELECT last_worker_at FROM public.email_dispatch_control WHERE singleton),
    'live_claims_24h',(SELECT count(*) FROM public.email_dispatch_attempts WHERE mode='live' AND claimed_at>=now()-interval '24 hours'));
END $$;
CREATE FUNCTION public.manage_staff_email(p_actor uuid,p_id uuid,p_revision timestamptz,p_operation text,p_reason text,p_confirmed boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public SET lock_timeout='2s' AS $$
DECLARE o public.email_outbox%ROWTYPE; v_id uuid; v_replacement uuid; v_reason text; v_op text;
BEGIN
  PERFORM public.require_staff_actor(p_actor,ARRAY['admin','super_admin'],'STAFF_EMAIL_FORBIDDEN');
  IF p_operation IS NULL OR p_operation NOT IN ('send_pending','retry','review','resend') THEN RETURN jsonb_build_object('status','invalid'); END IF;
  SELECT enrollment_id INTO v_id FROM public.email_outbox WHERE id=p_id;
  PERFORM 1 FROM public.enrollments WHERE id=v_id FOR SHARE;
  SELECT * INTO o FROM public.email_outbox WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','missing'); END IF;
  IF p_revision IS NULL OR o.updated_at IS DISTINCT FROM p_revision THEN RETURN jsonb_build_object('status','stale'); END IF;
  IF o.status='sending' THEN RETURN jsonb_build_object('status','busy'); END IF;
  v_reason:=nullif(btrim(p_reason),'');
  IF p_operation IN ('review','resend') AND (p_confirmed IS DISTINCT FROM true OR coalesce(char_length(v_reason),0) NOT BETWEEN 5 AND 500) THEN RETURN jsonb_build_object('status','review_required'); END IF;
  v_id:=o.id;
  IF p_operation='review' THEN
    IF o.status<>'unknown' THEN RETURN jsonb_build_object('status','ineligible'); END IF;
    UPDATE public.email_outbox SET reviewed_at=now(),review_reason=v_reason WHERE id=o.id;
  ELSIF p_operation='resend' THEN
    IF o.template='application_recovery' OR o.status NOT IN ('sent','unknown','failed') THEN RETURN jsonb_build_object('status','ineligible'); END IF;
    IF public.email_eligibility(o.id,true)<>'eligible' THEN RETURN jsonb_build_object('status','ineligible'); END IF;
    SELECT id INTO v_replacement FROM public.email_outbox WHERE replaces_id=o.id;
    IF FOUND THEN RETURN jsonb_build_object('status','already_replaced','id',v_replacement); END IF;
    v_id:=gen_random_uuid();
    INSERT INTO public.email_outbox(id,enrollment_id,template,recipient_email,idempotency_key,payload,replaces_id)
      VALUES(v_id,o.enrollment_id,o.template,o.recipient_email,'manual:'||v_id::text,o.payload,o.id);
    UPDATE public.email_outbox SET reviewed_at=now(),review_reason=v_reason,
      status=CASE WHEN status='failed' THEN 'superseded' ELSE status END,retryable=false WHERE id=o.id;
  ELSE
    IF (p_operation='send_pending' AND o.status<>'pending') OR (p_operation='retry' AND o.status<>'failed') THEN RETURN jsonb_build_object('status','ineligible'); END IF;
    IF public.email_eligibility(o.id,true)<>'eligible' THEN RETURN jsonb_build_object('status','ineligible'); END IF;
    IF p_operation='retry' AND NOT EXISTS(SELECT 1 FROM public.email_dispatch_attempts WHERE outbox_id=o.id AND outcome IN ('failed','preparation_failed')) THEN RETURN jsonb_build_object('status','review_required'); END IF;
    IF o.message_expires_at IS NOT NULL AND o.message_expires_at<=now() THEN RETURN jsonb_build_object('status','expired_message'); END IF;
    UPDATE public.email_outbox SET next_dispatch_at=now(),retryable=(p_operation='retry'),retry_count=0 WHERE id=o.id;
  END IF;
  PERFORM public.record_staff_audit_event(p_actor,ARRAY['admin','super_admin'],'staff_email_'||p_operation,'email_outbox',o.id::text,
    'batch',(SELECT batch_id FROM public.enrollments WHERE id=o.enrollment_id),NULL,
    coalesce(v_reason,'Dispatch existing email intent'),jsonb_build_object('status',o.status),jsonb_build_object('id',v_id,'operation',p_operation));
  RETURN jsonb_build_object('status','ok','id',v_id);
EXCEPTION WHEN lock_not_available OR deadlock_detected THEN RETURN jsonb_build_object('status','busy');
END $$;
CREATE FUNCTION public.select_staff_email_work(p_actor uuid,p_operation text) RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
BEGIN
  PERFORM public.require_staff_actor(p_actor,ARRAY['admin','super_admin'],'STAFF_EMAIL_FORBIDDEN');
  IF p_operation IS NULL OR p_operation NOT IN ('send_pending','retry_failed') THEN RAISE EXCEPTION 'EMAIL_OPERATION_INVALID'; END IF;
  PERFORM public.expire_email_claims();
  PERFORM public.record_staff_audit_event(p_actor,ARRAY['admin','super_admin'],'staff_email_batch_dispatch','email_outbox','queue',
    'global',NULL,NULL,'Bounded dispatch of eligible existing intents',NULL,jsonb_build_object('operation',p_operation));
  RETURN QUERY SELECT o.id FROM public.email_outbox o WHERE
    ((p_operation='send_pending' AND o.status='pending') OR (p_operation='retry_failed' AND o.status='failed' AND o.retryable))
    AND o.retry_count<5 AND o.next_dispatch_at<=now() AND public.email_eligibility(o.id,true)='eligible'
    ORDER BY o.priority,o.created_at,o.id LIMIT 8;
END $$;

-- Keep legacy isolated tests working; old deployed live workers fail closed after migration.
CREATE OR REPLACE FUNCTION public.claim_confirmation_email(p_id uuid,p_live boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE result jsonb; receipt jsonb;
BEGIN
  IF p_live IS DISTINCT FROM false THEN RETURN jsonb_build_object('status','worker_upgrade_required'); END IF;
  result:=public.claim_operational_email(p_id,false,0,0,0,0,1000);
  IF result->>'status'='claimed' THEN
    SELECT r.snapshot INTO receipt FROM public.payment_receipts r JOIN public.email_outbox o ON o.enrollment_id=r.enrollment_id WHERE o.id=p_id;
    result:=result || jsonb_build_object('receipt',receipt);
  END IF;
  RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.finish_confirmation_email(p_id uuid,p_token uuid,p_provider_id text,p_error text) RETURNS boolean
LANGUAGE sql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
  SELECT public.finish_operational_email(p_id,p_token,CASE WHEN p_provider_id IS NULL THEN 'unknown' ELSE 'accepted' END,
    p_provider_id,CASE WHEN p_provider_id IS NULL THEN 'LEGACY_SEND_REQUIRES_REVIEW' ELSE NULL END,false)
$$;

-- Every new RPC is server-only. Staff RPCs additionally verify the authoritative actor.
DO $$ DECLARE f record; BEGIN
  FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('email_contact_snapshot','email_contact_matches','capture_email_contact',
      'email_eligibility','expire_email_claims','list_operational_email_ids','claim_operational_email','prepare_operational_email',
      'begin_operational_email_request','refresh_email_delivery','finish_operational_email','record_email_delivery',
      'queue_application_recovery','manage_staff_admission_with_notice','reconcile_email_contact','reconcile_email_contact_trigger',
      'read_live_payment_receipt','redeem_application_recovery_with_receipts','list_staff_email_queue','manage_staff_email','select_staff_email_work') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',f.signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',f.signature);
  END LOOP;
END $$;
NOTIFY pgrst,'reload schema';
COMMIT;
