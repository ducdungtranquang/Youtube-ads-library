"use client";

import Link from "next/link";
import { Laptop, Radar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/contexts/language-context";

interface DataScraperTabsProps {
  activeTab: "bo-quet" | "desktop";
}

export function DataScraperTabs({ activeTab }: DataScraperTabsProps) {
  const { t } = useLanguage();

  return (
    <div className="bg-slate-950 border-b border-slate-800">
      <nav
        aria-label="Data scraper tabs"
        className="container max-w-6xl mx-auto px-4 md:px-6 flex items-center gap-2 overflow-x-auto py-2.5"
      >
        <Link
          href="/data-scraper?tab=bo-quet"
          aria-current={activeTab === "bo-quet" ? "page" : undefined}
          className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "bo-quet"
              ? "bg-indigo-600 text-white border-indigo-500"
              : "bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Radar className="h-4 w-4 shrink-0" />
          <span>{t.boQuet.tabs.boQuet}</span>
        </Link>

        <Link
          href="/data-scraper?tab=desktop"
          aria-current={activeTab === "desktop" ? "page" : undefined}
          className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            activeTab === "desktop"
              ? "bg-indigo-600 text-white border-indigo-500"
              : "bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Laptop className="h-4 w-4 shrink-0" />
          <span>{t.boQuet.tabs.desktop}</span>
          <Badge className="bg-amber-400/20 text-amber-300 border border-amber-400/35 text-[10px] font-semibold px-1.5 py-0">
            {t.boQuet.tabs.desktopComingSoon}
          </Badge>
        </Link>
      </nav>
    </div>
  );
}

