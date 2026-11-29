import { NextResponse } from "next/server";
import { readBoundedUtf8 } from "@/server/security/bounded-body";
import { z } from "zod";
import { parseCurrentServerEnv } from "@/server/env";
import { verifyResendSignature } from "@/server/email/transport-security.mjs";
import { createSupabaseAdminClient } from "@/server/supabase/clients";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const supported = new Set(["email.sent", "email.delivered", "email.delivery_delayed", "email.failed", "email.bounced", "email.complained", "email.suppressed"]);
const eventSchema = z.object({
  type: z.string(), created_at: z.string().datetime({ offset: true }),
  data: z.object({
    email_id: z.string().min(1).max(200),
    tags: z.union([z.record(z.string()), z.array(z.object({ name: z.string(), value: z.string() }))]).nullish(),
  }),
});
export async function POST(request: Request) {
  try {
    const env = parseCurrentServerEnv();
    if (env.EMAIL_DISPATCH_MODE !== "live" || !env.RESEND_WEBHOOK_SECRET) return NextResponse.json({ ok: false }, { status: 503, headers });
    const raw = await readBoundedUtf8(request, 65536);
    const id = request.headers.get("svix-id");
    if (raw === null || !verifyResendSignature(raw, { id, timestamp: request.headers.get("svix-timestamp"), signature: request.headers.get("svix-signature") }, env.RESEND_WEBHOOK_SECRET)) {
      return NextResponse.json({ ok: false }, { status: 400, headers });
    }
    const body: unknown = await Promise.resolve().then(() => JSON.parse(raw)).catch(() => null);
    const basic = z.object({ type: z.string() }).safeParse(body);
    if (!basic.success) return NextResponse.json({ ok: false }, { status: 400, headers });
    if (!supported.has(basic.data.type)) return NextResponse.json({ ok: true, ignored: true }, { headers });
    const parsed = eventSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400, headers });
    const event = parsed.data;
    const tag = Array.isArray(event.data.tags)
      ? event.data.tags.find((item) => item.name === "lna_outbox_id")?.value
      : event.data.tags?.lna_outbox_id;
    const outboxId = z.string().uuid().safeParse(tag);
    const { data, error } = await createSupabaseAdminClient().rpc("record_email_delivery", {
      p_event_id: id, p_provider_id: event.data.email_id, p_type: event.type, p_occurred_at: event.created_at,
      p_outbox_id: outboxId.success ? outboxId.data : null,
    });
    // Acknowledge only after durable commit. Provider redelivery is safe by event ID.
    if (error || data !== true) return NextResponse.json({ ok: false }, { status: 503, headers });
    return NextResponse.json({ ok: true }, { headers });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers });
  }
}
