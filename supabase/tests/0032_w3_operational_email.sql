-- Isolated, rolled-back fixtures only. No provider/network calls are performed.
BEGIN;
SELECT plan(89);
INSERT INTO auth.users(id,email) VALUES
 ('e3200000-0000-4000-8000-000000000001','email-admin@example.invalid'),
 ('e3200000-0000-4000-8000-000000000002','email-disabled@example.invalid');
INSERT INTO public.profiles(id,email,full_name,role,account_state) VALUES
 ('e3200000-0000-4000-8000-000000000001','email-admin@example.invalid','Email Admin','admin','active'),
 ('e3200000-0000-4000-8000-000000000002','email-disabled@example.invalid','Email Disabled','admin','disabled');
INSERT INTO public.courses(id,slug,title,subtitle,category,summary,description,venue,status,published_at,provenance)
VALUES('e3200000-0000-4000-8000-000000000003','email-fixture','Email course','Email course fixture subtitle','Training','Fixture summary','Fixture description for isolated email tests','Dhaka','published',now(),'{"class":"B","verified":false,"source":"pgTAP fixture"}');
INSERT INTO public.batches(id,course_id,slug,batch_number,name,start_date,end_date,schedule_description,capacity,fee_poisha,status,venue,accept_applications,provenance) VALUES
 ('e3200000-0000-4000-8000-000000000004','e3200000-0000-4000-8000-000000000003','email-paid',1,'Email paid',current_date+10,current_date+20,'Weekend sessions',100,750000,'upcoming','Dhaka',true,'{"class":"B","verified":false,"source":"pgTAP fixture"}'),
 ('e3200000-0000-4000-8000-000000000005','e3200000-0000-4000-8000-000000000003','email-free',2,'Email free',current_date+10,current_date+20,'Weekend sessions',100,0,'upcoming','Dhaka',true,'{"class":"B","verified":false,"source":"pgTAP fixture"}'),
 ('e3200000-0000-4000-8000-000000000006','e3200000-0000-4000-8000-000000000003','email-move',3,'Email destination',current_date+10,current_date+20,'Weekend sessions',100,750000,'upcoming','Dhaka',true,'{"class":"B","verified":false,"source":"pgTAP fixture"}');
CREATE TEMP TABLE email_qa_results(name text PRIMARY KEY,value jsonb);
GRANT ALL ON email_qa_results TO service_role;
CREATE FUNCTION pg_temp.enrollment(p_ref text) RETURNS uuid LANGUAGE sql AS $$ SELECT id FROM public.enrollments WHERE public_ref=p_ref $$;
CREATE FUNCTION pg_temp.confirmation(p_ref text) RETURNS uuid LANGUAGE sql AS $$ SELECT o.id FROM public.email_outbox o JOIN public.enrollments e ON e.id=o.enrollment_id WHERE e.public_ref=p_ref AND o.idempotency_key='confirm:'||e.id::text $$;
SELECT ok((SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('public.email_dispatch_attempts'::regclass,'public.email_provider_events'::regclass,'public.email_recipient_suppressions'::regclass,'public.email_dispatch_control'::regclass)),'New email tables enforce RLS');
SELECT ok(NOT has_table_privilege('anon','public.email_dispatch_attempts','SELECT') AND NOT has_table_privilege('authenticated','public.email_provider_events','INSERT'),'Browser cannot read attempts or forge evidence');
SELECT ok(NOT has_function_privilege('anon','public.claim_operational_email(uuid,boolean,integer,integer,integer,integer,integer)','EXECUTE'),'Browser cannot claim mail');
SELECT ok(NOT has_function_privilege('authenticated','public.record_email_delivery(text,text,text,timestamptz,uuid)','EXECUTE'),'Browser cannot record delivery');
SELECT ok(NOT has_function_privilege('anon','public.read_live_payment_receipt(uuid,bigint,uuid,bigint)','EXECUTE'),'Browser cannot fetch database receipts');
SET LOCAL ROLE service_role;
SELECT throws_ok($$SELECT public.list_staff_email_queue('e3200000-0000-4000-8000-000000000002','',0)$$,'42501','STAFF_EMAIL_FORBIDDEN','Disabled staff cannot inspect queue');
INSERT INTO email_qa_results VALUES('paid',(SELECT public.create_confirmed_staff_admission('e3200000-0000-4000-8000-000000000001',id,updated_at,'LNA-W3E0-0001','Email Paid','email-paid@example.invalid','01799003201','{}','[]','cash','cash',750000,0,'EMAIL-CASH-001',NULL,false,true,true) FROM public.batches WHERE slug='email-paid'));
INSERT INTO email_qa_results VALUES('free',(SELECT public.create_confirmed_staff_admission('e3200000-0000-4000-8000-000000000001',id,updated_at,'LNA-W3E0-0002','Email Free','email-free@example.invalid','01799003202','{}','[]','free',NULL,0,0,NULL,NULL,false,true,true) FROM public.batches WHERE slug='email-free'));
INSERT INTO email_qa_results VALUES('move',(SELECT public.create_confirmed_staff_admission('e3200000-0000-4000-8000-000000000001',id,updated_at,'LNA-W3E0-0003','Email Move','email-move@example.invalid','01799003203','{}','[]','cash','cash',750000,0,'EMAIL-CASH-003',NULL,false,true,false) FROM public.batches WHERE slug='email-paid'));
INSERT INTO email_qa_results VALUES('recover',(SELECT public.create_confirmed_staff_admission('e3200000-0000-4000-8000-000000000001',id,updated_at,'LNA-W3E0-0004','Email Recover','email-recover@example.invalid','01799003204','{}','[]','free',NULL,0,0,NULL,NULL,false,true,false) FROM public.batches WHERE slug='email-free'));
SELECT ok((SELECT bool_and((value->>'ok')::boolean) FROM email_qa_results),'Paid/free fixtures admitted through authorized RPC');
SELECT is((SELECT count(*) FROM public.payment_receipts WHERE enrollment_id IN (pg_temp.enrollment('LNA-W3E0-0001'),pg_temp.enrollment('LNA-W3E0-0003'))),2::bigint,'Two positive collections have two canonical receipts');
SELECT is((SELECT count(*) FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0003')),0::bigint,'Manual notification Off does not queue a confirmation');
SELECT is((SELECT priority::integer FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),10,'Confirmation has highest priority');
SELECT ok((SELECT contact_snapshot->>'email'='email-paid@example.invalid' FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),'Canonical recipient snapshot captured');
SELECT is(public.claim_operational_email(pg_temp.confirmation('LNA-W3E0-0001'),true,0,0,0,0,1000)->>'status','configuration_required','Unset provider limits fail closed');
INSERT INTO email_qa_results VALUES('claim-paid',public.claim_operational_email(pg_temp.confirmation('LNA-W3E0-0001'),true,100,3000,10,10,1000));
SELECT is((SELECT value->>'status' FROM email_qa_results WHERE name='claim-paid'),'claimed','One worker claims paid confirmation');
SELECT is(public.claim_operational_email(pg_temp.confirmation('LNA-W3E0-0001'),true,100,3000,10,10,1000)->>'status','deferred','Second claim cannot send concurrently');
SELECT is(public.begin_operational_email_request(pg_temp.confirmation('LNA-W3E0-0001'),'e3200000-0000-4000-8000-000000009999'),false,'Wrong lease token cannot begin sending');
SELECT is((SELECT public.prepare_operational_email(id,dispatch_token,'v1.YQ.Yg.Yw',now()+interval '20 hours') FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),'v1.YQ.Yg.Yw','Frozen encrypted message persisted');
SELECT is((SELECT public.prepare_operational_email(id,dispatch_token,'v1.ZA.ZQ.Zg',now()+interval '20 hours') FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),'v1.YQ.Yg.Yw','Retry cannot replace frozen message');
SELECT ok((SELECT public.begin_operational_email_request(id,dispatch_token) FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),'Request starts only with live lease and eligible recipient');
SELECT ok((SELECT public.finish_operational_email(id,dispatch_token,'accepted','provider-paid',NULL,false) FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),'Accepted send finalized');
SELECT is((SELECT delivery_status FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),'accepted','API acceptance does not claim delivery');
SELECT is(public.claim_operational_email(pg_temp.confirmation('LNA-W3E0-0001'),true,100,3000,10,10,1000)->>'status','sent','Accepted message is never automatically re-sent');
SELECT ok(public.record_email_delivery('event-delivered','provider-paid','email.delivered',now(),NULL),'Signed delivery metadata can be stored');
SELECT ok(public.record_email_delivery('event-delivered','provider-paid','email.delivered',now(),NULL),'Repeated webhook is idempotent');
SELECT is((SELECT count(*) FROM public.email_provider_events WHERE event_id='event-delivered'),1::bigint,'Webhook duplicate creates no duplicate event');
SELECT is((SELECT delivery_status FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),'delivered','Validated event updates delivery evidence');
SELECT ok(public.record_email_delivery('event-late-sent','provider-paid','email.sent',now()-interval '1 minute',NULL),'Out-of-order sent event is retained');
SELECT is((SELECT delivery_status FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0001')),'delivered','Late sent event does not regress delivery');
SELECT ok(public.record_email_delivery('event-bounced','provider-paid','email.bounced',now(),NULL),'Bounce evidence retained');
SELECT ok((SELECT count(*)=1 FROM public.email_recipient_suppressions WHERE recipient_email='email-paid@example.invalid'),'Bounce suppresses further sends to that recipient');
SELECT is((SELECT status FROM public.enrollments WHERE id=pg_temp.enrollment('LNA-W3E0-0001')),'confirmed','Bounce cannot undo admission');
UPDATE public.email_dispatch_control SET next_allowed_at=now() WHERE singleton;
INSERT INTO email_qa_results VALUES('claim-free',public.claim_operational_email(pg_temp.confirmation('LNA-W3E0-0002'),true,100,3000,10,10,1000));
SELECT is((SELECT value->>'status' FROM email_qa_results WHERE name='claim-free'),'claimed','Free confirmation claims without a receipt');
SELECT is((SELECT public.prepare_operational_email(id,dispatch_token,'v1.YQ.Yg.Yw',now()+interval '20 hours') FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'v1.YQ.Yg.Yw','Free message is frozen');
SELECT ok((SELECT public.begin_operational_email_request(id,dispatch_token) FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'Free request begins');
SELECT ok((SELECT public.finish_operational_email(id,dispatch_token,'unknown',NULL,'EMAIL_PROVIDER_OUTCOME_UNKNOWN',false) FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'Timeout persists unknown outcome');
UPDATE public.email_dispatch_control SET next_allowed_at=now() WHERE singleton;
SELECT is(public.claim_operational_email(pg_temp.confirmation('LNA-W3E0-0002'),true,100,3000,10,10,1000)->>'status','review_or_deferred','Unknown is not retried automatically');
SELECT is((SELECT public.manage_staff_email('e3200000-0000-4000-8000-000000000001',id,updated_at,'resend','Reviewed provider history',false)->>'status' FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'review_required','Unknown resend needs acknowledgement');
SELECT is((SELECT public.manage_staff_email('e3200000-0000-4000-8000-000000000001',id,updated_at-interval '1 second','review','Reviewed provider history',true)->>'status' FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'stale','Stale review is rejected');
SELECT is((SELECT public.manage_staff_email('e3200000-0000-4000-8000-000000000001',id,updated_at,'review','Reviewed provider history',true)->>'status' FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'ok','Review may be recorded without sending');
SELECT is((SELECT status FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'unknown','Review alone does not fabricate a send outcome');
INSERT INTO email_qa_results VALUES('replacement',(SELECT public.manage_staff_email('e3200000-0000-4000-8000-000000000001',id,updated_at,'resend','No acceptance found; new copy explicitly approved',true) FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')));
SELECT is((SELECT value->>'status' FROM email_qa_results WHERE name='replacement'),'ok','Reviewed resend creates a new intent');
SELECT is((SELECT count(*) FROM public.email_outbox WHERE replaces_id=pg_temp.confirmation('LNA-W3E0-0002')),1::bigint,'Replacement retains one lineage link');
SELECT is((SELECT public.manage_staff_email('e3200000-0000-4000-8000-000000000001',id,updated_at,'resend','Duplicate approved action replay',true)->>'status' FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'already_replaced','Replayed resend action cannot create another intent');
SELECT ok(public.queue_application_recovery('e3200000-0000-4000-8000-000000000020','email-recover@example.invalid',repeat('a',24),NULL,repeat('a',64),'v1.YQ.Yg.Yw',10),'Recovery queued without a network send');
SELECT is(public.queue_application_recovery('e3200000-0000-4000-8000-000000000021','email-recover@example.invalid',repeat('a',24),NULL,repeat('b',64),'v1.YQ.Yg.Yw',10),false,'Recovery cooldown shared by database');
SELECT is(public.claim_operational_email('e3200000-0000-4000-8000-000000000020',true,100,3000,10,10,1000)->>'status','higher_priority_pending','Recovery waits behind eligible confirmation');
SELECT ok(public.record_email_delivery('event-late-accepted','provider-free','email.sent',now(),pg_temp.confirmation('LNA-W3E0-0002')),'Late signed event reconciles unknown original intent');
SELECT is((SELECT status FROM public.email_outbox WHERE id=pg_temp.confirmation('LNA-W3E0-0002')),'sent','Unknown can resolve from provider evidence');
SELECT is((SELECT status FROM public.email_outbox WHERE replaces_id=pg_temp.confirmation('LNA-W3E0-0002')),'superseded','Unstarted replacement stopped after late original acceptance');
SELECT is(public.claim_operational_email('e3200000-0000-4000-8000-000000000020',true,2,3000,0,0,1000)->>'status','quota_deferred','Global budget defers work instead of dropping it');
INSERT INTO email_qa_results VALUES('claim-recovery',public.claim_operational_email('e3200000-0000-4000-8000-000000000020',true,100,3000,10,10,1000));
SELECT is((SELECT value->>'status' FROM email_qa_results WHERE name='claim-recovery'),'claimed','Recovery can claim after confirmations are resolved');
SELECT ok((SELECT expires_at>now() FROM public.application_recovery_requests WHERE token_hash=repeat('a',64)),'Recovery lifetime starts when claimed, not while waiting');
SELECT is((SELECT public.prepare_operational_email(id,dispatch_token,'v1.YQ.Yg.Yw',now()+interval '19 minutes') FROM public.email_outbox WHERE id='e3200000-0000-4000-8000-000000000020'),'v1.YQ.Yg.Yw','Recovery message uses short frozen lifetime');
SELECT ok((SELECT public.begin_operational_email_request(id,dispatch_token) FROM public.email_outbox WHERE id='e3200000-0000-4000-8000-000000000020'),'Recovery request checks all current contact evidence');
SELECT ok((SELECT public.finish_operational_email(id,dispatch_token,'accepted','provider-recovery',NULL,false) FROM public.email_outbox WHERE id='e3200000-0000-4000-8000-000000000020'),'Recovery acceptance recorded separately');
SELECT is(jsonb_array_length(public.redeem_application_recovery_with_receipts(repeat('a',64))->'applications'),1,'Recovery grants only the authorized contact applications');
SELECT is(public.redeem_application_recovery_with_receipts(repeat('a',64)),NULL::jsonb,'Recovery token remains one-use');
INSERT INTO email_qa_results VALUES('owner-contact',public.email_contact_snapshot(pg_temp.enrollment('LNA-W3E0-0001')));
SELECT is((SELECT public.read_live_payment_receipt((value->>'id')::uuid,(value->>'version')::bigint,(value->>'student_id')::uuid,(value->>'student_version')::bigint)->>'collected_poisha' FROM email_qa_results WHERE name='owner-contact'),'750000','Protected receipt reads canonical original collection');
SELECT is((SELECT public.read_live_payment_receipt((value->>'id')::uuid,999,(value->>'student_id')::uuid,(value->>'student_version')::bigint) FROM email_qa_results WHERE name='owner-contact'),NULL::jsonb,'Stale receipt contact version cannot read financial data');
INSERT INTO public.email_outbox(id,enrollment_id,template,recipient_email,idempotency_key,payload)
VALUES('e3200000-0000-4000-8000-000000000030',pg_temp.enrollment('LNA-W3E0-0004'),'enrollment_confirmed_free','email-recover@example.invalid','fixture:contact-correction','{"payable_poisha":"0"}');
UPDATE public.students SET email='email-corrected@example.invalid' WHERE id=(public.email_contact_snapshot(pg_temp.enrollment('LNA-W3E0-0004'))->>'student_id')::uuid;
SELECT is((SELECT status FROM public.email_outbox WHERE id='e3200000-0000-4000-8000-000000000030'),'superseded','Wrongly addressed unsent message is superseded');
SELECT is((SELECT recipient_email::text FROM public.email_outbox WHERE replaces_id='e3200000-0000-4000-8000-000000000030'),'email-corrected@example.invalid','New intent uses current canonical contact');
SELECT is((SELECT recipient_email::text FROM public.email_outbox WHERE id='e3200000-0000-4000-8000-000000000020'),'email-recover@example.invalid','Accepted recovery message history is not rewritten');
UPDATE public.email_dispatch_control SET next_allowed_at=now() WHERE singleton;
INSERT INTO email_qa_results VALUES('lease-expiry',(SELECT public.claim_operational_email(id,true,100,3000,10,10,1000) FROM public.email_outbox WHERE replaces_id='e3200000-0000-4000-8000-000000000030'));
SELECT is((SELECT value->>'status' FROM email_qa_results WHERE name='lease-expiry'),'claimed','Replacement can claim once');
UPDATE public.email_outbox SET dispatch_expires_at=now()-interval '1 second' WHERE replaces_id='e3200000-0000-4000-8000-000000000030';
SELECT public.expire_email_claims();
SELECT is((SELECT status FROM public.email_outbox WHERE replaces_id='e3200000-0000-4000-8000-000000000030'),'unknown','Crashed worker lease becomes unknown, not pending');
SELECT is((SELECT outcome FROM public.email_dispatch_attempts WHERE id=(SELECT (value->'outbox'->>'dispatch_token')::uuid FROM email_qa_results WHERE name='lease-expiry')),'unknown','Expired attempt history retained');
SELECT is((SELECT count(*) FROM public.select_staff_email_work('e3200000-0000-4000-8000-000000000001','retry_failed')),0::bigint,'Retry Failed excludes unknown records');
SELECT is((SELECT public.manage_staff_admission_with_notice('e3200000-0000-4000-8000-000000000001',e.id,e.updated_at,'transfer','Selected movement notice',b.id,b.updated_at,true,true) FROM public.enrollments e CROSS JOIN public.batches b WHERE e.public_ref='LNA-W3E0-0003' AND b.slug='email-move'),'OK','Move and optional notice queue atomically');
SELECT is((SELECT count(*) FROM public.email_outbox o JOIN public.enrollments e ON e.id=o.enrollment_id WHERE e.moved_from_id=pg_temp.enrollment('LNA-W3E0-0003') AND o.template='admission_moved'),1::bigint,'Movement notice belongs to linked destination');
SELECT is((SELECT count(*) FROM public.payment_receipts WHERE enrollment_id IN (SELECT id FROM public.enrollments WHERE id=pg_temp.enrollment('LNA-W3E0-0003') OR moved_from_id=pg_temp.enrollment('LNA-W3E0-0003'))),1::bigint,'Notice and movement create no duplicate receipt');
SELECT is((SELECT public.manage_staff_admission_with_notice('e3200000-0000-4000-8000-000000000001',id,updated_at,'cancel','Cancellation without notice',NULL,NULL,true,false) FROM public.enrollments WHERE moved_from_id=pg_temp.enrollment('LNA-W3E0-0003')),'OK','Cancellation does not require an email notice');
SELECT is((SELECT count(*) FROM public.email_outbox o JOIN public.enrollments e ON e.id=o.enrollment_id WHERE e.moved_from_id=pg_temp.enrollment('LNA-W3E0-0003') AND o.template='admission_cancelled'),0::bigint,'Cancellation Off creates no notice');
SELECT is((SELECT public.manage_staff_admission_with_notice('e3200000-0000-4000-8000-000000000001',id,updated_at,'cancel','Selected cancellation notice',NULL,NULL,true,true) FROM public.enrollments WHERE public_ref='LNA-W3E0-0002'),'OK','Explicit cancellation notice is accepted');
SELECT is((SELECT count(*) FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),1::bigint,'Selected cancellation has one durable notice');
SELECT ok(NOT (public.list_staff_email_queue('e3200000-0000-4000-8000-000000000001','',0)->'rows'->0 ? 'message_ciphertext'),'Staff list excludes encrypted message material');
SELECT ok(NOT (public.list_staff_email_queue('e3200000-0000-4000-8000-000000000001','',0)->'rows'->0 ? 'private_payload'),'Staff list excludes recovery token envelopes');
SELECT ok((SELECT count(*)>0 FROM public.audit_events WHERE action='staff_email_resend' AND actor_id='e3200000-0000-4000-8000-000000000001'),'Manual resend is audited');

-- Definite rate-limit rejection is retryable with backoff; no provider requests occur here.
INSERT INTO email_qa_results VALUES('retry-notice',(SELECT public.claim_operational_email(id,false,0,0,0,0,1000) FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'));
SELECT is((SELECT value->>'status' FROM email_qa_results WHERE name='retry-notice'),'claimed','Isolated retry fixture claimed');
SELECT is((SELECT public.prepare_operational_email(id,dispatch_token,'v1.YQ.Yg.Yw',now()+interval '20 hours') FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'v1.YQ.Yg.Yw','Retry fixture freezes the original message');
SELECT ok((SELECT public.begin_operational_email_request(id,dispatch_token) FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'Retry fixture starts its isolated attempt');
SELECT ok((SELECT public.finish_operational_email(id,dispatch_token,'failed',NULL,'EMAIL_PROVIDER_RATE_LIMITED',true) FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'Definitive rejection recorded as failed, not unknown');
SELECT ok((SELECT status='failed' AND retryable AND retry_count=1 AND next_dispatch_at>=now()+interval '5 minutes' FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'Retry has a bounded backoff and retains history');
SELECT is((SELECT public.claim_operational_email(id,false,0,0,0,0,1000)->>'status' FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'review_or_deferred','Worker cannot ignore backoff');
UPDATE public.email_outbox SET next_dispatch_at=now() WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled';
SELECT is((SELECT public.claim_operational_email(id,false,0,0,0,0,1000)->>'status' FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'claimed','Proven failure becomes claimable when due');
SELECT is((SELECT public.prepare_operational_email(id,dispatch_token,'v1.ZA.ZQ.Zg',now()+interval '20 hours') FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'v1.YQ.Yg.Yw','Retry reuses exact original ciphertext');
SELECT ok((SELECT public.begin_operational_email_request(id,dispatch_token) FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'Retry begins with a new attempt lease');
SELECT ok((SELECT public.finish_operational_email(id,dispatch_token,'accepted','mock_notice_accepted',NULL,false) FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'),'Accepted retry resolves only the email state');
SELECT is((SELECT count(*) FROM public.email_dispatch_attempts a JOIN public.email_outbox o ON o.id=a.outbox_id WHERE o.enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND o.template='admission_cancelled'),2::bigint,'Both failed and accepted attempts are retained');

INSERT INTO email_qa_results VALUES('intentional-resend',(SELECT public.manage_staff_email('e3200000-0000-4000-8000-000000000001',id,updated_at,'resend','Recipient explicitly requested another copy',true) FROM public.email_outbox WHERE enrollment_id=pg_temp.enrollment('LNA-W3E0-0002') AND template='admission_cancelled'));
SELECT is((SELECT value->>'status' FROM email_qa_results WHERE name='intentional-resend'),'ok','Previously accepted email may have an explicitly requested copy');
SELECT ok(public.record_email_delivery('event-known-acceptance','mock_notice_accepted','email.delivered',now(),NULL),'Later delivery evidence for already accepted original retained');
SELECT is((SELECT status FROM public.email_outbox WHERE id=(SELECT (value->>'id')::uuid FROM email_qa_results WHERE name='intentional-resend')),'pending','Late event does not cancel intentional resend of a known accepted message');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
