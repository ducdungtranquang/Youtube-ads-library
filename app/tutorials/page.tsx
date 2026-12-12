import { Metadata } from "next";
import { TutorialsClient } from "@/components/tutorials/tutorials-client";

export const metadata: Metadata = {
  title: "Video Hướng Dẫn Tìm Hàng WIN & Tải Creative | Ads Spy Tool",
  description:
    "Xem video hướng dẫn chi tiết cách đánh giá sản phẩm chiến thắng (Winning Product), tải video Facebook Ads Library và triển khai mở rộng sang TikTok & YouTube Ads.",
};

export default function TutorialsPage() {
  return <TutorialsClient />;
}
