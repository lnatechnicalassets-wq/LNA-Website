import { AdminStatusNotice } from "@/components/admin/admin-patterns";
import { loadingContent } from "@/lib/content/loading";

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl p-6">
      <AdminStatusNotice tone="loading" message={loadingContent.admin} />
    </div>
  );
}
