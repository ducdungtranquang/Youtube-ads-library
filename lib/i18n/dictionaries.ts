import type { AppLocale } from "./locale";

export interface AppDictionary {
  header: {
    promoTextPrefix: string;
    promoTextMiddle: string;
    promoCta: string;
    nav: {
      home: string;
      youtubeAds: string;
      facebookAds: string;
      winningProducts: string;
      dataScraper: string;
      tutorials: string;
      favorites: string;
      theoDoi: string;
      pricing: string;
    };
    logoMenu: {
      subtitle: string;
      dashboard: string;
      dashboardDesc: string;
      blog: string;
      blogDesc: string;
      affiliate: string;
      affiliateDesc: string;
      backHome: string;
    };
    userMenu: {
      defaultName: string;
      admin: string;
      personalization: string;
      changePassword: string;
      deleteAccount: string;
      logout: string;
      logoutSuccess: string;
      logoutError: string;
    };
    auth: {
      login: string;
      register: string;
    };
    languageLabel: string;
  };
  pricing: {
    heroBadge: string;
    heroTitle: string;
    heroSubtitle: string;
    flashSaleBadge: string;
    flashSaleTitle: string;
    flashSaleDeadline: string;
    cycleBadge: string;
    cycles: {
      monthly: string;
      quarterly: string;
      yearly: string;
      saveUpTo25: string;
      saveUpTo34: string;
      slashMonth: string;
      payMonthly: string;
      payQuarterly: string;
      payYearly: string;
    };
    free: {
      badge: string;
      title: string;
      desc: string;
      lifetime: string;
      highlight: string;
      ctaLoggedIn: string;
      ctaGuest: string;
      footerNote: string;
    };
    unlimited: {
      topBadge: string;
      badge: string;
      title: string;
      desc: string;
      yearlyUpgradeGift: string;
      highlight: string;
      cta: string;
      ctaYearly: string;
      connecting: string;
    };
    ultra: {
      topBadge: string;
      badge: string;
      title: string;
      desc: string;
      guaranteeTitle: string;
      guaranteeDesc: string;
      promoBoxTitle: string;
      promoBoxDesc: string;
      cta: string;
      consultBtn: string;
      footerSecurity: string;
      footerSupport: string;
    };
    table: {
      title: string;
      subtitle: string;
      colFeature: string;
      colFree: string;
      colUnlimited: string;
      colUltra: string;
    };
    whyChoose: {
      title: string;
      subtitle: string;
      realtimeTitle: string;
      realtimeDesc: string;
      securityTitle: string;
      securityDesc: string;
      supportTitle: string;
      supportDesc: string;
    };
    modal: {
      title: string;
      subtitle: string;
      namePlaceholder: string;
      phonePlaceholder: string;
      emailPlaceholder: string;
      subjectPlaceholder: string;
      messagePlaceholder: string;
      success: string;
      error: string;
      submit: string;
      submitting: string;
    };
  };
  adsSpy: {
    fbHeroBadge: string;
    fbHeroTitle: string;
    fbHeroSubtitle: string;
    ytHeroBadge: string;
    ytHeroTitle: string;
    ytHeroSubtitle: string;
    exploreWinning: string;
    upgradeUnlimited: string;
    tutorialsBtn: string;
    freshnessLabel: string;
    freshnessUpdated: string;
    freshnessNewToday: string;
    maintenanceTitle: string;
    maintenanceDesc: string;
    quotaUnlimited: string;
    quotaRemaining: string;
    quotaChecking: string;
    loginRequiredFbTitle: string;
    loginRequiredFbDesc: string;
    loginRequiredYtTitle: string;
    loginRequiredYtDesc: string;
    loginBtn: string;
    copyAdLink: string;
    copiedAdLink: string;
  };
  theoDoi: {
    heroBadge: string;
    heroTitle: string;
    heroSubtitle: string;
    searchFbBtn: string;
    upgradeUltraBtn: string;
    botTitle: string;
    botSubtitle: string;
    connectedLabel: string;
    disconnect: string;
    connectBtn: string;
    connectDisabledBtn: string;
    freeNotice: string;
    linkHint: string;
    loginTitle: string;
    loginDesc: string;
    addCardTitle: string;
    addCardDesc: string;
    tabKeyword: string;
    tabPage: string;
    keywordLabel: string;
    keywordHint: string;
    keywordPlaceholder: string;
    suggestedLabel: string;
    pageLabel: string;
    pagePlaceholder: string;
    pageHint: string;
    industryLabel: string;
    industryClear: string;
    industrySearchPlaceholder: string;
    industryAll: string;
    countryLabel: string;
    spendLabel: string;
    notableTitle: string;
    notableDesc: string;
    submitBtn: string;
    listTitle: string;
    listDesc: string;
    refresh: string;
    listSearchPlaceholder: string;
    emptyTitle: string;
    emptyDesc: string;
    viewAds: string;
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    loginTab: string;
    registerTab: string;
    emailLabel: string;
    passwordLabel: string;
    loginBtn: string;
    registerTitle: string;
    registerSubtitle: string;
    registerBtn: string;
    redirecting: string;
  };
  footer: {
    tagline: string;
    rights: string;
  };
}

export const dictionaries: Record<AppLocale, AppDictionary> = {
  vi: {
    header: {
      promoTextPrefix: "Ưu đãi hết 31/12 (2027 về giá cũ 119k): Unlimited từ",
      promoTextMiddle: "• Ultra 1-1 từ",
      promoCta: "Xem bảng giá →",
      nav: {
        home: "Trang chủ",
        youtubeAds: "Youtube Ads",
        facebookAds: "Facebook Ads",
        winningProducts: "Winning Products",
        dataScraper: "Quét dữ liệu",
        tutorials: "Hướng dẫn",
        favorites: "Yêu thích",
        theoDoi: "Theo dõi",
        pricing: "Bảng giá",
      },
      logoMenu: {
        subtitle: "Dashboard, Blog & Tiếp thị",
        dashboard: "Bảng điều khiển",
        dashboardDesc: "Thống kê tài khoản & lịch sử",
        blog: "Blog & Kiến thức",
        blogDesc: "Kinh nghiệm chạy Ads & cập nhật",
        affiliate: "Tiếp thị (Affiliate)",
        affiliateDesc: "Giới thiệu bạn bè & nhận hoa hồng",
        backHome: "Về Trang chủ",
      },
      userMenu: {
        defaultName: "Người dùng",
        admin: "Quản trị (Admin)",
        personalization: "Cá nhân hóa",
        changePassword: "Đổi mật khẩu",
        deleteAccount: "Xóa tài khoản",
        logout: "Đăng xuất",
        logoutSuccess: "Đăng xuất thành công",
        logoutError: "Đã xảy ra lỗi không mong muốn",
      },
      auth: {
        login: "Đăng nhập",
        register: "Đăng ký",
      },
      languageLabel: "Ngôn ngữ",
    },
    pricing: {
      heroBadge: "Chính sách bảng giá & Lượt tìm kiếm 2026",
      heroTitle: "Bảng Giá Dịch Vụ Ads Spy Tool",
      heroSubtitle:
        "Lựa chọn gói dịch vụ tối ưu để Nghiên cứu ngân sách, kịch bản video triệu view và sản phẩm win trên YouTube Ads & Facebook Ads.",
      flashSaleBadge: "Ưu đãi cuối năm • Chỉ đến hết 31/12",
      flashSaleTitle:
        "Giảm giá đến hết 31/12: Unlimited từ 79k–99k/th • Ultra 1-1 từ 289k–329k/th (2027 tăng về giá cũ 119k & 399k)",
      flashSaleDeadline: "⏰ Hết hạn: 23:59 • 31/12",
      cycleBadge: "Chọn chu kỳ thanh toán linh hoạt (Giá ưu đãi hết 31/12)",
      cycles: {
        monthly: "Hàng tháng",
        quarterly: "Theo Quý (3T)",
        yearly: "Theo Năm (12T)",
        saveUpTo25: "TIẾT KIỆM ĐẾN 25%",
        saveUpTo34: "TIẾT KIỆM ĐẾN 34% • BEST",
        slashMonth: "/ tháng",
        payMonthly: "Thanh toán hàng tháng:",
        payQuarterly: "Thanh toán 1 lần cho 3 tháng:",
        payYearly: "Thanh toán 1 lần cho 12 tháng:",
      },
      free: {
        badge: "Khởi đầu",
        title: "Gói Miễn Phí",
        desc: "Xem Full thông tin quảng cáo, giới hạn lượt tìm kiếm và không xem được Winning Products",
        lifetime: "Miễn phí trọn đời • Không cần thẻ tín dụng",
        highlight:
          "5 lượt tìm kiếm/ngày: Giới hạn 5 lượt tra cứu mỗi ngày cho toàn bộ YouTube Ads & Facebook Ads. Vẫn xem được Full chi tiết quảng cáo.",
        ctaLoggedIn: "Trải nghiệm ngay",
        ctaGuest: "Bắt đầu miễn phí",
        footerNote: "Không yêu cầu thẻ tín dụng • Miễn phí trọn đời",
      },
      unlimited: {
        topBadge: "Marketer & Media Buyer Tin Dùng",
        badge: "Gói Không Giới Hạn",
        title: "Unlimited Plan",
        desc: "Tìm kiếm không giới hạn, xem Winning Products & nhận 3–5 sản phẩm tiềm năng mỗi tuần",
        yearlyUpgradeGift:
          "Ưu đãi Gói Năm: Mua Unlimited Theo Năm (12T) được chuyển thẳng lên Gói Ultra (Hỗ trợ 1-1)!",
        highlight:
          "Tìm kiếm KHÔNG GIỚI HẠN: Thỏa sức phân tích đối thủ, mở khóa Winning Products và nhận 3–5 sản phẩm tiềm năng được chọn lọc mỗi tuần.",
        cta: "Nâng Cấp Gói Không Giới Hạn",
        ctaYearly: "Nâng Cấp Gói Năm (Lên Ultra 1-1)",
        connecting: "Đang kết nối cổng thanh toán...",
      },
      ultra: {
        topBadge: "Hỗ Trợ 1-1 Độc Quyền",
        badge: "Gói Ultra 1-1",
        title: "Ultra Plan (1-1)",
        desc: "Không cần vào app vẫn tìm ra hàng Win — chỉ cần để lại SĐT / Zalo để team hỗ trợ 1-1 & gửi list hàng Win tận tay",
        guaranteeTitle: "CAM KẾT CHẮC CHẮN TÌM ĐƯỢC HÀNG WIN",
        guaranteeDesc:
          "Bảo đảm đồng hành & hỗ trợ 1-1 đến khi bạn chắc chắn tìm ra hàng Win. Không cần vào app vẫn tìm được hàng Win — chỉ cần để lại SĐT / Zalo!",
        promoBoxTitle: "Giá ưu đãi đến hết 31/12 (2027 về giá cũ):",
        promoBoxDesc: "1 tháng: 329k/th • 3 tháng: 309k/th • 12 tháng: 289k/th. Kích hoạt tự động qua VietQR PayOS.",
        cta: "Nâng Cấp Gói Ultra 1-1",
        consultBtn: "Để lại SĐT / Zalo để được liên hệ tư vấn 1-1",
        footerSecurity: "Bảo mật VietQR PayOS",
        footerSupport: "Kích hoạt & kết nối hỗ trợ 1-1 ngay",
      },
      table: {
        title: "So Sánh Chi Tiết Quyền Lợi",
        subtitle: "So sánh chi tiết tính năng giữa 3 gói dịch vụ",
        colFeature: "Tính năng",
        colFree: "Gói Miễn phí (0₫)",
        colUnlimited: "Gói Không Giới Hạn (Từ 79k/th)",
        colUltra: "Gói Ultra 1-1 (Từ 289k/th)",
      },
      whyChoose: {
        title: "Tại sao chọn chúng tôi?",
        subtitle: "Những lợi ích khi sử dụng nền tảng của chúng tôi",
        realtimeTitle: "Cập nhật realtime",
        realtimeDesc: "Dữ liệu được cập nhật liên tục 24/7, không bỏ lỡ bất kỳ xu hướng nào",
        securityTitle: "Bảo mật dữ liệu",
        securityDesc: "Thông tin của bạn được bảo vệ với các tiêu chuẩn bảo mật cao nhất",
        supportTitle: "Hỗ trợ tận tâm",
        supportDesc: "Đội ngũ hỗ trợ sẵn sàng giúp đỡ bạn mọi lúc mọi nơi",
      },
      modal: {
        title: "Tư vấn & Hỗ trợ giải pháp Ads Spy",
        subtitle:
          "Điền thông tin để được đội ngũ kỹ thuật liên hệ tư vấn, giải đáp thắc mắc và hỗ trợ triển khai nhanh nhất.",
        namePlaceholder: "Họ và tên",
        phonePlaceholder: "Số điện thoại / Zalo",
        emailPlaceholder: "Email (không bắt buộc)",
        subjectPlaceholder: "Chủ đề",
        messagePlaceholder: "Ngách sản phẩm hoặc yêu cầu tìm hàng Win của bạn...",
        success: "Gửi thành công! Chúng tôi sẽ liên hệ lại sớm nhất.",
        error: "Đã có lỗi xảy ra, vui lòng thử lại sau.",
        submit: "Gửi đăng ký",
        submitting: "Đang gửi...",
      },
    },
    adsSpy: {
      fbHeroBadge: "Thư viện Facebook Ads • Cập nhật liên tục",
      fbHeroTitle: "Tìm kiếm & phân tích quảng cáo Facebook đang chạy hiệu quả",
      fbHeroSubtitle:
        "Lọc nhanh theo từ khóa, quốc gia, ngành hàng, mức chi tiêu ước tính và mở trực tiếp trên Facebook Ads Library.",
      ytHeroBadge: "Thư viện YouTube Ads • Phân tích chuyên sâu",
      ytHeroTitle: "Nghiên cứu chiến dịch YouTube Ads & kịch bản Hook 3 giây",
      ytHeroSubtitle:
        "Tra cứu video quảng cáo Unlisted, ước tính chi tiêu, lượt tiếp cận và tìm nhanh các thương hiệu đang scale mạnh.",
      exploreWinning: "Khám phá Winning Products",
      upgradeUnlimited: "Nâng cấp gói Unlimited",
      tutorialsBtn: "Hướng dẫn",
      freshnessLabel: "Dữ liệu Facebook Ads:",
      freshnessUpdated: "Cập nhật",
      freshnessNewToday: "ads mới hôm nay",
      maintenanceTitle: "Thông báo bảo trì hệ thống Facebook Ads",
      maintenanceDesc:
        "Tính năng tìm kiếm và cập nhật dữ liệu Facebook Ads hiện đang được bảo trì để nâng cấp. Một số dữ liệu hoặc kết quả tìm kiếm có thể tạm thời chưa ổn định. Xin lỗi vì sự bất tiện này!",
      quotaUnlimited: "Gói Không Giới Hạn: Tìm kiếm Unlimited ∞",
      quotaRemaining: "Còn lại",
      quotaChecking: "Đang kiểm tra lượt tìm kiếm...",
      loginRequiredFbTitle: "Đăng nhập để tìm kiếm Facebook Ads - ADS Spy Tool",
      loginRequiredFbDesc:
        "Bạn cần đăng nhập để sử dụng tính năng tìm kiếm và phân tích quảng cáo Facebook.",
      loginRequiredYtTitle: "Đăng nhập để tìm kiếm Youtube Ads - ADS Spy Tool",
      loginRequiredYtDesc:
        "Bạn cần đăng nhập để sử dụng tính năng tìm kiếm quảng cáo và phân tích đối thủ",
      loginBtn: "Đăng nhập",
      copyAdLink: "Sao chép link",
      copiedAdLink: "Đã chép link",
    },
    theoDoi: {
      heroBadge: "Ads Spy Alerts • Tự động quét & báo qua Telegram",
      heroTitle: "Theo dõi từ khóa, ngành hàng & Page đối thủ tự động",
      heroSubtitle:
        "Mỗi đêm sau khi dữ liệu cập nhật, hệ thống tự động quét quảng cáo mới khớp tiêu chí của bạn và gửi về Telegram. Gói Ultra 1-1 báo ngay từng ad mới; gói Không Giới Hạn gửi 1 bản tổng hợp mỗi ngày.",
      searchFbBtn: "Tìm Facebook Ads",
      upgradeUltraBtn: "Nâng cấp Ultra (Không giới hạn)",
      botTitle: "Kết nối Bot Telegram",
      botSubtitle: "@ads_spy_tool_bot • Nhận cảnh báo riêng tư",
      connectedLabel: "Đã nối:",
      disconnect: "Ngắt kết nối",
      connectBtn: "Kết nối Telegram ngay",
      connectDisabledBtn: "Nâng cấp gói để kết nối Telegram",
      freeNotice: "Tài khoản Miễn phí không thể tạo link kết nối Telegram. Hãy nâng cấp gói Không Giới Hạn hoặc Ultra để sử dụng.",
      linkHint: "Đã mở Telegram — hãy bấm Start trong chat với bot để hoàn tất (link có hiệu lực 15 phút).",
      loginTitle: "Đăng nhập để dùng Theo dõi Ads",
      loginDesc: "Tính năng báo quảng cáo mới qua Telegram cần tài khoản để liên kết đúng chat của bạn.",
      addCardTitle: "Thêm theo dõi mới",
      addCardDesc: "Chọn nhanh từ khóa, ngành nghề, quốc gia chỉ với 1 chạm.",
      tabKeyword: "Theo từ khóa",
      tabPage: "Theo Page đối thủ",
      keywordLabel: "Từ khóa theo dõi",
      keywordHint: "Nhấn Enter hoặc dấu , để thêm nhiều",
      keywordPlaceholder: "vd: giảm cân, serum, máy massage...",
      suggestedLabel: "Gợi ý nhanh (bấm để chọn):",
      pageLabel: "Tên Fanpage đối thủ",
      pagePlaceholder: "vd: Điện Máy Xanh",
      pageHint: "Báo khi Fanpage này ra quảng cáo mới (khớp tên, không phân biệt dấu).",
      industryLabel: "Ngành nghề",
      industryClear: "Bỏ chọn ngành",
      industrySearchPlaceholder: "Lọc nhanh ngành nghề...",
      industryAll: "Tất cả ngành",
      countryLabel: "Quốc gia",
      spendLabel: "Mức chi tiêu (Spend)",
      notableTitle: "Chỉ báo ad nổi bật (Đang scale)",
      notableDesc: "Chỉ báo khi ad đang nhân bản ≥ 2, điểm cao hoặc vào cờ winner — tắt để nhận mọi ad mới.",
      submitBtn: "Thêm theo dõi",
      listTitle: "Theo dõi của bạn",
      listDesc: "Bật/tắt nhanh để tạm dừng thông báo hoặc bấm mở trực tiếp trên Facebook Ads Spy.",
      refresh: "Làm mới",
      listSearchPlaceholder: "Tìm trong danh sách theo dõi...",
      emptyTitle: "Chưa có quy tắc theo dõi nào",
      emptyDesc: "Chọn từ khóa hoặc Page đối thủ ở cột bên trái để bắt đầu nhận cảnh báo quảng cáo mới qua Telegram.",
      viewAds: "Xem ads",
    },
    auth: {
      loginTitle: "Chào mừng trở lại",
      loginSubtitle: "Đăng nhập để tiếp tục sử dụng Ads Spy Tool.",
      loginTab: "Đăng nhập",
      registerTab: "Đăng ký",
      emailLabel: "Email",
      passwordLabel: "Mật khẩu",
      loginBtn: "Đăng nhập",
      registerTitle: "Tạo tài khoản mới",
      registerSubtitle: "Miễn phí trải nghiệm 5 lượt tìm kiếm mỗi ngày.",
      registerBtn: "Tạo tài khoản",
      redirecting: "Đang chuyển hướng...",
    },
    footer: {
      tagline: "Nền tảng Ads Intelligence chuyên sâu cho YouTube Ads & Facebook Ads.",
      rights: "© 2026 Ads Spy Tool. Bảo lưu mọi quyền.",
    },
  },
  zh: {
    header: {
      promoTextPrefix: "优惠截止 31/12（2027 恢复原价 119k）：无限版低至",
      promoTextMiddle: "• Ultra 1对1 低至",
      promoCta: "查看价格 →",
      nav: {
        home: "首页",
        youtubeAds: "YouTube 广告",
        facebookAds: "Facebook 广告",
        winningProducts: "爆品库",
        dataScraper: "数据采集",
        tutorials: "使用教程",
        favorites: "我的收藏",
        theoDoi: "广告监控",
        pricing: "价格方案",
      },
      logoMenu: {
        subtitle: "控制台、博客与推广联盟",
        dashboard: "个人控制台",
        dashboardDesc: "账户统计与搜索记录",
        blog: "博客与干货",
        blogDesc: "广告投放经验与更新",
        affiliate: "推广联盟 (Affiliate)",
        affiliateDesc: "邀请好友赚取佣金",
        backHome: "返回首页",
      },
      userMenu: {
        defaultName: "用户",
        admin: "管理后台 (Admin)",
        personalization: "个性化设置",
        changePassword: "修改密码",
        deleteAccount: "删除账户",
        logout: "退出登录",
        logoutSuccess: "已成功退出登录",
        logoutError: "发生意外错误，请重试",
      },
      auth: {
        login: "登录",
        register: "注册",
      },
      languageLabel: "语言",
    },
    pricing: {
      heroBadge: "2026 价格方案与搜索额度政策",
      heroTitle: "Ads Spy Tool 服务价格表",
      heroSubtitle:
        "选择最适合您的方案，深度分析广告预算、百万播放视频脚本及 YouTube Ads 与 Facebook Ads 爆款产品。",
      flashSaleBadge: "年末特惠 • 仅限 31/12 前有效",
      flashSaleTitle:
        "限时特价截止 31/12：无限版 79k–99k/月 • Ultra 1对1 289k–329k/月（2027 年起恢复原价 119k 与 399k）",
      flashSaleDeadline: "⏰ 截止时间：31/12 23:59",
      cycleBadge: "选择灵活的付款周期（特惠截止 31/12）",
      cycles: {
        monthly: "按月付",
        quarterly: "按季付 (3个月)",
        yearly: "按年付 (12个月)",
        saveUpTo25: "最高省 25%",
        saveUpTo34: "最高省 34% • 推荐",
        slashMonth: "/ 月",
        payMonthly: "每月支付：",
        payQuarterly: "一次性支付 3 个月：",
        payYearly: "一次性支付 12 个月：",
      },
      free: {
        badge: "新手入门",
        title: "免费版",
        desc: "可查看完整广告详情，每日搜索次数有限，暂不开放爆品库 (Winning Products)",
        lifetime: "终身免费 • 无需绑定信用卡",
        highlight:
          "每日 5 次搜索：每天可在 YouTube Ads 与 Facebook Ads 共搜索 5 次，支持查看完整广告详情。",
        ctaLoggedIn: "立即体验",
        ctaGuest: "免费开始",
        footerNote: "无需信用卡 • 终身免费",
      },
      unlimited: {
        topBadge: "营销人员与投手首选",
        badge: "无限版套餐",
        title: "Unlimited 无限版",
        desc: "无限次搜索、解锁爆品库 (Winning Products) & 每周精选 3–5 款潜力产品",
        yearlyUpgradeGift:
          "年付专属礼遇：购买无限版年付 (12个月) 将自动免费升级至 Ultra 1对1 套餐！",
        highlight:
          "无限次搜索：尽情分析竞品广告、解锁全套爆品库，并每周获得精选 3–5 款高潜力产品推荐。",
        cta: "升级无限版套餐",
        ctaYearly: "升级年付套餐（直通 Ultra 1对1）",
        connecting: "正在连接支付通道...",
      },
      ultra: {
        topBadge: "1对1 专属顾问",
        badge: "Ultra 1对1 套餐",
        title: "Ultra 尊享版 (1对1)",
        desc: "无需打开软件也能找到爆品 — 只需留下电话 / Zalo，团队 1对1 协助并将爆品清单直接发给您",
        guaranteeTitle: "保证帮您找到爆款产品",
        guaranteeDesc:
          "全程 1对1 陪跑与指导，直到您成功找到爆品为止。无需亲自在工具中翻找，只需留下您的联系方式！",
        promoBoxTitle: "31/12 截止特惠价（2027 恢复原价）：",
        promoBoxDesc: "1个月: 329k/月 • 3个月: 309k/月 • 12个月: 289k/月。扫码支付后自动开通。",
        cta: "升级 Ultra 1对1 套餐",
        consultBtn: "留下电话 / Zalo 获取 1对1 专属顾问联系",
        footerSecurity: "VietQR PayOS 安全支付",
        footerSupport: "支付后立即开通并对接 1对1 服务",
      },
      table: {
        title: "详细权益对比",
        subtitle: "3 个服务套餐功能详细对比",
        colFeature: "功能特权",
        colFree: "免费版 (0₫)",
        colUnlimited: "无限版 (低至 79k/月)",
        colUltra: "Ultra 1对1 (低至 289k/月)",
      },
      whyChoose: {
        title: "为什么选择我们？",
        subtitle: "使用我们平台的核心优势",
        realtimeTitle: "实时更新",
        realtimeDesc: "数据 24/7 持续更新，不错过任何爆品趋势",
        securityTitle: "数据安全",
        securityDesc: "您的账户与调研数据均受最高安全标准保护",
        supportTitle: "贴心支持",
        supportDesc: "专业技术与选品团队随时为您提供帮助",
      },
      modal: {
        title: "Ads Spy 方案咨询与 1对1 支持",
        subtitle: "填写您的联系信息，我们的选品与技术团队将尽快与您联系。",
        namePlaceholder: "您的姓名",
        phonePlaceholder: "手机号 / Zalo / 微信",
        emailPlaceholder: "邮箱（选填）",
        subjectPlaceholder: "咨询主题",
        messagePlaceholder: "请填写您的目标品类或爆品需求...",
        success: "提交成功！我们将尽快联系您。",
        error: "提交失败，请稍后重试。",
        submit: "提交预约",
        submitting: "正在提交...",
      },
    },
    adsSpy: {
      fbHeroBadge: "Facebook 广告库 • 持续更新",
      fbHeroTitle: "搜索并分析正在高效投放的 Facebook 广告",
      fbHeroSubtitle:
        "按关键词、国家、行业、预估花费快速筛选，并可直接跳转至官方 Facebook Ad Library。",
      ytHeroBadge: "YouTube 广告库 • 深度数据分析",
      ytHeroTitle: "深度研究 YouTube 广告投放与前 3 秒黄金脚本",
      ytHeroSubtitle:
        "检索 Unlisted 隐藏广告视频、预估花费与触达量，快速锁定正在放量的品牌。",
      exploreWinning: "探索爆品库",
      upgradeUnlimited: "升级无限版",
      tutorialsBtn: "使用教程",
      freshnessLabel: "Facebook 广告数据：",
      freshnessUpdated: "更新于",
      freshnessNewToday: "条今日新增广告",
      maintenanceTitle: "Facebook 广告系统维护通知",
      maintenanceDesc:
        "Facebook 广告搜索与数据更新功能正在升级维护中，部分数据或搜索结果可能暂时不够稳定，敬请谅解！",
      quotaUnlimited: "无限版套餐：无限次搜索 ∞",
      quotaRemaining: "剩余",
      quotaChecking: "正在检查搜索额度...",
      loginRequiredFbTitle: "登录以搜索 Facebook 广告 - Ads Spy Tool",
      loginRequiredFbDesc: "您需要登录后才能使用 Facebook 广告搜索与分析功能。",
      loginRequiredYtTitle: "登录以搜索 YouTube 广告 - Ads Spy Tool",
      loginRequiredYtDesc: "您需要登录后才能使用 YouTube 广告搜索与竞品分析功能。",
      loginBtn: "立即登录",
      copyAdLink: "复制链接",
      copiedAdLink: "已复制链接",
    },
    theoDoi: {
      heroBadge: "Ads Spy Alerts • Telegram 自动监控提醒",
      heroTitle: "自动监控关键词、行业与竞品主页新广告",
      heroSubtitle:
        "每晚数据更新后，系统自动扫描符合条件的新广告并推送到您的 Telegram。Ultra 1对1 套餐实时秒推；无限版每日汇总推送一次。",
      searchFbBtn: "搜索 Facebook 广告",
      upgradeUltraBtn: "升级 Ultra（不限数量）",
      botTitle: "绑定 Telegram 机器人",
      botSubtitle: "@ads_spy_tool_bot • 私密接收广告提醒",
      connectedLabel: "已绑定：",
      disconnect: "解除绑定",
      connectBtn: "立即绑定 Telegram",
      connectDisabledBtn: "升级套餐后即可绑定 Telegram",
      freeNotice: "免费版账户无法生成 Telegram 绑定链接，请升级至无限版或 Ultra 套餐。",
      linkHint: "已打开 Telegram — 请在机器人对话中点击 Start 完成绑定（链接 15 分钟内有效）。",
      loginTitle: "登录以使用广告监控",
      loginDesc: "Telegram 新广告推送功能需要登录账户以绑定您的专属聊天窗口。",
      addCardTitle: "添加新监控",
      addCardDesc: "一键快速选择关键词、行业与国家地区。",
      tabKeyword: "按关键词",
      tabPage: "按竞品主页",
      keywordLabel: "监控关键词",
      keywordHint: "按 Enter 或逗号 , 可批量添加",
      keywordPlaceholder: "例如：减肥, 精华液, 按摩仪...",
      suggestedLabel: "热门词推荐（点击添加）：",
      pageLabel: "竞品主页名称",
      pagePlaceholder: "例如：Brand Official",
      pageHint: "当该主页发布新广告时自动提醒您。",
      industryLabel: "所属行业",
      industryClear: "清除选择",
      industrySearchPlaceholder: "快速筛选行业...",
      industryAll: "全部行业",
      countryLabel: "国家 / 地区",
      spendLabel: "预估花费 (Spend)",
      notableTitle: "仅推送热门放量广告",
      notableDesc: "仅在广告复制组数 ≥ 2、高评分或进入爆款标记时提醒 — 关闭则接收全部新广告。",
      submitBtn: "添加监控",
      listTitle: "我的监控列表",
      listDesc: "可随时一键暂停提醒，或直接跳转 Facebook Ads Spy 查看匹配广告。",
      refresh: "刷新",
      listSearchPlaceholder: "搜索监控列表...",
      emptyTitle: "暂无监控规则",
      emptyDesc: "在左侧添加关键词或竞品主页，即可通过 Telegram 接收新广告提醒。",
      viewAds: "查看广告",
    },
    auth: {
      loginTitle: "欢迎回来",
      loginSubtitle: "登录以继续使用 Ads Spy Tool。",
      loginTab: "登录",
      registerTab: "注册",
      emailLabel: "电子邮箱",
      passwordLabel: "密码",
      loginBtn: "登录",
      registerTitle: "创建新账户",
      registerSubtitle: "免费账户每日可体验 5 次搜索。",
      registerBtn: "创建账户",
      redirecting: "正在跳转...",
    },
    footer: {
      tagline: "专为 YouTube Ads 与 Facebook Ads 打造的专业广告情报平台。",
      rights: "© 2026 Ads Spy Tool. 保留所有权利。",
    },
  },
};

