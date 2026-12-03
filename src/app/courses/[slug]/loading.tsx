import { LoadingState } from "@/components/ui/loading-state";
import { loadingContent } from "@/lib/content/loading";

export default function Loading() {
  return (
    <LoadingState message={loadingContent.program} />
  );
}
