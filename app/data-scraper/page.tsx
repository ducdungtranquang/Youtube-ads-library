import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  KeyRound,
  Laptop,
  Monitor,
  Radar,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Quét Dữ Liệu Ads Cá Nhân (Desktop App) | Ads Spy Tool",
  description:
    "Tính năng quét riêng dữ liệu quảng cáo ưu tiên theo từ khóa cá nhân qua Desktop App (Sắp ra mắt).",
};

const BENEFITS = [
  {
    icon: Target,
    title: "Ưu tiên từ khóa ngách riêng",
    description:
      "Chủ động nhập bộ từ khóa sản phẩm, thương hiệu hoặc ngách hàng bạn quan tâm để ứng dụng ưu tiên quét dữ liệu trước.",
    accent: "bg-indigo-50 text-indigo-600 border-indigo-100",
  },
  {
    icon: Radar,
    title: "Tìm Ads phục vụ nhu cầu cá nhân",
    description:
      "Không phụ thuộc hoàn toàn vào dữ liệu quét sẵn trên hệ thống. Xây dựng nguồn dữ liệu quảng cáo sát với sản phẩm bạn đang bán.",
    accent: "bg-amber-50 text-amber-600 border-amber-100",
  },
  {
    icon: Filter,
    title: "Lọc & khai thác tập trung",
    description:
      "Dễ dàng rà soát các mẫu quảng cáo mới xuất hiện, fanpage đối thủ và nhóm sản phẩm đang test theo từng thị trường mục tiêu.",
    accent: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
];

const GUIDE_STEPS = [
  {
    step: "01",
    icon: Download,
    title: "Cài đặt Desktop App (Sắp ra mắt)",
    description:
      "Tải bộ cài đặt Desktop App dành cho Windows hoặc macOS. Đăng nhập bằng tài khoản Ads Spy Tool để đồng bộ quyền sử dụng.",
  },
  {
    step: "02",
    icon: KeyRound,
    title: "Thiết lập danh sách từ khóa ưu tiên",
    description:
      "Nhập các từ khóa sản phẩm, công dụng hoặc tên ngách bạn muốn tìm kiếm. Hệ thống sẽ ưu tiên quét theo thứ tự từ khóa bạn đặt.",
  },
  {
    step: "03",
    icon: SlidersHorizontal,
    title: "Chọn thị trường & phạm vi quét",
    description:
      "Tùy chỉnh quốc gia mục tiêu (Việt Nam, Thái Lan, Lào, Campuchia, Indonesia, Quốc tế) và tần suất cập nhật phù hợp.",
  },
  {
    step: "04",
    icon: CheckCircle2,
    title: "Xem & phân tích Ads cá nhân",
    description:
      "Theo dõi kết quả quét trực tiếp, lọc các mẫu quảng cáo có dấu hiệu scale và lưu lại để nghiên cứu kịch bản, trang đích.",
  },
];

export default function DataScraperPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header />

      {/* Hero Section */}
          <section className="relative overflow-hidden bg-slate-950 text-white border-b border-slate-800 py-14 md:py-20">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-indigo-500/20 via-slate-950/60 to-transparent pointer-events-none" />

            <div className="container relative z-10 max-w-5xl mx-auto px-4 md:px-6">
              <div className="max-w-3xl space-y-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Badge className="bg-amber-400/15 text-amber-300 border border-amber-400/35 px-3 py-1 rounded-full text-xs font-bold tracking-wide inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Sắp ra mắt • Desktop App</span>
                  </Badge>
                  <Badge className="bg-indigo-500/15 text-indigo-300 border border-indigo-400/30 px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Quét dữ liệu cá nhân hóa</span>
                  </Badge>
                </div>

                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight text-white">
                  Quét Dữ Liệu Ads{" "}
                  <span className="bg-gradient-to-r from-indigo-300 via-sky-300 to-amber-300 bg-clip-text text-transparent">
                    Ưu Tiên Theo Từ Khóa Cá Nhân
                  </span>
                </h1>

                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                  Tính năng dành cho người dùng muốn tự quét riêng dữ liệu quảng cáo ưu tiên theo từ khóa của bản thân, không phụ thuộc hoàn toàn vào kho dữ liệu chung. Để sử dụng tính năng này, bạn sẽ cần cài đặt{" "}
                  <strong className="text-white font-semibold">ứng dụng Desktop (Windows &amp; macOS)</strong>.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    disabled
                    className="min-h-[44px] px-5 rounded-xl bg-slate-800 text-slate-300 border border-slate-700 font-bold text-sm cursor-not-allowed opacity-90"
                  >
                    <Download className="h-4 w-4 mr-2 text-amber-300" />
                    <span>Tải Desktop App (Sắp ra mắt)</span>
                  </Button>

                  <Button
                    asChild
                    variant="outline"
                    className="min-h-[44px] px-5 rounded-xl bg-white/10 hover:bg-white/20 text-white hover:text-white border-white/25 font-semibold text-sm cursor-pointer transition-colors"
                  >
                    <a href="#huong-dan">
                      <span>Xem hướng dẫn sử dụng</span>
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </a>
                  </Button>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Monitor className="h-3.5 w-3.5 text-slate-400" />
                    <span>Hỗ trợ Windows 10/11 (Dự kiến)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Laptop className="h-3.5 w-3.5 text-slate-400" />
                    <span>Hỗ trợ macOS Apple Silicon &amp; Intel (Dự kiến)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Đồng bộ tài khoản Ads Spy Tool</span>
                  </span>
                </div>
              </div>
            </div>
          </section>

          <main className="container max-w-5xl mx-auto px-4 md:px-6 py-10 md:py-14 space-y-12 flex-1">
            {/* Purpose & Benefits */}
            <section className="space-y-6">
              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  Vì sao nên dùng tính năng Quét Dữ Liệu Cá Nhân?
                </h2>
                <p className="text-sm text-slate-600 max-w-2xl">
                  Giải pháp bổ sung giúp bạn chủ động thu thập mẫu quảng cáo đúng ngách hàng riêng khi cần tìm kiếm chuyên sâu.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
                {BENEFITS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Card key={item.title} className="border-slate-200 bg-white shadow-sm rounded-2xl">
                      <CardHeader className="pb-2">
                        <div
                          className={`h-10 w-10 rounded-xl border flex items-center justify-center mb-2 ${item.accent}`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-base font-bold text-slate-900">
                          {item.title}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <CardDescription className="text-sm text-slate-600 leading-relaxed">
                          {item.description}
                        </CardDescription>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* Step-by-step Guide */}
            <section id="huong-dan" className="scroll-mt-24 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Hướng dẫn quy trình</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                    4 bước quét Ads theo từ khóa trên Desktop App
                  </h2>
                </div>
                <Badge
                  variant="outline"
                  className="w-fit bg-amber-50 text-amber-800 border-amber-200 text-xs font-semibold px-3 py-1 rounded-full"
                >
                  Trạng thái: Đang hoàn thiện &amp; sắp ra mắt
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {GUIDE_STEPS.map((step) => {
                  const Icon = step.icon;
                  return (
                    <Card
                      key={step.step}
                      className="border-slate-200 bg-white shadow-sm rounded-2xl transition-shadow hover:shadow-md"
                    >
                      <CardContent className="p-5 sm:p-6 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-black">
                            Bước {step.step}
                          </span>
                          <Icon className="h-5 w-5 text-slate-400" />
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
                        <p className="text-sm text-slate-600 leading-relaxed">{step.description}</p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>

            {/* Notice & Alternative while waiting */}
            <section>
              <Card className="border-indigo-200/80 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/70 rounded-2xl shadow-sm">
                <CardContent className="p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                  <div className="space-y-2 max-w-xl">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                      <Clock className="h-4 w-4" />
                      <span>Đang trong giai đoạn hoàn thiện ứng dụng Desktop</span>
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                      Trong lúc chờ ra mắt, bạn có thể tìm kiếm trực tiếp trên Web
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Kho dữ liệu Facebook Ads Search &amp; YouTube Ads trên web vẫn cập nhật liên tục mỗi ngày. Bạn cũng có thể cài đặt trước thị trường và ngành hàng mặc định ở mục Cá nhân hóa.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
                    <Button
                      asChild
                      className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm cursor-pointer"
                    >
                      <Link href="/facebook-ads-search">
                        <Search className="h-4 w-4 mr-2" />
                        <span>Tìm Facebook Ads ngay</span>
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      className="min-h-[44px] px-5 rounded-xl border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm cursor-pointer"
                    >
                      <Link href="/settings/personalization">
                        <SlidersHorizontal className="h-4 w-4 mr-2" />
                        <span>Cá nhân hóa bộ lọc</span>
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </section>
          </main>

      <footer className="border-t border-slate-200 py-6 bg-white">
        <div className="container text-center text-xs sm:text-sm text-slate-500">
          <p>© 2026 Ads Spy Tool. Tính năng Quét dữ liệu Desktop App đang được phát triển và sẽ sớm ra mắt.</p>
        </div>
      </footer>
    </div>
  );
}
