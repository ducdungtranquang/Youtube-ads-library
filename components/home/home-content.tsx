"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  TrendingUp,
  Video,
  Target,
  DollarSign,
  BarChart3,
  CheckCircle,
  ArrowRight,
  Zap,
  Globe,
  FileCode2,
  Trophy,
  Bell,
  Radar,
  Send,
} from "lucide-react";
import { LiveSpyDemo } from "@/components/home/live-spy-demo";
import { AboutUsSection } from "@/components/home/about-us-section";
import { FaqSection } from "@/components/home/faq-section";
import { VideoTutorialsSection } from "@/components/home/video-tutorials-section";
import { ContactForm } from "@/components/home/contact-form";
import { useLanguage } from "@/contexts/language-context";

export function HomeContent() {
  const { isZh } = useLanguage();

  const features = isZh
    ? [
        {
          icon: <BarChart3 className="h-6 w-6" />,
          color: "from-purple-500 to-indigo-600",
          borderColor: "hover:border-purple-300",
          shadowColor: "hover:shadow-purple-100",
          title: "广告消耗 (Spend) 与触达量预估",
          desc: "基于欧盟 DSA 透明标准与 45+ 行业 CPM 回归模型的对账算法，精准测算竞品实际投入的广告费用。",
          bullets: ["预估真实 USD/VND 消耗", "按国家 Tier 换算 CPM", "按日追踪预算波动趋势"],
        },
        {
          icon: <Target className="h-6 w-6" />,
          color: "from-emerald-500 to-teal-600",
          borderColor: "hover:border-emerald-300",
          shadowColor: "hover:shadow-emerald-100",
          title: "通过复制数识别扩量爆品",
          desc: "自动识别大量复制的广告组集群（10–50 组）。当投手持续复制且投放周期长，极大概率是稳定盈利的 Winning Ad。",
          bullets: ["锁定正在猛砸预算的活动", "衡量连续在线投放天数", "实时同步 Active 投放状态"],
        },
        {
          icon: <Video className="h-6 w-6" />,
          color: "from-red-500 to-rose-600",
          borderColor: "hover:border-rose-300",
          shadowColor: "hover:shadow-rose-100",
          title: "YouTube 广告库与不公开视频",
          desc: "深度挖掘 YouTube 上设置为 Unlisted（不公开）的数百万条广告视频，拆解前 3 秒吸睛脚本并提取落地页。",
          bullets: ["无需频道即可观看不公开视频", "支持高清 MP4 原视频下载", "拆解前 3 秒 Hook 与 CTA 结构"],
        },
        {
          icon: <Globe className="h-6 w-6" />,
          color: "from-blue-500 to-cyan-600",
          borderColor: "hover:border-blue-300",
          shadowColor: "hover:shadow-blue-100",
          title: "全球投放地区与 CPM 分布图",
          desc: "查看广告在各国家/地区的投放占比，清晰掌握竞品将预算集中在欧美 (Tier 1) 还是东南亚市场。",
          bullets: ["按国家统计展示占比", "按出海目标市场 Tier 筛选", "遵循欧盟 DSA 合规数据标准"],
        },
        {
          icon: <DollarSign className="h-6 w-6" />,
          color: "from-amber-500 to-orange-600",
          borderColor: "hover:border-amber-300",
          shadowColor: "hover:shadow-amber-100",
          title: "跨境 Dropshipping 爆品挖掘",
          desc: "按电商建站平台（Shopify、WooCommerce、ClickFunnels）筛选广告，快速锁定正在病毒式传播的利基爆款。",
          bullets: ["发掘高毛利 Winning 产品", "识别店铺技术栈与 Pixel", "筛选 Reels / Shorts 短视频格式"],
        },
        {
          icon: <FileCode2 className="h-6 w-6" />,
          color: "from-pink-500 to-rose-500",
          borderColor: "hover:border-pink-300",
          shadowColor: "hover:shadow-pink-100",
          title: "提取转化漏斗与落地页链接",
          desc: "完整还原竞品落地页 (Landing Page) 链接、UTM 追踪结构与优惠促销策略，全面提升您的转化率。",
          bullets: ["一键提取落地页 URL", "洞察竞品折扣与促销组合", "保存至个人研究收藏夹"],
        },
      ]
    : [
        {
          icon: <BarChart3 className="h-6 w-6" />,
          color: "from-purple-500 to-indigo-600",
          borderColor: "hover:border-purple-300",
          shadowColor: "hover:shadow-purple-100",
          title: "Ước Tính Ngân Sách (Spend) & Reach",
          desc: "Thuật toán đối soát minh bạch dựa trên tiêu chuẩn EU DSA và mô hình hồi quy CPM theo 45+ ngành hàng, Nghiên cứu chính xác số tiền đối thủ đã chi trả.",
          bullets: ["Ước tính chi tiêu USD/VND thực tế", "Quy đổi CPM theo Tier quốc gia", "Theo dõi biến động ngân sách theo ngày"],
        },
        {
          icon: <Target className="h-6 w-6" />,
          color: "from-emerald-500 to-teal-600",
          borderColor: "hover:border-emerald-300",
          shadowColor: "hover:shadow-emerald-100",
          title: "Phát Hiện Scaling Qua Duplicates",
          desc: "Tự động nhận diện cụm quảng cáo được nhân bản (10 - 50 nhóm). Khi media buyer duplicate nhiều nhóm kết hợp Duration dài, đó chắc chắn là một Winning Ad.",
          bullets: ["Bắt bài chiến dịch đang vít ngân sách", "Đo lường số ngày chạy liên tục", "Cập nhật trạng thái Active tức thì"],
        },
        {
          icon: <Video className="h-6 w-6" />,
          color: "from-red-500 to-rose-600",
          borderColor: "hover:border-rose-300",
          shadowColor: "hover:shadow-rose-100",
          title: "YouTube Ads Library & Video Ẩn",
          desc: "Khai quật hàng triệu video ads được đặt ở chế độ Unlisted (không công khai) trên YouTube, phân tích kịch bản hook 3 giây đầu và trích xuất landing page.",
          bullets: ["Xem video unlisted không cần kênh", "Tải video MP4 độ phân giải cao", "Phân tích cấu trúc Hook & Call to action"],
        },
        {
          icon: <Globe className="h-6 w-6" />,
          color: "from-blue-500 to-cyan-600",
          borderColor: "hover:border-blue-300",
          shadowColor: "hover:shadow-blue-100",
          title: "Bản Đồ Phân Phối Geo & CPM Quốc Tế",
          desc: "Xem tỷ trọng phân bổ quảng cáo theo từng quốc gia. Nắm rõ đối thủ đang tập trung ngân sách vào thị trường Mỹ (Tier 1), Châu Âu hay Đông Nam Á.",
          bullets: ["Phân bổ % hiển thị theo quốc gia", "Lọc theo Tier thị trường xuất khẩu", "Chuẩn hóa theo dữ liệu luật DSA"],
        },
        {
          icon: <DollarSign className="h-6 w-6" />,
          color: "from-amber-500 to-orange-600",
          borderColor: "hover:border-amber-300",
          shadowColor: "hover:shadow-amber-100",
          title: "Tìm kiếm Winning Products Dropshipping",
          desc: "Lọc quảng cáo theo nền tảng e-commerce (Shopify, WooCommerce, ClickFunnels). Tìm ra các sản phẩm ngách đang viral để nhân bản cửa hàng ngay lập tức.",
          bullets: ["Phát hiện sản phẩm win có margin cao", "Nhận diện công nghệ store & pixel", "Lọc định dạng video reel/shorts"],
        },
        {
          icon: <FileCode2 className="h-6 w-6" />,
          color: "from-pink-500 to-rose-500",
          borderColor: "hover:border-pink-300",
          shadowColor: "hover:shadow-pink-100",
          title: "Trích Xuất Funnel & Link Đích",
          desc: "Nghiên cứu trọn vẹn đường dẫn trang đích (Landing Page), cấu trúc UTM tracking và chiến lược ưu đãi của đối thủ để tối ưu tỷ lệ chuyển đổi cho bạn.",
          bullets: ["Trích xuất URL landing page", "Xem mã giảm giá & ưu đãi đối thủ", "Lưu bộ sưu tập nghiên cứu cá nhân"],
        },
      ];

  return (
    <>
      {/* Quick Access Floating Cards */}
      <section className="container py-6 mt-4 md:-mt-14 relative z-30 scroll-fade-section transition-all duration-700">
        <div className="grid gap-5 md:grid-cols-3">
          <Link href="/winning-products" className="group" title={isZh ? "爆款产品库 (Winning Products)" : "Kho Sản Phẩm Win (Winning Products)"} aria-label={isZh ? "访问爆款产品库" : "Truy cập Kho Sản Phẩm Win"}>
            <Card className="h-full border border-slate-200 bg-white shadow-lg shadow-slate-200/50 hover:border-amber-400 hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 cursor-pointer rounded-2xl overflow-hidden relative">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 to-orange-500 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-amber-50 border border-amber-100 group-hover:bg-amber-500 transition-all duration-300">
                  <Trophy className="h-6 w-6 text-amber-600 group-hover:text-white transition-colors" />
                </div>
                <div>
                  <h2 className="font-extrabold text-slate-900 text-base tracking-tight group-hover:text-amber-600 transition-colors">
                    {isZh ? "爆款产品库" : "Kho Sản Phẩm Win"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isZh ? "500+ 越南与全球爆款商品" : "500+ sản phẩm win VN & Global"}
                  </p>
                </div>
                <ArrowRight className="ml-auto h-5 w-5 text-slate-400 group-hover:translate-x-1.5 group-hover:text-amber-600 transition-all" />
              </CardContent>
            </Card>
          </Link>

          <Link href="/mkt" className="group" title={isZh ? "YouTube Ads 分析" : "Phân tích YouTube Ads"} aria-label={isZh ? "访问 YouTube Ads 工具" : "Truy cập công cụ phân tích YouTube Ads"}>
            <Card className="h-full border border-slate-200 bg-white shadow-lg shadow-slate-200/50 hover:border-purple-400 hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 cursor-pointer rounded-2xl overflow-hidden relative">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-purple-500 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-purple-50 border border-purple-100 group-hover:bg-purple-600 transition-all duration-300">
                  <TrendingUp className="h-6 w-6 text-purple-600 group-hover:text-white transition-colors" />
                </div>
                <div>
                  <h2 className="font-extrabold text-slate-900 text-base tracking-tight group-hover:text-purple-600 transition-colors">
                    YouTube Ads Intelligence
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isZh ? "研究不公开视频与广告脚本" : "Nghiên cứu video unlisted & kịch bản"}
                  </p>
                </div>
                <ArrowRight className="ml-auto h-5 w-5 text-slate-400 group-hover:translate-x-1.5 group-hover:text-purple-600 transition-all" />
              </CardContent>
            </Card>
          </Link>

          <Link href="/facebook-ads-search" className="group" title={isZh ? "查找 Facebook 爆款广告" : "Tìm kiếm Winning Ads Facebook"} aria-label={isZh ? "访问 Facebook Ads 工具" : "Truy cập công cụ Facebook Ads"}>
            <Card className="h-full border border-slate-200 bg-white shadow-lg shadow-slate-200/50 hover:border-blue-400 hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 cursor-pointer rounded-2xl overflow-hidden relative">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardContent className="flex items-center gap-4 p-6">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-blue-50 border border-blue-100 group-hover:bg-blue-600 transition-all duration-300">
                  <DollarSign className="h-6 w-6 text-blue-600 group-hover:text-white transition-colors" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-extrabold text-slate-900 text-base tracking-tight group-hover:text-blue-600 transition-colors">
                      Facebook Ads Spy
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isZh ? "查看预估消耗、触达与复制数" : "Xem Spend, Reach & Duplicates"}
                  </p>
                </div>
                <ArrowRight className="ml-auto h-5 w-5 text-slate-400 group-hover:translate-x-1.5 group-hover:text-blue-600 transition-all" />
              </CardContent>
            </Card>
          </Link>
        </div>
      </section>

      {/* Auto Filter Tracking Spotlight Section */}
      <section className="container py-8 scroll-fade-section transition-all duration-700">
        <div className="rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 p-6 sm:p-8 lg:p-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 border border-indigo-200 px-3.5 py-1 text-xs font-bold text-indigo-700">
                <Radar className="h-3.5 w-3.5 text-indigo-600" />
                <span>{isZh ? "新功能 • 自动化监控" : "Tính năng mới • Tự động hóa"}</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight leading-tight">
                {isZh
                  ? "自动监控广告筛选 & Telegram 汇总通知"
                  : "Theo Dõi Bộ Lọc Ads Tự Động & Báo Telegram"}
              </h2>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                {isZh
                  ? "一次设置关键词、国家、行业与最小重复数等筛选条件，点击“立即扫描”即可在现有广告库中检索并保存历史；付费套餐可开启夜间数据更新后的 Telegram 汇总提醒。"
                  : "Cài tiêu chí lọc (từ khóa, quốc gia, ngành hàng, số bản duplicate, ngày chạy) một lần. Bấm “Quét ngay” để lọc trên kho dữ liệu sẵn có, lưu lịch sử từng lần quét và bật báo gộp Telegram sau cập nhật dữ liệu đêm (gói trả phí)."}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  asChild
                  className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm cursor-pointer transition-colors"
                >
                  <Link href="/theo-doi?tab=bo-quet">
                    <Radar className="h-4 w-4 mr-2" />
                    <span>{isZh ? "打开自动扫描器" : "Mở Bộ lọc ads tự động"}</span>
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  className="min-h-[44px] px-5 rounded-xl border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm cursor-pointer transition-colors"
                >
                  <Link href="/theo-doi?tab=follows">
                    <Bell className="h-4 w-4 mr-2 text-indigo-600" />
                    <span>{isZh ? "关键词与主页监控" : "Theo dõi từ khóa & Page"}</span>
                  </Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-5 grid gap-3">
              {[
                {
                  icon: Target,
                  title: isZh ? "一次保存筛选方案" : "Lưu bộ tiêu chí một lần",
                  desc: isZh
                    ? "支持多关键词、排除词、国家、行业与重复数阈值。"
                    : "Hỗ trợ nhiều cụm từ khóa, loại trừ, quốc gia, ngành hàng và ngưỡng duplicate.",
                  iconClass: "bg-indigo-50 text-indigo-600 border-indigo-100",
                },
                {
                  icon: Radar,
                  title: isZh ? "一键立即扫描并保存历史" : "Quét ngay & lưu lịch sử",
                  desc: isZh
                    ? "直接基于现有广告库筛选，无需安装软件或配置代理。"
                    : "Chạy ngay trên kho dữ liệu sẵn có, không cần cài app hay proxy.",
                  iconClass: "bg-emerald-50 text-emerald-600 border-emerald-100",
                },
                {
                  icon: Send,
                  title: isZh ? "Telegram 夜间更新汇总提醒" : "Báo Telegram sau cập nhật đêm",
                  desc: isZh
                    ? "付费套餐支持自动扫描并将新增或扩量产品汇总发送至 Telegram。"
                    : "Gói trả phí nhận tin gộp (digest) cho sản phẩm mới hoặc tăng duplicate mạnh.",
                  iconClass: "bg-sky-50 text-sky-600 border-sky-100",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${item.iconClass}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Live Interactive Spy Showcase Mockup */}
      <LiveSpyDemo />

      {/* Features Section */}
      <section className="container py-20 scroll-fade-section transition-all duration-700">
        <div className="mb-16 text-center">
          <span className="text-xs uppercase tracking-widest text-indigo-700 font-extrabold mb-3 px-4 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 inline-block shadow-2xs">
            {isZh ? "效果营销人员的战略武器" : "Vũ Khí Chiến Lược Cho Performance Marketer"}
          </span>
          <h2 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight mt-2">
            {isZh ? "独家后台隐形指标分析工具包" : "Bộ Công Cụ Nghiên cứu Chỉ Số Ngầm Độc Quyền"}
          </h2>
          <p className="text-base text-slate-600 max-w-2xl mx-auto mt-4 leading-relaxed">
            {isZh
              ? "突破传统广告资料库的信息壁垒，精准获取每条广告活动的真实花费、投放时长与预算强度。"
              : "Vượt qua sự che đậy của các thư viện quảng cáo truyền thống. Nhận dữ liệu phân tích chi phí, thời gian và sức mạnh ngân sách thực sự của mọi chiến dịch."}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feat, idx) => (
            <Card key={idx} className={`group relative border border-slate-200 bg-white ${feat.borderColor} hover:shadow-xl ${feat.shadowColor} hover:-translate-y-1.5 transition-all duration-300 rounded-3xl overflow-hidden p-2 shadow-xs`}>
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/[0.02] to-transparent pointer-events-none" />
              <CardHeader className="pb-3 pt-6 px-6">
                <div className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${feat.color} text-white shadow-md group-hover:scale-105 transition-transform duration-300`}>
                  {feat.icon}
                </div>
                <CardTitle className="text-xl font-black text-slate-900 tracking-tight">{feat.title}</CardTitle>
              </CardHeader>
              <CardContent className="px-6 pb-6">
                <p className="text-slate-600 text-sm mb-6 leading-relaxed">
                  {feat.desc}
                </p>
                <ul className="space-y-3 text-sm border-t border-slate-100 pt-5">
                  {feat.bullets.map((bullet, bIdx) => (
                    <li key={bIdx} className="flex items-center gap-3 text-slate-700 font-medium">
                      <CheckCircle className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                      {bullet}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Video Tutorials & Win Hunting Masterclass Section */}
      <VideoTutorialsSection />

      {/* 3-Step Practical Workflow */}
      <section className="container py-16 scroll-fade-section transition-all duration-700">
        <div className="rounded-[2.5rem] border border-slate-200 bg-white p-8 md:p-14 shadow-sm">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs uppercase tracking-widest text-indigo-700 font-extrabold px-4 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 inline-block mb-3 shadow-2xs">
              {isZh ? "三步极简实战流程" : "Quy Trình 3 Bước Tinh Gọn"}
            </span>
            <h2 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
              {isZh ? "从竞品调研到复制百万级爆量广告" : "Từ Nghiên Cứu Đối Thủ Đến Nhân Bản Chiến Dịch Triệu Đô"}
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-4 relative flex flex-col justify-between hover:bg-white hover:border-indigo-200 hover:shadow-md transition-all">
              <div className="space-y-3">
                <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center text-lg shadow-sm">
                  1
                </div>
                <h3 className="text-xl font-bold text-slate-900">{isZh ? "按细分赛道扫描筛选" : "Quét & Lọc Theo Ngách"}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isZh
                    ? "输入竞品名称、主页链接、YouTube 频道或细分关键词，结合国家、店铺平台与投放时长快速筛选。"
                    : "Nhập tên đối thủ, đường dẫn Fanpage, kênh YouTube, hoặc các từ khóa ngách. Áp dụng bộ lọc quốc gia (Geo), nền tảng store (Shopify) và thời gian chạy."}
                </p>
              </div>
              <Link href="/winning-products" className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 pt-2 group">
                {isZh ? "探索 Winning Products" : "Khám phá Winning Products"} <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-4 relative flex flex-col justify-between hover:bg-white hover:border-purple-200 hover:shadow-md transition-all">
              <div className="space-y-3">
                <div className="h-10 w-10 rounded-xl bg-purple-600 text-white font-black flex items-center justify-center text-lg shadow-sm">
                  2
                </div>
                <h3 className="text-xl font-bold text-slate-900">{isZh ? "透视隐形数据与扩量信号" : "Xem Dữ Liệu Ngầm & Scaling"}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isZh
                    ? "查看真实预估消耗 (Spend)、连续投放天数与复制数 (Duplicates)，精准锁定竞品正在重金扩量的素材与 Offer。"
                    : "Nghiên cứu chi phí thực tế (Spend), số ngày chạy liên tục và số nhóm nhân bản (Duplicates). Xác định chính xác đâu là creative & offer đối thủ đang tập trung vít mạnh."}
                </p>
              </div>
              <Link href="/mkt" className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-600 hover:text-purple-800 pt-2 group">
                {isZh ? "查看 YouTube 广告数据" : "Xem dữ liệu trên YouTube Ads"} <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-4 relative flex flex-col justify-between hover:bg-white hover:border-emerald-200 hover:shadow-md transition-all">
              <div className="space-y-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center text-lg shadow-sm">
                  3
                </div>
                <h3 className="text-xl font-bold text-slate-900">{isZh ? "优化并复制爆款漏斗" : "Tối Ưu & Clone Phễu Thắng"}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {isZh
                    ? "下载 MP4 原视频、借鉴前 3 秒钩子切入点与落地页结构，以近乎零试错成本启动您的投放。"
                    : "Tải mẫu video MP4, học tập góc tiếp cận (Angle) của hook 3s đầu, tham khảo bố cục trang đích và triển khai chiến dịch với rủi ro thử nghiệm gần như bằng 0."}
                </p>
              </div>
              <Link href="/facebook-ads-search" className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-800 pt-2 group">
                {isZh ? "在 Facebook 广告库搜索爆款" : "Tìm kiếm mẫu thắng trên Facebook Ads"} <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section VỀ CHÚNG TÔI */}
      <AboutUsSection />

      {/* Section FAQ */}
      <FaqSection />

      {/* Action Banner Section */}
      <section className="container py-12 scroll-fade-section transition-all duration-700">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-blue-950 p-8 md:p-14 lg:p-16 text-white shadow-2xl border border-indigo-500/20">
          <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-60 h-60 bg-cyan-400/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />

          <div className="relative z-10 max-w-3xl mx-auto text-center">
            <h2 className="text-3xl md:text-5xl font-black mb-4 tracking-tight">
              {isZh ? "准备好发掘下一个爆款广告了吗？" : "Sẵn Sàng Khám Phá Winning Ads Tiếp Theo?"}
            </h2>
            <p className="text-base md:text-lg text-slate-300 mb-8 max-w-xl mx-auto leading-relaxed">
              {isZh
                ? "立即体验，全面洞察 YouTube 与 Facebook 上正在大预算扩量的广告花费、投放天数与爆款素材。"
                : "Trải nghiệm ngay hôm nay để Nghiên cứu toàn diện ngân sách chi tiêu, số ngày chạy và các mẫu ads đang được vít mạnh trên YouTube và Facebook."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Button asChild size="lg" className="h-13 px-8 text-base font-bold bg-white text-slate-950 hover:bg-slate-100 shadow-xl shadow-white/10 hover:scale-105 transition-all cursor-pointer rounded-full">
                <Link href="/mkt" title={isZh ? "研究 YouTube Ads" : "Nghiên cứu YouTube Ads"}>
                  {isZh ? "研究 YouTube Ads" : "Nghiên cứu YouTube Ads"}
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              <Button asChild size="lg" className="h-13 px-8 text-base font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xl shadow-indigo-600/30 hover:scale-105 transition-all cursor-pointer rounded-full">
                <Link href="/facebook-ads-search" title={isZh ? "查看 Facebook Ads" : "Xem Facebook Ads"}>
                  {isZh ? "查看 Facebook Ads" : "Xem Facebook Ads"}
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-13 px-7 text-base font-semibold border-2 border-white/30 text-white bg-transparent hover:bg-white/10 hover:text-white cursor-pointer rounded-full">
                <Link href="/pricing" title={isZh ? "查看价格方案" : "Xem bảng giá dịch vụ"}>
                  {isZh ? "查看价格方案" : "Xem Bảng Giá"}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Form Section */}
      <section className="container py-20 scroll-fade-section transition-all duration-700" id="contact-form-section">
        <div className="grid md:grid-cols-2 gap-12 max-w-5xl mx-auto items-center">
          <div className="space-y-6">
            <div>
              <span className="text-xs uppercase tracking-widest text-indigo-700 font-extrabold mb-3 px-4 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 inline-block shadow-2xs">
                {isZh ? "企业与代理商专属支持" : "Hỗ trợ doanh nghiệp & Agency"}
              </span>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight mt-2 mb-4">
                {isZh ? "直连专业技术支持团队" : "Kết Nối Trực Tiếp Với Đội Ngũ Kỹ Thuật"}
              </h2>
              <p className="text-slate-600 leading-relaxed">
                {isZh
                  ? "我们随时准备解答您的疑问，指导您按所属行业特点解读 Spend/Reach 指标，并协助制定国际竞品 Spy 策略。"
                  : "Chúng tôi luôn sẵn sàng hỗ trợ giải đáp thắc mắc, hướng dẫn Nghiên cứu chỉ số Spend/Reach theo đặc thù ngành hàng của bạn và xây dựng lộ trình spy đối thủ quốc tế."}
              </p>
            </div>
            <div className="space-y-4 pt-2">
              {(isZh
                ? [
                    { title: "24 小时内快速响应", desc: "技术团队将通过邮箱或微信/Zalo 为您提供详细一对一解答。" },
                    { title: "1 对 1 深度产品演示", desc: "现场实操解析您当前所在行业赛道的真实广告数据。" },
                    { title: "长期陪伴式服务", desc: "持续同步 CPM 算法更新与全球细分市场趋势分析报告。" },
                  ]
                : [
                    { title: "Phản hồi trong 24 giờ", desc: "Đội ngũ kỹ thuật hỗ trợ liên hệ và tư vấn chi tiết qua email hoặc Zalo." },
                    { title: "Demo 1 kèm 1 chuyên sâu", desc: "Trực tiếp thao tác Nghiên cứu dữ liệu ngành hàng bạn đang chạy." },
                    { title: "Đồng hành lâu dài", desc: "Cập nhật các bản phân tích thuật toán CPM và báo cáo thị trường liên tục." },
                  ]
              ).map((item, idx) => (
                <div key={idx} className="flex items-start gap-4 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs hover:border-indigo-200 transition-colors">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 flex-shrink-0 mt-0.5 border border-indigo-100 shadow-2xs">
                    <Zap className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{item.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Card className="shadow-xl border border-slate-200 bg-white rounded-3xl p-2">
            <CardHeader className="pb-4 pt-6 px-6">
              <CardTitle className="text-2xl font-black text-slate-900">
                {isZh ? "预约一对一咨询" : "Đăng ký tư vấn trực tiếp"}
              </CardTitle>
              <CardDescription className="text-slate-500">
                {isZh ? "填写下方信息即可预约产品演示与工具试用" : "Điền thông tin bên dưới để nhận lịch hẹn demo và dùng thử công cụ"}
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <ContactForm />
            </CardContent>
          </Card>
        </div>
      </section>
    </>
  );
}

