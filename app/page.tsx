import Script from "next/script";
import { Header } from "@/components/header";
import { HeroSlider } from "@/components/home/hero-slider";
import { HomepageIntroLoader } from "@/components/home/homepage-intro-loader";
import { HomeContent } from "@/components/home/home-content";
import { FAQ_ITEMS } from "@/components/home/faq-data";
import { ScrollObserver } from "@/components/home/scroll-observer";
import { SiteFooter } from "@/components/site-footer";

export default function HomePage() {
  // Schema.org nâng cao cho SEO & GEO: WebPage + AboutPage + FAQPage
  const pageSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": "https://ads-spy-tool.tech/#webpage",
        "url": "https://ads-spy-tool.tech",
        "name": "Ads Spy Tool - Nghiên cứu Ngân Sách, Lượt Reach & Spy Quảng Cáo YouTube, Facebook",
        "description": "Công cụ phân tích quảng cáo chuyên sâu: ước tính Ngân sách (Spend), Lượt tiếp cận (Reach), thời gian chạy và số nhóm nhân bản (Duplicates) cho YouTube Ads & Facebook Ads.",
        "inLanguage": "vi-VN",
        "publisher": {
          "@type": "Organization",
          "name": "CÔNG TY TNHH CÔNG NGHỆ SỐ QUICKBLACK",
          "url": "https://ads-spy-tool.tech"
        }
      },
      {
        "@type": "AboutPage",
        "@id": "https://ads-spy-tool.tech/#about",
        "url": "https://ads-spy-tool.tech/#about-us-section",
        "name": "Về Ads Spy Tool & Đội ngũ QUICKBLACK DIGITAL",
        "description": "Sứ mệnh minh bạch hóa dữ liệu quảng cáo số, hỗ trợ Marketer Việt Nam và Quốc tế Nghiên cứu dữ liệu đối thủ chính xác và tiết kiệm ngân sách thử nghiệm."
      },
      {
        "@type": "FAQPage",
        "@id": "https://ads-spy-tool.tech/#faq",
        "mainEntity": FAQ_ITEMS.map((item) => ({
          "@type": "Question",
          "name": item.question,
          "acceptedAnswer": {
            "@type": "Answer",
            "text": item.answer
          }
        }))
      }
    ]
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-indigo-500 selection:text-white relative">
      <HomepageIntroLoader />
      <Header />
      <HeroSlider />

      <main>
        {/* Khai báo Schema cho SEO & GEO (AI Search Engine Optimization) */}
        <Script
          id="homepage-schema"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema) }}
        />

        <HomeContent />
      </main>

      <SiteFooter />

      {/* Observer chạy ở Client */}
      <ScrollObserver />
    </div>
  );
}
