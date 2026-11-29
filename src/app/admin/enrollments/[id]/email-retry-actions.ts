"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/server/auth/require-staff";
import { manageEmail } from "../emails/actions";

export async function retryConfirmationEmail(
  previous: { message?: string }, form: FormData
): Promise<{ message?: string }> {
  await requireStaff("email:retry");
  const input = z.object({ enrollmentId: z.string().uuid(), operation: z.enum(["send_pending", "retry"]) })
    .safeParse({ enrollmentId: form.get("enrollmentId"), operation: form.get("operation") });
  if (!input.success) return { message: "Invalid email record. Review the email queue." };
  // Reuse the same server-authorized, revision-checked and audited action as the queue.
  const result = await manageEmail(previous, form);
  revalidatePath(`/admin/enrollments/${input.data.enrollmentId}`);
  return result;
}
