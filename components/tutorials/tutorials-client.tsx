"use client";

import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { Header } from "@/components/header";
import { SiteFooter } from "@/components/site-footer";
import { VideoTutorialsPlayer } from "@/components/tutorials/video-tutorials-player";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";

export function TutorialsClient() {
  const { isZh } = useLanguage();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500 selection:text-white flex flex-col justify-between">
      <Header />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 py-14 md:py-20 text-white border-b border-slate-800">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-indigo-500/20 via-transparent to-transparent pointer-events-none" />
          <div className="container relative z-10 mx-auto px-4 text-center max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-indigo-500/20 border border-indigo-400/30 px-4 py-1.5 text-xs font-bold text-indigo-300 uppercase tracking-wider backdrop-blur-sm">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span>{isZh ? "2026 实战爆品选品指南" : "Thực Chiến Tìm Hàng WIN 2026"}</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white leading-tight">
              {isZh ? "视频使用教程与爆品挖掘指南" : "Video Hướng Dẫn Sử Dụng & Săn Hàng WIN"}
            </h1>
            <p className="mt-4 text-base md:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto">
              {isZh
                ? "观看高清视频教程，掌握盈利产品评估流程、拆解原生创意素材，并在多渠道放量投放。"
                : "Xem trực tiếp các bài học video chất lượng cao để nắm vững quy trình thẩm định sản phẩm có lời, bóc tách creative gốc và vít ngân sách đa kênh."}
            </p>
          </div>
        </section>

        {/* Video Player Section */}
        <section className="container py-12 md:py-16 mx-auto px-4 max-w-6xl -mt-6 relative z-20">
          <div className="rounded-[2.5rem] border border-slate-200/90 bg-white p-6 sm:p-10 shadow-xl shadow-slate-200/50">
            <VideoTutorialsPlayer showTitle={false} />
          </div>

          {/* Practical Tips Grid */}
          <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 font-black">
                1
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {isZh ? "按复制组数与投放天数筛选" : "Lọc Theo Duplicates & Ngày Chạy"}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isZh ? (
                  <>
                    不要只看点赞数。优先选择 <strong>Duplicates &gt; 10</strong> 且持续投放 <strong>&gt; 14 天</strong> 的广告素材，确保产品已通过转化验证。
                  </>
                ) : (
                  <>
                    Đừng chỉ nhìn vào lượt like. Hãy ưu tiên các mẫu ads có <strong>Duplicates &gt; 10</strong> và thời gian chạy kéo dài <strong>&gt; 14 ngày</strong> để đảm bảo sản phẩm đã được kiểm chứng chuyển đổi.
                  </>
                )}
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 font-black">
                2
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {isZh ? "重制前 3 秒 Hook 与落地页" : "Remake Hook & Landing Page"}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isZh
                  ? "下载原视频分析前 3 秒黄金吸睛点 (Hook 3s)，随后重新拍摄或用 AI 改写口播文案，打造更低 CPM 的独家高转化素材。"
                  : "Tải video gốc về để phân tích 3 giây đầu tiên (Hook 3s). Sau đó quay mới hoặc làm lại lời thoại bằng AI để tạo ra creative độc quyền với chi phí CPM rẻ hơn đối thủ."}
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 font-black">
                3
              </div>
              <h3 className="text-base font-bold text-slate-900">
                {isZh ? "抢先布局 TikTok 与 YouTube 广告" : "Đón Đầu Trên TikTok & YouTube Ads"}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isZh
                  ? "当发现产品在 Facebook Ads 爆发时，立即在 TikTok Ads 和 YouTube Ads 同步测品，抢占竞品尚未触达的蓝海流量。"
                  : "Khi thấy sản phẩm đang bùng nổ trên Facebook Ads, hãy test ngay sang TikTok Ads và YouTube Ads để gom sạch khách hàng tiềm năng trên các kênh đối thủ chưa chạm tới."}
              </p>
            </div>
          </div>

          {/* Quick Action Banner */}
          <div className="mt-12 rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-900 p-8 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-1 text-center md:text-left">
              <h3 className="text-xl font-black text-white">
                {isZh ? "准备好开始挖掘爆品了吗？" : "Đã sẵn sàng bắt đầu săn hàng WIN?"}
              </h3>
              <p className="text-xs text-slate-300">
                {isZh
                  ? "立即应用刚学到的技巧，检索数千条真实投放中的高转化广告。"
                  : "Áp dụng ngay các kỹ năng vừa học để tra cứu hàng ngàn chiến dịch quảng cáo thực tế."}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button asChild className="rounded-2xl bg-white text-slate-950 hover:bg-slate-100 font-bold text-sm h-11 px-6 shadow-md cursor-pointer">
                <Link href="/facebook-ads-search">
                  <span>{isZh ? "立即搜索 Facebook 广告" : "Tìm Facebook Ads Ngay"}</span>
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl border-white/30 text-white hover:bg-white/10 font-bold text-sm h-11 px-5 cursor-pointer">
                <Link href="/winning-products">
                  <span>{isZh ? "查看爆品库" : "Xem Kho Winning Products"}</span>
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

