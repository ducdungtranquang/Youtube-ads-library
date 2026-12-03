import { cookies } from "next/headers";
import { getServerPersonalizationData } from "@/lib/supabase-server";
import { ACCESS_TOKEN_COOKIE } from "@/lib/personalization";
import { FacebookAdsSearchClient } from "@/components/ads-spy/facebook-ads-search-client";

export const dynamic = "force-dynamic";

export default async function FacebookAdsPage() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value || null;
  const { userId, preferences, frequentKeywords } = await getServerPersonalizationData(accessToken);

  return (
    <FacebookAdsSearchClient
      initialUserId={userId}
      initialPreferences={preferences}
      initialFrequentKeywords={frequentKeywords}
    />
  );
}
