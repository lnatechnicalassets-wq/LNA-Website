-- PAY-13 / D27 / D41: paid confirmation attachment and owner-approved checkout download.
-- Expand-only M33; preserve the frozen message and all financial records.
BEGIN;
ALTER TABLE public.email_outbox
  DROP CONSTRAINT email_outbox_ciphertext_size,
  ADD CONSTRAINT email_outbox_ciphertext_size CHECK (
    octet_length(message_ciphertext)<=(CASE WHEN message_ciphertext LIKE 'v2.%' THEN 1400000 ELSE 360000 END)
    AND octet_length(private_payload)<=4096);

CREATE OR REPLACE FUNCTION public.prepare_operational_email(p_id uuid,p_token uuid,p_ciphertext text,p_expires_at timestamptz)
RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE o public.email_outbox%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.email_outbox WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR o.status<>'sending' OR o.dispatch_token IS DISTINCT FROM p_token OR o.dispatch_expires_at<=now() THEN RETURN NULL; END IF;
  IF o.message_ciphertext IS NOT NULL THEN RETURN o.message_ciphertext; END IF;
  IF p_ciphertext IS NULL OR p_ciphertext !~ '^v[12]\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'
    OR (p_ciphertext LIKE 'v2.%' AND o.template<>'enrollment_confirmed_paid')
    OR octet_length(p_ciphertext)>(CASE WHEN p_ciphertext LIKE 'v2.%' THEN 1400000 ELSE 360000 END) OR p_expires_at IS NULL OR p_expires_at<=now() OR p_expires_at>now()+interval '21 hours' THEN RETURN NULL; END IF;
  UPDATE public.email_outbox SET message_ciphertext=p_ciphertext,message_expires_at=p_expires_at WHERE id=p_id;
  RETURN p_ciphertext;
END $$;

CREATE FUNCTION public.read_operational_email_receipt(p_id uuid,p_token uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE o public.email_outbox%ROWTYPE; v_live boolean; r jsonb;
BEGIN
  SELECT * INTO o FROM public.email_outbox WHERE id=p_id;
  IF NOT FOUND OR o.status<>'sending' OR o.dispatch_token IS DISTINCT FROM p_token
    OR o.dispatch_expires_at<=now() OR o.template <> 'enrollment_confirmed_paid' THEN RETURN NULL; END IF;
  SELECT mode='live' INTO v_live FROM public.email_dispatch_attempts WHERE id=p_token AND outbox_id=p_id AND outcome='claimed';
  IF NOT FOUND OR public.email_eligibility(p_id,v_live)<>'eligible' THEN RETURN NULL; END IF;
  SELECT snapshot INTO r FROM public.payment_receipts WHERE enrollment_id=o.enrollment_id;
  RETURN r;
END $$;

-- Called only after the server verifies the short-lived browser grant issued at
-- original checkout. The student link is established at confirmation, so check
-- both the captured enrollment version and the current canonical contact.
CREATE FUNCTION public.read_checkout_payment_receipt(p_enrollment_id uuid,p_version bigint)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $$
  SELECT r.snapshot FROM public.payment_receipts r
  JOIN public.enrollments e ON e.id=r.enrollment_id
  JOIN public.student_enrollment_links l ON l.enrollment_id=e.id
  JOIN public.students s ON s.id=l.student_id
  WHERE e.id=p_enrollment_id AND e.recovery_contact_version=p_version
    AND e.status='confirmed' AND e.payment_status='verified' AND e.payable_poisha>0
    AND e.collection_origin_id IS NULL AND e.archived_at IS NULL AND NOT e.is_dev_fixture
    AND s.archived_at IS NULL AND lower(btrim(s.email::text))=lower(btrim(e.email::text))
    AND s.phone=e.phone AND s.updated_at<=e.confirmed_at
    AND r.snapshot->>'public_ref'=e.public_ref
    AND r.snapshot->>'collected_poisha'=e.payable_poisha::text
    AND NOT coalesce((r.snapshot->>'is_test')::boolean,false)
$$;
REVOKE ALL ON FUNCTION public.read_operational_email_receipt(uuid,uuid),
  public.read_checkout_payment_receipt(uuid,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.read_operational_email_receipt(uuid,uuid),
  public.read_checkout_payment_receipt(uuid,bigint) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
