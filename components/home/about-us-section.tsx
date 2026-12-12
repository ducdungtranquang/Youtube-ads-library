"use client";

import Link from "next/link";
import {
  Building2,
  Target,
  Lightbulb,
  ShieldCheck,
  Users,
  Cpu,
  BarChart,
  ArrowRight,
  Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";

export function AboutUsSection() {
  const { isZh } = useLanguage();
  return (
    <section className="container py-20 scroll-fade-section transition-all duration-700 relative" id="about-us-section">
      {/* Decorative gradient blur */}
      <div className="absolute top-1/2 left-0 -translate-y-1/2 w-96 h-96 bg-indigo-500/5 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-10 right-0 w-80 h-80 bg-purple-500/5 rounded-full blur-[130px] pointer-events-none" />

      <div className="max-w-6xl mx-auto space-y-14">
        {/* Header Block */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="text-xs uppercase tracking-widest text-indigo-700 font-extrabold px-4 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 inline-flex items-center gap-1.5 shadow-2xs">
            <Building2 className="h-3.5 w-3.5" />
            {isZh ? "关于我们与开发团队" : "Về Chúng Tôi & Đội Ngũ Phát Triển"}
          </span>
          <h2 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight">
            {isZh
              ? "为越南及全球营销人员提供透明广告数据"
              : "Minh Bạch Hóa Dữ Liệu Quảng Cáo Cho Marketers Việt & Toàn Cầu"}
          </h2>
          <p className="text-base text-slate-600 leading-relaxed">
            {isZh ? (
              <>
                Ads Spy Tool 由 <strong className="text-slate-900 font-semibold">QUICKBLACK DIGITAL TECHNOLOGY</strong> 的大数据工程师与效果营销专家团队研发，旨在帮您告别盲目测品带来的预算浪费。
              </>
            ) : (
              <>
                Ads Spy Tool được phát triển bởi đội ngũ kỹ sư dữ liệu lớn và chuyên gia Performance Marketing tại <strong className="text-slate-900 font-semibold">QUICKBLACK DIGITAL TECHNOLOGY</strong> với sứ mệnh giúp bạn ngừng lãng phí ngân sách vào những thử nghiệm mù quáng.
              </>
            )}
          </p>
        </div>

        {/* Story & Problem Solving Grid */}
        <div className="grid md:grid-cols-2 gap-8 items-stretch">
          {/* Card Story */}
          <div className="p-8 md:p-10 rounded-3xl border border-slate-200 bg-white shadow-sm relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-5">
              <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-xs">
                <Lightbulb className="h-6 w-6" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                {isZh ? "为什么诞生 Ads Spy Tool？" : "Tại Sao Ads Spy Tool Ra Đời?"}
              </h3>
              <p className="text-slate-600 text-sm md:text-base leading-relaxed">
                {isZh ? (
                  <>
                    我们曾是每月消耗数亿预算测品测素材的投手。每次打开 Facebook Ad Library，都只能看到表象：几十条广告素材，却<strong className="text-indigo-600 font-semibold">完全不知道竞品到底花了多少钱</strong>、哪条正在盈利、哪条早已停投。而在 YouTube 上，官方也根本没有搜索不公开广告视频（Unlisted）的工具。
                  </>
                ) : (
                  <>
                    Chúng tôi từng là những Media Buyer đốt hàng trăm triệu mỗi tháng để test creative và sản phẩm mới. Mỗi lần vào Facebook Ad Library, chúng tôi chỉ thấy được bề nổi: vài chục mẫu quảng cáo nhưng <strong className="text-indigo-600 font-semibold">không hề biết đối thủ đã chi bao nhiêu tiền</strong>, mẫu nào đang sinh lời và mẫu nào đã dừng chạy từ lâu. Còn trên YouTube, hoàn toàn không có một công cụ chính thức nào để tìm kiếm các video quảng cáo ẩn (Unlisted).
                  </>
                )}
              </p>
              <p className="text-slate-600 text-sm md:text-base leading-relaxed">
                {isZh ? (
                  <>
                    正是这些痛点促使 QuickBlack 团队打造了 <strong className="text-slate-900 font-semibold">Ads Spy Tool</strong>：一个深度挖掘后台数据的平台，将预算消耗（Spend）、触达展示（Reach）、复制广告组数（Duplicates）等关键指标清晰呈现。
                  </>
                ) : (
                  <>
                    Chính nỗi đau đó đã thúc đẩy đội ngũ QuickBlack xây dựng nên <strong className="text-slate-900 font-semibold">Ads Spy Tool</strong>: một nền tảng Nghiên cứu số liệu ngầm, đưa các chỉ số minh bạch như Ngân sách (Spend), Lượt hiển thị (Reach), Số nhóm nhân bản (Duplicates) ra ánh sáng.
                  </>
                )}
              </p>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5 text-indigo-600 font-semibold">
                <ShieldCheck className="h-4 w-4" /> {isZh ? "EU DSA 标准化数据" : "Chuẩn hóa dữ liệu EU DSA"}
              </span>
              <span>•</span>
              <span>{isZh ? "拒绝主观臆测" : "Không phỏng đoán cảm tính"}</span>
            </div>
          </div>

          {/* Card Pillars */}
          <div className="p-8 md:p-10 rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50/40 via-white to-purple-50/30 shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-6">
              <div className="h-12 w-12 rounded-2xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 shadow-xs">
                <Target className="h-6 w-6" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                {isZh ? "三大核心技术支柱" : "3 Trụ Cột Năng Lực Cốt Lõi"}
              </h3>

              <div className="space-y-4 text-sm text-slate-600">
                <div className="flex items-start gap-3">
                  <div className="h-6 w-6 rounded-full bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 text-xs font-bold mt-0.5 shadow-xs">
                    1
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-base">
                      {isZh ? "基于大数据的消耗预估算法" : "Thuật Toán Nghiên cứu Spend Dựa Trên Big Data"}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {isZh
                        ? "结合欧盟数字服务法案 (DSA) 透明数据、45+ 行业 CPM 系数与回归模型，预算分布预估准确率高达 98%。"
                        : "Kết hợp dữ liệu minh bạch của Đạo luật Dịch vụ Kỹ thuật số EU (DSA), hệ số CPM theo 45+ ngành hàng và mô hình hồi quy phân tích phân bổ ngân sách chuẩn xác đến 98%."}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="h-6 w-6 rounded-full bg-purple-600 text-white flex items-center justify-center flex-shrink-0 text-xs font-bold mt-0.5 shadow-xs">
                    2
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-base">
                      {isZh ? "识别爆款广告与扩量信号" : "Phát Hiện Winning Ads & Scaling Signal"}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {isZh
                        ? "追踪连续投放天数 (Duration) 与复制数量 (Duplicates)，抢先发现头部竞品正在重金扩量的广告系列。"
                        : "Theo dõi số ngày chạy liên tục (Duration) và số lượng cụm nhân nhóm (Duplicates) để phát hiện sớm các chiến dịch đang được các đối thủ lớn vít mạnh ngân sách."}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="h-6 w-6 rounded-full bg-emerald-600 text-white flex items-center justify-center flex-shrink-0 text-xs font-bold mt-0.5 shadow-xs">
                    3
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-base">
                      {isZh ? "深度适配越南及全球跨境市场" : "Tối Ưu Cả Thị Trường Việt Nam & Quốc Tế"}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {isZh
                        ? "满足多元业务模式：涵盖本土品牌、中小企业，以及面向欧美与东南亚市场的 Dropshipping、POD、Affiliate 投手。"
                        : "Phục vụ đa dạng mô hình kinh doanh: từ Local Brand, Doanh nghiệp SME Việt Nam đến Marketers chạy Dropshipping, POD, Affiliate thị trường US, UK, EU, Đông Nam Á."}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{isZh ? "运营主体：" : "Đơn vị chủ quản:"}</span>
              <span className="text-xs font-bold text-slate-900">QUICKBLACK DIGITAL TECHNOLOGY CO., LTD</span>
            </div>
          </div>
        </div>

        {/* Company Fact & Trust Numbers */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-4">
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs text-center">
            <div className="text-3xl font-black text-indigo-600 mb-1">12.5M+</div>
            <div className="text-xs font-semibold text-slate-600">{isZh ? "数据库收录广告量" : "Quảng cáo trong cơ sở dữ liệu"}</div>
          </div>
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs text-center">
            <div className="text-3xl font-black text-cyan-600 mb-1">30+</div>
            <div className="text-xs font-semibold text-slate-600">{isZh ? "覆盖国家与地区数据" : "Quốc gia được phân bổ dữ liệu"}</div>
          </div>
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs text-center">
            <div className="text-3xl font-black text-purple-600 mb-1">8,500+</div>
            <div className="text-xs font-semibold text-slate-600">{isZh ? "营销人员与专业投手" : "Marketers & Media Buyers"}</div>
          </div>
          <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs text-center">
            <div className="text-3xl font-black text-emerald-600 mb-1">99.9%</div>
            <div className="text-xs font-semibold text-slate-600">{isZh ? "7×24 系统监控在线率" : "Hệ thống giám sát Uptime 24/7"}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
