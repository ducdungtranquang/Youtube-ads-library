"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HelpCircle } from "lucide-react";
import { FAQ_ITEMS, getFaqItems } from "@/components/home/faq-data";
import { useLanguage } from "@/contexts/language-context";

export { FAQ_ITEMS };

export function FaqSection() {
  const { isZh } = useLanguage();
  const items = getFaqItems(isZh);
  return (
    <section className="container py-20 scroll-fade-section transition-all duration-700" id="faq-section">
      <div className="max-w-4xl mx-auto space-y-12">
        <div className="text-center space-y-4">
          <span className="text-xs uppercase tracking-widest text-indigo-700 font-extrabold px-4 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 inline-flex items-center gap-1.5 shadow-2xs">
            <HelpCircle className="h-3.5 w-3.5" />
            {isZh ? "常见问题解答与核心知识" : "Giải Đáp Thắc Mắc & Kiến Thức Cốt Lõi"}
          </span>
          <h2 className="text-3xl md:text-5xl font-black text-slate-900 tracking-tight">
            {isZh ? "关于 Ads Spy Tool 的常见问题" : "Những Câu Hỏi Thường Gặp Về Ads Spy Tool"}
          </h2>
          <p className="text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            {isZh
              ? "深入了解数据研究机制、预算估算算法以及如何最大化利用工具让广告投放效果翻倍。"
              : "Hiểu rõ cơ chế Nghiên cứu dữ liệu, thuật toán ước tính ngân sách và cách khai thác tối đa công cụ để nhân đôi hiệu quả chiến dịch quảng cáo của bạn."}
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 md:p-8 shadow-sm">
          <Accordion type="single" collapsible className="w-full space-y-4">
            {items.map((item, idx) => (
              <AccordionItem
                key={idx}
                value={`faq-${idx}`}
                className="border border-slate-200/90 rounded-2xl px-6 bg-slate-50/70 data-[state=open]:border-indigo-300 data-[state=open]:bg-indigo-50/20 data-[state=open]:shadow-xs transition-all"
              >
                <AccordionTrigger className="text-left font-bold text-slate-900 text-base md:text-lg hover:text-indigo-600 hover:no-underline py-5 cursor-pointer">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="text-slate-600 text-sm md:text-base leading-relaxed pb-5 font-normal">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
}
