export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Ads Spy Tool ước tính ngân sách chi tiêu (Spend) và lượt tiếp cận (Reach) như thế nào?",
    answer:
      "Hệ thống của chúng tôi áp dụng thuật toán phân tích kết hợp giữa dữ liệu minh bạch theo Đạo luật Dịch vụ Kỹ thuật số EU (DSA), phạm vi hiển thị thực tế (Impression Intervals) và hệ số chi phí CPM trung bình theo từng ngành hàng & phân vùng quốc gia (Tier 1 Mỹ/Anh, Châu Âu, Việt Nam & SEA). Dữ liệu này giúp ước lượng ngân sách đối thủ đã chi tiêu với độ chuẩn xác cao, loại bỏ tình trạng phỏng đoán cảm tính.",
  },
  {
    question: "Tôi có thể xem và phân tích các video quảng cáo ẩn (Unlisted) trên YouTube không?",
    answer:
      "Chắc chắn có. Phần lớn các nhà quảng cáo YouTube đều đặt video quảng cáo dưới dạng Không công khai (Unlisted) để tránh hiển thị trên trang chủ kênh. Ads Spy Tool tự động trích xuất các luồng quảng cáo thực tế, cho phép bạn xem trực tiếp video, phân tích cấu trúc kịch bản Hook 3 giây đầu, Nghiên cứu trang đích (Landing Page) và tải về file MP4 để phục vụ nghiên cứu thị trường.",
  },
  {
    question: "Chỉ số Duplicates (Nhân nhóm quảng cáo) có ý nghĩa gì đối với việc tìm Winning Ads?",
    answer:
      "Trong quy trình tối ưu quảng cáo Facebook & TikTok, khi tìm ra một creative chuyển đổi có lời, các Media Buyer chuyên nghiệp sẽ nhân bản (duplicate) nhóm quảng cáo từ 10 - 50 bản để vít ngân sách nhanh chóng. Ads Spy Tool tự động phát hiện số lượng nhóm quảng cáo trùng lặp; khi một mẫu quảng cáo vừa có số Duplicates cao vừa có thời gian chạy dài (Duration > 30 ngày), đó chắc chắn là một Winning Ad đang mang lại doanh thu lớn.",
  },
  {
    question: "Công cụ có hỗ trợ tìm sản phẩm cho Dropshipping và E-commerce quốc tế không?",
    answer:
      "Có. Bạn có thể lọc chiến dịch theo nền tảng website như Shopify, WooCommerce, ShopBase, ClickFunnels... Điều này giúp các nhà bán hàng Dropshipping và Cross-border E-commerce nhanh chóng phát hiện sản phẩm đang 'hot trend', phân tích góc bán hàng (Angle), giá bán và chiến lược khuyến mãi của đối thủ tại Mỹ, Châu Âu hoặc Đông Nam Á.",
  },
  {
    question: "Dữ liệu quảng cáo trên hệ thống được cập nhật theo tần suất nào?",
    answer:
      "Hệ thống Big Data của chúng tôi vận hành 24/7 theo thời gian thực. Hàng ngày, hàng trăm nghìn mẫu quảng cáo mới trên YouTube và Facebook được tự động lập chỉ mục, đồng thời hệ thống liên tục kiểm tra và cập nhật trạng thái đang chạy (Active) hoặc đã dừng (Inactive) của các chiến dịch trên toàn cầu.",
  },
];

export const FAQ_ITEMS_ZH: FaqItem[] = [
  {
    question: "Ads Spy Tool 如何预估广告消耗 (Spend) 和触达量 (Reach)？",
    answer:
      "我们的系统采用大数据分析算法，结合欧盟《数字服务法》(DSA) 公开透明数据、真实展示区间 (Impression Intervals) 以及各行业与国家/地区（美/英 Tier 1、欧洲、越南及东南亚）的平均 CPM 系数，从而高精度估算竞品实际广告支出，彻底告别主观猜测。",
  },
  {
    question: "我可以查看并分析 YouTube 上的不公开 (Unlisted) 广告视频吗？",
    answer:
      "完全可以。绝大多数 YouTube 广告主都会将广告视频设为不公开 (Unlisted)，以避免显示在频道主页。Ads Spy Tool 会自动提取真实广告流，支持在线直接播放、拆解前 3 秒黄金 Hook 脚本、查看落地页 (Landing Page) 并下载 MP4 素材用于市场研究。",
  },
  {
    question: "Duplicates（广告复制数）指标对寻找 Winning Ads 有什么意义？",
    answer:
      "在 Facebook 和 TikTok 投放优化流程中，一旦跑出高转化盈利素材，资深投手会复制 (Duplicate) 10 到 50 个广告组来快速放量预算。Ads Spy Tool 会自动追踪重复广告组数量；当一条广告同时具备高复制数和较长投放天数 (Duration > 30 天) 时，它极有可能是正在稳定盈利的 Winning Ad。",
  },
  {
    question: "该工具支持全球 Dropshipping 和跨境独立站选品吗？",
    answer:
      "支持。您可以按 Shopify、WooCommerce、ShopBase、ClickFunnels 等建站平台筛选广告活动，帮助 Dropshipping 及跨境电商卖家快速发掘欧美、东南亚市场正在爆量的趋势单品，并深入分析竞品切入点、定价与促销策略。",
  },
  {
    question: "系统中的广告数据多久更新一次？",
    answer:
      "我们的 Big Data 采集与分析系统 7×24 小时实时运行。每天自动索引数十万条 YouTube 与 Facebook 新广告，并持续校验全球各广告活动的投放状态（投放中 Active / 已停投 Inactive）。",
  },
];

export function getFaqItems(isZh: boolean): FaqItem[] {
  return isZh ? FAQ_ITEMS_ZH : FAQ_ITEMS;
}
