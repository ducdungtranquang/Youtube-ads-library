import { redirect } from "next/navigation";
import { isValidScanId } from "@/lib/scan/labels";

interface BoQuetRedirectPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getSingleParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return undefined;
}

export default async function BoQuetRedirectPage({ searchParams }: BoQuetRedirectPageProps) {
  const params = await searchParams;
  const target = new URLSearchParams();
  target.set("tab", "bo-quet");

  const setId = getSingleParam(params.set);
  const runId = getSingleParam(params.run);

  if (isValidScanId(setId)) {
    target.set("set", setId);
  }
  if (isValidScanId(runId)) {
    target.set("run", runId);
  }

  redirect(`/theo-doi?${target.toString()}`);
}
