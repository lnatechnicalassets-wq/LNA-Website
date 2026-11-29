import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runEmailWorker } from "@/server/email/worker";
import { parseCurrentServerEnv } from "@/server/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };
export async function GET(request: Request) {
  try {
    const env = parseCurrentServerEnv();
    const token = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
    if (
      !env.CRON_SECRET ||
      !token ||
      !timingSafeEqual(
        createHash("sha256").update(token).digest(),
        createHash("sha256").update(env.CRON_SECRET).digest()
      )
    ) {
      return NextResponse.json({ ok: false }, { status: 401, headers });
    }
    if (env.EMAIL_DISPATCH_MODE !== "live")
      return NextResponse.json({ ok: true, skipped: true }, { headers });
    const result = await runEmailWorker();
    return NextResponse.json({ ok: true, ...result }, { headers });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers });
  }
}
