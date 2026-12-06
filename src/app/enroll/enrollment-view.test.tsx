import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render as testingRender, screen, fireEvent, cleanup, waitFor, act, within } from "@testing-library/react";
import type { Course, Batch } from "@/lib/content";
import type { EnrollmentConfig, EnrollmentOutcomeSummary } from "@/lib/enrollment/types";
import { generateEnrollmentReference } from "@/lib/enrollment/reference";
import {
  EnrollmentView,
  type EnrollmentCheckoutResponse,
  type EnrollmentSubmissionPayload,
} from "./enrollment-view";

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

vi.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
  usePathname: () => "/enroll",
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
    summary: "Practical preparation for Management Trainee Officer tracks.",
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
    id: "batch-mto-discounted",
    courseId: "mto-readiness",
    batchNumber: 2,
    name: "MTO Early Bird Batch",
    startDate: "2027-01-15",
    endDate: "2027-03-15",
    scheduleDescription: "16 Sessions (1.5h each)",
    capacity: 30,
    enrolledCount: 5,
    seatHoldDurationMinutes: 30,
    feePoisha: 750000,
    discountFeePoisha: 550000,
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
];

function createOfficialConfig(submissionEnabled: boolean): EnrollmentConfig {
  return {
    programQuestions: {
      "mto-readiness": [
        {
          id: "university",
          label: "University",
          type: "text",
          placeholder: "Enter university",
          required: true,
        },
        {
          id: "department",
          label: "Department",
          type: "text",
          placeholder: "Enter department",
          required: true,
        },
        {
          id: "professionalPhase",
          label: "Current professional phase",
          type: "select",
          placeholder: "Select phase",
          options: ["Undergraduate", "Recent graduate"],
          required: true,
        },
        {
          id: "goals",
          label: "Goals (optional)",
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
        instruction:
          "Click Continue to bKash Checkout to open the hosted bKash payment page and complete payment.",
      },
      bankTransfer: {
        enabled: false,
        instruction: "Bank transfer is not enabled for this release.",
        bankDetails: null,
      },
    },
  };
}

function navigateToPaidPaymentStep(
  config: EnrollmentConfig,
  options?: {
    batchId?: string;
    checkoutMode?: "closed" | "mock" | "live";
    onStartCheckout?: (payload: EnrollmentSubmissionPayload) => Promise<EnrollmentCheckoutResponse>;
    onRedirectToCheckout?: (url: string) => void;
  }
) {
  render(
    <EnrollmentView
      courses={testCourses}
      batches={testBatches}
      config={config}
      checkoutMode={options?.checkoutMode ?? "closed"}
      onStartCheckout={options?.onStartCheckout}
      onRedirectToCheckout={options?.onRedirectToCheckout}
    />
  );

  fireEvent.change(screen.getByLabelText("Program"), { target: { value: "mto-readiness" } });
  fireEvent.change(screen.getByLabelText("Batch"), {
    target: { value: options?.batchId ?? "batch-mto-2026-01" },
  });

  fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: "Samira Rahman" } });
  fireEvent.change(screen.getByLabelText(/Email address/i), {
    target: { value: "samira@example.com" },
  });
  fireEvent.change(screen.getByLabelText(/WhatsApp \/ Phone number/i), {
    target: { value: "01711223344" },
  });

  fireEvent.change(screen.getByLabelText(/University/i), { target: { value: "Dhaka University" } });
  fireEvent.change(screen.getByLabelText(/Department/i), { target: { value: "Finance" } });
  fireEvent.change(screen.getByLabelText(/Current professional phase/i), {
    target: { value: "Recent graduate" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Continue$/i }));

  fireEvent.click(screen.getByRole("checkbox", { name: /I accept the enrollment/i }));
  fireEvent.click(screen.getByRole("button", { name: /Continue to payment/i }));
}

describe("EnrollmentView flow (Hosted bKash Checkout v1)", () => {
  beforeEach(() => {
    mockSearchParams = new URLSearchParams();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("shows posters on initial entry and runs a five-second cycle that pauses on hover", () => {
    vi.useFakeTimers();
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    try {
      render(
        <EnrollmentView
          courses={testCourses}
          batches={testBatches}
          config={createOfficialConfig(true)}
        />
      );
      const showcase = screen.getByRole("complementary", { name: "MTO mentor showcase" });
      expect(within(showcase).getByRole("img", { name: /Md. Manik Hossain/ })).toBeDefined();

      act(() => vi.advanceTimersByTime(4999));
      expect(within(showcase).getByRole("img", { name: /Md. Manik Hossain/ })).toBeDefined();
      act(() => vi.advanceTimersByTime(1));
      expect(within(showcase).getByRole("img", { name: /Mohammad Salekeen Ibrahim/ })).toBeDefined();

      fireEvent.mouseEnter(showcase);
      act(() => vi.advanceTimersByTime(10000));
      expect(within(showcase).getByRole("img", { name: /Mohammad Salekeen Ibrahim/ })).toBeDefined();
      fireEvent.mouseLeave(showcase);
      act(() => vi.advanceTimersByTime(5000));
      expect(within(showcase).getByRole("img", { name: /Anubhab Rahman/ })).toBeDefined();

      fireEvent.click(within(showcase).getByRole("button", { name: "Next mentor poster" }));
      expect(within(showcase).getByRole("img", { name: /Syed Himyanuddin Ahmed/ })).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps all details in one step and submits a manual bKash receipt", async () => {
    mockSearchParams = new URLSearchParams("course=mto-readiness&batch=batch-mto-discounted");
    const onSubmit = vi.fn().mockResolvedValue({
      isFree: false,
      status: "pending",
      applicationReference: "LNA-2M4K-9P7Q",
    });
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        manualPaymentEnabled
        onStartCheckout={onSubmit}
      />
    );

    const change = (label: RegExp, value: string) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    change(/Full name/i, "Samira Rahman");
    change(/Email address/i, "samira@example.com");
    change(/WhatsApp \/ Phone number/i, "01711223344");
    change(/University/i, "Dhaka University");
    change(/Department/i, "Finance");
    change(/Current professional phase/i, "Recent graduate");
    change(/Goals/i, "Improve my interview skills.");
    fireEvent.click(screen.getByRole("button", { name: /^Continue$/i }));

    expect(screen.getByRole("heading", { name: "Review and pay." })).toBeDefined();
    expect(screen.queryByRole("img", { name: /bKash.*QR/i })).toBeNull();
    expect(screen.getByText("Merchant number")).toBeDefined();
    expect(screen.getByRole("button", { name: "Copy merchant number" })).toBeDefined();
    expect(screen.getByText(/choose Payment, and enter the merchant number/i)).toBeDefined();
    expect(screen.queryByTestId("hosted-bkash-checkout-panel")).toBeNull();
    const submit = screen.getByRole("button", { name: "Submit application" });
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /I accept the enrollment/i }));
    fireEvent.click(submit);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText("Enter the bKash Transaction ID from your payment receipt.")
    ).toBeDefined();
    change(/bKash Transaction ID/i, " bk15a2h90x ");
    fireEvent.click(submit);

    expect((await screen.findByTestId("application-id-value")).textContent).toBe("LNA-2M4K-9P7Q");
    expect(screen.getByText(/Admissions will verify your payment/)).toBeDefined();
    expect(onSubmit).toHaveBeenCalledWith({
      courseId: "mto-readiness",
      batchId: "batch-mto-discounted",
      fullName: "Samira Rahman",
      email: "samira@example.com",
      whatsapp: "01711223344",
      answers: {
        university: "Dhaka University",
        department: "Finance",
        professionalPhase: "Recent graduate",
        goals: "Improve my interview skills.",
      },
      transactionId: "BK15A2H90X",
      expectedPayablePoisha: 550000,
      policyAccepted: true,
    });
  });

  it("does not offer a published program without any eligible batch", () => {
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches.map((batch) =>
          batch.courseId === "mto-readiness" ? { ...batch, status: "completed" as const } : batch
        )}
        config={createOfficialConfig(true)}
        checkoutMode="mock"
      />
    );
    expect(screen.queryByRole("option", { name: "MTO Readiness Program" })).toBeNull();
    expect(screen.getByRole("option", { name: "Career Planning Workshop" })).toBeDefined();
  });

  it("shows 'Online enrollment is coming soon' and /status link before asking for personal details when closed", () => {
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(false)}
        checkoutMode="closed"
      />
    );

    const statusLink = screen.getByRole("link", { name: /Check application status/i });
    expect(statusLink.getAttribute("href")).toBe("/status");
    expect(screen.getByTestId("online-enrollment-coming-soon").textContent).toMatch(
      /Online enrollment is coming soon/i
    );

    // Closed-enrollment gate must appear before collecting personal information
    expect(screen.queryByLabelText(/Full name/i)).toBeNull();
    expect(screen.queryByLabelText(/Email address/i)).toBeNull();
    expect(screen.queryByLabelText(/WhatsApp \/ Phone number/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Continue$/i })).toBeNull();

    const closedBtn = screen.getByRole("button", {
      name: /Online enrollment is coming soon/i,
    }) as HTMLButtonElement;
    expect(closedBtn.disabled).toBe(true);
  });

  it("renders selected batch fee preview from URL params in closed mode without opening personal form fields", () => {
    mockSearchParams = new URLSearchParams("course=mto-readiness&batch=batch-mto-discounted");
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(false)}
        checkoutMode="closed"
      />
    );

    expect(screen.getByTestId("online-enrollment-coming-soon")).toBeDefined();
    expect(screen.getByText("MTO Readiness Program")).toBeDefined();
    expect(screen.getByText("MTO Early Bird Batch")).toBeDefined();
    expect(screen.getByText("BDT 5,500")).toBeDefined();
    expect(screen.getByText("BDT 7,500")).toBeDefined();
    expect(screen.queryByLabelText(/Full name/i)).toBeNull();
  });

  it("shows Coming Soon instead of a December 1 start date for MTO Batch 1", () => {
    mockSearchParams = new URLSearchParams("course=mto-readiness&batch=batch-mto-2026-01");
    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(false)}
        checkoutMode="closed"
      />
    );

    expect(screen.getByText(/Coming Soon · 16 Sessions/i)).toBeDefined();
    expect(screen.queryByText(/Starts Dec 1, 2026/i)).toBeNull();
  });

  it("renders hosted bKash Checkout with discounted payable poisha and zero manual QR/TrxID/Bank Transfer fields in open checkout mode", () => {
    navigateToPaidPaymentStep(createOfficialConfig(true), {
      batchId: "batch-mto-discounted",
      checkoutMode: "mock",
    });

    expect(screen.queryByTestId("online-enrollment-coming-soon")).toBeNull();
    expect(screen.getByTestId("payment-amount-due").textContent).toBe("BDT 5,500");
    expect(screen.getByTestId("hosted-bkash-checkout-panel")).toBeDefined();
    expect(screen.getByRole("complementary", { name: "MTO mentor showcase" })).toBeDefined();

    // Ensure old manual QR / manual TrxID / Bank transfer inputs are completely gone
    expect(screen.queryByRole("img", { name: /bKash.*QR/i })).toBeNull();
    expect(screen.queryByLabelText(/bKash Transaction ID/i)).toBeNull();
    expect(screen.queryByLabelText(/Bank Transaction Reference/i)).toBeNull();
    expect(screen.queryByText(/Mutual Trust Bank PLC/i)).toBeNull();

    const submitBtn = screen.getByRole("button", {
      name: /Continue to bKash Checkout/i,
    }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(false);
  });

  it("starts hosted bKash Checkout and redirects in mock mode without asking for a manual transaction reference", async () => {
    const startSpy = vi.fn().mockResolvedValue({
      isFree: false,
      applicationReference: "LNA-MTOK-2026",
      status: "pending",
      checkoutUrl: "http://localhost:3000/api/payments/bkash/mock-checkout?token=mocktok",
      outcomeToken: "outtok",
    });
    const redirectSpy = vi.fn();

    navigateToPaidPaymentStep(createOfficialConfig(true), {
      batchId: "batch-mto-2026-01",
      checkoutMode: "mock",
      onStartCheckout: startSpy,
      onRedirectToCheckout: redirectSpy,
    });

    expect(screen.queryByTestId("online-enrollment-coming-soon")).toBeNull();
    expect(screen.getByTestId("payment-amount-due").textContent).toBe("BDT 7,500");
    expect(screen.getByText(/Mock Gateway Mode \(Dev\)/i)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Continue to bKash Checkout/i }));

    await waitFor(() =>
      expect(startSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          courseId: "mto-readiness",
          batchId: "batch-mto-2026-01",
          fullName: "Samira Rahman",
          email: "samira@example.com",
          whatsapp: "01711223344",
        })
      )
    );
    await waitFor(() =>
      expect(redirectSpy).toHaveBeenCalledWith(
        "http://localhost:3000/api/payments/bkash/mock-checkout?token=mocktok"
      )
    );
  });

  it("shows branded loading during submission, prevents duplicate requests and releases on error", async () => {
    let reject!: (error: Error) => void;
    const startSpy = vi.fn(() => new Promise<EnrollmentCheckoutResponse>((_, fail) => {
      reject = fail;
    }));
    navigateToPaidPaymentStep(createOfficialConfig(true), {
      checkoutMode: "mock",
      onStartCheckout: startSpy,
    });
    const button = screen.getByRole("button", { name: /Continue to bKash Checkout/i });
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Submitting your application"));
    expect(button.closest("[inert]")).not.toBeNull();
    fireEvent.click(button);
    expect(startSpy).toHaveBeenCalledTimes(1);
    await act(async () => { reject(new Error("Checkout unavailable")); });
    expect(screen.queryByRole("status")).toBeNull();
    expect(button.closest("[inert]")).toBeNull();
    expect(screen.getByText("Checkout unavailable")).toBeDefined();
    expect((button as HTMLButtonElement).disabled).toBe(false);
  });

  it("confirms free registrations directly, copies LNA ID, and links to /status?ref=", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    const fixtureRef = generateEnrollmentReference();
    const startSpy = vi.fn().mockResolvedValue({
      isFree: true,
      applicationReference: fixtureRef,
      status: "confirmed" as const,
      outcomeToken: "tok",
    });

    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(false)}
        checkoutMode="closed"
        freeRegistrationEnabled
        onStartCheckout={startSpy}
      />
    );

    fireEvent.change(screen.getByLabelText("Program"), {
      target: { value: "career-planning-workshop" },
    });

    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: "Kamal Uddin" } });
    fireEvent.change(screen.getByLabelText(/Email address/i), {
      target: { value: "kamal@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/WhatsApp \/ Phone number/i), {
      target: { value: "01811223344" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Continue$/i }));

    const confirm = screen.getByRole("button", { name: /Confirm registration/i });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /I accept the enrollment/i }));
    fireEvent.click(confirm);

    await waitFor(() => expect(screen.getByText("Enrollment confirmed")).toBeDefined());
    expect(startSpy).toHaveBeenCalledWith(
      expect.objectContaining({ expectedPayablePoisha: 0, policyAccepted: true })
    );
    expect(screen.getByTestId("application-id-value").textContent?.trim()).toBe(fixtureRef);
    expect(screen.getByText(/Keep this ID to verify status anytime/i)).toBeDefined();
    expect(document.body.textContent).not.toMatch(/confirmation email/i);

    fireEvent.click(screen.getByRole("button", { name: /Copy LNA Application ID/i }));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledWith(fixtureRef));

    expect(
      screen.getByRole("link", { name: /Check application status/i }).getAttribute("href")
    ).toBe(`/status?ref=${encodeURIComponent(fixtureRef)}`);
  });

  it("renders failed callback outcome with seat hold preserved and working Retry bKash payment button", async () => {
    const failedOutcome: EnrollmentOutcomeSummary = {
      outcome: "failed",
      applicationReference: "LNA-FAIL-2026",
      courseTitle: "MTO Readiness Program",
      batchName: "MTO Readiness Batch 1",
      payablePoisha: 750000,
      paymentMethod: "bkash",
      status: "pending",
      holdExpiresAt: "2099-01-01T00:00:00.000Z",
      canRetry: true,
      outcomeToken: "signed-outcome-tok",
    };

    const retrySpy = vi.fn().mockResolvedValue({
      applicationReference: "LNA-FAIL-2026",
      checkoutUrl: "http://localhost:3000/api/payments/bkash/mock-checkout?token=retry",
      outcomeToken: "fresh-tok",
    });
    const redirectSpy = vi.fn();

    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        checkoutMode="mock"
        initialOutcome={failedOutcome}
        onRetryCheckout={retrySpy}
        onRedirectToCheckout={redirectSpy}
      />
    );

    expect(screen.getByTestId("payment-failed-alert").textContent).toMatch(/LNA-FAIL-2026/);
    fireEvent.click(screen.getByRole("button", { name: /Retry bKash payment/i }));

    await waitFor(() =>
      expect(retrySpy).toHaveBeenCalledWith({
        applicationReference: "LNA-FAIL-2026",
        outcomeToken: "signed-outcome-tok",
      })
    );
    await waitFor(() =>
      expect(redirectSpy).toHaveBeenCalledWith(
        "http://localhost:3000/api/payments/bkash/mock-checkout?token=retry"
      )
    );
  });

  it("renders server-verified confirmed and review_hold return summaries cleanly", () => {
    const reviewOutcome: EnrollmentOutcomeSummary = {
      outcome: "review_hold",
      applicationReference: "LNA-HOLD-2026",
      courseTitle: "MTO Readiness Program",
      batchName: "MTO Readiness Batch 1",
      payablePoisha: 550000,
      paymentMethod: "bkash",
      status: "review_hold",
      holdExpiresAt: null,
      canRetry: false,
      outcomeToken: "tok",
    };

    const { unmount } = render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        checkoutMode="mock"
        initialOutcome={reviewOutcome}
      />
    );

    expect(screen.getByText(/Under manual review/i)).toBeDefined();
    expect(screen.getByTestId("application-id-value").textContent).toBe("LNA-HOLD-2026");
    unmount();

    const confirmedOutcome: EnrollmentOutcomeSummary = {
      ...reviewOutcome,
      outcome: "confirmed",
      applicationReference: "LNA-CONF-2026",
      status: "confirmed",
    };

    render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        checkoutMode="mock"
        initialOutcome={confirmedOutcome}
      />
    );

    expect(screen.getByText(/You're enrolled\./i)).toBeDefined();
    expect(screen.queryByRole("img", { name: /confirmed batch members/i })).toBeNull();
    expect(screen.getByTestId("application-id-value").textContent).toBe("LNA-CONF-2026");
    expect(screen.getByText(/Keep this ID to verify status anytime/i)).toBeDefined();
    expect(
      screen.getByRole("link", { name: /Check application status/i }).getAttribute("href")
    ).toBe("/status?ref=LNA-CONF-2026");
    expect(document.body.textContent).not.toMatch(/confirmation email/i);
  });

  it("shows the download only on a paid confirmed outcome with server-authorized receipt availability", () => {
    const outcome: EnrollmentOutcomeSummary = {
      outcome: "confirmed", applicationReference: "LNA-ABCD-1234", courseTitle: "MTO", batchName: "Batch 1",
      payablePoisha: 5000, paymentMethod: "bkash", status: "confirmed", holdExpiresAt: null, canRetry: false, outcomeToken: "fixture",
    };
    const props = { courses: testCourses, batches: testBatches, config: createOfficialConfig(true), checkoutMode: "mock" as const };
    const { unmount } = render(<EnrollmentView {...props} initialOutcome={outcome} checkoutReceiptAvailable />);
    expect(screen.getByRole("button", { name: "Download payment receipt (PDF)" })).toBeDefined();
    expect(screen.getByRole("complementary", { name: "MTO mentor showcase" })).toBeDefined();
    unmount();
    const noGrant = render(<EnrollmentView {...props} initialOutcome={outcome} />);
    expect(screen.queryByRole("button", { name: "Download payment receipt (PDF)" })).toBeNull();
    expect(screen.getByText(/receipt download is currently unavailable/i)).toBeDefined();
    noGrant.unmount();
    render(<EnrollmentView {...props} initialOutcome={{ ...outcome, paymentMethod: "free", payablePoisha: 0 }} checkoutReceiptAvailable />);
    expect(screen.queryByRole("button", { name: "Download payment receipt (PDF)" })).toBeNull();
  });

  it("applies URL course/batch preselection once and preserves subsequent learner changes", () => {
    mockSearchParams = new URLSearchParams("course=mto-readiness&batch=batch-mto-2026-01");
    const { rerender } = render(
      <EnrollmentView
        courses={testCourses}
        batches={testBatches}
        config={createOfficialConfig(true)}
        checkoutMode="mock"
      />
    );

    const programSelect = screen.getByLabelText("Program") as HTMLSelectElement;
    const batchSelect = screen.getByLabelText("Batch") as HTMLSelectElement;
    expect(programSelect.value).toBe("mto-readiness");
    expect(batchSelect.value).toBe("batch-mto-2026-01");

    // Learner switches batch to discounted batch
    fireEvent.change(batchSelect, { target: { value: "batch-mto-discounted" } });
    expect(batchSelect.value).toBe("batch-mto-discounted");

    // Learner clears batch back to placeholder
    fireEvent.change(batchSelect, { target: { value: "" } });
    expect(batchSelect.value).toBe("");

    // Re-render must NOT snap selection back to URL batch
    rerender(
      <EnrollmentView
        courses={[...testCourses]}
        batches={[...testBatches]}
        config={createOfficialConfig(true)}
        checkoutMode="mock"
      />
    );
    expect((screen.getByLabelText("Batch") as HTMLSelectElement).value).toBe("");

    // Learner switches to another course
    fireEvent.change(screen.getByLabelText("Program"), {
      target: { value: "career-planning-workshop" },
    });
    expect((screen.getByLabelText("Program") as HTMLSelectElement).value).toBe(
      "career-planning-workshop"
    );
    expect((screen.getByLabelText("Batch") as HTMLSelectElement).value).toBe("batch-free-2026-01");
  });

  it("renders accessible error summary and focuses the first invalid field on validation failure", async () => {
    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb: FrameRequestCallback) => {
        cb(0);
        return 1;
      });

    try {
      render(
        <EnrollmentView
          courses={testCourses}
          batches={testBatches}
          config={createOfficialConfig(true)}
          checkoutMode="mock"
        />
      );

      fireEvent.click(screen.getByRole("button", { name: /^Continue$/i }));
      expect(screen.getByTestId("enrollment-error-summary")).toBeDefined();
      expect(document.activeElement).toBe(screen.getByLabelText("Program"));

      // Choose a batch; applicant fields appear on the same page.
      fireEvent.change(screen.getByLabelText("Program"), { target: { value: "mto-readiness" } });
      fireEvent.change(screen.getByLabelText("Batch"), { target: { value: "batch-mto-2026-01" } });
      fireEvent.click(screen.getByRole("button", { name: /^Continue$/i }));

      // Submit incomplete application -> focuses Full name
      fireEvent.click(screen.getByRole("button", { name: /^Continue$/i }));
      expect(screen.getByTestId("enrollment-error-summary")).toBeDefined();
      expect(document.activeElement).toBe(screen.getByLabelText(/Full name/i));

      // Fill Full name, submit invalid email -> focuses Email address
      fireEvent.change(screen.getByLabelText(/Full name/i), {
        target: { value: "Samira Rahman" },
      });
      fireEvent.change(screen.getByLabelText(/Email address/i), {
        target: { value: "not-an-email" },
      });
      fireEvent.click(screen.getByRole("button", { name: /^Continue$/i }));
      expect(document.activeElement).toBe(screen.getByLabelText(/Email address/i));
    } finally {
      rafSpy.mockRestore();
    }
  });
});
