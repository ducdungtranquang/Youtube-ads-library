export interface VideoTutorial {
  id: string;
  youtubeId: string;
  step: number;
  badge: string;
  badgeColor: string;
  title: string;
  subtitle: string;
  category: string;
  duration: string;
  author: string;
  description: string;
  keyTakeaways: string[];
  actionLabel: string;
  actionHref: string;
}

export const TUTORIAL_VIDEOS: VideoTutorial[] = [
  {
    id: "tai-video-fb-ads",
    youtubeId: "pMbKwUx_YOc",
    step: 1,
    badge: "Bài 1 • Kỹ Thuật",
    badgeColor: "bg-indigo-500/10 text-indigo-700 border-indigo-300/60 dark:text-indigo-300",
    title: "Hướng dẫn tải video từ Meta Ads Library",
    subtitle: "Lấy video gốc chất lượng cao từ thư viện quảng cáo Meta về máy tính",
    category: "Kỹ năng Creative",
    duration: "Thao tác nhanh",
    author: "QUICKBLACK DIGITAL",
    description:
      "Cách trích xuất và tải trực tiếp video quảng cáo MP4 sắc nét từ Facebook Ads Library về máy tính mà không cần cài phần mềm thứ ba độc hại, phục vụ nghiên cứu và biên tập creative mới.",
    keyTakeaways: [
      "Cách bóc tách đường dẫn video stream gốc từ mã nguồn thư viện quảng cáo Meta.",
      "Lưu video ở độ phân giải cao nhất để soi rõ từng khung hình và hiệu ứng hình ảnh.",
      "Mẹo tổ chức kho creative đối thủ theo ngành hàng và mùa vụ kinh doanh.",
      "Lưu ý bản quyền và cách remake kịch bản (Hook, Body, CTA) thành sản phẩm độc quyền."
    ],
    actionLabel: "Mở Facebook Ads Search",
    actionHref: "/facebook-ads-search"
  },
  {
    id: "danh-gia-hang-win",
    youtubeId: "_1fQ5PaLzEs",
    step: 2,
    badge: "Bài 2 • Cốt Lõi",
    badgeColor: "bg-amber-500/10 text-amber-700 border-amber-300/60 dark:text-amber-300",
    title: "Cách đánh giá hàng win Facebook Ads Spy Cơ Bản",
    subtitle: "Xác thực độ hot, số ngày chạy và dấu hiệu nhân bản ad set thực chiến",
    category: "Quy trình tìm hàng Win",
    duration: "Video thực chiến",
    author: "QUICKBLACK DIGITAL",
    description:
      "Hướng dẫn chi tiết quy trình đọc chỉ số trên Ads Spy Tool kết hợp với Facebook Ad Library để kiểm chứng sản phẩm có thực sự đang mang lại lợi nhuận hay chỉ là quảng cáo đang test thử.",
    keyTakeaways: [
      "Nhận diện ad set nhân bản (Duplicates > 10): Tín hiệu rõ ràng nhà quảng cáo đang vít ngân sách lớn.",
      "Thời gian chạy liên tục (Duration > 14–30 ngày): Chứng minh sản phẩm có ROI dương và chuyển đổi ổn định.",
      "Phân tích kịch bản Hook 3s đầu và góc tiếp cận (Angle) của video quảng cáo.",
      "Kiểm tra store, độ hoàn thiện trang đích (Landing Page) và chính sách giá bán của đối thủ."
    ],
    actionLabel: "Thực hành trên Facebook Ads Search",
    actionHref: "/facebook-ads-search"
  },
  {
    id: "cross-platform-arbitrage",
    youtubeId: "8kBBtSf4L5c",
    step: 3,
    badge: "Bài 3 • Scale Doanh Thu",
    badgeColor: "bg-emerald-500/10 text-emerald-700 border-emerald-300/60 dark:text-emerald-300",
    title: "Đem Hàng Win Facebook lên nền tảng khác chạy",
    subtitle: "Nhân đôi, nhân ba doanh số bằng cách mở rộng sang TikTok Ads & YouTube Ads",
    category: "Chiến lược Scale",
    duration: "Chiến lược nâng cao",
    author: "QUICKBLACK DIGITAL",
    description:
      "Chiến lược kinh điển của các Media Buyer hàng đầu: Phát hiện sản phẩm win trên Facebook Ads và đón đầu thị trường bằng cách triển khai ngay trên TikTok Ads, YouTube Ads hoặc Google Shopping.",
    keyTakeaways: [
      "Chiến lược Arbitrage: Tận dụng sự chênh lệch CPM và tệp khách hàng tiềm năng giữa các kênh.",
      "Chuyển thể kịch bản Facebook Ads sang dạng video ngắn chân thực của TikTok & YouTube Shorts.",
      "Tối ưu lại trang đích (Landing Page) mượt mà cho trải nghiệm mobile traffic.",
      "Bảo vệ biên độ lợi nhuận khi mở rộng quy mô ngân sách đa nền tảng."
    ],
    actionLabel: "Nghiên cứu thêm YouTube Ads",
    actionHref: "/mkt"
  },
  {
    id: "chi-so-chi-tiet-fb-spy",
    youtubeId: "Y6qtYkuHqDs",
    step: 4,
    badge: "Bài 4 • Phân Tích",
    badgeColor: "bg-sky-500/10 text-sky-700 border-sky-300/60 dark:text-sky-300",
    title: "Các Chỉ Số Chi Tiết Cơ Bản Trong Facebook Ads Spy",
    subtitle: "Nắm vững ý nghĩa Spend ước tính, Clones, Scaling level và Audience distribution",
    category: "Đọc chỉ số",
    duration: "Kiến thức trọng tâm",
    author: "QUICKBLACK DIGITAL",
    description:
      "Giải mã chi tiết các thông số kỹ thuật then chốt trên hệ thống Ads Spy: Số lượng nhân bản (Clones), Ngân sách ước tính (Estimated Spend), Cấp độ vít hàng (Scaling Level), Tuổi thọ quảng cáo (Duration Days) và Phân phối quốc gia.",
    keyTakeaways: [
      "Ý nghĩa chỉ số Clones/Duplicates: Nhận biết ngưỡng vít ngân sách thực tế của nhà quảng cáo.",
      "Ước tính ngân sách chi tiêu (Estimated Spend) và cách dự đoán doanh số đối thủ.",
      "Cấp độ Scaling (Normal, Scaling, Scaling Hard): Lọc ra các chiến dịch đang đổ tiền ồ ạt.",
      "Kết hợp bộ lọc quốc gia, ngành hàng và thời gian để bắt trọn xu hướng mới."
    ],
    actionLabel: "Lọc theo chỉ số ngay",
    actionHref: "/facebook-ads-search"
  },
  {
    id: "luu-ten-page-spy",
    youtubeId: "wn2SmgK5WYY",
    step: 5,
    badge: "Bài 5 • Theo Dõi Đối Thủ",
    badgeColor: "bg-purple-500/10 text-purple-700 border-purple-300/60 dark:text-purple-300",
    title: "Hướng Dẫn - Lưu tên page để spy",
    subtitle: "Xây dựng danh sách Fanpage đối thủ đầu ngành để cập nhật mẫu ad mới mỗi ngày",
    category: "Chiến thuật Spy",
    duration: "Mẹo thực chiến",
    author: "QUICKBLACK DIGITAL",
    description:
      "Phương pháp gom nhóm, lưu trữ và theo dõi liên tục các Fanpage bán chạy hàng đầu theo từng ngách sản phẩm. Tự động nắm bắt khi đối thủ tung video mới, test angle mới hoặc đổi trang đích.",
    keyTakeaways: [
      "Cách tìm ra các Fanpage gốc chuyên test hàng win và vít camp lớn.",
      "Kỹ thuật lọc theo Page Name trên hệ thống Spy để gom toàn bộ ads cùng một Fanpage.",
      "Theo dõi chu kỳ ra mắt sản phẩm mới và tần suất đổi content của đối thủ.",
      "Lưu lại danh sách Fanpage mục tiêu vào Favorites để tra cứu định kỳ hàng tuần."
    ],
    actionLabel: "Spy theo Fanpage",
    actionHref: "/facebook-ads-search"
  },
  {
    id: "spy-hang-nuoc-ngoai-viet-nam",
    youtubeId: "BdrtTiHNeJk",
    step: 6,
    badge: "Bài 6 • Tư Duy Đỉnh Cao",
    badgeColor: "bg-rose-500/10 text-rose-700 border-rose-300/60 dark:text-rose-300",
    title: "Tư duy SPY Hàng Nước Ngoài Đem Về VN chạy và ngược lại !",
    subtitle: "Khai thác độ trễ xu hướng thị trường (Market Lag Arbitrage) giữa Global và Việt Nam",
    category: "Tư duy Chiến lược",
    duration: "Bài học độc quyền",
    author: "QUICKBLACK DIGITAL",
    description:
      "Tư duy khai thác độ trễ xu hướng (Market Lag): Tìm các sản phẩm đang bùng nổ tại thị trường nước ngoài (US, UK, EU, Đông Nam Á) để đem về Việt Nam triển khai sớm trước khi bão hòa, hoặc xuất khẩu các mô hình win tại VN ra toàn cầu.",
    keyTakeaways: [
      "Khái niệm Market Lag: Xu hướng sản phẩm thường bùng nổ ở US/EU trước khi lan sang các thị trường khác từ 1 - 3 tháng.",
      "Cách spy bộ lọc US/Global để phát hiện sản phẩm đang win mạnh ở thị trường quốc tế.",
      "Địa phương hóa (Localize) content, hình ảnh và cách đóng gói giá trị phù hợp với người tiêu dùng Việt.",
      "Quy trình đảo chiều: Đem sản phẩm win tại Việt Nam scale sang thị trường Đông Nam Á hoặc Global."
    ],
    actionLabel: "Khám phá Winning Products Quốc Tế",
    actionHref: "/winning-products"
  },
  {
    id: "tu-duy-spy-hang-win-hieu-qua",
    youtubeId: "Eamyy6u2dNs",
    step: 7,
    badge: "Bài 7 • Thẩm Định Chuyên Sâu",
    badgeColor: "bg-teal-500/10 text-teal-700 border-teal-300/60 dark:text-teal-300",
    title: "Tư Duy SPY Hàng WIN Hiệu Quả, cách đánh giá chính xác",
    subtitle: "Phương pháp định lượng sản phẩm win, tránh bẫy camp ảo và ra quyết định nhập hàng chuẩn xác",
    category: "Tư duy Tìm Hàng Win",
    duration: "Bài học chuyên sâu",
    author: "QUICKBLACK DIGITAL",
    description:
      "Hướng dẫn tư duy cốt lõi để spy và thẩm định hàng win chính xác: Cách phân biệt sản phẩm thực sự ra đơn với các chiến dịch chạy thử nghiệm, phương pháp tính toán điểm bão hòa thị trường và bộ tiêu chí đánh giá tiềm năng sản phẩm trước khi quyết định test ngân sách lớn.",
    keyTakeaways: [
      "Quy tắc 3 điểm chạm: Kết hợp số lượng clone, thời gian chạy và mức độ tương tác thực tế.",
      "Cách nhận biết và loại trừ các camp ảo, ad set vít giả hoặc hàng bão hòa sắp thoái trào.",
      "Đánh giá biên độ giá bán, dung lượng thị trường và khả năng mở rộng (Scalability) của sản phẩm.",
      "Xây dựng checklist 5 bước thẩm định trước khi nhập hàng hoặc setup chiến dịch mới."
    ],
    actionLabel: "Thực hành săn Hàng Win ngay",
    actionHref: "/winning-products"
  },
  {
    id: "tim-hieu-winning-product",
    youtubeId: "iZC1NjcjbFU",
    step: 8,
    badge: "Bài 8 • Winning Product",
    badgeColor: "bg-amber-500/15 text-amber-700 border-amber-400/60 dark:text-amber-300",
    title: "Hướng dẫn tìm hiểu & khai thác mục Winning Product",
    subtitle: "Cách sử dụng kho Sản Phẩm Chiến Thắng để chọn hàng win nhanh và hiệu quả nhất",
    category: "Winning Products",
    duration: "Hướng dẫn chi tiết",
    author: "QUICKBLACK DIGITAL",
    description:
      "Video hướng dẫn chi tiết cách đọc dữ liệu, lọc thị trường, kiểm tra số ads chạy, thời gian chạy và khai thác hiệu quả kho Winning Products trên Ads Spy Tool để tìm ra sản phẩm tiềm năng nhanh chóng.",
    keyTakeaways: [
      "Cách lọc nhanh sản phẩm chiến thắng theo thị trường (Việt Nam, Thái Lan, Lào, Campuchia, Quốc tế).",
      "Ý nghĩa các chỉ số cốt lõi: số lượng ads đang chạy, thời gian chạy và dạng chạy (Landing Page / Messenger).",
      "Cách kiểm tra trực tiếp Facebook Ad Library và trang đích của đối thủ từ mỗi thẻ sản phẩm.",
      "Quy trình lưu sản phẩm yêu thích và phân tích trước khi lên chiến dịch test ngân sách."
    ],
    actionLabel: "Khám phá Winning Products ngay",
    actionHref: "/winning-products"
  },
  {
    id: "tao-landing-page",
    youtubeId: "9hASHsoVVVM",
    step: 9,
    badge: "Bài 9 • Landing Page",
    badgeColor: "bg-indigo-500/15 text-indigo-700 border-indigo-400/60 dark:text-indigo-300",
    title: "Tạo Landing page bán hàng từ Ads Spy Tool",
    subtitle: "Hướng dẫn tạo nhanh trang đích bán hàng từ sản phẩm Winning và import sang LadiPage",
    category: "Landing Page",
    duration: "Hướng dẫn chi tiết",
    author: "QUICKBLACK DIGITAL",
    description:
      "Video hướng dẫn sử dụng tính năng Tạo Landing trên từng sản phẩm Winning: chọn mẫu, chỉnh nội dung/giá/ảnh sản phẩm, tải file HTML và import vào LadiPage để chạy quảng cáo chuyển đổi nhanh chóng.",
    keyTakeaways: [
      "Mở trình tạo Landing Page trực tiếp từ bất kỳ thẻ sản phẩm nào trong kho Winning Products.",
      "Chọn 1 trong 3 mẫu tối ưu chuyển đổi (COD cổ điển, Cao cấp serif, Flash Sale) và tùy chỉnh màu nhấn.",
      "Chỉnh sửa nhanh tiêu đề, giá bán, combo, ảnh sản phẩm và bật/tắt từng khối hiển thị.",
      "Tải xuống file HTML thuần và import trực tiếp vào LadiPage qua công cụ HTML to LadiPage."
    ],
    actionLabel: "Tạo Landing từ Winning Products",
    actionHref: "/winning-products"
  },
  {
    id: "tu-dong-hoa-telegram",
    youtubeId: "b76K7JAj1pk",
    step: 10,
    badge: "Bài 10 • Tự Động Hóa",
    badgeColor: "bg-sky-500/15 text-sky-700 border-sky-400/60 dark:text-sky-300",
    title: "Hướng dẫn nhận thông báo hàng WIN qua Telegram – Tự động hóa quy trình",
    subtitle: "Kết nối Telegram Bot, thiết lập bộ quét 1 nút bấm và theo dõi từ khóa/Fanpage tự động mỗi ngày",
    category: "Tự động hóa",
    duration: "Hướng dẫn chi tiết",
    author: "QUICKBLACK DIGITAL",
    description:
      "Video hướng dẫn chi tiết cách tự động hóa quy trình săn hàng WIN: liên kết tài khoản với Telegram Bot, tạo Bộ quét Ads (1 nút bấm) và thiết lập danh sách theo dõi từ khóa / Fanpage để hệ thống tự động quét và gửi thông báo mẫu quảng cáo mới về Telegram.",
    keyTakeaways: [
      "Cách kết nối nhanh tài khoản Ads Spy Tool với Telegram Bot chỉ trong vài giây.",
      "Thiết lập Bộ quét Ads (1 nút bấm) để lọc nhanh kho dữ liệu theo bộ tiêu chí riêng.",
      "Tạo danh sách Theo dõi từ khóa & Fanpage để hệ thống tự động quét mỗi đêm.",
      "Nhận thông báo hàng WIN mới trực tiếp trên Telegram, tiết kiệm thời gian check thủ công."
    ],
    actionLabel: "Mở Tự Động Hóa ngay",
    actionHref: "/theo-doi"
  },
  {
    id: "quet-ads-1-nut",
    youtubeId: "2gc0L_wHApo",
    step: 11,
    badge: "Bài 11 • Bộ Quét 1 Nút",
    badgeColor: "bg-violet-500/15 text-violet-700 border-violet-400/60 dark:text-violet-300",
    title: "Hướng Dẫn Quét Ads Tự Động Hoá Bằng 1 Nút - Tự Set Up Bộ Lọc Tự Động",
    subtitle: "Tự tạo bộ lọc tự động theo ngành hàng, ngân sách, quốc gia và quét hàng WIN chỉ với 1 nút bấm",
    category: "Tự động hóa",
    duration: "Hướng dẫn chi tiết",
    author: "QUICKBLACK DIGITAL",
    description:
      "Video hướng dẫn chi tiết cách thiết lập Bộ Quét Ads Tự Động Hóa (1 nút bấm): tùy chỉnh bộ lọc từ khóa, quốc gia, mức chi tiêu, tín hiệu scale và lưu thành bộ quét riêng để chạy lại nhanh chóng hoặc nhận kết quả qua Telegram.",
    keyTakeaways: [
      "Cách tạo mới và đặt tên Bộ Quét Ads theo từng ngách sản phẩm hoặc thị trường.",
      "Tùy chỉnh bộ lọc chuyên sâu: từ khóa, quốc gia, mức chi tiêu ước tính, độ tuổi ads và tín hiệu Scale.",
      "Bấm 1 nút để quét ngay trên kho dữ liệu và xem lại lịch sử các lần quét.",
      "Kết hợp gửi báo cáo kết quả tự động về Telegram để không bỏ lỡ mẫu ads mới."
    ],
    actionLabel: "Mở Bộ Quét Ads 1 Nút",
    actionHref: "/theo-doi"
  }
];

export const TUTORIAL_VIDEOS_ZH: VideoTutorial[] = [
  {
    id: "tai-video-fb-ads",
    youtubeId: "pMbKwUx_YOc",
    step: 1,
    badge: "第 1 课 • 实操技巧",
    badgeColor: "bg-indigo-500/10 text-indigo-700 border-indigo-300/60 dark:text-indigo-300",
    title: "Meta 广告资料库视频无水印下载教程",
    subtitle: "从 Meta 官方广告资料库直接提取高清原版视频素材至本地电脑",
    category: "素材提取技巧",
    duration: "快速上手",
    author: "QUICKBLACK DIGITAL",
    description:
      "无需安装任何高风险第三方插件，直接从 Facebook Ads Library 提取高清 MP4 广告原视频，方便进行竞品研究与高转化素材二次剪辑。",
    keyTakeaways: [
      "从 Meta 广告资料库源码中精准提取原始视频流地址。",
      "保存最高清晰度视频，逐帧拆解前 3 秒吸睛画面与剪辑节奏。",
      "按类目与投放季节分类整理竞品素材库的高效方法。",
      "版权合规注意事项与 Hook、Body、CTA 脚本重构技巧。"
    ],
    actionLabel: "打开 Facebook 广告搜索",
    actionHref: "/facebook-ads-search"
  },
  {
    id: "danh-gia-hang-win",
    youtubeId: "_1fQ5PaLzEs",
    step: 2,
    badge: "第 2 课 • 核心选品",
    badgeColor: "bg-amber-500/10 text-amber-700 border-amber-300/60 dark:text-amber-300",
    title: "Facebook Ads Spy 基础爆品评估方法",
    subtitle: "通过广告热卖度、持续投放天数与广告组复制数判断真实盈利能力",
    category: "爆品筛选流程",
    duration: "实战演示",
    author: "QUICKBLACK DIGITAL",
    description:
      "系统讲解如何结合 Ads Spy Tool 指标与 Facebook 广告资料库，精准辨别产品究竟是在稳定盈利扩量，还是仅处于测试阶段。",
    keyTakeaways: [
      "识别大量复制的广告组 (Duplicates > 10)：竞品正在重金扩量的强信号。",
      "连续投放天数 (Duration > 14–30 天)：验证产品具备正向 ROI 与稳定转化。",
      "拆解爆款视频前 3 秒黄金钩子 (Hook) 与核心切入角度 (Angle)。",
      "核查竞品独立站页面完整度、落地页体验与定价策略。"
    ],
    actionLabel: "前往 Facebook 广告搜索实操",
    actionHref: "/facebook-ads-search"
  },
  {
    id: "cross-platform-arbitrage",
    youtubeId: "8kBBtSf4L5c",
    step: 3,
    badge: "第 3 课 • 跨平台扩量",
    badgeColor: "bg-emerald-500/10 text-emerald-700 border-emerald-300/60 dark:text-emerald-300",
    title: "将 Facebook 爆品跨平台放大到 TikTok 与 YouTube",
    subtitle: "通过多渠道流量套利，实现销售额翻倍甚至三倍增长",
    category: "扩量增长策略",
    duration: "进阶策略",
    author: "QUICKBLACK DIGITAL",
    description:
      "顶级投手常用的跨平台套利策略：在 Facebook 发现已被验证的爆款产品后，抢先布局 TikTok Ads、YouTube Ads 或 Google Shopping 抢占红利。",
    keyTakeaways: [
      "跨渠道套利逻辑：利用不同广告平台之间的 CPM 差价与受众蓝海。",
      "将 Facebook 广告脚本改编为适配 TikTok 与 YouTube Shorts 的原生短视频。",
      "针对移动端流量优化落地页加载速度与下单转化路径。",
      "在多平台同步放量时有效守住利润率。"
    ],
    actionLabel: "探索 YouTube 广告库",
    actionHref: "/mkt"
  },
  {
    id: "chi-so-chi-tiet-fb-spy",
    youtubeId: "Y6qtYkuHqDs",
    step: 4,
    badge: "第 4 课 • 数据指标",
    badgeColor: "bg-sky-500/10 text-sky-700 border-sky-300/60 dark:text-sky-300",
    title: "Facebook Ads Spy 核心数据指标全解析",
    subtitle: "彻底掌握预估消耗、复制数 (Clones)、扩量等级与受众国家分布",
    category: "指标解读",
    duration: "重点必修",
    author: "QUICKBLACK DIGITAL",
    description:
      "逐项拆解 Ads Spy 系统的核心数据维度：复制数量 (Clones)、预估消耗金额 (Estimated Spend)、扩量等级 (Scaling Level)、广告寿命与国家分布。",
    keyTakeaways: [
      "Clones/Duplicates 指标含义：判断广告主真实预算投放门槛。",
      "预估消耗金额 (Estimated Spend) 与竞品单量营收推算逻辑。",
      "扩量等级 (Normal / Scaling / Scaling Hard)：一键锁定正在猛砸预算的广告。",
      "组合国家、行业类目与投放时间筛选器，第一时间捕捉市场新趋势。"
    ],
    actionLabel: "立即按指标筛选",
    actionHref: "/facebook-ads-search"
  },
  {
    id: "luu-ten-page-spy",
    youtubeId: "wn2SmgK5WYY",
    step: 5,
    badge: "第 5 课 • 竞品监控",
    badgeColor: "bg-purple-500/10 text-purple-700 border-purple-300/60 dark:text-purple-300",
    title: "如何收藏并长期追踪头部竞品 Fanpage",
    subtitle: "建立细分赛道头部卖家主页清单，每日同步最新测品动态",
    category: "Spy 战术",
    duration: "实战技巧",
    author: "QUICKBLACK DIGITAL",
    description:
      "教你整理、归档并持续监控各垂直类目的头部高转化 Fanpage，在竞争对手上新视频、测试新切入点或更换落地页时第一时间掌握动态。",
    keyTakeaways: [
      "挖掘专门测爆品与大预算跑量的源头核心 Fanpage。",
      "使用 Page Name 筛选器汇总同一主页旗下的全部在投广告。",
      "追踪竞品上新周期与广告素材迭代频率。",
      "将重点目标主页加入收藏夹 (Favorites) 进行每周定期复盘。"
    ],
    actionLabel: "按 Fanpage 追踪监控",
    actionHref: "/facebook-ads-search"
  },
  {
    id: "spy-hang-nuoc-ngoai-viet-nam",
    youtubeId: "BdrtTiHNeJk",
    step: 6,
    badge: "第 6 课 • 降维打击",
    badgeColor: "bg-rose-500/10 text-rose-700 border-rose-300/60 dark:text-rose-300",
    title: "海外爆品引入本土市场 & 反向出海思维",
    subtitle: "利用全球市场与东南亚之间的趋势时间差 (Market Lag Arbitrage) 抢先收割",
    category: "战略思维",
    duration: "独家课程",
    author: "QUICKBLACK DIGITAL",
    description:
      "深入讲解趋势时间差 (Market Lag) 战略：在欧美或国际市场挖掘正在爆发的新品，赶在本地市场饱和前抢先落地；或将本土验证成功的爆款反向输出至东南亚与全球。",
    keyTakeaways: [
      "Market Lag 核心概念：欧美爆款往往提前 1–3 个月领先东南亚及周边市场。",
      "利用国家筛选器发掘国际市场正在猛烈起量的潜力爆品。",
      "结合本地消费习惯对广告文案、配音与定价包装进行深度本地化。",
      "反向出海路径：将本土跑通的爆款模型复制到东南亚或全球站点。"
    ],
    actionLabel: "发现国际爆款产品",
    actionHref: "/winning-products"
  },
  {
    id: "tu-duy-spy-hang-win-hieu-qua",
    youtubeId: "Eamyy6u2dNs",
    step: 7,
    badge: "第 7 课 • 深度评估",
    badgeColor: "bg-teal-500/10 text-teal-700 border-teal-300/60 dark:text-teal-300",
    title: "高效选品与爆款精准评估深度思维",
    subtitle: "量化评估爆品潜力，避开虚假测试陷阱，科学决策备货与测款",
    category: "选品思维",
    duration: "深度进阶",
    author: "QUICKBLACK DIGITAL",
    description:
      "构建系统的选品评估框架：准确区分真实出单爆款与短期测试广告，评估市场饱和度与生命周期，并在大规模投放或备货前完成科学测算。",
    keyTakeaways: [
      "三维度交叉验证法则：复制数、持续投放天数与真实互动表现联动分析。",
      "识别并剔除虚假刷量广告、无效测试组以及即将衰退的饱和老品。",
      "评估客单价空间、市场容量以及产品的长期复购与扩量天花板。",
      "建立上新测款前必查的 5 步评估清单。"
    ],
    actionLabel: "立即前往选品实战",
    actionHref: "/winning-products"
  },
  {
    id: "tim-hieu-winning-product",
    youtubeId: "iZC1NjcjbFU",
    step: 8,
    badge: "第 8 课 • 爆款产品库",
    badgeColor: "bg-amber-500/15 text-amber-700 border-amber-400/60 dark:text-amber-300",
    title: "Winning Product 爆款产品库高效使用指南",
    subtitle: "用最短时间从精选爆款库中锁定高转化潜力商品",
    category: "Winning Products",
    duration: "详细操作",
    author: "QUICKBLACK DIGITAL",
    description:
      "手把手演示如何筛选目标国家市场、查看在投广告数、持续天数与转化形式（Landing Page / Messenger），快速从 Winning Products 精选库中挑出值得测试的爆品。",
    keyTakeaways: [
      "按目标市场快速筛选爆款（越南、泰国、老挝、柬埔寨及国际市场）。",
      "看懂核心指标：在投广告数、持续天数与转化漏斗类型。",
      "从每张产品卡片一键跳转查看 Facebook 官方广告库与竞品落地页。",
      "收藏潜力爆款并完成投放测款前的数据复盘。"
    ],
    actionLabel: "立即探索 Winning Products",
    actionHref: "/winning-products"
  },
  {
    id: "tao-landing-page",
    youtubeId: "9hASHsoVVVM",
    step: 9,
    badge: "第 9 课 • 落地页制作",
    badgeColor: "bg-indigo-500/15 text-indigo-700 border-indigo-400/60 dark:text-indigo-300",
    title: "使用 Ads Spy Tool 快速制作高转化销售落地页",
    subtitle: "从 Winning Products 一键生成销售落地页 HTML 并导入 LadiPage",
    category: "Landing Page",
    duration: "详细操作",
    author: "QUICKBLACK DIGITAL",
    description:
      "演示如何在 Winning Products 中直接使用「创建落地页」功能：选择模板、编辑商品文案/价格/图片、导出 HTML 文件并导入 LadiPage，大幅缩短落地页搭建与测款周期。",
    keyTakeaways: [
      "在 Winning Products 任意商品卡片上直接打开落地页可视化编辑器。",
      "支持 3 套高转化 420px 模板（经典 COD、高端衬线、闪购促销）与自定义主题色。",
      "灵活修改标题、售价、套餐选项、商品图片，并可按需开关各个展示模块。",
      "一键下载纯 HTML 文件，通过 LadiPage HTML 导入工具快速发布投放。"
    ],
    actionLabel: "前往 Winning Products 体验",
    actionHref: "/winning-products"
  },
  {
    id: "tu-dong-hoa-telegram",
    youtubeId: "b76K7JAj1pk",
    step: 10,
    badge: "第 10 课 • 自动化监控",
    badgeColor: "bg-sky-500/15 text-sky-700 border-sky-400/60 dark:text-sky-300",
    title: "通过 Telegram 自动接收爆品通知 – 全流程自动化指南",
    subtitle: "绑定 Telegram 机器人，配置一键扫描器并每日自动追踪关键词与竞品主页",
    category: "自动化监控",
    duration: "详细操作",
    author: "QUICKBLACK DIGITAL",
    description:
      "手把手演示如何实现选品流程自动化：将 Ads Spy Tool 账户绑定 Telegram 机器人，创建「一键广告扫描器」并设置关键词与 Fanpage 监控列表，让系统每日自动扫描并将最新爆品广告推送至 Telegram。",
    keyTakeaways: [
      "几秒钟内完成 Ads Spy Tool 账户与 Telegram 机器人的快速绑定。",
      "配置一键广告扫描器，按自定义筛选条件秒级检索数据库。",
      "添加需要监控的关键词与竞品 Fanpage，系统每晚自动巡检。",
      "在 Telegram 第一时间接收最新爆品广告提醒，告别繁琐手动筛选。"
    ],
    actionLabel: "立即打开自动化中心",
    actionHref: "/theo-doi"
  },
  {
    id: "quet-ads-1-nut",
    youtubeId: "2gc0L_wHApo",
    step: 11,
    badge: "第 11 课 • 一键扫描器",
    badgeColor: "bg-violet-500/15 text-violet-700 border-violet-400/60 dark:text-violet-300",
    title: "一键自动化广告扫描器 – 自定义筛选条件全攻略",
    subtitle: "按行业、预算与国家地区配置专属筛选规则，一键秒级扫描高潜力爆品广告",
    category: "自动化监控",
    duration: "详细操作",
    author: "QUICKBLACK DIGITAL",
    description:
      "手把手演示如何搭建「一键自动化广告扫描器」：自定义关键词、国家/地区、预估消耗等级与放量信号等筛选条件，保存为专属扫描方案，实现一键极速复扫或自动推送至 Telegram。",
    keyTakeaways: [
      "按细分产品类目或目标市场创建并命名专属广告扫描器。",
      "精细配置筛选条件：关键词、国家、预估预算、投放天数及扩量信号。",
      "一键触发全库扫描，随时回看历史扫描记录与命中的高转化素材。",
      "配合 Telegram 自动推送功能，第一时间获取符合条件的新上线广告。"
    ],
    actionLabel: "立即打开一键扫描器",
    actionHref: "/theo-doi"
  }
];

export function getTutorialVideos(isZh: boolean): VideoTutorial[] {
  return isZh ? TUTORIAL_VIDEOS_ZH : TUTORIAL_VIDEOS;
}
