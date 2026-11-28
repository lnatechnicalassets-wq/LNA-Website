import { BrandLoading } from "@/components/public/brand-loading";
import { loadingContent } from "@/lib/content/loading";
import { getOrganizationConfig } from "@/lib/content/organization";

export default function Loading() {
  return (
    <BrandLoading
      name={getOrganizationConfig().name}
      message={loadingContent.enrollment}
      logo={loadingContent.logo}
    />
  );
}
