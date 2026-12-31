import { createHash, randomBytes } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";
const DB_URL =
  process.env.LOCAL_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SCREENSHOT_DIR = path.resolve(process.cwd(), "artifacts/e2e");
const CHROME_PORT = Number(process.env.CHROME_CDP_PORT ?? 9222);

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

function psql(sql) {
  return execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-Atqc", sql], {
    encoding: "utf8",
  }).trim();
}

function sqlLiteral(val) {
  return `'${String(val).replace(/'/g, "''")}'`;
}

function sha256Hex(val) {
  return createHash("sha256").update(val).digest("hex");
}

function resolveChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "google-chrome",
    "google-chrome-stable",
    "chromium",
    "chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter(Boolean);
  for (const bin of candidates) {
    try {
      const resolved = execFileSync("which", [bin], { encoding: "utf8" }).trim();
      if (resolved) return resolved;
    } catch {
      if (fs.existsSync(bin)) return bin;
    }
  }
  throw new Error("Could not locate Chrome/Chromium binary on runner.");
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener(
        "error",
        (e) => reject(new Error(`CDP WS error: ${e.message ?? e}`)),
        {
          once: true,
        }
      );
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        } else {
          resolve(msg.result);
        }
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const desc =
        res.exceptionDetails.exception?.description ??
        res.exceptionDetails.text ??
        "Runtime evaluation error";
      throw new Error(`Browser eval error: ${desc}`);
    }
    return res.result?.value;
  }

  async close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function waitFor(fn, description, timeoutMs = 30000, intervalMs = 200) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const res = await fn();
      if (res) return res;
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(
    `Timed out after ${timeoutMs}ms waiting for: ${description}${lastErr ? ` (${lastErr.message})` : ""}`
  );
}

async function launchBrowser() {
  const chromeBin = resolveChromeBinary();
  const userDataDir = fs.mkdtempSync("/tmp/lna-chrome-e2e-");
  const proc = spawn(
    chromeBin,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      `--remote-debugging-port=${CHROME_PORT}`,
      "--remote-debugging-address=127.0.0.1",
      "--window-size=1440,1080",
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  const target = await waitFor(async () => {
    const res = await fetch(`http://127.0.0.1:${CHROME_PORT}/json/list`);
    if (!res.ok) return null;
    const list = await res.json();
    return list.find((item) => item.type === "page") ?? null;
  }, "Chrome CDP target");

  const cdp = new CdpClient(target.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1440,
    height: 1080,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const cleanup = async () => {
    await cdp.close();
    try {
      proc.kill("SIGKILL");
    } catch {
      // ignore
    }
    await new Promise((r) => setTimeout(r, 250));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Chrome on Linux can briefly retain temp sockets after exit; do not mask test assertions
    }
  };

  return { cdp, cleanup };
}

async function waitForSettledPage(cdp, label = "page load") {
  await waitFor(
    () =>
      cdp.eval(`
        document.readyState === "complete" &&
        document.body &&
        document.body.innerText.length > 0 &&
        (document.documentElement.dataset.lnaOpening === "done" || !document.querySelector("#lna-opening-screen"))
      `),
    label
  );
  await new Promise((r) => setTimeout(r, 300));
}

async function navigate(cdp, url) {
  await cdp.send("Page.navigate", { url });
  await waitForSettledPage(cdp, `page load ${url}`);
}

async function waitForBodyText(cdp, pattern, label, timeoutMs = 30000) {
  return waitFor(
    async () => {
      const text = await cdp.eval(`document.body ? document.body.innerText : ""`);
      return pattern.test(text) ? text : null;
    },
    label,
    timeoutMs
  );
}

async function clickByText(cdp, selector, textRegex) {
  const clicked = await cdp.eval(`(() => {
    const regex = new RegExp(${JSON.stringify(textRegex.source)}, ${JSON.stringify(textRegex.flags)});
    const els = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
    const target = els.find((el) => !el.disabled && regex.test((el.innerText || el.textContent || "").trim()));
    if (!target) return null;
    target.scrollIntoView({ block: "center" });
    target.click();
    return (target.innerText || target.textContent || "").trim();
  })()`);
  assert(clicked, `Expected clickable ${selector} matching ${textRegex}`);
  return clicked;
}

async function setFieldValue(cdp, selector, value) {
  const ok = await cdp.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const proto = el.tagName === "TEXTAREA"
      ? window.HTMLTextAreaElement.prototype
      : el.tagName === "SELECT"
        ? window.HTMLSelectElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, ${JSON.stringify(value)});
    else el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return el.value === ${JSON.stringify(value)};
  })()`);
  assert(ok, `Failed to set field ${selector}`);
}

async function checkConsent(cdp) {
  const checked = await cdp.eval(`(() => {
    const box = document.querySelector("#enroll-policy-consent");
    if (!box) return false;
    if (!box.checked) {
      box.scrollIntoView({ block: "center" });
      box.click();
    }
    return box.checked === true;
  })()`);
  assert(checked, "Expected #enroll-policy-consent to be checked");
}

async function screenshot(cdp, filename) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  if (filename !== "failure-debug.png") {
    await waitForSettledPage(cdp, `screenshot settle ${filename}`);
    await cdp.eval(`window.scrollTo(0, 0)`);
    await new Promise((r) => setTimeout(r, 150));
  }
  const res = await cdp.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
  });
  const out = path.join(SCREENSHOT_DIR, filename);
  fs.writeFileSync(out, Buffer.from(res.data, "base64"));
  console.log(`Captured screenshot: ${out}`);
}

async function fillCommonDetails(cdp, { fullName, email, whatsapp }) {
  await waitFor(
    () => cdp.eval(`Boolean(document.querySelector("#enroll-full-name"))`),
    "Step 02 form"
  );
  await setFieldValue(cdp, "#enroll-full-name", fullName);
  await setFieldValue(cdp, "#enroll-email", email);
  await setFieldValue(cdp, "#enroll-whatsapp", whatsapp);
  await setFieldValue(cdp, "#enroll-question-university", "University of Dhaka");
  await setFieldValue(cdp, "#enroll-question-department", "Finance");
  await setFieldValue(cdp, "#enroll-question-professionalPhase", "Recent graduate");
  await setFieldValue(
    cdp,
    "#enroll-question-goals",
    "Prepare for MTO assessment centers and interviews."
  );
  await checkConsent(cdp);
}

async function completeMockCheckout(cdp, expectedAmountText) {
  await waitForBodyText(cdp, /Dev-Only Mock bKash Gateway/i, "mock bKash gateway page");
  const mockText = await cdp.eval(`document.body.innerText`);
  assert(
    mockText.includes(expectedAmountText),
    `Expected mock bKash checkout amount ${expectedAmountText}, saw:\n${mockText}`
  );
  await clickByText(cdp, "a.btn", /Simulate Success \(Verified Completed\)/i);
  await waitFor(
    () =>
      cdp.eval(
        `window.location.pathname === "/enroll" && window.location.search.includes("outcome=confirmed")`
      ),
    "callback redirect to /enroll?outcome=confirmed"
  );
}

function issueTestRecoveryToken(email, ref) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = sha256Hex(token);
  const emailKey = randomBytes(12).toString("hex");
  const issued = psql(
    `SELECT public.issue_application_recovery(${sqlLiteral(email)}, ${sqlLiteral(emailKey)}, ${sqlLiteral(ref)}, ${sqlLiteral(tokenHash)});`
  );
  assert(
    issued === "t",
    `Expected issue_application_recovery to return true for ${ref}, got ${issued}`
  );
  return token;
}

function seedNonProdCatalogAndEarlyBird() {
  const adminId = "f9900000-0000-4000-8000-000000000001";
  psql(`
    INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    VALUES ('${adminId}', '00000000-0000-0000-8000-000000000000', 'authenticated', 'authenticated', 'e2e-admin@example.invalid', '', now(), '{}', '{}', now(), now())
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.profiles (id, email, full_name, role, account_state)
    VALUES ('${adminId}', 'e2e-admin@example.invalid', 'E2E Super Admin', 'super_admin', 'active')
    ON CONFLICT (id) DO UPDATE SET role = 'super_admin', account_state = 'active';

    UPDATE public.courses
    SET status = 'published', archived_at = NULL, is_dev_fixture = false
    WHERE slug = 'mto-readiness';

    UPDATE public.batches
    SET status = 'open_for_enrollment',
        accept_applications = true,
        archived_at = NULL,
        is_dev_fixture = false,
        enrollment_closes_at = NULL,
        capacity = 100,
        historical_enrolled_count = 10,
        fee_poisha = 1250000,
        discount_fee_poisha = 750000
    WHERE slug = 'batch-mto-2026-01';
  `);

  const batchId = psql(`SELECT id FROM public.batches WHERE slug = 'batch-mto-2026-01';`);
  assert(
    /^[0-9a-f-]{36}$/.test(batchId),
    `Expected batch UUID for batch-mto-2026-01, got ${batchId}`
  );

  const pubRaw = psql(`
    SELECT public.publish_batch_pricing_version(
      '${adminId}'::uuid,
      '${batchId}'::uuid,
      1250000,
      750000,
      (now() - interval '1 hour'),
      (now() + interval '5 days'),
      true,
      100000,
      (now() + interval '20 days'),
      true,
      false,
      NULL,
      NULL,
      NULL,
      'E2E acceptance early-bird + test booking deadline configuration',
      true
    )::text;
  `);
  const pub = JSON.parse(pubRaw);
  assert(pub.ok === true, `Expected early-bird publish ok=true, got ${pubRaw}`);
  return { adminId, batchId };
}

function switchBatchToExpiredEarlyBird(adminId, batchId) {
  const pubRaw = psql(`
    SELECT public.publish_batch_pricing_version(
      '${adminId}'::uuid,
      '${batchId}'::uuid,
      1250000,
      750000,
      (now() - interval '10 days'),
      (now() - interval '1 hour'),
      false,
      NULL,
      NULL,
      true,
      false,
      NULL,
      NULL,
      NULL,
      'E2E acceptance post-early-bird regular pricing verification',
      true
    )::text;
  `);
  const pub = JSON.parse(pubRaw);
  assert(pub.ok === true, `Expected regular pricing publish ok=true, got ${pubRaw}`);
}

async function main() {
  const { adminId, batchId } = seedNonProdCatalogAndEarlyBird();
  console.log("Seeded isolated E2E catalog + active early-bird pricing on batch-mto-2026-01.");

  const { cdp, cleanup } = await launchBrowser();
  try {
    // =========================================================================
    // JOURNEY 1: BDT 1,000 booking -> verified booking confirmation + BDT 6,500 due
    // =========================================================================
    console.log("\n--- Journey 1: Early-bird BDT 1,000 Booking ---");
    await navigate(cdp, `${BASE_URL}/enroll`);
    const j1Step1Text = await waitForBodyText(
      cdp,
      /Book your seat/i,
      "Step 01 booking card",
      60000
    );
    assert(j1Step1Text.includes("BDT 1,000"), "Step 01 should show BDT 1,000 booking fee");
    assert(j1Step1Text.includes("BDT 7,500"), "Step 01 should show BDT 7,500 total/full fee");
    assert(j1Step1Text.includes("BDT 6,500"), "Step 01 should show BDT 6,500 remaining balance");
    await screenshot(cdp, "journey1-step1-options.png");

    await clickByText(cdp, "button", /^Book your seat$/i);
    await fillCommonDetails(cdp, {
      fullName: "Nafisa Rahman",
      email: "e2e-booking@example.invalid",
      whatsapp: "01799110001",
    });
    await screenshot(cdp, "journey1-step2-booking-form.png");

    await clickByText(cdp, "button[type='submit']", /Continue to bKash\s*·\s*BDT 1,000/i);
    await completeMockCheckout(cdp, "BDT 1000.00");

    const j1OutcomeText = await waitForBodyText(
      cdp,
      /Booking confirmed\./i,
      "Journey 1 outcome heading"
    );
    assert(j1OutcomeText.includes("BDT 1,000"), "Outcome must show BDT 1,000 paid");
    assert(j1OutcomeText.includes("BDT 7,500"), "Outcome must show BDT 7,500 agreed fee");
    assert(
      j1OutcomeText.includes("BDT 6,500"),
      "Outcome must show BDT 6,500 remaining balance due"
    );
    const bookingRef = await cdp.eval(
      `document.querySelector('[data-testid="application-id-value"]')?.innerText?.trim()`
    );
    assert(/^LNA-[A-Z0-9-]+$/.test(bookingRef), `Expected valid booking ref, got ${bookingRef}`);
    await screenshot(cdp, "journey1-booking-confirmed.png");

    const j1Db = psql(`
      SELECT e.payment_status || '|' || a.financial_status || '|' || a.agreed_total_fee_poisha || '|' ||
             a.verified_paid_poisha || '|' || a.outstanding_poisha || '|' ||
             (SELECT count(*) FROM public.payment_collections c WHERE c.enrollment_id = e.id AND c.collection_kind = 'booking')
      FROM public.enrollments e
      JOIN public.enrollment_financial_agreements a ON a.enrollment_id = e.id
      WHERE e.public_ref = ${sqlLiteral(bookingRef)};
    `);
    assert(
      j1Db === "booking_confirmed|booking_confirmed|750000|100000|650000|1",
      `Unexpected J1 DB state: ${j1Db}`
    );
    console.log(`Journey 1 PASSED (${bookingRef}): ${j1Db}`);

    // =========================================================================
    // JOURNEY 2: Return via /status -> pay BDT 6,500 -> fully paid + receipts
    // =========================================================================
    console.log(
      "\n--- Journey 2: Application Status Balance Settlement (BDT 6,500) + Receipts ---"
    );
    const recoveryToken1 = issueTestRecoveryToken("e2e-booking@example.invalid", bookingRef);
    await navigate(cdp, `${BASE_URL}/status#recovery=${recoveryToken1}`);
    await waitForBodyText(cdp, /Open your applications/i, "/status recovery token ready");
    await clickByText(cdp, "button", /^View application status$/i);

    const statusBookingText = await waitForBodyText(
      cdp,
      /Pay remaining balance\s*·\s*(?:BDT\s*|৳)6,500/i,
      "/status recovered booking details"
    );
    assert(statusBookingText.includes(bookingRef), "/status must show booking ref");
    assert(
      statusBookingText.includes("Early-bird booking"),
      "/status must show Early-bird booking"
    );
    assert(/(?:BDT\s*|৳)7,500/.test(statusBookingText), "/status must show 7,500 agreed fee");
    assert(/(?:BDT\s*|৳)1,000/.test(statusBookingText), "/status must show 1,000 verified paid");
    assert(/(?:BDT\s*|৳)6,500/.test(statusBookingText), "/status must show 6,500 balance due");
    await screenshot(cdp, "journey2-status-booking-due.png");

    await clickByText(cdp, "button", /Pay remaining balance\s*·\s*(?:BDT\s*|৳)6,500/i);
    await completeMockCheckout(cdp, "BDT 6500.00");

    const j2OutcomeText = await waitForBodyText(
      cdp,
      /Tuition balance settled\./i,
      "Journey 2 settlement outcome"
    );
    assert(j2OutcomeText.includes("BDT 6,500"), "Settlement outcome must show BDT 6,500 received");
    assert(
      j2OutcomeText.includes("BDT 7,500"),
      "Settlement outcome must show BDT 7,500 agreed total"
    );
    assert(j2OutcomeText.includes("BDT 0"), "Settlement outcome must show BDT 0 remaining balance");
    await screenshot(cdp, "journey2-balance-settled.png");

    // Re-open Application Status to verify Fully Paid state + ALL collection receipts + PDFs
    const recoveryToken2 = issueTestRecoveryToken("e2e-booking@example.invalid", bookingRef);
    await navigate(cdp, `${BASE_URL}/status#recovery=${recoveryToken2}`);
    await waitForBodyText(cdp, /Open your applications/i, "/status second recovery token ready");
    await clickByText(cdp, "button", /^View application status$/i);

    // By design (PAY-10), MOCKPAY- collections set is_test=true so public /status suppresses official PDFs.
    // Assert settled status first, then verify live-classified (is_test=false) collection receipt rendering & PDF download on /status.
    const statusSettledMockText = await waitForBodyText(
      cdp,
      /Payment verified/i,
      "/status settled mock summary"
    );
    assert(
      /(?:BDT\s*|৳)7,500/.test(statusSettledMockText),
      "Settled /status must show 7,500 verified paid"
    );
    assert(
      /(?:BDT\s*|৳)0\b/.test(statusSettledMockText),
      "Settled /status must show 0 remaining balance due"
    );
    assert(
      !/Pay remaining balance/i.test(statusSettledMockText),
      "Settled /status must not offer pay-balance button"
    );
    assert(
      !/Verified payment receipts/i.test(statusSettledMockText),
      "Mock test receipts must stay hidden from public /status per PAY-10"
    );
    await screenshot(cdp, "journey2-status-settled-mock.png");

    // Promote isolated test enrollment collections to non-test (simulating verified live gateway PGW response)
    // solely inside isolated CI DB to validate the complete /status receipt UI & PDF download path.
    psql(`
      UPDATE public.payment_collections
      SET is_test = false,
          receipt_snapshot = jsonb_set(receipt_snapshot, '{is_test}', 'false'::jsonb)
      WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = ${sqlLiteral(bookingRef)});
      UPDATE public.payment_receipts
      SET snapshot = jsonb_set(snapshot, '{is_test}', 'false'::jsonb)
      WHERE enrollment_id = (SELECT id FROM public.enrollments WHERE public_ref = ${sqlLiteral(bookingRef)});
    `);
    const recoveryToken3 = issueTestRecoveryToken("e2e-booking@example.invalid", bookingRef);
    await navigate(cdp, `${BASE_URL}/status?check=live#recovery=${recoveryToken3}`);
    await waitForBodyText(
      cdp,
      /Open your applications/i,
      "/status live-receipt recovery token ready"
    );
    await clickByText(cdp, "button", /^View application status$/i);

    const statusSettledText = await waitForBodyText(
      cdp,
      /Verified payment receipts/i,
      "/status settled receipts section"
    );
    assert(
      /(?:BDT\s*|৳)7,500/.test(statusSettledText),
      "Settled /status must show 7,500 verified paid"
    );
    assert(
      /(?:BDT\s*|৳)0\b/.test(statusSettledText),
      "Settled /status must show 0 remaining balance due"
    );
    assert(
      statusSettledText.includes("Booking deposit"),
      "Settled /status must list Booking deposit receipt"
    );
    assert(
      statusSettledText.includes("Balance settlement"),
      "Settled /status must list Balance settlement receipt"
    );

    // Click ALL "View receipt" buttons and inspect rendered JSON snapshots in the browser
    const receiptButtonCount = await cdp.eval(`
      Array.from(document.querySelectorAll("button")).filter((b) => /View receipt/i.test(b.innerText)).length
    `);
    assert(
      receiptButtonCount === 2,
      `Expected 2 View receipt buttons on settled application, got ${receiptButtonCount}`
    );
    await cdp.eval(`
      Array.from(document.querySelectorAll("button"))
        .filter((b) => /View receipt/i.test(b.innerText))
        .forEach((b) => b.click())
    `);
    await waitFor(async () => {
      const state = await cdp.eval(`(() => {
        const txt = document.body.innerText;
        const closeCount = Array.from(document.querySelectorAll("button")).filter((b) => /Close receipt/i.test(b.innerText)).length;
        const downloadCount = Array.from(document.querySelectorAll("button")).filter((b) => /Download PDF/i.test(b.innerText)).length;
        return {
          hasAmounts: /(?:BDT\\s*|৳)1,000/.test(txt) && /(?:BDT\\s*|৳)6,500/.test(txt),
          receiptCount: (txt.match(/LNA-R-/g) || []).length,
          closeCount,
          downloadCount,
        };
      })()`);
      return Boolean(
        state &&
          state.hasAmounts &&
          state.receiptCount >= 2 &&
          state.closeCount === 2 &&
          state.downloadCount === 2
      );
    }, "both live collection receipts rendered");

    // Verify both Download PDF buttons fetch valid application/pdf (%PDF-) documents through the UI
    const collectionPdfResults = await cdp.eval(`(async () => {
      const origCreate = URL.createObjectURL.bind(URL);
      const origRevoke = URL.revokeObjectURL.bind(URL);
      const origFetch = window.fetch.bind(window);
      const captured = [];
      const fetchStatuses = [];
      window.fetch = async (...args) => {
        const res = await origFetch(...args);
        fetchStatuses.push(String(args[0]) + ":" + res.status);
        return res;
      };
      URL.createObjectURL = (blob) => {
        captured.push(blob);
        return origCreate(blob);
      };
      URL.revokeObjectURL = () => {};
      try {
        for (let i = 0; i < 2; i += 1) {
          const btns = Array.from(document.querySelectorAll("button")).filter((b) => /Download PDF/i.test(b.innerText));
          const btn = btns[i];
          if (!btn || !btn.isConnected || btn.disabled) {
            throw new Error("Download PDF button missing/disabled at index " + i + " (found " + btns.length + ")");
          }
          btn.scrollIntoView({ block: "center" });
          const targetCount = captured.length + 1;
          btn.click();
          const btnDeadline = Date.now() + 20000;
          while (captured.length < targetCount && Date.now() < btnDeadline) {
            await new Promise((r) => setTimeout(r, 150));
          }
          if (captured.length < targetCount) {
            const alerts = Array.from(document.querySelectorAll("[role='alert']")).map((el) => el.innerText.trim());
            throw new Error("PDF timed out at index " + i + " fetches=" + JSON.stringify(fetchStatuses) + " alerts=" + JSON.stringify(alerts));
          }
        }
        const out = [];
        for (const blob of captured) {
          const head = await blob.slice(0, 5).text();
          out.push(blob.type + "|" + head + "|" + blob.size);
        }
        return out;
      } finally {
        window.fetch = origFetch;
        URL.createObjectURL = origCreate;
        URL.revokeObjectURL = origRevoke;
      }
    })()`);
    assert(
      Array.isArray(collectionPdfResults) &&
        collectionPdfResults.length === 2 &&
        collectionPdfResults.every((entry) => entry.startsWith("application/pdf|%PDF-")),
      `Expected 2 valid collection PDF downloads from /status, got ${JSON.stringify(collectionPdfResults)}`
    );
    console.log("Verified both /status collection PDF downloads:", collectionPdfResults);
    await screenshot(cdp, "journey2-status-fully-paid-receipts.png");

    const j2Db = psql(`
      SELECT e.payment_status || '|' || a.financial_status || '|' || a.agreed_total_fee_poisha || '|' ||
             a.verified_paid_poisha || '|' || a.outstanding_poisha || '|' ||
             (SELECT count(*) FROM public.payment_collections c WHERE c.enrollment_id = e.id) || '|' ||
             (SELECT string_agg(c.collection_kind || ':' || c.collected_poisha::text, ',' ORDER BY c.collection_seq)
              FROM public.payment_collections c WHERE c.enrollment_id = e.id) || '|' ||
             (SELECT count(*) FROM public.payment_receipts r WHERE r.enrollment_id = e.id)
      FROM public.enrollments e
      JOIN public.enrollment_financial_agreements a ON a.enrollment_id = e.id
      WHERE e.public_ref = ${sqlLiteral(bookingRef)};
    `);
    assert(
      j2Db === "verified|fully_paid|750000|750000|0|2|booking:100000,balance_settlement:650000|1",
      `Unexpected J2 DB state: ${j2Db}`
    );
    console.log(`Journey 2 PASSED (${bookingRef}): ${j2Db}`);

    // =========================================================================
    // JOURNEY 3: BDT 7,500 full payment
    // =========================================================================
    console.log("\n--- Journey 3: Early-bird BDT 7,500 Full Payment ---");
    await navigate(cdp, `${BASE_URL}/enroll`);
    await waitForBodyText(cdp, /Pay in full/i, "Step 01 full payment card");
    await clickByText(cdp, "button", /^Pay in full$/i);
    await fillCommonDetails(cdp, {
      fullName: "Tanvir Hossain",
      email: "e2e-full@example.invalid",
      whatsapp: "01799110002",
    });
    await clickByText(cdp, "button[type='submit']", /Continue to bKash\s*·\s*BDT 7,500/i);
    await completeMockCheckout(cdp, "BDT 7500.00");

    const j3OutcomeText = await waitForBodyText(
      cdp,
      /Enrollment confirmed\./i,
      "Journey 3 outcome heading"
    );
    assert(j3OutcomeText.includes("BDT 7,500"), "J3 outcome must show BDT 7,500 paid");
    assert(j3OutcomeText.includes("BDT 0"), "J3 outcome must show BDT 0 balance due");
    const fullRef = await cdp.eval(
      `document.querySelector('[data-testid="application-id-value"]')?.innerText?.trim()`
    );
    assert(
      /^LNA-[A-Z0-9-]+$/.test(fullRef) && fullRef !== bookingRef,
      `Expected distinct J3 ref, got ${fullRef}`
    );

    // Verify PAY-10 keeps official checkout PDF disabled for MOCKPAY- test receipts (returns 404/403),
    // and then confirm full payment DB state cleanly.
    const j3MockPdfStatus = await cdp.eval(`(async () => {
      const res = await fetch("/api/receipts/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref: ${JSON.stringify(fullRef)} }),
        cache: "no-store"
      });
      return res.status;
    })()`);
    assert(
      j3MockPdfStatus >= 400,
      `Expected official public PDF blocked for MOCKPAY- test receipt (PAY-10), got ${j3MockPdfStatus}`
    );
    await screenshot(cdp, "journey3-full-payment-confirmed.png");

    const j3Db = psql(`
      SELECT e.payment_status || '|' || a.financial_status || '|' || a.pricing_tier || '|' ||
             a.agreed_total_fee_poisha || '|' || a.verified_paid_poisha || '|' || a.outstanding_poisha || '|' ||
             (SELECT count(*) FROM public.payment_collections c WHERE c.enrollment_id = e.id AND c.collection_kind = 'full_payment')
      FROM public.enrollments e
      JOIN public.enrollment_financial_agreements a ON a.enrollment_id = e.id
      WHERE e.public_ref = ${sqlLiteral(fullRef)};
    `);
    assert(
      j3Db === "verified|fully_paid|early_bird|750000|750000|0|1",
      `Unexpected J3 DB state: ${j3Db}`
    );
    console.log(`Journey 3 PASSED (${fullRef}, mock PDF guard HTTP ${j3MockPdfStatus}): ${j3Db}`);

    // =========================================================================
    // JOURNEY 4: Regular pricing (BDT 12,500) after early-bird deadline
    // =========================================================================
    console.log("\n--- Journey 4: Regular Pricing (BDT 12,500) After Early-Bird Cutoff ---");
    switchBatchToExpiredEarlyBird(adminId, batchId);

    await navigate(cdp, `${BASE_URL}/enroll`);
    const j4Step1Text = await waitForBodyText(
      cdp,
      /BDT 12,500/i,
      "Post-deadline regular BDT 12,500 card"
    );
    assert(
      !/Book your seat/i.test(j4Step1Text),
      "Early-bird booking button must not be active after early-bird deadline"
    );
    assert(
      !/BDT 1,000/i.test(j4Step1Text),
      "BDT 1,000 booking price must not be shown when regular pricing applies and booking is disabled"
    );
    await screenshot(cdp, "journey4-regular-options.png");

    await clickByText(cdp, "button", /^Pay in full$/i);
    await fillCommonDetails(cdp, {
      fullName: "Farhana Karim",
      email: "e2e-regular@example.invalid",
      whatsapp: "01799110003",
    });
    await clickByText(cdp, "button[type='submit']", /Continue to bKash\s*·\s*BDT 12,500/i);
    await completeMockCheckout(cdp, "BDT 12500.00");

    const j4OutcomeText = await waitForBodyText(
      cdp,
      /Enrollment confirmed\./i,
      "Journey 4 outcome heading"
    );
    assert(j4OutcomeText.includes("BDT 12,500"), "J4 outcome must show BDT 12,500 paid");
    assert(j4OutcomeText.includes("BDT 0"), "J4 outcome must show BDT 0 balance due");
    const regularRef = await cdp.eval(
      `document.querySelector('[data-testid="application-id-value"]')?.innerText?.trim()`
    );
    assert(/^LNA-[A-Z0-9-]+$/.test(regularRef), `Expected valid J4 ref, got ${regularRef}`);
    await screenshot(cdp, "journey4-regular-confirmed.png");

    const j4Db = psql(`
      SELECT e.payment_status || '|' || a.financial_status || '|' || a.pricing_tier || '|' ||
             a.agreed_total_fee_poisha || '|' || a.verified_paid_poisha || '|' || a.outstanding_poisha || '|' ||
             (SELECT agreed_total_fee_poisha FROM public.enrollment_financial_agreements a1
              JOIN public.enrollments e1 ON e1.id = a1.enrollment_id WHERE e1.public_ref = ${sqlLiteral(bookingRef)})
      FROM public.enrollments e
      JOIN public.enrollment_financial_agreements a ON a.enrollment_id = e.id
      WHERE e.public_ref = ${sqlLiteral(regularRef)};
    `);
    assert(
      j4Db === "verified|fully_paid|regular|1250000|1250000|0|750000",
      `Unexpected J4 DB state: ${j4Db}`
    );
    console.log(`Journey 4 PASSED (${regularRef}): ${j4Db}`);

    console.log("\nALL 4 NON-PRODUCTION BROWSER ACCEPTANCE JOURNEYS PASSED.");
  } catch (err) {
    try {
      const url = await cdp.eval(`window.location.href`).catch(() => "unknown");
      const text = await cdp
        .eval(`document.body ? document.body.innerText.slice(0, 1500) : ""`)
        .catch(() => "");
      console.error(`FAILURE DIAGNOSTIC URL=${url}\nBODY_TEXT:\n${text}`);
      await screenshot(cdp, "failure-debug.png").catch(() => {});
    } catch {
      // ignore
    }
    throw err;
  } finally {
    await cleanup();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
