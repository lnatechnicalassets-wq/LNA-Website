import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render as testingRender,
  screen,
  fireEvent,
  cleanup,
  waitFor,
  act,
} from "@testing-library/react";
import type { Course, Batch } from "@/lib/content";
import { MTO_BATCH_1_CANONICAL_CONFIG } from "@/lib/enrollment/pricing";
import type { EnrollmentConfig, EnrollmentOutcomeSummary } from "@/lib/enrollment/types";
import type { SerializedBatchPricingConfig } from "@/server/admin/batch-pricing";
import {
  EnrollmentView,
  type EnrollmentCheckoutResponse,
  type EnrollmentSubmissionPayload,
} from "./enrollment-view";
import type { AdmissionsMentorCard } from "./payment-option-step";
import { PublicLoadingProvider } from "@/components/public/public-loading-controller";

function LoadingWrapper({ children }: { children: React.ReactNode }) {
  return (
    <PublicLoadingProvider message="Loading" slowMessage="Still processing">
      {children}
    </PublicLoadingProvider>
  );
}

function render(ui: React.ReactElement) {
  return testingRender(ui, { wrapper: LoadingWrapper });
}

let mockSearchParams = new URLSearchParams();
const mockRouterRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
  usePathname: () => "/enroll",
  useRouter: () => ({ refresh: mockRouterRefresh }),
}));

const testProvenance = {
  class: "B" as const,
  verified: false,
  source: "Test fixture",
  verifiedBy: null,
  verifiedOn: null,
};

const testCourses: Course[] = [
  {
    id: "mto-readiness",
    title: "MTO Readiness Program",
    subtitle: "Graduate Career & Leadership Accelerator",
    category: "Career Readiness",
    summary:
      "A practical, industry-connected program to build the skills, exposure, and confidence for management trainee opportunities.",
    description: "An intensive offline leadership program designed for recent graduates.",
    learningOutcomes: ["Aptitude mastery"],
    targetAudience: ["Graduates"],
    prerequisites: ["Final year or recent graduate"],
    modules: [
      {
        id: "mod-1",
        title: "Case Interview & Aptitude",
        duration: "4 Sessions",
        topics: ["Problem solving"],
      },
    ],
    deliveryMode: "offline",
    venue: "LNA Executive Campus, Dhaka",
    status: "published",
    featured: true,
    mentorIds: [],
    provenance: testProvenance,
  },
  {
    id: "career-planning-workshop",
    title: "Career Planning Workshop",
    subtitle: "Focused offline career roadmap workshop",
    category: "Workshops",
    summary: "Free introductory workshop for early career graduates.",
    description: "An interactive workshop covering structured job search and interview skills.",
    learningOutcomes: ["Actionable career plan"],
    targetAudience: ["University students"],
    prerequisites: [],
    modules: [
      {
        id: "mod-free-1",
        title: "Career Roadmap",
        duration: "1 Session",
        topics: ["Resume and goals"],
      },
    ],
    deliveryMode: "offline",
    venue: "LNA Executive Campus, Dhaka",
    status: "published",
    featured: false,
    mentorIds: [],
    provenance: testProvenance,
  },
];

const testBatches: Batch[] = [
  {
    id: "batch-mto-2026-01",
    courseId: "mto-readiness",
    batchNumber: 1,
    name: "MTO Readiness Batch 1",
    startDate: "2026-12-01",
    endDate: "2027-01-31",
    scheduleDescription: "16 Sessions (1.5h each)",
    capacity: 30,
    enrolledCount: 18,
    seatHoldDurationMinutes: 30,
    feePoisha: 750000,
    status: "open_for_enrollment",
    venue: "LNA Executive Campus, Dhaka",
    provenance: testProvenance,
  },
  {
    id: "batch-free-2026-01",
    courseId: "career-planning-workshop",
    batchNumber: 1,
    name: "Free Workshop Batch 1",
    startDate: "2026-12-10",
    endDate: "2026-12-10",
    scheduleDescription: "1 Session (2h)",
    capacity: 50,
    enrolledCount: 12,
    seatHoldDurationMinutes: 30,
    feePoisha: 0,
    status: "open_for_enrollment",
    venue: "LNA Executive Campus, Dhaka",
    provenance: testProvenance,
  },
  {
    id: "batch-closed",
    courseId: "mto-readiness",
    batchNumber: 2,
    name: "Completed Cohort",
    startDate: "2025-09-01",
    endDate: "2025-11-30",
    scheduleDescription: "16 Sessions",
    capacity: 30,
    enrolledCount: 30,
    seatHoldDurationMinutes: 30,
    feePoisha: 750000,
    status: "completed",
    venue: "LNA Executive Campus, Dhaka",
    provenance: testProvenance,
  },
];

const testMentors: Record<string, AdmissionsMentorCard[]> = {
  "mto-readiness": [
    {
      id: "m1",
      name: "Mohammad Salekeen Ibrahim",
      role: "Head",
      organization: "EBL",
      portraitSrc: "/images/mentors/mohammad-salekeen-ibrahim.png",
    },
    {
      id: "m2",
      name: "Syed Himyanuddin Ahmed",
      role: "Lead",
      organization: "ASI",
      portraitSrc: "/images/mentors/syed-himyanuddin-ahmed.png",
    },
    {
      id: "m3",
      name: "Anubhab Rahman",
      role: "CHRO",
      organization: "Nagad",
      portraitSrc: "/images/mentors/anubhab-rahman-v2.png",
    },
    {
      id: "m4",
      name: "Md. Manik Hossain",
      role: "Director",
      organization: "Nagad",
      portraitSrc: "/images/mentors/md-manik-hossain.png",
    },
    {
      id: "m5",
      name: "Mir Hasib Mahmud",
      role: "CEO",
      organization: "LNA",
      portraitSrc: "/images/mentors/mir-hasib.png",
    },
  ],
};

function makeMtoPricingMap(
  overrides?: Partial<SerializedBatchPricingConfig>
): Record<string, SerializedBatchPricingConfig> {
  return {
    "batch-mto-2026-01": {
      id: "pv-mto-1",
      batchId: "batch-mto-2026-01",
      versionNumber: 1,
      regularFeePoisha: MTO_BATCH_1_CANONICAL_CONFIG.regularFeePoisha.toString(),
      earlyBirdFeePoisha: MTO_BATCH_1_CANONICAL_CONFIG.earlyBirdFeePoisha!.toString(),
      earlyBirdStartsAt: null,
      earlyBirdEndsAt: "2099-01-05T23:59:59.999+06:00",
      bookingEnabled: true,
      bookingAmountPoisha: "100000",
      balanceDueAt: "2099-01-20T23:59:59.000+06:00",
      fullPaymentEnabled: true,
      installmentsEnabled: false,
      earlyBirdInstallmentAmountPoisha: null,
      regularInstallmentAmountPoisha: null,
      installmentDueAt: null,
      ...overrides,
    },
  };
}

function createOfficialConfig(submissionEnabled: boolean): EnrollmentConfig {
  return {
    programQuestions: {
      "mto-readiness": [
        {
          id: "university",
          label: "University",
          type: "text",
          placeholder: "e.g. University of Dhaka",
          required: true,
        },
        {
          id: "department",
          label: "Department",
          type: "text",
          placeholder: "e.g. Management",
          required: true,
        },
        {
          id: "professionalPhase",
          label: "Current professional phase",
          type: "select",
          placeholder: "Select your current professional phase",
          options: ["Undergraduate", "Recent graduate"],
          required: true,
        },
        {
          id: "goals",
          label: "What would you like to get out of this program? (optional)",
          type: "textarea",
          required: false,
        },
      ],
    },
    payment: {
      submissionEnabled,
      bkash: {
        enabled: true,
        merchantName: "Lead Nation Academy",
        merchantNumber: "0158 1799 666",
        qrImageSrc: "/images/payments/lna-bkash-merchant-qr.png",
        qrImageAlt: "Lead Nation Academy official bKash Merchant QR code",
        instruction: "Pay via bKash Merchant and enter your Transaction ID.",
      },
      bankTransfer: { enabled: false, instruction: "Disabled", bankDetails: null },
    },
  };
}

describe("Redesigned 3-Step EnrollmentView (01 Choose option -> 02 Your details -> 03 Payment)", () => {
  beforeEach(() => {
    mockSearchParams = new URLSearchParams("course=mto-readiness&batch=batch-mto-2026-01");
    mockRouterRefresh.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders Screen 1 admission passes (BDT 1,000 booking + BDT 7,500 full), 5 real mentors, and hides installments by default", () => {
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        batchPricingMap={makeMtoPricingMap({
          earlyBirdEndsAt: "2027-01-05T23:59:59+06:00",
          balanceDueAt: "2027-01-15T10:00:00+06:00",
        })}
        courseMentorsMap={testMentors}
        supportWhatsappHref="https://wa.me/message/OKHV5EGPO7MHI1"
        checkoutMode="live"
        initialNowMs={Date.parse("2026-12-31T22:21:10+06:00")}
      />
    );

    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(
      /Choose how you\s+pay\./i
    );
    expect(screen.getByText("Early-bird offer ends in")).toBeDefined();
    expect(screen.getByText("Days")).toBeDefined();
    expect(screen.getByText("Hours")).toBeDefined();
    expect(screen.getByText("Minutes")).toBeDefined();
    expect(screen.getByText("Seconds")).toBeDefined();
    expect(screen.getByText(/Offer ends:/i)).toBeDefined();
    expect(screen.getByText("5 January 2027.")).toBeDefined();

    expect(screen.getByText("Early-bird Booking")).toBeDefined();
    expect(screen.getByText("Book now, pay the rest later.")).toBeDefined();
    expect(screen.getByText("Booking payment")).toBeDefined();
    expect(screen.getByText("BDT 1,000")).toBeDefined();
    expect(screen.getByText("BDT 6,500")).toBeDefined();
    expect(screen.getByText("15 January, 10 AM.")).toBeDefined();

    expect(screen.getByText("Full Payment")).toBeDefined();
    expect(screen.getByText("One-time payment for the full course.")).toBeDefined();
    expect(screen.getAllByText("Save BDT 5,000").length).toBe(2);
    expect(screen.queryByText(/40% OFF/i)).toBeNull();
    expect(screen.queryByText("Savings")).toBeNull();
    expect(screen.getAllByText("Course fee").length).toBe(1);
    expect(screen.getAllByText("BDT 12,500").length).toBe(2);
    expect(screen.getByText("BDT 12,500.")).toBeDefined();
    expect(screen.getByText("No remaining balance.")).toBeDefined();
    expect(screen.getAllByText("BDT 7,500").length).toBe(2);
    expect(screen.queryByText(/Installment plan/i)).toBeNull();

    // All 5 authentic mentor names, roles, and organizations rendered simultaneously + announcement banner
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === "P" &&
          /Book before\s+6 January\s+to secure your discount\./i.test(el.textContent ?? "")
      )
    ).toBeDefined();
    for (const mentor of testMentors["mto-readiness"]) {
      expect(screen.getByText(mentor.name)).toBeDefined();
      expect(screen.getByText(mentor.role)).toBeDefined();
    }

    // Payment help row + WhatsApp support link
    expect(screen.getByText("Payment problem?")).toBeDefined();
    const waLink = screen.getByRole("link", { name: /WhatsApp/i });
    expect(waLink.getAttribute("href")).toBe("https://wa.me/message/OKHV5EGPO7MHI1");
  });

  it("selects Early-bird booking -> Screen 2 -> preserves inputs when switching options -> launches bKash BDT 1,000", async () => {
    const onStartCheckout = vi.fn().mockResolvedValue({
      isFree: false,
      status: "pending",
      applicationReference: "LNA-BK10-9P7Q",
      checkoutUrl: "https://bkash.test/pay/1000",
    } satisfies EnrollmentCheckoutResponse);
    const onRedirectToCheckout = vi.fn();

    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        batchPricingMap={makeMtoPricingMap()}
        courseMentorsMap={testMentors}
        supportWhatsappHref="https://wa.me/message/OKHV5EGPO7MHI1"
        checkoutMode="live"
        onStartCheckout={onStartCheckout}
        onRedirectToCheckout={onRedirectToCheckout}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Book your seat/i }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(
      /Complete your\s+enrollment\./i
    );
    expect(screen.getByText("Save BDT 5,000")).toBeDefined();
    expect(screen.getByText("Payment problem?")).toBeDefined();
    expect(screen.getByRole("link", { name: /WhatsApp/i }).getAttribute("href")).toBe(
      "https://wa.me/message/OKHV5EGPO7MHI1"
    );
    expect(screen.getByRole("button", { name: /Continue to bKash · BDT 1,000/i })).toBeDefined();

    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: "Samira Rahman" } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: "samira@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/WhatsApp \/ Phone/i), {
      target: { value: "01711223344" },
    });
    fireEvent.change(screen.getByLabelText(/University/i), {
      target: { value: "Dhaka University" },
    });
    fireEvent.change(screen.getByLabelText(/Department/i), { target: { value: "Management" } });
    fireEvent.change(screen.getByLabelText(/Current professional phase/i), {
      target: { value: "Recent graduate" },
    });

    // Switch option back to Full payment and confirm selected booking card & form fields stayed preserved
    fireEvent.click(screen.getByRole("button", { name: /Change option/i }));
    const bookingCard = screen.getByText("Early-bird Booking").closest("article");
    expect(bookingCard?.getAttribute("data-selected")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Pay in full/i }));
    expect((screen.getByLabelText(/Full name/i) as HTMLInputElement).value).toBe("Samira Rahman");
    expect((screen.getByLabelText(/University/i) as HTMLInputElement).value).toBe(
      "Dhaka University"
    );
    expect(screen.getByRole("button", { name: /Continue to bKash · BDT 7,500/i })).toBeDefined();

    // Switch back to booking and submit
    fireEvent.click(screen.getByRole("button", { name: /Back to options/i }));
    fireEvent.click(screen.getByRole("button", { name: /Book your seat/i }));

    fireEvent.click(screen.getByRole("checkbox", { name: /I accept the enrollment/i }));
    fireEvent.click(screen.getByRole("button", { name: /Continue to bKash · BDT 1,000/i }));

    await waitFor(() => {
      expect(onStartCheckout).toHaveBeenCalledWith(
        expect.objectContaining({
          courseId: "mto-readiness",
          batchId: "batch-mto-2026-01",
          paymentOption: "booking",
          expectedPayablePoisha: 100000,
          expectedTotalFeePoisha: 750000,
          policyAccepted: true,
        } satisfies Partial<EnrollmentSubmissionPayload>)
      );
      expect(onRedirectToCheckout).toHaveBeenCalledWith("https://bkash.test/pay/1000");
    });
  });

  it("shows regular BDT 12,500 pricing without Early-bird booking after cutoff expires", () => {
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        batchPricingMap={makeMtoPricingMap({
          earlyBirdEndsAt: "2020-01-05T23:59:59.999+06:00",
        })}
        courseMentorsMap={testMentors}
        checkoutMode="live"
      />
    );

    expect(screen.queryByText("Early-bird Booking")).toBeNull();
    expect(screen.queryByText("Early-bird offer ends in")).toBeNull();
    expect(screen.queryByText(/Save BDT 5,000/i)).toBeNull();
    expect(screen.getByText("Full Payment")).toBeDefined();
    expect(screen.getByText("BDT 12,500")).toBeDefined();
  });

  it("blocks unavailable requested intakes cleanly without substituting another paid course", () => {
    mockSearchParams = new URLSearchParams("course=mto-readiness&batch=batch-closed");
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        batchPricingMap={makeMtoPricingMap()}
        checkoutMode="live"
      />
    );

    expect(screen.getByText(/The requested batch is not open for enrollment/i)).toBeDefined();
    expect(screen.getByText("Select program intake")).toBeDefined();
  });

  it("completes free registration cleanly in 3 steps without calling bKash", async () => {
    mockSearchParams = new URLSearchParams(
      "course=career-planning-workshop&batch=batch-free-2026-01"
    );
    const onStartCheckout = vi.fn().mockResolvedValue({
      isFree: true,
      status: "confirmed",
      applicationReference: "LNA-FREE-0001",
    });

    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(false)}
        freeRegistrationEnabled
        onStartCheckout={onStartCheckout}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Choose free registration/i }));
    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: "Rafi Ahmed" } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: "rafi@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/WhatsApp \/ Phone/i), {
      target: { value: "01812345678" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /I accept the enrollment/i }));
    fireEvent.click(screen.getByRole("button", { name: /Complete free registration/i }));

    expect((await screen.findByTestId("application-id-value")).textContent).toBe("LNA-FREE-0001");
    expect(screen.getByRole("heading", { name: "Registration confirmed." })).toBeDefined();
  });

  it("handles QUOTE_EXPIRED on failed retry by asking student to accept updated regular fee", async () => {
    const expiredOutcome: EnrollmentOutcomeSummary = {
      outcome: "failed",
      applicationReference: "LNA-FAIL-0001",
      courseTitle: "MTO Readiness Program",
      batchName: "MTO Readiness Batch 1",
      payablePoisha: 750000,
      paymentMethod: "bkash",
      status: "pending",
      holdExpiresAt: "2099-01-01T00:00:00Z",
      canRetry: true,
      outcomeToken: "tok-12345678901234567890",
    };

    const onRetry = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error("Early-bird expired"), {
          name: "QUOTE_EXPIRED",
          regularFeePoisha: 1250000,
        })
      )
      .mockResolvedValueOnce({
        applicationReference: "LNA-FAIL-0001",
        checkoutUrl: "https://bkash.test/regular/12500",
      });
    const onRedirectToCheckout = vi.fn();

    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        initialOutcome={expiredOutcome}
        checkoutMode="live"
        onRetryCheckout={onRetry}
        onRedirectToCheckout={onRedirectToCheckout}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Retry bKash payment/i }));
    expect(await screen.findByText(/Early-bird offer has ended/i)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Accept BDT 12,500 and pay via bKash/i }));

    await waitFor(() => {
      expect(onRetry).toHaveBeenLastCalledWith(
        expect.objectContaining({ acceptRegularFeePoisha: 1250000 })
      );
      expect(onRedirectToCheckout).toHaveBeenCalledWith("https://bkash.test/regular/12500");
    });
  });

  it("displays Booking confirmed separately from fully paid on Screen 3 outcome", () => {
    const bookingOutcome: EnrollmentOutcomeSummary = {
      outcome: "confirmed",
      applicationReference: "LNA-BOOK-0001",
      courseTitle: "MTO Readiness Program",
      batchName: "MTO Readiness Batch 1",
      payablePoisha: 750000,
      paymentMethod: "bkash",
      status: "confirmed",
      holdExpiresAt: null,
      canRetry: false,
      outcomeToken: "tok",
      financialStatus: "booking_confirmed",
      agreedTotalFeePoisha: 750000,
      verifiedPaidPoisha: 100000,
      outstandingPoisha: 650000,
      latestCollectionPoisha: 100000,
      latestCollectionKind: "booking",
    };

    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        initialOutcome={bookingOutcome}
      />
    );

    expect(screen.getByRole("heading", { name: "Booking confirmed." })).toBeDefined();
    expect(screen.getAllByText("BDT 1,000").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("BDT 6,500").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: /Open Application Status/i })).toBeDefined();
  });

  it("hides internal admin copy and shows non-actionable feedback when live booking lacks a deadline, then enables booking once balanceDueAt is configured", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const { rerender } = testingRender(
      <LoadingWrapper>
        <EnrollmentView
          courses={testCourses}
          batches={testBatches}
          config={createOfficialConfig(true)}
          checkoutMode="live"
          batchPricingMap={makeMtoPricingMap({ balanceDueAt: null })}
        />
      </LoadingWrapper>
    );

    expect(
      screen.getByText(/Booking reservation is temporarily unavailable while the balance schedule/i)
    ).toBeDefined();
    expect(screen.queryByText(/administrator/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Book your seat/i })).toBeNull();
    expect(screen.getByText("Currently unavailable")).toBeDefined();
    expect(screen.getByRole("button", { name: /Pay in full/i })).toBeDefined();

    // Once admin publishes a confirmed balance_due_at, live booking immediately becomes actionable
    rerender(
      <LoadingWrapper>
        <EnrollmentView
          courses={testCourses}
          batches={testBatches}
          config={createOfficialConfig(true)}
          checkoutMode="live"
          batchPricingMap={makeMtoPricingMap({ balanceDueAt: "2027-01-15T10:00:00+06:00" })}
        />
      </LoadingWrapper>
    );

    expect(screen.queryByText(/Booking reservation is temporarily unavailable/i)).toBeNull();
    const bookingBtn = screen.getByRole<HTMLButtonElement>("button", { name: /Book your seat/i });
    expect(bookingBtn.disabled).toBe(false);
    expect(screen.getByText("15 January, 10 AM.")).toBeDefined();
    fireEvent.click(bookingBtn);
    expect(screen.getByText(/Balance due before 15 January, 10 AM/i)).toBeDefined();
  });

  it("derives non-MTO savings and percentage dynamically from pricing data", () => {
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        checkoutMode="live"
        batchPricingMap={makeMtoPricingMap({
          regularFeePoisha: "1000000",
          earlyBirdFeePoisha: "750000",
          bookingAmountPoisha: "200000",
          earlyBirdEndsAt: "2099-02-10T23:59:59+06:00",
          balanceDueAt: "2099-02-20T10:00:00+06:00",
        })}
      />
    );

    expect(screen.getByText("One-time payment for the full course.")).toBeDefined();
    expect(screen.getAllByText("Save BDT 2,500").length).toBe(2);
    expect(screen.queryByText(/25% OFF/i)).toBeNull();
    expect(screen.getByText("BDT 2,000")).toBeDefined();
    expect(screen.getByText("BDT 5,500")).toBeDefined();
  });

  it("locks selection while refreshing pricing at countdown expiry and switches to regular BDT 12,500 afterward", async () => {
    vi.useFakeTimers();
    const startMs = Date.parse("2027-01-05T23:59:57.000+06:00");
    vi.setSystemTime(startMs);

    let resolveRefresh: (() => void) | null = null;
    const onRefreshPricing = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRefresh = resolve;
        })
    );

    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        checkoutMode="live"
        batchPricingMap={makeMtoPricingMap({
          earlyBirdEndsAt: "2027-01-05T23:59:59.000+06:00",
          balanceDueAt: "2027-01-15T10:00:00+06:00",
        })}
        initialNowMs={startMs}
        onRefreshPricing={onRefreshPricing}
      />
    );

    expect(screen.getByText("Early-bird offer ends in")).toBeDefined();
    expect(screen.getByTestId("countdown-seconds").textContent).toBe("02");

    // Advance past the 23:59:59+06:00 expiry
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });

    expect(onRefreshPricing).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Confirming current pricing before continuing/i)).toBeDefined();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /Pay in full/i }).disabled).toBe(
      true
    );
    expect(screen.queryByRole("button", { name: /Book your seat/i })).toBeNull();

    // Complete authoritative refresh -> regular BDT 12,500 only, no countdown/discount highlights
    await act(async () => {
      resolveRefresh?.();
    });

    expect(screen.queryByText("Early-bird offer ends in")).toBeNull();
    expect(screen.queryByText("Early-bird Booking")).toBeNull();
    expect(screen.queryByText(/Save BDT 5,000/i)).toBeNull();
    const regularBtn = screen.getByRole<HTMLButtonElement>("button", { name: /Pay in full/i });
    expect(regularBtn.disabled).toBe(false);
    expect(screen.getByText("BDT 12,500")).toBeDefined();
  });
});
