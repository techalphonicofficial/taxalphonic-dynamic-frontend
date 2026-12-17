import { apiClient } from "@/service/apiClient";
import { cache } from "react";

/**
 * Tracking IDs, verification tokens and custom codes (admin: SEO → Tracking & Analytics,
 * backend GET /api/v1/seo/tracking/public). Cached 60 s, so a change shows within a minute.
 * Never throws: without the backend the site renders with no tracking.
 */
export const getTracking = cache(async function getTracking() {
  try {
    const payload = await apiClient("/api/v1/seo/tracking/public", { next: { revalidate: 60 } });
    return payload?.success && payload.data && typeof payload.data === "object" ? payload.data : null;
  } catch (error) {
    // 404: a backend without this route yet. Not worth an error on every page.
    if (error?.status !== 404) console.error("Unable to load the tracking codes.", error);
    return null;
  }
});
