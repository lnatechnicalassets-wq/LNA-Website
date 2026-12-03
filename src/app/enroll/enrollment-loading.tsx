import { LoadingState } from "@/components/ui/loading-state";
import { loadingContent } from "@/lib/content/loading";

export function EnrollmentLoading() {
  return <LoadingState message={loadingContent.enrollment} />;
}
