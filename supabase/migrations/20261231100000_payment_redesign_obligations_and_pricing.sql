-- =============================================================================
-- Migration: 20261231100000_payment_redesign_obligations_and_pricing
-- Authority: ADR 0016, ADR 0009, AGENTS.md Rules R5, R8, R9, R10
-- Scope:
--   1. Versioned batch commercial pricing & payment configurations (batch_pricing_versions)
--   2. Per-enrollment immutable financial obligations & status (enrollment_financial_agreements)
--   3. Append-only verified payment collections & per-collection receipts (payment_collections)
--   4. Backward-compatible columns on payment_attempts, email_outbox, and enrollments
--   5. Server-only RPCs for pricing publishing, checked public checkout v2, cutoff-enforced
--      retry v2, authorized balance settlement, multi-collection confirm_payment(), and receipts
-- Forward-only migration: never modify applied migrations.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Tables: Versioned Batch Pricing, Financial Agreements, Payment Collections
-- -----------------------------------------------------------------------------

CREATE TABLE public.batch_pricing_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.batches(id) ON DELETE RESTRICT,
  version_number integer NOT NULL CHECK (version_number > 0),
  is_current boolean NOT NULL DEFAULT true,
  regular_fee_poisha bigint NOT NULL CHECK (regular_fee_poisha >= 0),
  early_bird_fee_poisha bigint CHECK (
    early_bird_fee_poisha IS NULL
    OR (early_bird_fee_poisha >= 0 AND early_bird_fee_poisha <= regular_fee_poisha)
  ),
  early_bird_starts_at timestamptz,
  early_bird_ends_at timestamptz,
  booking_enabled boolean NOT NULL DEFAULT false,
  booking_amount_poisha bigint CHECK (booking_amount_poisha IS NULL OR booking_amount_poisha > 0),
  balance_due_at timestamptz,
  full_payment_enabled boolean NOT NULL DEFAULT true,
  installments_enabled boolean NOT NULL DEFAULT false,
  early_bird_installment_poisha bigint CHECK (
    early_bird_installment_poisha IS NULL OR early_bird_installment_poisha > 0
  ),
  regular_installment_poisha bigint CHECK (
    regular_installment_poisha IS NULL OR regular_installment_poisha > 0
  ),
  installment_due_at timestamptz,
  installment_plan jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(installment_plan) = 'object'),
  change_reason text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT batch_pricing_unique_version UNIQUE (batch_id, version_number),
  CONSTRAINT batch_pricing_window_ordered CHECK (
    early_bird_starts_at IS NULL
    OR early_bird_ends_at IS NULL
    OR early_bird_ends_at > early_bird_starts_at
  ),
  CONSTRAINT batch_pricing_booking_consistency CHECK (
    NOT booking_enabled
    OR (
      booking_amount_poisha IS NOT NULL
      AND booking_amount_poisha > 0
      AND (
        regular_fee_poisha = 0
        OR booking_amount_poisha < coalesce(early_bird_fee_poisha, regular_fee_poisha)
      )
    )
  ),
  CONSTRAINT batch_pricing_installment_consistency CHECK (
    NOT installments_enabled
    OR (
      installment_due_at IS NOT NULL
      AND (early_bird_fee_poisha IS NULL OR (
        early_bird_installment_poisha IS NOT NULL AND early_bird_installment_poisha < early_bird_fee_poisha
      ))
      AND (regular_fee_poisha = 0 OR (
        regular_installment_poisha IS NOT NULL AND regular_installment_poisha < regular_fee_poisha
      ))
    )
  )
);

CREATE UNIQUE INDEX idx_batch_pricing_current
  ON public.batch_pricing_versions (batch_id)
  WHERE is_current;

CREATE INDEX idx_batch_pricing_batch_created
  ON public.batch_pricing_versions (batch_id, version_number DESC);

ALTER TABLE public.batch_pricing_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.batch_pricing_versions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.batch_pricing_versions TO service_role;
GRANT SELECT ON TABLE public.batch_pricing_versions TO anon, authenticated;

CREATE POLICY "Public read current pricing of visible batches"
  ON public.batch_pricing_versions
  FOR SELECT
  TO anon, authenticated
  USING (
    is_current
    AND EXISTS (
      SELECT 1
      FROM public.batches b
      JOIN public.courses c ON c.id = b.course_id
      WHERE b.id = batch_pricing_versions.batch_id
        AND b.archived_at IS NULL
        AND b.status IN ('upcoming', 'open_for_enrollment', 'in_progress', 'completed')
        AND c.status = 'published'
        AND c.archived_at IS NULL
    )
  );

CREATE TABLE public.enrollment_financial_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL UNIQUE REFERENCES public.enrollments(id) ON DELETE CASCADE,
  pricing_version_id uuid REFERENCES public.batch_pricing_versions(id) ON DELETE RESTRICT,
  payment_option text NOT NULL CHECK (
    payment_option IN ('free', 'booking', 'full_payment', 'installment', 'manual_staff', 'waiver')
  ),
  pricing_tier text NOT NULL CHECK (
    pricing_tier IN ('free', 'early_bird', 'regular', 'standard', 'staff_override')
  ),
  agreed_total_fee_poisha bigint NOT NULL CHECK (agreed_total_fee_poisha >= 0),
  initial_payable_poisha bigint NOT NULL CHECK (
    initial_payable_poisha >= 0 AND initial_payable_poisha <= agreed_total_fee_poisha
  ),
  verified_paid_poisha bigint NOT NULL DEFAULT 0 CHECK (verified_paid_poisha >= 0),
  adjusted_poisha bigint NOT NULL DEFAULT 0 CHECK (adjusted_poisha >= 0),
  outstanding_poisha bigint NOT NULL CHECK (
    outstanding_poisha >= 0
    AND verified_paid_poisha + adjusted_poisha + outstanding_poisha = agreed_total_fee_poisha
  ),
  financial_status text NOT NULL CHECK (
    financial_status IN (
      'not_required',
      'awaiting_payment',
      'payment_initiated',
      'pending_verification',
      'payment_failed',
      'payment_cancelled',
      'booking_confirmed',
      'partially_paid',
      'fully_paid',
      'balance_overdue',
      'review_hold',
      'adjusted'
    )
  ),
  agreed_balance_due_at timestamptz,
  installment_schedule jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(installment_schedule) = 'array'),
  agreement_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(agreement_snapshot) = 'object'),
  agreed_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_financial_agreements_status_due
  ON public.enrollment_financial_agreements (financial_status, agreed_balance_due_at);

CREATE TRIGGER trg_financial_agreements_set_updated_at
  BEFORE UPDATE ON public.enrollment_financial_agreements
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.enrollment_financial_agreements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.enrollment_financial_agreements FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.enrollment_financial_agreements TO service_role;

CREATE TABLE public.payment_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES public.enrollments(id) ON DELETE RESTRICT,
  agreement_id uuid NOT NULL REFERENCES public.enrollment_financial_agreements(id) ON DELETE RESTRICT,
  payment_attempt_id uuid UNIQUE REFERENCES public.payment_attempts(id) ON DELETE RESTRICT,
  collection_seq integer NOT NULL CHECK (collection_seq > 0),
  collection_kind text NOT NULL CHECK (
    collection_kind IN ('booking', 'full_payment', 'balance_settlement', 'installment', 'staff_manual')
  ),
  collected_poisha bigint NOT NULL CHECK (collected_poisha > 0),
  payment_method text NOT NULL CHECK (payment_method IN ('bkash', 'bank_transfer', 'cash')),
  trx_id text,
  receipt_number text NOT NULL UNIQUE CHECK (receipt_number ~ '^LNA-R-[A-Z0-9-]+$'),
  receipt_snapshot jsonb NOT NULL CHECK (jsonb_typeof(receipt_snapshot) = 'object'),
  is_test boolean NOT NULL DEFAULT false,
  collected_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT payment_collections_enrollment_seq_unique UNIQUE (enrollment_id, collection_seq)
);

CREATE INDEX idx_payment_collections_enrollment_collected
  ON public.payment_collections (enrollment_id, collection_seq ASC);

ALTER TABLE public.payment_collections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payment_collections FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.payment_collections TO service_role;

-- -----------------------------------------------------------------------------
-- 2. Backward-Compatible Alterations to Existing Tables
-- -----------------------------------------------------------------------------

ALTER TABLE public.enrollments
  DROP CONSTRAINT enrollments_payment_status_valid,
  ADD CONSTRAINT enrollments_payment_status_valid CHECK (
    payment_status IN (
      'not_required',
      'pending_verification',
      'booking_confirmed',
      'partially_paid',
      'verified',
      'rejected',
      'review_hold'
    )
  );

ALTER TABLE public.payment_attempts
  ADD COLUMN agreement_id uuid REFERENCES public.enrollment_financial_agreements(id) ON DELETE RESTRICT,
  ADD COLUMN attempt_kind text NOT NULL DEFAULT 'initial' CHECK (
    attempt_kind IN ('initial', 'booking', 'full_payment', 'balance_settlement', 'installment')
  ),
  ADD COLUMN pricing_version_id uuid REFERENCES public.batch_pricing_versions(id) ON DELETE RESTRICT,
  ADD COLUMN quote_expires_at timestamptz;

CREATE INDEX idx_payment_attempts_agreement_status
  ON public.payment_attempts (agreement_id, status);

ALTER TABLE public.email_outbox
  DROP CONSTRAINT email_outbox_template_valid,
  ADD CONSTRAINT email_outbox_template_valid CHECK (
    template IN (
      'enrollment_confirmed_paid',
      'booking_confirmed_paid',
      'balance_settled_paid',
      'enrollment_confirmed_free',
      'enrollment_review_hold',
      'application_recovery',
      'admission_moved',
      'admission_cancelled'
    )
  ),
  ADD COLUMN collection_id uuid REFERENCES public.payment_collections(id) ON DELETE RESTRICT;

ALTER TABLE public.email_outbox
  DROP COLUMN priority,
  ADD COLUMN priority smallint GENERATED ALWAYS AS (
    CASE
      WHEN template IN (
        'enrollment_confirmed_paid',
        'booking_confirmed_paid',
        'balance_settled_paid',
        'enrollment_confirmed_free'
      ) THEN 10
      WHEN template = 'application_recovery' THEN 20
      ELSE 30
    END
  ) STORED;

CREATE INDEX idx_email_outbox_priority_due
  ON public.email_outbox(priority, next_dispatch_at, created_at, id)
  WHERE status IN ('pending', 'failed');

-- -----------------------------------------------------------------------------
-- 3. Non-Destructive Backfill for Existing Batches, Agreements, & Receipts
-- -----------------------------------------------------------------------------

INSERT INTO public.batch_pricing_versions (
  batch_id,
  version_number,
  is_current,
  regular_fee_poisha,
  early_bird_fee_poisha,
  early_bird_starts_at,
  early_bird_ends_at,
  booking_enabled,
  booking_amount_poisha,
  balance_due_at,
  full_payment_enabled,
  installments_enabled,
  change_reason
)
SELECT
  b.id,
  1,
  true,
  CASE
    WHEN c.slug = 'mto-readiness' AND b.batch_number = 1 AND b.fee_poisha = 750000 THEN 1250000
    ELSE b.fee_poisha
  END,
  CASE
    WHEN c.slug = 'mto-readiness' AND b.batch_number = 1 AND b.fee_poisha IN (750000, 1250000) THEN 750000
    ELSE b.discount_fee_poisha
  END,
  NULL,
  CASE
    WHEN c.slug = 'mto-readiness' AND b.batch_number = 1 THEN TIMESTAMPTZ '2027-01-05T23:59:59.999+06:00'
    ELSE NULL
  END,
  CASE
    WHEN c.slug = 'mto-readiness' AND b.batch_number = 1 THEN true
    ELSE false
  END,
  CASE
    WHEN c.slug = 'mto-readiness' AND b.batch_number = 1 THEN 100000
    ELSE NULL
  END,
  NULL,
  true,
  false,
  'Initial baseline version backfilled by migration 20261231100000'
FROM public.batches b
JOIN public.courses c ON c.id = b.course_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.batch_pricing_versions pv WHERE pv.batch_id = b.id
);

-- Backfill existing enrollments conservatively without inferring missing discounts,
-- early-bird flags, or converting historical waivers into installments (Section 20).
INSERT INTO public.enrollment_financial_agreements (
  enrollment_id,
  pricing_version_id,
  payment_option,
  pricing_tier,
  agreed_total_fee_poisha,
  initial_payable_poisha,
  verified_paid_poisha,
  adjusted_poisha,
  outstanding_poisha,
  financial_status,
  agreement_snapshot,
  agreed_at
)
SELECT
  e.id,
  NULL,
  CASE
    WHEN e.payment_method = 'full_fee_waiver' THEN 'waiver'
    WHEN e.payable_poisha = 0 THEN 'free'
    WHEN e.staff_payment_recorded_by IS NOT NULL OR e.applicant_payment_submitted THEN 'manual_staff'
    ELSE 'full_payment'
  END,
  CASE
    WHEN e.payment_method = 'full_fee_waiver' THEN 'staff_override'
    WHEN e.payable_poisha = 0 THEN 'free'
    ELSE 'standard'
  END,
  e.payable_poisha,
  e.payable_poisha,
  CASE
    WHEN e.payment_status = 'verified' AND e.payable_poisha > 0 THEN e.payable_poisha
    ELSE 0
  END,
  CASE
    WHEN e.payment_method = 'full_fee_waiver' THEN e.payable_poisha
    ELSE 0
  END,
  CASE
    WHEN e.payment_method = 'full_fee_waiver' THEN 0
    WHEN e.payable_poisha = 0 THEN 0
    WHEN e.payment_status = 'verified' THEN 0
    ELSE e.payable_poisha
  END,
  CASE
    WHEN e.payment_method = 'full_fee_waiver' THEN 'adjusted'
    WHEN e.payable_poisha = 0 THEN 'not_required'
    WHEN e.payment_status = 'verified' THEN 'fully_paid'
    WHEN e.status = 'review_hold' OR e.payment_status = 'review_hold' THEN 'review_hold'
    WHEN e.status = 'cancelled' THEN 'payment_cancelled'
    ELSE 'awaiting_payment'
  END,
  jsonb_build_object(
    'backfilled_by', '20261231100000',
    'base_fee_poisha', e.base_fee_poisha::text,
    'discount_amount_poisha', e.discount_amount_poisha::text,
    'payable_poisha', e.payable_poisha::text
  ),
  e.created_at
FROM public.enrollments e
WHERE NOT EXISTS (
  SELECT 1 FROM public.enrollment_financial_agreements a WHERE a.enrollment_id = e.id
);

-- Link any historical verified payment_receipts into payment_collections cleanly (strictly matching existing receipts).
INSERT INTO public.payment_collections (
  enrollment_id,
  agreement_id,
  payment_attempt_id,
  collection_seq,
  collection_kind,
  collected_poisha,
  payment_method,
  trx_id,
  receipt_number,
  receipt_snapshot,
  is_test,
  collected_at,
  created_at
)
SELECT
  e.id,
  a.id,
  (
    SELECT pa.id FROM public.payment_attempts pa
    WHERE pa.enrollment_id = e.id AND pa.status = 'validated'
    ORDER BY pa.executed_at DESC NULLS LAST, pa.created_at DESC
    LIMIT 1
  ),
  1,
  CASE WHEN e.staff_payment_recorded_by IS NOT NULL THEN 'staff_manual' ELSE 'full_payment' END,
  (r.snapshot->>'collected_poisha')::bigint,
  (r.snapshot->>'payment_method'),
  r.snapshot->>'transaction_id',
  r.snapshot->>'receipt_number',
  r.snapshot,
  coalesce((r.snapshot->>'is_test')::boolean, false),
  coalesce(e.verified_at, r.created_at),
  r.created_at
FROM public.payment_receipts r
JOIN public.enrollments e ON e.id = r.enrollment_id
JOIN public.enrollment_financial_agreements a ON a.enrollment_id = e.id
WHERE (r.snapshot->>'collected_poisha') ~ '^[1-9][0-9]*$'
  AND NOT EXISTS (
    SELECT 1 FROM public.payment_collections c WHERE c.enrollment_id = e.id
  );

-- -----------------------------------------------------------------------------
-- 4. Helper & Quote Resolution Functions
-- -----------------------------------------------------------------------------

CREATE FUNCTION public.resolve_batch_offer(
  p_batch_id uuid,
  p_at timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_batch public.batches%ROWTYPE;
  v_pv public.batch_pricing_versions%ROWTYPE;
  v_regular bigint;
  v_early bigint;
  v_early_active boolean;
  v_total bigint;
  v_tier text;
  v_booking_ok boolean;
  v_installment_ok boolean;
  v_installment_now bigint;
BEGIN
  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_pv
  FROM public.batch_pricing_versions
  WHERE batch_id = p_batch_id AND is_current
  LIMIT 1;

  IF NOT FOUND THEN
    v_regular := v_batch.fee_poisha;
    v_early := CASE
      WHEN v_batch.discount_fee_poisha IS NOT NULL AND v_batch.discount_fee_poisha < v_batch.fee_poisha
      THEN v_batch.discount_fee_poisha
      ELSE NULL
    END;
    v_early_active := v_early IS NOT NULL;
    v_total := coalesce(v_early, v_regular);
    RETURN jsonb_build_object(
      'pricing_version_id', NULL,
      'version_number', 1,
      'regular_fee_poisha', v_regular,
      'early_bird_fee_poisha', v_early,
      'early_bird_ends_at', NULL,
      'is_early_bird_active', v_early_active,
      'pricing_tier', CASE WHEN v_total = 0 THEN 'free' WHEN v_early_active THEN 'early_bird' ELSE 'standard' END,
      'effective_total_fee_poisha', v_total,
      'booking_enabled', false,
      'booking_amount_poisha', NULL,
      'balance_due_at', NULL,
      'full_payment_enabled', (v_total > 0),
      'installments_enabled', false,
      'installment_amount_poisha', NULL,
      'installment_due_at', NULL
    );
  END IF;

  v_regular := v_pv.regular_fee_poisha;
  v_early := v_pv.early_bird_fee_poisha;
  v_early_active := (
    v_early IS NOT NULL
    AND v_early < v_regular
    AND (v_pv.early_bird_starts_at IS NULL OR p_at >= v_pv.early_bird_starts_at)
    AND (v_pv.early_bird_ends_at IS NULL OR p_at <= v_pv.early_bird_ends_at)
  );
  v_total := CASE WHEN v_early_active AND v_early IS NOT NULL THEN v_early ELSE v_regular END;
  v_tier := CASE
    WHEN v_total = 0 THEN 'free'
    WHEN v_early_active THEN 'early_bird'
    WHEN v_early IS NOT NULL AND v_pv.early_bird_ends_at IS NOT NULL THEN 'regular'
    ELSE 'standard'
  END;

  v_booking_ok := (
    v_pv.booking_enabled
    AND v_pv.booking_amount_poisha IS NOT NULL
    AND v_pv.booking_amount_poisha > 0
    AND v_pv.booking_amount_poisha < v_total
    AND (v_early_active OR v_pv.early_bird_ends_at IS NULL)
  );

  v_installment_now := CASE
    WHEN v_early_active THEN v_pv.early_bird_installment_poisha
    ELSE v_pv.regular_installment_poisha
  END;
  v_installment_ok := (
    v_pv.installments_enabled
    AND v_installment_now IS NOT NULL
    AND v_installment_now > 0
    AND v_installment_now < v_total
    AND v_pv.installment_due_at IS NOT NULL
  );

  RETURN jsonb_build_object(
    'pricing_version_id', v_pv.id,
    'version_number', v_pv.version_number,
    'regular_fee_poisha', v_regular,
    'early_bird_fee_poisha', v_early,
    'early_bird_starts_at', v_pv.early_bird_starts_at,
    'early_bird_ends_at', v_pv.early_bird_ends_at,
    'is_early_bird_active', v_early_active,
    'pricing_tier', v_tier,
    'effective_total_fee_poisha', v_total,
    'booking_enabled', v_booking_ok,
    'booking_amount_poisha', CASE WHEN v_booking_ok THEN v_pv.booking_amount_poisha ELSE NULL END,
    'balance_due_at', v_pv.balance_due_at,
    'full_payment_enabled', v_pv.full_payment_enabled,
    'installments_enabled', v_installment_ok,
    'installment_amount_poisha', CASE WHEN v_installment_ok THEN v_installment_now ELSE NULL END,
    'installment_due_at', v_pv.installment_due_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_batch_offer(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_batch_offer(uuid, timestamptz) TO service_role;

-- -----------------------------------------------------------------------------
-- 5. Admin Versioned Pricing Publisher (Rule R8 staff authorization + immutable audit)
-- -----------------------------------------------------------------------------

CREATE FUNCTION public.publish_batch_pricing_version(
  p_actor_id uuid,
  p_batch_id uuid,
  p_regular_fee_poisha bigint,
  p_early_bird_fee_poisha bigint,
  p_early_bird_starts_at timestamptz,
  p_early_bird_ends_at timestamptz,
  p_booking_enabled boolean,
  p_booking_amount_poisha bigint,
  p_balance_due_at timestamptz,
  p_full_payment_enabled boolean,
  p_installments_enabled boolean,
  p_early_bird_installment_poisha bigint,
  p_regular_installment_poisha bigint,
  p_installment_due_at timestamptz,
  p_reason text,
  p_require_booking_deadline_if_live boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_role text;
  v_batch public.batches%ROWTYPE;
  v_old public.batch_pricing_versions%ROWTYPE;
  v_next_version integer;
  v_new public.batch_pricing_versions%ROWTYPE;
  v_effective_min bigint;
  v_early_active boolean;
BEGIN
  v_role := public.require_staff_actor(p_actor_id, ARRAY['admin', 'super_admin'], 'CATALOG_PRICING_FORBIDDEN');

  IF p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 3 AND 400
     OR p_regular_fee_poisha IS NULL OR p_regular_fee_poisha < 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_PRICING');
  END IF;

  IF p_early_bird_fee_poisha IS NOT NULL AND (
    p_early_bird_fee_poisha < 0 OR p_early_bird_fee_poisha > p_regular_fee_poisha
  ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_EARLY_BIRD_FEE');
  END IF;

  IF p_early_bird_starts_at IS NOT NULL AND p_early_bird_ends_at IS NOT NULL
     AND p_early_bird_ends_at <= p_early_bird_starts_at THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INVALID_EARLY_BIRD_WINDOW');
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = p_batch_id FOR UPDATE;
  IF NOT FOUND OR v_batch.archived_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'BATCH_NOT_FOUND');
  END IF;

  v_effective_min := coalesce(p_early_bird_fee_poisha, p_regular_fee_poisha);
  IF p_booking_enabled THEN
    IF p_booking_amount_poisha IS NULL OR p_booking_amount_poisha <= 0
       OR (v_effective_min > 0 AND p_booking_amount_poisha >= v_effective_min) THEN
      RETURN jsonb_build_object('ok', false, 'code', 'INVALID_BOOKING_AMOUNT');
    END IF;
    -- Owner-approved policy: never allow active live booking without a configured deadline
    IF p_require_booking_deadline_if_live AND p_balance_due_at IS NULL
       AND coalesce(v_batch.accept_applications, v_batch.status = 'open_for_enrollment') THEN
      RETURN jsonb_build_object('ok', false, 'code', 'BOOKING_DEADLINE_REQUIRED');
    END IF;
  END IF;

  IF p_installments_enabled THEN
    IF p_installment_due_at IS NULL
       OR (p_early_bird_fee_poisha IS NOT NULL AND (
         p_early_bird_installment_poisha IS NULL OR p_early_bird_installment_poisha <= 0 OR p_early_bird_installment_poisha >= p_early_bird_fee_poisha
       ))
       OR (p_regular_fee_poisha > 0 AND (
         p_regular_installment_poisha IS NULL OR p_regular_installment_poisha <= 0 OR p_regular_installment_poisha >= p_regular_fee_poisha
       )) THEN
      RETURN jsonb_build_object('ok', false, 'code', 'INVALID_INSTALLMENT_PLAN');
    END IF;
  END IF;

  IF p_regular_fee_poisha > 0 AND NOT p_full_payment_enabled AND NOT p_booking_enabled AND NOT p_installments_enabled THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_PAYMENT_OPTION_ENABLED');
  END IF;

  SELECT * INTO v_old
  FROM public.batch_pricing_versions
  WHERE batch_id = p_batch_id AND is_current
  FOR UPDATE;

  SELECT coalesce(max(version_number), 0) + 1 INTO v_next_version
  FROM public.batch_pricing_versions
  WHERE batch_id = p_batch_id;

  IF v_old.id IS NOT NULL THEN
    UPDATE public.batch_pricing_versions SET is_current = false WHERE id = v_old.id;
  END IF;

  INSERT INTO public.batch_pricing_versions (
    batch_id,
    version_number,
    is_current,
    regular_fee_poisha,
    early_bird_fee_poisha,
    early_bird_starts_at,
    early_bird_ends_at,
    booking_enabled,
    booking_amount_poisha,
    balance_due_at,
    full_payment_enabled,
    installments_enabled,
    early_bird_installment_poisha,
    regular_installment_poisha,
    installment_due_at,
    change_reason,
    created_by
  )
  VALUES (
    p_batch_id,
    v_next_version,
    true,
    p_regular_fee_poisha,
    p_early_bird_fee_poisha,
    p_early_bird_starts_at,
    p_early_bird_ends_at,
    p_booking_enabled,
    CASE WHEN p_booking_enabled THEN p_booking_amount_poisha ELSE NULL END,
    CASE WHEN p_booking_enabled THEN p_balance_due_at ELSE NULL END,
    p_full_payment_enabled,
    p_installments_enabled,
    CASE WHEN p_installments_enabled THEN p_early_bird_installment_poisha ELSE NULL END,
    CASE WHEN p_installments_enabled THEN p_regular_installment_poisha ELSE NULL END,
    CASE WHEN p_installments_enabled THEN p_installment_due_at ELSE NULL END,
    btrim(p_reason),
    p_actor_id
  )
  RETURNING * INTO v_new;

  v_early_active := (
    p_early_bird_fee_poisha IS NOT NULL
    AND p_early_bird_fee_poisha < p_regular_fee_poisha
    AND (p_early_bird_starts_at IS NULL OR now() >= p_early_bird_starts_at)
    AND (p_early_bird_ends_at IS NULL OR now() <= p_early_bird_ends_at)
  );

  UPDATE public.batches
  SET fee_poisha = p_regular_fee_poisha,
      discount_fee_poisha = CASE WHEN v_early_active THEN p_early_bird_fee_poisha ELSE NULL END
  WHERE id = p_batch_id;

  PERFORM public.record_staff_audit_event(
    p_actor_id,
    ARRAY['admin', 'super_admin'],
    'staff_published_batch_pricing',
    'batch_pricing_versions',
    v_new.id::text,
    'batch',
    p_batch_id,
    NULL,
    btrim(p_reason),
    CASE WHEN v_old.id IS NULL THEN NULL ELSE to_jsonb(v_old) END,
    to_jsonb(v_new),
    'CATALOG_PRICING_FORBIDDEN'
  );

  RETURN jsonb_build_object('ok', true, 'version_id', v_new.id, 'version_number', v_new.version_number);
END;
$$;

REVOKE ALL ON FUNCTION public.publish_batch_pricing_version(uuid,uuid,bigint,bigint,timestamptz,timestamptz,boolean,bigint,timestamptz,boolean,boolean,bigint,bigint,timestamptz,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_batch_pricing_version(uuid,uuid,bigint,bigint,timestamptz,timestamptz,boolean,bigint,timestamptz,boolean,boolean,bigint,bigint,timestamptz,text,boolean) TO service_role;

-- -----------------------------------------------------------------------------
-- 6. Checked Public Enrollment v2 (Quote-Validated, Booking/Full/Installment/Free)
-- -----------------------------------------------------------------------------

CREATE FUNCTION public.start_public_enrollment_v2(
  p_course_slug text,
  p_batch_slug text,
  p_public_ref text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_answers jsonb,
  p_program_questions_snapshot jsonb,
  p_trx_id text,
  p_expected_total_fee_poisha bigint,
  p_expected_payable_today_poisha bigint,
  p_payment_option text,
  p_mode text,
  p_require_live_booking_deadline boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_batch public.batches%ROWTYPE;
  v_course public.courses%ROWTYPE;
  v_offer jsonb;
  v_pv_id uuid;
  v_regular_fee bigint;
  v_total_fee bigint;
  v_pay_today bigint;
  v_discount bigint;
  v_balance_due timestamptz;
  v_quote_expires timestamptz;
  v_tier text;
  v_clean_email extensions.citext;
  v_clean_phone text;
  v_clean_name text;
  v_clean_ref text;
  v_active_seats integer;
  v_hold_expires_at timestamptz;
  v_enrollment public.enrollments%ROWTYPE;
  v_agreement public.enrollment_financial_agreements%ROWTYPE;
  v_attempt public.payment_attempts%ROWTYPE;
  v_outbox_id uuid;
  v_tran_id text;
  v_attempt_seq integer;
  v_existing public.enrollments%ROWTYPE;
BEGIN
  IF p_expected_total_fee_poisha IS NULL OR p_expected_total_fee_poisha < 0
     OR p_expected_payable_today_poisha IS NULL OR p_expected_payable_today_poisha < 0
     OR p_payment_option IS NULL OR p_payment_option NOT IN ('free', 'booking', 'full_payment', 'installment')
     OR p_mode IS NULL OR p_mode NOT IN ('free', 'manual', 'hosted') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'FEE_CONFIRMATION_REQUIRED');
  END IF;

  v_clean_name := trim(coalesce(p_full_name, ''));
  v_clean_email := lower(trim(coalesce(p_email, '')))::extensions.citext;
  v_clean_phone := trim(coalesce(p_phone, ''));
  v_clean_ref := upper(trim(coalesce(p_public_ref, '')));

  IF char_length(v_clean_name) < 2 OR v_clean_phone !~ '^01[3-9][0-9]{8}$'
     OR v_clean_ref !~ '^LNA-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$' THEN
    RAISE EXCEPTION 'INVALID_ARGUMENTS';
  END IF;

  SELECT b.* INTO v_batch
  FROM public.batches b
  JOIN public.courses c ON c.id = b.course_id
  WHERE c.slug = trim(p_course_slug)
    AND b.slug = trim(p_batch_slug)
    AND b.archived_at IS NULL
  FOR UPDATE OF b;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'BATCH_NOT_FOUND');
  END IF;

  SELECT * INTO v_course FROM public.courses WHERE id = v_batch.course_id FOR SHARE;
  IF v_course.status <> 'published' OR v_course.archived_at IS NOT NULL
     OR NOT public.batch_intake_allowed(v_batch, false) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'BATCH_CLOSED');
  END IF;

  -- Expire stale unpaid holds before evaluating capacity or duplicates
  UPDATE public.enrollments e
  SET status = 'expired'
  WHERE e.batch_id = v_batch.id
    AND e.status = 'pending'
    AND e.hold_expires_at IS NOT NULL
    AND e.hold_expires_at <= now()
    AND NOT EXISTS (
      SELECT 1 FROM public.payment_attempts pa
      WHERE pa.enrollment_id = e.id AND pa.status IN ('initiated', 'pending', 'review_hold', 'validated')
    );

  v_offer := public.resolve_batch_offer(v_batch.id, now());
  v_pv_id := CASE
    WHEN v_offer->>'pricing_version_id' IS NULL THEN NULL
    ELSE (v_offer->>'pricing_version_id')::uuid
  END;
  v_regular_fee := (v_offer->>'regular_fee_poisha')::bigint;
  v_total_fee := (v_offer->>'effective_total_fee_poisha')::bigint;
  v_tier := v_offer->>'pricing_tier';
  v_quote_expires := CASE
    WHEN (v_offer->>'is_early_bird_active')::boolean AND v_offer->>'early_bird_ends_at' IS NOT NULL
    THEN (v_offer->>'early_bird_ends_at')::timestamptz
    ELSE NULL
  END;

  IF p_payment_option = 'installment' AND NOT coalesce((v_offer->>'installments_enabled')::boolean, false) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'INSTALLMENTS_DISABLED');
  END IF;

  IF p_payment_option = 'booking' THEN
    IF NOT coalesce((v_offer->>'booking_enabled')::boolean, false) THEN
      RETURN jsonb_build_object('ok', false, 'code', 'PAYMENT_OPTION_UNAVAILABLE');
    END IF;
    v_balance_due := CASE
      WHEN v_offer->>'balance_due_at' IS NULL THEN NULL
      ELSE (v_offer->>'balance_due_at')::timestamptz
    END;
    IF p_require_live_booking_deadline AND v_balance_due IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'code', 'BOOKING_DEADLINE_REQUIRED');
    END IF;
    v_pay_today := (v_offer->>'booking_amount_poisha')::bigint;
  ELSIF p_payment_option = 'full_payment' THEN
    IF NOT coalesce((v_offer->>'full_payment_enabled')::boolean, true) OR v_total_fee <= 0 THEN
      RETURN jsonb_build_object('ok', false, 'code', 'PAYMENT_OPTION_UNAVAILABLE');
    END IF;
    v_balance_due := NULL;
    v_pay_today := v_total_fee;
  ELSIF p_payment_option = 'installment' THEN
    v_balance_due := (v_offer->>'installment_due_at')::timestamptz;
    v_pay_today := (v_offer->>'installment_amount_poisha')::bigint;
  ELSE
    -- free
    v_balance_due := NULL;
    v_pay_today := 0;
  END IF;

  IF v_total_fee IS DISTINCT FROM p_expected_total_fee_poisha
     OR v_pay_today IS DISTINCT FROM p_expected_payable_today_poisha THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'FEE_CHANGED',
      'expected_total_fee_poisha', v_total_fee,
      'expected_payable_today_poisha', v_pay_today
    );
  END IF;

  IF (p_mode = 'free') IS DISTINCT FROM (v_pay_today = 0) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'FEE_CHANGED');
  END IF;

  IF p_mode IN ('free', 'hosted') AND p_trx_id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'TRANSACTION_ID_UNEXPECTED');
  END IF;

  IF p_mode = 'manual' THEN
    -- Keep existing manual path cleanly compatible
    RETURN public.start_checked_public_enrollment(
      p_course_slug, p_batch_slug, p_public_ref, p_full_name, p_email, p_phone,
      p_answers, p_program_questions_snapshot, p_trx_id, p_expected_payable_today_poisha, p_mode
    );
  END IF;

  -- Block duplicate active admissions or pending/unresolved reservations
  SELECT * INTO v_existing
  FROM public.enrollments e
  WHERE e.batch_id = v_batch.id
    AND (lower(e.email::text) = lower(v_clean_email::text) OR e.phone = v_clean_phone)
    AND (
      e.status IN ('confirmed', 'application_in_process', 'review_hold')
      OR (e.status = 'pending' AND (e.hold_expires_at IS NULL OR e.hold_expires_at > now()))
      OR (e.status IN ('pending', 'expired', 'cancelled') AND EXISTS (
        SELECT 1 FROM public.payment_attempts pa
        WHERE pa.enrollment_id = e.id AND pa.status IN ('initiated', 'pending', 'review_hold', 'validated')
      ))
    )
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'DUPLICATE_ENROLLMENT');
  END IF;

  v_active_seats := public.count_batch_active_seats(v_batch.id);
  IF v_batch.capacity IS NOT NULL AND (v_batch.capacity - v_batch.historical_enrolled_count - v_active_seats) <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'BATCH_FULL');
  END IF;

  v_discount := greatest(v_regular_fee - v_total_fee, 0);
  IF v_regular_fee < v_total_fee THEN
    v_regular_fee := v_total_fee;
    v_discount := 0;
  END IF;

  IF v_pay_today = 0 THEN
    PERFORM set_config('lna.skip_legacy_agreement_sync', 'on', true);

    INSERT INTO public.enrollments (
      public_ref, course_id, batch_id, full_name, email, phone, answers, program_questions_snapshot,
      payment_method, payment_status, submitted_payment_ref,
      base_fee_poisha, discount_amount_poisha, payable_poisha, currency,
      status, verified_at, confirmed_at, policy_accepted_at
    )
    VALUES (
      v_clean_ref, v_course.id, v_batch.id, v_clean_name, v_clean_email, v_clean_phone,
      coalesce(p_answers, '{}'::jsonb), coalesce(p_program_questions_snapshot, '[]'::jsonb),
      'free', 'not_required', NULL,
      v_regular_fee, v_discount, 0, 'BDT',
      'confirmed', now(), now(), now()
    )
    RETURNING * INTO v_enrollment;

    INSERT INTO public.enrollment_financial_agreements (
      enrollment_id, pricing_version_id, payment_option, pricing_tier,
      agreed_total_fee_poisha, initial_payable_poisha, verified_paid_poisha, adjusted_poisha,
      outstanding_poisha, financial_status, agreement_snapshot
    )
    VALUES (
      v_enrollment.id, v_pv_id, 'free', 'free',
      0, 0, 0, 0, 0, 'not_required', v_offer
    )
    RETURNING * INTO v_agreement;

    PERFORM set_config('lna.skip_legacy_agreement_sync', 'off', true);

    INSERT INTO public.email_outbox (
      enrollment_id, template, recipient_email, idempotency_key, payload, status
    )
    VALUES (
      v_enrollment.id,
      'enrollment_confirmed_free',
      v_enrollment.email,
      'confirm:' || v_enrollment.id::text,
      jsonb_build_object(
        'public_ref', v_enrollment.public_ref,
        'full_name', v_enrollment.full_name,
        'course_title', v_course.title,
        'batch_name', v_batch.name,
        'venue', v_batch.venue,
        'start_date', v_batch.start_date::text,
        'payable_poisha', 0,
        'payment_method', 'free'
      ),
      'pending'
    )
    ON CONFLICT (idempotency_key) DO NOTHING;

    SELECT id INTO v_outbox_id FROM public.email_outbox WHERE idempotency_key = 'confirm:' || v_enrollment.id::text;

    INSERT INTO public.audit_events (actor_role, action, target_entity, target_id, after_state)
    VALUES ('system', 'enrollment_confirmed_free', 'enrollments', v_enrollment.id::text, jsonb_build_object('public_ref', v_enrollment.public_ref));

    RETURN jsonb_build_object(
      'ok', true,
      'is_free', true,
      'enrollment_id', v_enrollment.id,
      'public_ref', v_enrollment.public_ref,
      'status', 'confirmed',
      'outbox_id', v_outbox_id
    );
  END IF;

  v_hold_expires_at := now() + make_interval(mins => v_batch.seat_hold_duration_minutes);
  PERFORM set_config('lna.skip_legacy_agreement_sync', 'on', true);

  INSERT INTO public.enrollments (
    public_ref, course_id, batch_id, full_name, email, phone, answers, program_questions_snapshot,
    payment_method, payment_status, submitted_payment_ref,
    base_fee_poisha, discount_amount_poisha, payable_poisha, currency,
    status, hold_expires_at, policy_accepted_at
  )
  VALUES (
    v_clean_ref, v_course.id, v_batch.id, v_clean_name, v_clean_email, v_clean_phone,
    coalesce(p_answers, '{}'::jsonb), coalesce(p_program_questions_snapshot, '[]'::jsonb),
    'bkash', 'pending_verification', NULL,
    v_regular_fee, v_discount, v_total_fee, 'BDT',
    'pending', v_hold_expires_at, now()
  )
  RETURNING * INTO v_enrollment;

  INSERT INTO public.enrollment_financial_agreements (
    enrollment_id, pricing_version_id, payment_option, pricing_tier,
    agreed_total_fee_poisha, initial_payable_poisha, verified_paid_poisha, adjusted_poisha,
    outstanding_poisha, financial_status, agreed_balance_due_at, agreement_snapshot
  )
  VALUES (
    v_enrollment.id, v_pv_id, p_payment_option, v_tier,
    v_total_fee, v_pay_today, 0, 0,
    v_total_fee, 'payment_initiated', v_balance_due, v_offer
  )
  RETURNING * INTO v_agreement;

  PERFORM set_config('lna.skip_legacy_agreement_sync', 'off', true);

  v_attempt_seq := 1;
  v_tran_id := v_enrollment.public_ref || '-01-' || substr(encode(extensions.gen_random_bytes(3), 'hex'), 1, 6);

  INSERT INTO public.payment_attempts (
    enrollment_id, agreement_id, attempt_kind, pricing_version_id, quote_expires_at,
    gateway, tran_id, amount_poisha, currency, status
  )
  VALUES (
    v_enrollment.id, v_agreement.id, p_payment_option, v_pv_id, v_quote_expires,
    'bkash', v_tran_id, v_pay_today, 'BDT', 'initiated'
  )
  RETURNING * INTO v_attempt;

  RETURN jsonb_build_object(
    'ok', true,
    'reused_hold', false,
    'is_free', false,
    'enrollment_id', v_enrollment.id,
    'agreement_id', v_agreement.id,
    'public_ref', v_enrollment.public_ref,
    'attempt_id', v_attempt.id,
    'tran_id', v_attempt.tran_id,
    'amount_poisha', v_attempt.amount_poisha,
    'agreed_total_fee_poisha', v_agreement.agreed_total_fee_poisha,
    'outstanding_poisha', v_agreement.outstanding_poisha,
    'payment_option', v_agreement.payment_option,
    'currency', 'BDT',
    'hold_expires_at', v_enrollment.hold_expires_at,
    'status', v_enrollment.status,
    'course_title', v_course.title,
    'batch_name', v_batch.name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.start_public_enrollment_v2(text,text,text,text,text,text,jsonb,jsonb,text,bigint,bigint,text,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_public_enrollment_v2(text,text,text,text,text,text,jsonb,jsonb,text,bigint,bigint,text,text,boolean) TO service_role;

-- Backfill financial agreements automatically if legacy start_checked_public_enrollment is called directly
CREATE OR REPLACE FUNCTION public.sync_legacy_financial_agreement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF current_setting('lna.skip_legacy_agreement_sync', true) = 'on' THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.enrollment_financial_agreements a WHERE a.enrollment_id = NEW.id
  ) THEN
    INSERT INTO public.enrollment_financial_agreements (
      enrollment_id,
      payment_option,
      pricing_tier,
      agreed_total_fee_poisha,
      initial_payable_poisha,
      verified_paid_poisha,
      adjusted_poisha,
      outstanding_poisha,
      financial_status,
      agreement_snapshot
    )
    VALUES (
      NEW.id,
      CASE WHEN NEW.payment_method = 'full_fee_waiver' THEN 'waiver'
           WHEN NEW.payable_poisha = 0 THEN 'free'
           WHEN NEW.staff_payment_recorded_by IS NOT NULL THEN 'manual_staff'
           ELSE 'full_payment' END,
      CASE WHEN NEW.payable_poisha = 0 THEN 'free' ELSE 'standard' END,
      NEW.payable_poisha,
      NEW.payable_poisha,
      CASE WHEN NEW.payment_status = 'verified' AND NEW.payable_poisha > 0 THEN NEW.payable_poisha ELSE 0 END,
      CASE WHEN NEW.payment_method = 'full_fee_waiver' THEN NEW.payable_poisha ELSE 0 END,
      CASE WHEN NEW.payment_method = 'full_fee_waiver' OR NEW.payable_poisha = 0 OR NEW.payment_status = 'verified' THEN 0 ELSE NEW.payable_poisha END,
      CASE WHEN NEW.payment_method = 'full_fee_waiver' THEN 'adjusted'
           WHEN NEW.payable_poisha = 0 THEN 'not_required'
           WHEN NEW.payment_status = 'verified' THEN 'fully_paid'
           WHEN NEW.status = 'pending' THEN 'payment_initiated'
           ELSE 'awaiting_payment' END,
      jsonb_build_object('source', 'legacy_sync_trigger')
    )
    ON CONFLICT (enrollment_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_legacy_financial_agreement() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER trg_sync_legacy_financial_agreement
  AFTER INSERT ON public.enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_legacy_financial_agreement();

-- -----------------------------------------------------------------------------
-- 7. Safe Retry v2 (Cutoff Re-Quoting Enforcement) & Balance Settlement Attempt
-- -----------------------------------------------------------------------------

CREATE FUNCTION public.retry_enrollment_payment_v2(
  p_public_ref text,
  p_accept_regular_poisha bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_enrollment public.enrollments%ROWTYPE;
  v_agreement public.enrollment_financial_agreements%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_course public.courses%ROWTYPE;
  v_attempt public.payment_attempts%ROWTYPE;
  v_offer jsonb;
  v_clean_ref text;
  v_attempt_seq integer;
  v_tran_id text;
  v_regular_fee bigint;
  v_next_amount bigint;
  v_next_kind text;
  v_next_option text;
BEGIN
  IF p_public_ref IS NULL THEN
    RAISE EXCEPTION 'INVALID_ARGUMENTS';
  END IF;
  v_clean_ref := upper(trim(p_public_ref));

  SELECT * INTO v_enrollment FROM public.enrollments WHERE public_ref = v_clean_ref FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ENROLLMENT_NOT_FOUND');
  END IF;

  IF v_enrollment.status = 'confirmed' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ALREADY_CONFIRMED');
  END IF;

  IF v_enrollment.status <> 'pending' OR v_enrollment.payment_method <> 'bkash' OR v_enrollment.archived_at IS NOT NULL
     OR v_enrollment.staff_payment_recorded_by IS NOT NULL OR v_enrollment.applicant_payment_submitted THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NOT_RETRYABLE');
  END IF;

  IF v_enrollment.hold_expires_at IS NOT NULL AND v_enrollment.hold_expires_at <= now() THEN
    UPDATE public.enrollments SET status = 'expired' WHERE id = v_enrollment.id;
    RETURN jsonb_build_object('ok', false, 'code', 'HOLD_EXPIRED');
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = v_enrollment.batch_id FOR UPDATE;
  SELECT * INTO v_course FROM public.courses WHERE id = v_enrollment.course_id FOR SHARE;

  IF v_batch.archived_at IS NOT NULL OR v_course.status <> 'published' OR v_course.archived_at IS NOT NULL
     OR NOT public.batch_intake_allowed(v_batch, false) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'BATCH_CLOSED');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.payment_attempts
    WHERE enrollment_id = v_enrollment.id AND status IN ('initiated', 'pending', 'review_hold', 'validated')
  ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'PAYMENT_UNRESOLVED');
  END IF;

  SELECT * INTO v_agreement
  FROM public.enrollment_financial_agreements
  WHERE enrollment_id = v_enrollment.id
  FOR UPDATE;

  v_offer := public.resolve_batch_offer(v_batch.id, now());
  v_regular_fee := (v_offer->>'effective_total_fee_poisha')::bigint;

  -- Policy decision (Section 7): unpaid retry after early-bird cutoff must re-quote regular fee
  IF v_agreement.id IS NOT NULL
     AND v_agreement.verified_paid_poisha = 0
     AND v_agreement.pricing_tier = 'early_bird'
     AND NOT coalesce((v_offer->>'is_early_bird_active')::boolean, false) THEN
    IF p_accept_regular_poisha IS DISTINCT FROM v_regular_fee THEN
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'QUOTE_EXPIRED',
        'regular_fee_poisha', v_regular_fee
      );
    END IF;

    UPDATE public.enrollments
    SET base_fee_poisha = v_regular_fee,
        discount_amount_poisha = 0,
        payable_poisha = v_regular_fee
    WHERE id = v_enrollment.id
    RETURNING * INTO v_enrollment;

    UPDATE public.enrollment_financial_agreements
    SET pricing_version_id = CASE WHEN v_offer->>'pricing_version_id' IS NULL THEN NULL ELSE (v_offer->>'pricing_version_id')::uuid END,
        payment_option = 'full_payment',
        pricing_tier = 'regular',
        agreed_total_fee_poisha = v_regular_fee,
        initial_payable_poisha = v_regular_fee,
        outstanding_poisha = v_regular_fee,
        agreed_balance_due_at = NULL,
        financial_status = 'payment_initiated',
        agreement_snapshot = v_offer
    WHERE id = v_agreement.id
    RETURNING * INTO v_agreement;
  END IF;

  IF v_agreement.id IS NOT NULL THEN
    v_next_amount := v_agreement.initial_payable_poisha;
    v_next_kind := v_agreement.payment_option;
    v_next_option := v_agreement.payment_option;
    UPDATE public.enrollment_financial_agreements
    SET financial_status = 'payment_initiated'
    WHERE id = v_agreement.id;
  ELSE
    v_next_amount := v_enrollment.payable_poisha;
    v_next_kind := 'initial';
    v_next_option := 'full_payment';
  END IF;

  SELECT count(*)::integer + 1 INTO v_attempt_seq
  FROM public.payment_attempts
  WHERE enrollment_id = v_enrollment.id;

  v_tran_id := v_enrollment.public_ref || '-' || lpad(v_attempt_seq::text, 2, '0') || '-' ||
               substr(encode(extensions.gen_random_bytes(3), 'hex'), 1, 6);

  INSERT INTO public.payment_attempts (
    enrollment_id, agreement_id, attempt_kind, gateway, tran_id, amount_poisha, currency, status
  )
  VALUES (
    v_enrollment.id, v_agreement.id, v_next_kind, 'bkash', v_tran_id, v_next_amount, 'BDT', 'initiated'
  )
  RETURNING * INTO v_attempt;

  RETURN jsonb_build_object(
    'ok', true,
    'enrollment_id', v_enrollment.id,
    'public_ref', v_enrollment.public_ref,
    'attempt_id', v_attempt.id,
    'tran_id', v_attempt.tran_id,
    'amount_poisha', v_attempt.amount_poisha,
    'payment_option', v_next_option,
    'currency', 'BDT',
    'hold_expires_at', v_enrollment.hold_expires_at,
    'course_title', v_course.title,
    'batch_name', v_batch.name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.retry_enrollment_payment_v2(text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retry_enrollment_payment_v2(text, bigint) TO service_role;

CREATE FUNCTION public.start_balance_settlement_attempt(
  p_enrollment_id uuid,
  p_expected_outstanding_poisha bigint DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_enrollment public.enrollments%ROWTYPE;
  v_agreement public.enrollment_financial_agreements%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_course public.courses%ROWTYPE;
  v_attempt public.payment_attempts%ROWTYPE;
  v_attempt_seq integer;
  v_tran_id text;
BEGIN
  IF p_enrollment_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_ARGUMENTS';
  END IF;

  SELECT * INTO v_enrollment FROM public.enrollments WHERE id = p_enrollment_id FOR UPDATE;
  IF NOT FOUND OR v_enrollment.archived_at IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'ENROLLMENT_NOT_FOUND');
  END IF;

  IF v_enrollment.status <> 'confirmed' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NOT_ELIGIBLE_FOR_BALANCE');
  END IF;

  SELECT * INTO v_agreement
  FROM public.enrollment_financial_agreements
  WHERE enrollment_id = v_enrollment.id
  FOR UPDATE;

  IF NOT FOUND OR v_agreement.outstanding_poisha <= 0
     OR v_agreement.financial_status NOT IN ('booking_confirmed', 'partially_paid', 'balance_overdue') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'NO_OUTSTANDING_BALANCE');
  END IF;

  IF p_expected_outstanding_poisha IS NOT NULL
     AND p_expected_outstanding_poisha IS DISTINCT FROM v_agreement.outstanding_poisha THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'BALANCE_CHANGED',
      'outstanding_poisha', v_agreement.outstanding_poisha
    );
  END IF;

  -- Serialize concurrent balance payments and require resolving any active/unverified attempt first
  IF EXISTS (
    SELECT 1 FROM public.payment_attempts
    WHERE enrollment_id = v_enrollment.id
      AND status IN ('initiated', 'pending', 'review_hold')
  ) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'PAYMENT_UNRESOLVED');
  END IF;

  SELECT * INTO v_batch FROM public.batches WHERE id = v_enrollment.batch_id FOR SHARE;
  SELECT * INTO v_course FROM public.courses WHERE id = v_enrollment.course_id FOR SHARE;

  SELECT count(*)::integer + 1 INTO v_attempt_seq
  FROM public.payment_attempts
  WHERE enrollment_id = v_enrollment.id;

  v_tran_id := v_enrollment.public_ref || '-B' || lpad(v_attempt_seq::text, 2, '0') || '-' ||
               substr(encode(extensions.gen_random_bytes(3), 'hex'), 1, 5);

  INSERT INTO public.payment_attempts (
    enrollment_id, agreement_id, attempt_kind, gateway, tran_id, amount_poisha, currency, status
  )
  VALUES (
    v_enrollment.id,
    v_agreement.id,
    'balance_settlement',
    'bkash',
    v_tran_id,
    v_agreement.outstanding_poisha,
    'BDT',
    'initiated'
  )
  RETURNING * INTO v_attempt;

  RETURN jsonb_build_object(
    'ok', true,
    'enrollment_id', v_enrollment.id,
    'agreement_id', v_agreement.id,
    'public_ref', v_enrollment.public_ref,
    'attempt_id', v_attempt.id,
    'tran_id', v_attempt.tran_id,
    'amount_poisha', v_attempt.amount_poisha,
    'agreed_total_fee_poisha', v_agreement.agreed_total_fee_poisha,
    'currency', 'BDT',
    'course_title', v_course.title,
    'batch_name', v_batch.name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.start_balance_settlement_attempt(uuid, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_balance_settlement_attempt(uuid, bigint) TO service_role;

-- -----------------------------------------------------------------------------
-- 8. Multi-Collection confirm_payment() & Outcome Recording
-- -----------------------------------------------------------------------------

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
  IF current_setting('lna.skip_legacy_receipt_capture', true) = 'on' THEN RETURN NEW; END IF;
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

CREATE OR REPLACE FUNCTION public.confirm_payment(
  p_attempt_id uuid,
  p_payment_id text,
  p_trx_id text,
  p_verified_poisha bigint,
  p_currency text,
  p_gateway_status_code text,
  p_gateway_status_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_attempt public.payment_attempts%ROWTYPE;
  v_enrollment public.enrollments%ROWTYPE;
  v_agreement public.enrollment_financial_agreements%ROWTYPE;
  v_batch public.batches%ROWTYPE;
  v_course public.courses%ROWTYPE;
  v_outbox_id uuid;
  v_collection_id uuid;
  v_trx text;
  v_pay_id text;
  v_currency text;
  v_code text;
  v_other_active_seats integer;
  v_block_reason text;
  v_is_settlement boolean;
  v_new_paid bigint;
  v_new_outstanding bigint;
  v_seq integer;
  v_receipt_number text;
  v_collection_kind text;
  v_template text;
  v_idempotency text;
  v_test boolean;
  v_issued_at timestamptz;
  v_snapshot jsonb;
BEGIN
  IF p_attempt_id IS NULL OR p_payment_id IS NULL OR p_trx_id IS NULL
     OR p_verified_poisha IS NULL OR p_currency IS NULL OR p_gateway_status_code IS NULL THEN
    RAISE EXCEPTION 'INVALID_ARGUMENTS';
  END IF;

  v_trx := trim(p_trx_id);
  v_pay_id := trim(p_payment_id);
  v_currency := upper(trim(p_currency));
  v_code := trim(p_gateway_status_code);

  IF v_trx = '' OR v_pay_id = '' THEN
    RAISE EXCEPTION 'INVALID_ARGUMENTS';
  END IF;

  SELECT * INTO v_attempt FROM public.payment_attempts WHERE id = p_attempt_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT_ATTEMPT_NOT_FOUND';
  END IF;

  SELECT * INTO v_enrollment FROM public.enrollments WHERE id = v_attempt.enrollment_id FOR UPDATE;
  SELECT * INTO v_agreement FROM public.enrollment_financial_agreements WHERE enrollment_id = v_enrollment.id FOR UPDATE;
  SELECT * INTO v_batch FROM public.batches WHERE id = v_enrollment.batch_id FOR UPDATE;
  SELECT * INTO v_course FROM public.courses WHERE id = v_enrollment.course_id FOR SHARE;

  IF v_enrollment.staff_payment_recorded_by IS NOT NULL OR v_enrollment.applicant_payment_submitted THEN
    RAISE EXCEPTION 'STAFF_PAYMENT_REQUIRES_MANUAL_REVIEW' USING ERRCODE = '22023';
  END IF;

  v_is_settlement := v_attempt.attempt_kind = 'balance_settlement';

  -- Idempotency guard: repeated validated callback must NOT double-credit or re-send email
  IF v_attempt.status = 'validated' THEN
    SELECT id INTO v_outbox_id
    FROM public.email_outbox
    WHERE idempotency_key = CASE
      WHEN v_is_settlement THEN 'balance:' || v_attempt.id::text
      ELSE 'confirm:' || v_enrollment.id::text
    END;

    RETURN jsonb_build_object(
      'success', true,
      'status', 'already_validated',
      'already_validated', true,
      'enrollment_id', v_enrollment.id,
      'public_ref', v_enrollment.public_ref,
      'outbox_id', v_outbox_id
    );
  END IF;

  IF v_attempt.payment_id IS NOT NULL AND v_attempt.payment_id <> v_pay_id THEN
    UPDATE public.payment_attempts SET status = 'review_hold', failure_reason = 'PAYMENT_ID_MISMATCH'
    WHERE id = v_attempt.id;
    INSERT INTO public.audit_events(actor_role, action, target_entity, target_id, after_state)
    VALUES ('system', 'payment_flagged_review_hold', 'payment_attempts', v_attempt.id::text,
      jsonb_build_object('reason', 'PAYMENT_ID_MISMATCH', 'reported_payment_id', v_pay_id, 'reported_trx_id', v_trx));
    RETURN jsonb_build_object('success', false, 'status', 'review_hold', 'reason', 'PAYMENT_ID_MISMATCH',
      'enrollment_id', v_enrollment.id, 'public_ref', v_enrollment.public_ref);
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('lna:payment:bkash:' || upper(v_trx), 0));

  IF EXISTS (
    SELECT 1 FROM public.payment_attempts pa
    WHERE upper(trim(pa.trx_id)) = upper(v_trx) AND pa.id <> v_attempt.id
  ) OR EXISTS (
    SELECT 1 FROM public.payment_collections pc
    WHERE pc.payment_method = 'bkash' AND upper(trim(pc.trx_id)) = upper(v_trx)
      AND pc.payment_attempt_id IS DISTINCT FROM v_attempt.id
  ) OR EXISTS (
    SELECT 1 FROM public.enrollments e
    WHERE e.payment_method = 'bkash' AND e.payment_status = 'verified'
      AND upper(trim(e.submitted_payment_ref)) = upper(v_trx)
      AND e.id <> v_enrollment.id
  ) THEN
    UPDATE public.payment_attempts
    SET status = 'review_hold',
        gateway_status_code = v_code,
        gateway_status_message = p_gateway_status_message,
        failure_reason = 'DUPLICATE_TRX_ID',
        validated_amount_poisha = p_verified_poisha
    WHERE id = v_attempt.id;

    INSERT INTO public.audit_events (actor_role, action, target_entity, target_id, after_state)
    VALUES ('system', 'payment_duplicate_trx_hold', 'payment_attempts', v_attempt.id::text,
      jsonb_build_object('enrollment_id', v_enrollment.id, 'trx_id', v_trx));

    RETURN jsonb_build_object('success', false, 'status', 'review_hold', 'reason', 'DUPLICATE_TRX_ID',
      'enrollment_id', v_enrollment.id, 'public_ref', v_enrollment.public_ref);
  END IF;

  -- Guard simultaneous initial attempts vs legitimate balance settlements
  IF NOT v_is_settlement AND v_enrollment.status = 'confirmed' THEN
    UPDATE public.payment_attempts
    SET status = 'review_hold', trx_id = v_trx, gateway_status_code = v_code,
        gateway_status_message = p_gateway_status_message,
        failure_reason = 'ENROLLMENT_ALREADY_CONFIRMED', validated_amount_poisha = p_verified_poisha
    WHERE id = v_attempt.id;

    INSERT INTO public.audit_events (actor_role, action, target_entity, target_id, after_state)
    VALUES ('system', 'payment_second_attempt_on_confirmed_enrollment', 'payment_attempts', v_attempt.id::text,
      jsonb_build_object('enrollment_id', v_enrollment.id, 'trx_id', v_trx));

    RETURN jsonb_build_object('success', false, 'status', 'review_hold', 'reason', 'ENROLLMENT_ALREADY_CONFIRMED',
      'enrollment_id', v_enrollment.id, 'public_ref', v_enrollment.public_ref);
  END IF;

  IF v_is_settlement AND (
    v_agreement.id IS NULL OR v_enrollment.archived_at IS NOT NULL OR v_enrollment.status <> 'confirmed'
    OR v_agreement.outstanding_poisha <= 0
  ) THEN
    v_block_reason := 'SETTLEMENT_NOT_ELIGIBLE';
  ELSIF NOT v_is_settlement AND (
    v_enrollment.archived_at IS NOT NULL OR v_enrollment.status NOT IN ('pending', 'expired', 'review_hold')
    OR v_enrollment.payment_method <> 'bkash' OR v_batch.archived_at IS NOT NULL
    OR v_course.archived_at IS NOT NULL OR v_course.status <> 'published'
    OR v_batch.status NOT IN ('upcoming', 'open_for_enrollment', 'in_progress')
  ) THEN
    v_block_reason := 'ENROLLMENT_INELIGIBLE';
  ELSIF NOT v_is_settlement AND EXISTS (
    SELECT 1 FROM public.enrollments e WHERE e.batch_id = v_batch.id AND e.id <> v_enrollment.id
      AND (lower(e.email::text) = lower(v_enrollment.email::text) OR e.phone = v_enrollment.phone)
      AND e.status IN ('confirmed', 'review_hold', 'application_in_process', 'pending')
  ) THEN
    v_block_reason := 'CONTACT_CONFLICT';
  ELSIF NOT v_is_settlement THEN
    SELECT count(*)::integer INTO v_other_active_seats FROM public.enrollments e
    WHERE e.batch_id = v_batch.id AND e.id <> v_enrollment.id AND (
      e.status IN ('confirmed', 'review_hold') OR
      (e.status = 'application_in_process' AND e.staff_payment_recorded_by IS NULL AND NOT e.applicant_payment_submitted) OR
      (e.status = 'pending' AND (e.hold_expires_at IS NULL OR e.hold_expires_at > now()))
    );
    IF v_batch.capacity IS NOT NULL AND v_batch.capacity - v_batch.historical_enrolled_count - v_other_active_seats <= 0 THEN
      v_block_reason := 'HOLD_EXPIRED_BATCH_FULL';
    END IF;
  END IF;

  IF v_block_reason IS NOT NULL THEN
    UPDATE public.payment_attempts SET status = 'review_hold', payment_id = coalesce(payment_id, v_pay_id),
      trx_id = v_trx, validated_amount_poisha = p_verified_poisha, gateway_status_code = v_code,
      gateway_status_message = p_gateway_status_message, failure_reason = v_block_reason
    WHERE id = v_attempt.id;
    INSERT INTO public.audit_events(actor_role, action, target_entity, target_id, after_state)
    VALUES ('system', 'payment_flagged_review_hold', 'payment_attempts', v_attempt.id::text,
      jsonb_build_object('reason', v_block_reason, 'enrollment_id', v_enrollment.id, 'trx_id', v_trx));
    RETURN jsonb_build_object('success', false, 'status', 'review_hold', 'reason', v_block_reason,
      'enrollment_id', v_enrollment.id, 'public_ref', v_enrollment.public_ref);
  END IF;

  IF v_currency <> 'BDT' OR p_verified_poisha <> v_attempt.amount_poisha OR v_code <> '0000' THEN
    UPDATE public.payment_attempts
    SET status = 'review_hold', payment_id = coalesce(payment_id, v_pay_id), trx_id = v_trx,
        validated_amount_poisha = p_verified_poisha, gateway_status_code = v_code,
        gateway_status_message = p_gateway_status_message, failure_reason = 'GATEWAY_VALUE_MISMATCH'
    WHERE id = v_attempt.id;

    IF NOT v_is_settlement THEN
      UPDATE public.enrollments
      SET status = 'review_hold', payment_status = 'review_hold',
          submitted_payment_ref = coalesce(submitted_payment_ref, v_trx),
          verification_notes = 'Flagged for manual review due to gateway currency, amount, or status mismatch.'
      WHERE id = v_enrollment.id AND status IN ('pending', 'review_hold');
    END IF;

    INSERT INTO public.audit_events (actor_role, action, target_entity, target_id, after_state)
    VALUES ('system', 'payment_flagged_review_hold', 'enrollments', v_enrollment.id::text,
      jsonb_build_object('expected_poisha', v_attempt.amount_poisha, 'verified_poisha', p_verified_poisha, 'currency', v_currency));

    RETURN jsonb_build_object('success', false, 'status', 'review_hold', 'reason', 'GATEWAY_VALUE_MISMATCH',
      'enrollment_id', v_enrollment.id, 'public_ref', v_enrollment.public_ref);
  END IF;

  -- Prevent overpayment beyond agreed balance
  IF v_agreement.id IS NOT NULL AND p_verified_poisha > v_agreement.outstanding_poisha THEN
    UPDATE public.payment_attempts SET status = 'review_hold', payment_id = coalesce(payment_id, v_pay_id),
      trx_id = v_trx, validated_amount_poisha = p_verified_poisha, gateway_status_code = v_code,
      gateway_status_message = p_gateway_status_message, failure_reason = 'OVERPAYMENT_EXCEEDS_BALANCE'
    WHERE id = v_attempt.id;
    RETURN jsonb_build_object('success', false, 'status', 'review_hold', 'reason', 'OVERPAYMENT_EXCEEDS_BALANCE',
      'enrollment_id', v_enrollment.id, 'public_ref', v_enrollment.public_ref);
  END IF;

  -- Atomic Verification & Financial Obligation Settlement
  v_issued_at := clock_timestamp();
  v_test := v_enrollment.is_dev_fixture OR v_attempt.bkash_sandbox_v2 OR (v_pay_id LIKE 'MOCKPAY-%');

  UPDATE public.payment_attempts
  SET status = 'validated',
      payment_id = coalesce(payment_id, v_pay_id),
      trx_id = v_trx,
      validated_amount_poisha = p_verified_poisha,
      gateway_status_code = v_code,
      gateway_status_message = p_gateway_status_message,
      executed_at = v_issued_at
  WHERE id = v_attempt.id;

  IF v_agreement.id IS NOT NULL THEN
    v_new_paid := v_agreement.verified_paid_poisha + p_verified_poisha;
    v_new_outstanding := greatest(v_agreement.agreed_total_fee_poisha - v_agreement.adjusted_poisha - v_new_paid, 0);

    UPDATE public.enrollment_financial_agreements
    SET verified_paid_poisha = v_new_paid,
        outstanding_poisha = v_new_outstanding,
        financial_status = CASE
          WHEN v_new_outstanding = 0 THEN 'fully_paid'
          WHEN v_attempt.attempt_kind = 'booking' THEN 'booking_confirmed'
          ELSE 'partially_paid'
        END
    WHERE id = v_agreement.id
    RETURNING * INTO v_agreement;
  ELSE
    v_new_paid := p_verified_poisha;
    v_new_outstanding := 0;
  END IF;

  PERFORM set_config('lna.skip_legacy_receipt_capture', 'on', true);
  UPDATE public.enrollments
  SET status = 'confirmed',
      payment_status = CASE
        WHEN v_new_outstanding = 0 THEN 'verified'
        WHEN v_attempt.attempt_kind = 'booking' THEN 'booking_confirmed'
        ELSE 'partially_paid'
      END,
      submitted_payment_ref = CASE WHEN v_is_settlement THEN submitted_payment_ref ELSE v_trx END,
      verified_at = CASE WHEN v_new_outstanding = 0 THEN v_issued_at ELSE coalesce(verified_at, v_issued_at) END,
      confirmed_at = coalesce(confirmed_at, v_issued_at)
  WHERE id = v_enrollment.id
  RETURNING * INTO v_enrollment;
  PERFORM set_config('lna.skip_legacy_receipt_capture', 'off', true);

  SELECT coalesce(max(collection_seq), 0) + 1 INTO v_seq
  FROM public.payment_collections
  WHERE enrollment_id = v_enrollment.id;

  v_collection_kind := CASE
    WHEN v_is_settlement THEN 'balance_settlement'
    WHEN v_attempt.attempt_kind = 'booking' THEN 'booking'
    WHEN v_attempt.attempt_kind = 'installment' THEN 'installment'
    ELSE 'full_payment'
  END;

  v_receipt_number := 'LNA-R-' || regexp_replace(v_enrollment.public_ref, '^LNA-', '') ||
    CASE WHEN v_seq = 1 AND v_new_outstanding = 0 THEN '' ELSE '-' || lpad(v_seq::text, 2, '0') END;

  v_snapshot := jsonb_strip_nulls(jsonb_build_object(
    'receipt_number', v_receipt_number,
    'public_ref', v_enrollment.public_ref,
    'full_name', v_enrollment.full_name,
    'course_title', v_course.title,
    'batch_name', v_batch.name,
    'confirmed_at', v_enrollment.confirmed_at,
    'issued_at', v_issued_at,
    'collected_poisha', p_verified_poisha::text,
    'agreed_total_fee_poisha', coalesce(v_agreement.agreed_total_fee_poisha, v_enrollment.payable_poisha)::text,
    'total_paid_poisha', v_new_paid::text,
    'outstanding_poisha', v_new_outstanding::text,
    'collection_kind', v_collection_kind,
    'balance_due_at', v_agreement.agreed_balance_due_at,
    'base_fee_poisha', v_enrollment.base_fee_poisha::text,
    'adjustment_poisha', v_enrollment.discount_amount_poisha::text,
    'adjustment_kind', CASE WHEN v_enrollment.discount_amount_poisha > 0 THEN 'discount' END,
    'payment_method', 'bkash',
    'transaction_id', v_trx,
    'is_test', v_test
  ));

  INSERT INTO public.payment_collections (
    enrollment_id, agreement_id, payment_attempt_id, collection_seq, collection_kind,
    collected_poisha, payment_method, trx_id, receipt_number, receipt_snapshot, is_test, collected_at, created_at
  )
  VALUES (
    v_enrollment.id,
    coalesce(v_agreement.id, (SELECT id FROM public.enrollment_financial_agreements WHERE enrollment_id = v_enrollment.id)),
    v_attempt.id,
    v_seq,
    v_collection_kind,
    p_verified_poisha,
    'bkash',
    v_trx,
    v_receipt_number,
    v_snapshot,
    v_test,
    v_issued_at,
    v_issued_at
  )
  RETURNING id INTO v_collection_id;

  INSERT INTO public.payment_receipts (enrollment_id, snapshot, created_at)
  VALUES (v_enrollment.id, v_snapshot, v_issued_at)
  ON CONFLICT (enrollment_id) DO NOTHING;

  v_template := CASE
    WHEN v_is_settlement THEN 'balance_settled_paid'
    WHEN v_new_outstanding > 0 AND v_attempt.attempt_kind = 'booking' THEN 'booking_confirmed_paid'
    ELSE 'enrollment_confirmed_paid'
  END;

  v_idempotency := CASE
    WHEN v_is_settlement THEN 'balance:' || v_attempt.id::text
    ELSE 'confirm:' || v_enrollment.id::text
  END;

  INSERT INTO public.email_outbox (
    enrollment_id, collection_id, template, recipient_email, idempotency_key, payload, status
  )
  VALUES (
    v_enrollment.id,
    v_collection_id,
    v_template,
    v_enrollment.email,
    v_idempotency,
    jsonb_strip_nulls(jsonb_build_object(
      'public_ref', v_enrollment.public_ref,
      'full_name', v_enrollment.full_name,
      'course_title', v_course.title,
      'batch_name', v_batch.name,
      'venue', v_batch.venue,
      'start_date', v_batch.start_date::text,
      'payable_poisha', p_verified_poisha,
      'collected_poisha', p_verified_poisha,
      'agreed_total_fee_poisha', coalesce(v_agreement.agreed_total_fee_poisha, v_enrollment.payable_poisha),
      'outstanding_poisha', v_new_outstanding,
      'balance_due_at', v_agreement.agreed_balance_due_at,
      'collection_kind', v_collection_kind,
      'payment_method', 'bkash'
    )),
    'pending'
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  SELECT id INTO v_outbox_id FROM public.email_outbox WHERE idempotency_key = v_idempotency;

  INSERT INTO public.audit_events (actor_role, action, target_entity, target_id, after_state)
  VALUES (
    'system',
    CASE WHEN v_is_settlement THEN 'balance_settlement_confirmed'
         WHEN v_new_outstanding > 0 THEN 'booking_payment_confirmed'
         ELSE 'payment_confirmed' END,
    'enrollments',
    v_enrollment.id::text,
    jsonb_build_object(
      'public_ref', v_enrollment.public_ref,
      'attempt_id', v_attempt.id,
      'collection_id', v_collection_id,
      'verified_poisha', p_verified_poisha,
      'outstanding_poisha', v_new_outstanding
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'status', 'validated',
    'already_validated', false,
    'enrollment_id', v_enrollment.id,
    'public_ref', v_enrollment.public_ref,
    'collection_id', v_collection_id,
    'collection_kind', v_collection_kind,
    'outstanding_poisha', v_new_outstanding,
    'outbox_id', v_outbox_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.record_payment_outcome(
  p_attempt_id uuid,
  p_next_status text,
  p_payment_id text DEFAULT NULL,
  p_failure_reason text DEFAULT NULL,
  p_gateway_status_code text DEFAULT NULL,
  p_gateway_status_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_attempt public.payment_attempts%ROWTYPE;
  v_enrollment public.enrollments%ROWTYPE;
  v_agreement public.enrollment_financial_agreements%ROWTYPE;
BEGIN
  IF p_attempt_id IS NULL OR p_next_status IS NULL THEN
    RAISE EXCEPTION 'INVALID_ARGUMENTS';
  END IF;
  IF p_next_status NOT IN ('pending', 'failed', 'cancelled', 'review_hold') THEN
    RAISE EXCEPTION 'INVALID_NEXT_STATUS';
  END IF;

  SELECT * INTO v_attempt FROM public.payment_attempts WHERE id = p_attempt_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT_ATTEMPT_NOT_FOUND';
  END IF;

  SELECT * INTO v_enrollment FROM public.enrollments WHERE id = v_attempt.enrollment_id FOR UPDATE;
  SELECT * INTO v_agreement FROM public.enrollment_financial_agreements WHERE enrollment_id = v_enrollment.id FOR UPDATE;

  IF v_attempt.status IN ('validated', 'failed', 'cancelled', 'review_hold') THEN
    RETURN jsonb_build_object(
      'success', true,
      'status', v_attempt.status,
      'already_terminal', true,
      'enrollment_id', v_enrollment.id,
      'public_ref', v_enrollment.public_ref,
      'hold_expires_at', v_enrollment.hold_expires_at
    );
  END IF;

  UPDATE public.payment_attempts
  SET status = p_next_status,
      payment_id = coalesce(payment_id, nullif(trim(coalesce(p_payment_id, '')), '')),
      failure_reason = coalesce(p_failure_reason, failure_reason),
      gateway_status_code = coalesce(p_gateway_status_code, gateway_status_code),
      gateway_status_message = coalesce(p_gateway_status_message, gateway_status_message)
  WHERE id = v_attempt.id;

  IF v_agreement.id IS NOT NULL AND v_agreement.verified_paid_poisha = 0 THEN
    UPDATE public.enrollment_financial_agreements
    SET financial_status = CASE p_next_status
      WHEN 'pending' THEN 'pending_verification'
      WHEN 'failed' THEN 'payment_failed'
      WHEN 'cancelled' THEN 'payment_cancelled'
      ELSE 'review_hold'
    END
    WHERE id = v_agreement.id;
  END IF;

  IF p_next_status = 'review_hold' AND v_enrollment.status = 'pending'
     AND v_enrollment.archived_at IS NULL
     AND (v_enrollment.hold_expires_at IS NULL OR v_enrollment.hold_expires_at > now()) THEN
    UPDATE public.enrollments
    SET status = 'review_hold',
        payment_status = 'review_hold',
        verification_notes = coalesce(p_failure_reason, 'Flagged for manual payment review.')
    WHERE id = v_enrollment.id;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'status', p_next_status,
    'already_terminal', false,
    'enrollment_id', v_enrollment.id,
    'public_ref', v_enrollment.public_ref,
    'hold_expires_at', v_enrollment.hold_expires_at
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 9. Updated Recovery, Multi-Collection Receipt & Outbox Eligibility Functions
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.email_eligibility(p_id uuid, p_live boolean)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  o public.email_outbox%ROWTYPE;
  e public.enrollments%ROWTYPE;
  r jsonb;
  valid_contacts integer;
BEGIN
  SELECT * INTO o FROM public.email_outbox WHERE id = p_id;
  IF NOT FOUND THEN RETURN 'missing'; END IF;
  IF EXISTS(SELECT 1 FROM public.email_recipient_suppressions WHERE recipient_email = o.recipient_email) THEN
    RETURN 'recipient_suppressed';
  END IF;

  IF o.template = 'application_recovery' THEN
    IF o.created_at < now() - interval '24 hours' THEN RETURN 'expired_recovery'; END IF;
    SELECT count(*) INTO valid_contacts FROM public.application_recovery_requests req,
      LATERAL jsonb_to_recordset(req.contacts) a(id uuid, version bigint, student_id uuid, student_version bigint)
      JOIN public.enrollments en ON en.id = a.id AND en.recovery_contact_version = a.version
      LEFT JOIN public.student_enrollment_links l ON l.enrollment_id = en.id
      LEFT JOIN public.students s ON s.id = l.student_id
      WHERE req.token_hash = o.recovery_token_hash AND req.used_at IS NULL
        AND en.archived_at IS NULL AND NOT en.is_dev_fixture
        AND l.student_id IS NOT DISTINCT FROM a.student_id
        AND (a.student_id IS NULL OR (s.archived_at IS NULL AND s.recovery_contact_version = a.student_version))
        AND lower(btrim(coalesce(s.email, en.email::text))) = lower(o.recipient_email::text);
    IF valid_contacts = 0 THEN RETURN 'contact_changed'; END IF;
    IF o.message_expires_at IS NOT NULL AND o.message_expires_at <= now() THEN RETURN 'expired_recovery'; END IF;
    RETURN 'eligible';
  END IF;

  SELECT * INTO e FROM public.enrollments WHERE id = o.enrollment_id;
  IF NOT FOUND OR NOT public.email_contact_matches(o.contact_snapshot, o.recipient_email::text) THEN
    RETURN 'contact_changed';
  END IF;
  IF p_live AND e.is_dev_fixture THEN RETURN 'test_record'; END IF;

  IF o.template IN ('enrollment_confirmed_paid', 'booking_confirmed_paid', 'balance_settled_paid', 'enrollment_confirmed_free') THEN
    IF e.status <> 'confirmed' OR e.collection_origin_id IS NOT NULL THEN RETURN 'admission_ineligible'; END IF;

    IF o.template IN ('enrollment_confirmed_paid', 'booking_confirmed_paid', 'balance_settled_paid') THEN
      IF o.collection_id IS NOT NULL THEN
        SELECT receipt_snapshot INTO r FROM public.payment_collections WHERE id = o.collection_id;
      ELSE
        SELECT snapshot INTO r FROM public.payment_receipts WHERE enrollment_id = e.id;
      END IF;
      IF r IS NULL OR e.payment_status NOT IN ('verified', 'booking_confirmed', 'partially_paid')
         OR r->>'collected_poisha' IS DISTINCT FROM coalesce(o.payload->>'collected_poisha', o.payload->>'payable_poisha') THEN
        RETURN 'receipt_missing';
      END IF;
      IF p_live AND coalesce((r->>'is_test')::boolean, false) THEN RETURN 'test_record'; END IF;
    ELSIF e.payable_poisha <> 0 THEN
      RETURN 'admission_ineligible';
    END IF;
  ELSIF o.template = 'admission_moved' THEN
    IF e.status <> 'confirmed' OR e.moved_from_id IS NULL THEN RETURN 'admission_ineligible'; END IF;
  ELSIF o.template = 'admission_cancelled' THEN
    IF e.status <> 'cancelled' THEN RETURN 'admission_ineligible'; END IF;
  ELSE
    RETURN 'unsupported';
  END IF;
  RETURN 'eligible';
END;
$$;

CREATE OR REPLACE FUNCTION public.prepare_operational_email(p_id uuid, p_token uuid, p_ciphertext text, p_expires_at timestamptz)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE o public.email_outbox%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.email_outbox WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR o.status <> 'sending' OR o.dispatch_token IS DISTINCT FROM p_token OR o.dispatch_expires_at <= now() THEN RETURN NULL; END IF;
  IF o.message_ciphertext IS NOT NULL THEN RETURN o.message_ciphertext; END IF;
  IF p_ciphertext IS NULL OR p_ciphertext !~ '^v[12]\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'
     OR (p_ciphertext LIKE 'v2.%' AND o.template NOT IN ('enrollment_confirmed_paid', 'booking_confirmed_paid', 'balance_settled_paid'))
     OR octet_length(p_ciphertext) > (CASE WHEN p_ciphertext LIKE 'v2.%' THEN 1400000 ELSE 360000 END)
     OR p_expires_at IS NULL OR p_expires_at <= now() OR p_expires_at > now() + interval '21 hours' THEN
    RETURN NULL;
  END IF;
  UPDATE public.email_outbox SET message_ciphertext = p_ciphertext, message_expires_at = p_expires_at WHERE id = p_id;
  RETURN p_ciphertext;
END;
$$;

CREATE OR REPLACE FUNCTION public.read_operational_email_receipt(p_id uuid, p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE o public.email_outbox%ROWTYPE; v_live boolean; r jsonb;
BEGIN
  SELECT * INTO o FROM public.email_outbox WHERE id = p_id;
  IF NOT FOUND OR o.status <> 'sending' OR o.dispatch_token IS DISTINCT FROM p_token
     OR o.dispatch_expires_at <= now()
     OR o.template NOT IN ('enrollment_confirmed_paid', 'booking_confirmed_paid', 'balance_settled_paid') THEN
    RETURN NULL;
  END IF;
  SELECT mode = 'live' INTO v_live FROM public.email_dispatch_attempts WHERE id = p_token AND outbox_id = p_id AND outcome = 'claimed';
  IF NOT FOUND OR public.email_eligibility(p_id, v_live) <> 'eligible' THEN RETURN NULL; END IF;
  IF o.collection_id IS NOT NULL THEN
    SELECT receipt_snapshot INTO r FROM public.payment_collections WHERE id = o.collection_id;
  ELSE
    SELECT snapshot INTO r FROM public.payment_receipts WHERE enrollment_id = o.enrollment_id;
  END IF;
  RETURN r;
END;
$$;

CREATE OR REPLACE FUNCTION public.read_checkout_payment_receipt(p_enrollment_id uuid, p_version bigint)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT r.snapshot
  FROM public.payment_receipts r
  JOIN public.enrollments e ON e.id = r.enrollment_id
  JOIN public.student_enrollment_links l ON l.enrollment_id = e.id
  JOIN public.students s ON s.id = l.student_id
  LEFT JOIN public.enrollment_financial_agreements a ON a.enrollment_id = e.id
  WHERE e.id = p_enrollment_id
    AND e.recovery_contact_version = p_version
    AND e.status = 'confirmed'
    AND e.payment_status IN ('verified', 'booking_confirmed', 'partially_paid')
    AND coalesce(a.verified_paid_poisha, e.payable_poisha) > 0
    AND e.collection_origin_id IS NULL
    AND e.archived_at IS NULL
    AND NOT e.is_dev_fixture
    AND s.archived_at IS NULL
    AND lower(btrim(s.email::text)) = lower(btrim(e.email::text))
    AND s.phone = e.phone
    AND s.updated_at <= e.confirmed_at
    AND r.snapshot->>'public_ref' = e.public_ref
    AND NOT coalesce((r.snapshot->>'is_test')::boolean, false)
$$;

CREATE FUNCTION public.read_live_collection_receipt(
  p_enrollment_id uuid,
  p_collection_id uuid,
  p_version bigint,
  p_student_id uuid,
  p_student_version bigint
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE contact jsonb; receipt jsonb;
BEGIN
  contact := public.email_contact_snapshot(p_enrollment_id);
  IF contact IS NULL OR contact->>'version' IS DISTINCT FROM p_version::text
     OR contact->>'student_id' IS DISTINCT FROM p_student_id::text
     OR contact->>'student_version' IS DISTINCT FROM p_student_version::text THEN
    RETURN NULL;
  END IF;
  SELECT pc.receipt_snapshot INTO receipt
  FROM public.payment_collections pc
  JOIN public.enrollments e ON e.id = pc.enrollment_id
  WHERE pc.id = p_collection_id
    AND e.id = p_enrollment_id
    AND e.collection_origin_id IS NULL
    AND NOT e.is_dev_fixture
    AND NOT pc.is_test
    AND e.payment_status IN ('verified', 'booking_confirmed', 'partially_paid');
  RETURN receipt;
END;
$$;

CREATE OR REPLACE FUNCTION public.redeem_application_recovery_with_receipts(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  result jsonb;
  scopes jsonb;
  collection_scopes jsonb;
  financials jsonb;
BEGIN
  result := public.redeem_application_recovery(p_token_hash);
  IF result IS NULL THEN RETURN NULL; END IF;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'reference', e.public_ref,
    'scope', jsonb_build_object(
      'enrollment_id', origin.id,
      'version', contact->>'version',
      'student_id', contact->>'student_id',
      'student_version', contact->>'student_version'
    )
  )), '[]'::jsonb)
  INTO scopes
  FROM jsonb_array_elements(result->'applications') authorized
  JOIN public.enrollments e ON e.public_ref = authorized->>'reference'
  JOIN public.enrollments origin ON origin.id = coalesce(e.collection_origin_id, e.id)
  JOIN public.payment_receipts receipt ON receipt.enrollment_id = origin.id
  CROSS JOIN LATERAL (SELECT public.email_contact_snapshot(origin.id) AS contact) owner_contact
  WHERE contact IS NOT NULL
    AND contact->>'email' = (public.email_contact_snapshot(e.id)->>'email')
    AND NOT origin.is_dev_fixture
    AND NOT coalesce((receipt.snapshot->>'is_test')::boolean, false)
    AND origin.payment_status IN ('verified', 'booking_confirmed', 'partially_paid');

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'reference', e.public_ref,
    'collection_id', pc.id,
    'receipt_number', pc.receipt_number,
    'collection_kind', pc.collection_kind,
    'collected_poisha', pc.collected_poisha::text,
    'collected_at', pc.collected_at,
    'scope', jsonb_build_object(
      'enrollment_id', origin.id,
      'collection_id', pc.id,
      'version', contact->>'version',
      'student_id', contact->>'student_id',
      'student_version', contact->>'student_version'
    )
  ) ORDER BY pc.collection_seq ASC), '[]'::jsonb)
  INTO collection_scopes
  FROM jsonb_array_elements(result->'applications') authorized
  JOIN public.enrollments e ON e.public_ref = authorized->>'reference'
  JOIN public.enrollments origin ON origin.id = coalesce(e.collection_origin_id, e.id)
  JOIN public.payment_collections pc ON pc.enrollment_id = origin.id
  CROSS JOIN LATERAL (SELECT public.email_contact_snapshot(origin.id) AS contact) owner_contact
  WHERE contact IS NOT NULL
    AND contact->>'email' = (public.email_contact_snapshot(e.id)->>'email')
    AND NOT origin.is_dev_fixture
    AND NOT pc.is_test
    AND origin.payment_status IN ('verified', 'booking_confirmed', 'partially_paid');

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'reference', e.public_ref,
    'enrollment_id', origin.id,
    'agreement_id', a.id,
    'version', contact->>'version',
    'student_id', contact->>'student_id',
    'student_version', contact->>'student_version',
    'payment_option', a.payment_option,
    'pricing_tier', a.pricing_tier,
    'financial_status', a.financial_status,
    'agreed_total_fee_poisha', a.agreed_total_fee_poisha::text,
    'verified_paid_poisha', a.verified_paid_poisha::text,
    'adjusted_poisha', a.adjusted_poisha::text,
    'outstanding_poisha', a.outstanding_poisha::text,
    'agreed_balance_due_at', a.agreed_balance_due_at,
    'can_pay_balance', (
      origin.status = 'confirmed'
      AND a.outstanding_poisha > 0
      AND a.financial_status IN ('booking_confirmed', 'partially_paid', 'balance_overdue')
      AND NOT EXISTS (
        SELECT 1 FROM public.payment_attempts pa
        WHERE pa.enrollment_id = origin.id AND pa.status IN ('initiated', 'pending', 'review_hold')
      )
    ),
    'has_unresolved_attempt', EXISTS (
      SELECT 1 FROM public.payment_attempts pa
      WHERE pa.enrollment_id = origin.id AND pa.status IN ('initiated', 'pending', 'review_hold')
    )
  )), '[]'::jsonb)
  INTO financials
  FROM jsonb_array_elements(result->'applications') authorized
  JOIN public.enrollments e ON e.public_ref = authorized->>'reference'
  JOIN public.enrollments origin ON origin.id = coalesce(e.collection_origin_id, e.id)
  JOIN public.enrollment_financial_agreements a ON a.enrollment_id = origin.id
  CROSS JOIN LATERAL (SELECT public.email_contact_snapshot(origin.id) AS contact) owner_contact
  WHERE contact IS NOT NULL
    AND contact->>'email' = (public.email_contact_snapshot(e.id)->>'email')
    AND NOT origin.is_dev_fixture;

  RETURN result
    || jsonb_build_object('receipt_scopes', scopes)
    || jsonb_build_object('collection_receipt_scopes', collection_scopes)
    || jsonb_build_object('financial_obligations', financials);
END;
$$;

REVOKE ALL ON FUNCTION
  public.read_live_collection_receipt(uuid, uuid, bigint, uuid, bigint)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.read_live_collection_receipt(uuid, uuid, bigint, uuid, bigint)
  TO service_role;

-- =============================================================================
-- Red-team cascade hardening: protect bookings, partial payments, collections,
-- receipts, and paid/adjusted agreements across all staff cleanup paths.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.guard_financial_agreement_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF (
    OLD.verified_paid_poisha > 0
    OR OLD.adjusted_poisha > 0
    OR OLD.financial_status IN (
      'booking_confirmed', 'partially_paid', 'fully_paid', 'overpaid', 'refunded_or_disputed'
    )
  ) AND current_setting('lna.allow_mock_agreement_cascade', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'FINANCIAL_AGREEMENT_PROTECTED' USING ERRCODE = '23503';
  END IF;

  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_financial_agreement_delete() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_guard_financial_agreement_delete ON public.enrollment_financial_agreements;
CREATE TRIGGER trg_guard_financial_agreement_delete
  BEFORE DELETE ON public.enrollment_financial_agreements
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_financial_agreement_delete();

CREATE OR REPLACE FUNCTION public.can_purge_dev_admission(p_record public.enrollments)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT coalesce(
    p_record.is_dev_fixture
    AND p_record.archived_at IS NOT NULL
    AND p_record.status IN ('application_in_process', 'expired', 'cancelled')
    AND p_record.payment_status IN ('not_required', 'pending_verification')
    AND p_record.submitted_payment_ref IS NULL
    AND p_record.staff_payment_recorded_by IS NULL
    AND p_record.verified_at IS NULL
    AND p_record.confirmed_at IS NULL
    AND p_record.hold_expires_at IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.payment_attempts AS attempt WHERE attempt.enrollment_id = p_record.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.payment_collections AS collection WHERE collection.enrollment_id = p_record.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.payment_receipts AS receipt WHERE receipt.enrollment_id = p_record.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.enrollment_financial_agreements AS agreement
      WHERE agreement.enrollment_id = p_record.id
        AND (
          agreement.verified_paid_poisha > 0
          OR agreement.adjusted_poisha > 0
          OR agreement.financial_status NOT IN ('pending', 'awaiting_payment', 'payment_initiated', 'payment_failed', 'expired', 'cancelled', 'not_required')
        )
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.email_outbox AS message WHERE message.enrollment_id = p_record.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.student_enrollment_links AS link WHERE link.enrollment_id = p_record.id
    ),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.can_purge_dev_admission(public.enrollments) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_purge_dev_admission(public.enrollments) TO service_role;

CREATE OR REPLACE FUNCTION public.admission_delete_eligibility(p_record public.enrollments)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT CASE
    WHEN p_record.status = 'moved' OR p_record.collection_origin_id IS NOT NULL THEN 'payment_protected'
    WHEN EXISTS (
      SELECT 1 FROM public.payment_collections c
      WHERE c.enrollment_id = p_record.id
    ) THEN 'payment_protected'
    WHEN EXISTS (
      SELECT 1 FROM public.payment_receipts r
      WHERE r.enrollment_id = p_record.id
    ) THEN 'payment_protected'
    WHEN EXISTS (
      SELECT 1 FROM public.payment_attempts attempt
      WHERE attempt.enrollment_id = p_record.id AND NOT public.is_mock_admission_payment(attempt)
    ) THEN 'payment_protected'
    WHEN NOT p_record.is_dev_fixture
      AND (
        p_record.payment_status IN ('verified', 'review_hold', 'booking_confirmed', 'partially_paid')
        OR p_record.verified_at IS NOT NULL
        OR p_record.submitted_payment_ref IS NOT NULL
        OR p_record.staff_payment_recorded_by IS NOT NULL
        OR (p_record.status = 'confirmed' AND p_record.payable_poisha > 0)
        OR EXISTS (
          SELECT 1 FROM public.enrollment_financial_agreements a
          WHERE a.enrollment_id = p_record.id
            AND (
              a.verified_paid_poisha > 0
              OR a.adjusted_poisha > 0
              OR a.financial_status IN ('booking_confirmed', 'partially_paid', 'fully_paid', 'overpaid', 'refunded_or_disputed')
            )
        )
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

REVOKE ALL ON FUNCTION public.admission_delete_eligibility(public.enrollments) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admission_delete_eligibility(public.enrollments) TO service_role;

CREATE OR REPLACE FUNCTION public.purge_staff_student(
  p_actor_id uuid, p_student_id uuid, p_expected_updated_at timestamptz, p_confirmation text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET lock_timeout = '1s'
AS $$
DECLARE
  v_actor_role text;
  v_student public.students%ROWTYPE;
  v_enrollment_ids uuid[];
  v_mock_attempt_ids uuid[];
BEGIN
  v_actor_role := public.require_staff_actor(
    p_actor_id, ARRAY['super_admin'], 'STAFF_PURGE_FORBIDDEN'
  );

  SELECT * INTO v_student FROM public.students WHERE id = p_student_id FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RETURN 'NOT_FOUND'; END IF;
  IF v_student.updated_at IS DISTINCT FROM p_expected_updated_at THEN RETURN 'STALE'; END IF;
  IF lower(v_student.email) IS DISTINCT FROM lower(btrim(p_confirmation)) THEN
    RETURN 'CONFIRMATION_MISMATCH';
  END IF;

  LOCK TABLE public.enrollments IN SHARE ROW EXCLUSIVE MODE NOWAIT;

  SELECT ARRAY(
    SELECT e.id
    FROM public.enrollments e
    WHERE EXISTS (
      SELECT 1 FROM public.student_enrollment_links link
      WHERE link.enrollment_id = e.id AND link.student_id = p_student_id
    ) OR EXISTS (
      SELECT 1 FROM public.student_contacts contact
      WHERE contact.student_id = p_student_id
        AND contact.email = lower(btrim(e.email::text)) AND contact.phone = e.phone
    )
    ORDER BY e.id
    FOR UPDATE OF e NOWAIT
  ) INTO v_enrollment_ids;

  IF EXISTS (
    SELECT 1 FROM public.enrollments e
    WHERE e.id = ANY(v_enrollment_ids)
      AND (
        EXISTS (
          SELECT 1 FROM public.student_enrollment_links link
          WHERE link.enrollment_id = e.id AND link.student_id <> p_student_id
        )
        OR EXISTS (
          SELECT 1 FROM public.student_contacts contact
          WHERE contact.student_id <> p_student_id
            AND contact.email = lower(btrim(e.email::text)) AND contact.phone = e.phone
        )
      )
  ) THEN RETURN 'CONTACT_CONFLICT'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.payment_collections c
    WHERE c.enrollment_id = ANY(v_enrollment_ids)
  ) OR EXISTS (
    SELECT 1 FROM public.payment_receipts r
    WHERE r.enrollment_id = ANY(v_enrollment_ids)
  ) THEN RETURN 'PAYMENT_PROTECTED'; END IF;

  SELECT ARRAY(
    SELECT attempt.id FROM public.payment_attempts attempt
    WHERE attempt.enrollment_id = ANY(v_enrollment_ids)
      AND attempt.payment_id = 'MOCKPAY-' || upper(left(replace(attempt.id::text, '-', ''), 12))
      AND (attempt.trx_id IS NULL OR attempt.trx_id = 'MOCKTRX' || right(attempt.payment_id, 8))
    ORDER BY attempt.id
    FOR UPDATE OF attempt NOWAIT
  ) INTO v_mock_attempt_ids;

  IF EXISTS (
    SELECT 1 FROM public.payment_attempts attempt
    WHERE attempt.enrollment_id = ANY(v_enrollment_ids)
      AND NOT (attempt.id = ANY(v_mock_attempt_ids))
  ) OR EXISTS (
    SELECT 1 FROM public.enrollments e
    WHERE e.id = ANY(v_enrollment_ids)
      AND NOT e.is_dev_fixture
      AND (
        e.payment_status IN ('verified', 'review_hold', 'booking_confirmed', 'partially_paid')
        OR e.verified_at IS NOT NULL
        OR e.submitted_payment_ref IS NOT NULL
        OR e.staff_payment_recorded_by IS NOT NULL
        OR (e.status = 'confirmed' AND e.payable_poisha > 0)
        OR EXISTS (
          SELECT 1 FROM public.enrollment_financial_agreements a
          WHERE a.enrollment_id = e.id
            AND (
              a.verified_paid_poisha > 0
              OR a.adjusted_poisha > 0
              OR a.financial_status IN ('booking_confirmed', 'partially_paid', 'fully_paid', 'overpaid', 'refunded_or_disputed')
            )
        )
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.payment_attempts attempt
        WHERE attempt.enrollment_id = e.id AND attempt.id = ANY(v_mock_attempt_ids)
          AND attempt.trx_id IS NOT NULL AND e.payment_method = 'bkash'
          AND e.staff_payment_recorded_by IS NULL
          AND upper(btrim(e.submitted_payment_ref)) = attempt.trx_id
      )
  ) THEN RETURN 'PAYMENT_PROTECTED'; END IF;

  DELETE FROM public.payment_events event USING public.payment_attempts attempt
  WHERE attempt.id = ANY(v_mock_attempt_ids)
    AND (event.payment_attempt_id = attempt.id OR (
      event.payment_attempt_id IS NULL
      AND (event.payment_id = attempt.payment_id OR event.tran_id = attempt.tran_id)
    ));
  DELETE FROM public.payment_attempts WHERE id = ANY(v_mock_attempt_ids);
  DELETE FROM public.email_outbox WHERE enrollment_id = ANY(v_enrollment_ids);
  DELETE FROM public.student_enrollment_links WHERE student_id = p_student_id;

  PERFORM set_config('lna.allow_mock_agreement_cascade', 'on', true);
  DELETE FROM public.enrollments WHERE id = ANY(v_enrollment_ids);
  PERFORM set_config('lna.allow_mock_agreement_cascade', 'off', true);

  DELETE FROM public.student_completions WHERE student_id = p_student_id;
  DELETE FROM public.student_contacts WHERE student_id = p_student_id;
  DELETE FROM public.students WHERE id = p_student_id;

  INSERT INTO public.audit_events (actor_id, actor_role, action, target_entity, audit_scope)
  VALUES (p_actor_id, v_actor_role, 'staff_deleted_student', 'students', 'global');

  RETURN 'OK';
EXCEPTION
  WHEN lock_not_available OR deadlock_detected THEN RETURN 'BUSY';
  WHEN foreign_key_violation THEN RETURN 'PROTECTED';
END;
$$;

REVOKE ALL ON FUNCTION public.purge_staff_student(uuid, uuid, timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_staff_student(uuid, uuid, timestamptz, text) TO service_role;

CREATE OR REPLACE FUNCTION public.purge_staff_admission(
  p_actor_id uuid, p_enrollment_id uuid, p_expected_updated_at timestamptz, p_confirmation text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET lock_timeout = '1s'
AS $$
DECLARE
  v_actor_role text;
  v_record public.enrollments%ROWTYPE;
BEGIN
  v_actor_role := public.require_staff_actor(
    p_actor_id, ARRAY['super_admin'], 'STAFF_PURGE_FORBIDDEN'
  );

  SELECT * INTO v_record FROM public.enrollments WHERE id = p_enrollment_id FOR UPDATE NOWAIT;
  IF NOT FOUND THEN RETURN 'NOT_FOUND'; END IF;
  IF v_record.updated_at IS DISTINCT FROM p_expected_updated_at THEN RETURN 'STALE'; END IF;
  IF v_record.public_ref IS DISTINCT FROM upper(btrim(p_confirmation)) THEN
    RETURN 'CONFIRMATION_MISMATCH';
  END IF;

  PERFORM 1 FROM public.payment_attempts WHERE enrollment_id = v_record.id
  ORDER BY id FOR UPDATE NOWAIT;
  IF public.admission_delete_eligibility(v_record) <> 'eligible' THEN RETURN 'PAYMENT_PROTECTED'; END IF;

  DELETE FROM public.payment_events event USING public.payment_attempts attempt
  WHERE attempt.enrollment_id = v_record.id
    AND (event.payment_attempt_id = attempt.id OR (
      event.payment_attempt_id IS NULL
      AND (event.payment_id = attempt.payment_id OR event.tran_id = attempt.tran_id)
    ));
  DELETE FROM public.payment_attempts WHERE enrollment_id = v_record.id;
  DELETE FROM public.email_outbox WHERE enrollment_id = v_record.id;
  DELETE FROM public.student_enrollment_links WHERE enrollment_id = v_record.id;

  PERFORM set_config('lna.allow_mock_agreement_cascade', 'on', true);
  DELETE FROM public.enrollments WHERE id = v_record.id;
  PERFORM set_config('lna.allow_mock_agreement_cascade', 'off', true);

  INSERT INTO public.audit_events (
    actor_id, actor_role, action, target_entity, audit_scope, batch_id
  ) VALUES (
    p_actor_id, v_actor_role, 'staff_deleted_admission', 'enrollments', 'batch', v_record.batch_id
  );

  RETURN 'OK';
EXCEPTION
  WHEN lock_not_available OR deadlock_detected THEN RETURN 'BUSY';
  WHEN foreign_key_violation THEN RETURN 'PROTECTED';
END;
$$;

REVOKE ALL ON FUNCTION public.purge_staff_admission(uuid, uuid, timestamptz, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_staff_admission(uuid, uuid, timestamptz, text) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
