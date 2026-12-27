"use client";
import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
export function ExportExcelButton({ endpoint, params, label = "Xuất Excel", className = "" }: { endpoint: string; params: URLSearchParams; label?: string; className?: string }) {
  const [loading, setLoading] = useState(false);
  async function download() {
    if (loading) return; setLoading(true);
    try {
      const res = await fetch(`${endpoint}?${params.toString()}`, { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) { const j = await res.json().catch(() => null); throw new Error(j?.error || "Không xuất được Excel."); }
      const blob = await res.blob(); const cd = res.headers.get("content-disposition") || ""; const name = cd.match(/filename="([^"]+)"/)?.[1] || "export.xlsx";
      const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      toast.success(`Đã xuất ${res.headers.get("x-export-count") || ""} dòng Excel.`);
    } catch (e: any) { toast.error(e?.message || "Không xuất được Excel."); } finally { setLoading(false); }
  }
  return <Button type="button" variant="outline" size="sm" onClick={download} disabled={loading} className={`h-9 rounded-xl border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold shrink-0 ${className}`}>{loading ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Download className="h-3.5 w-3.5 mr-1" />}{loading ? "Đang xuất..." : label}</Button>;
}
