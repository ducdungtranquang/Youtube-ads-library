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
  boQuet: {
    tabs: {
      boQuet: string;
      desktop: string;
      desktopComingSoon: string;
    };
    hero: {
      badge: string;
      title: string;
      subtitle: string;
      note: string;
    };
    auth: {
      title: string;
      desc: string;
      loginBtn: string;
    };
    quota: {
      planLabel: string;
      planFree: string;
      planUnlimited: string;
      planUltra: string;
      setsUsed: string;
      runsToday: string;
      upgradeCta: string;
      analyzedAt: string;
      lastSeenMax: string;
      unknownTime: string;
      resetDate: string;
      setsLimitReached: string;
      runsLimitReached: string;
      dataAsOf: string;
      staleTitle: string;
      staleDesc: string;
    };
    actions: {
      createSet: string;
      runNow: string;
      running: string;
      viewHistory: string;
      edit: string;
      delete: string;
      retry: string;
      refresh: string;
      cancel: string;
      save: string;
      saving: string;
      loadMore: string;
      viewInTool: string;
      adLibrary: string;
      openLanding: string;
      showMore: string;
      showLess: string;
    };
    list: {
      title: string;
      subtitle: string;
      emptyTitle: string;
      emptyDesc: string;
      neverRun: string;
      lastRun: string;
      pausedBadge: string;
      telegramOn: string;
      telegramOff: string;
      telegramWarnDisconnected: string;
      deleteTitle: string;
      deleteDesc: string;
      deleteConfirm: string;
      anyMode: string;
      allMode: string;
      allCountries: string;
      allIndustries: string;
      otherCountry: string;
      excludePrefix: string;
      dupPrefix: string;
      daysRange: string;
    };
    form: {
      createTitle: string;
      editTitle: string;
      subtitle: string;
      nameLabel: string;
      namePlaceholder: string;
      keywordsLabel: string;
      keywordsHint: string;
      keywordsPlaceholder: string;
      excludeLabel: string;
      excludePlaceholder: string;
      modeLabel: string;
      modeAny: string;
      modeAll: string;
      modeHelper: string;
      countriesLabel: string;
      clearSelection: string;
      industriesLabel: string;
      minDupLabel: string;
      minDupUnit: string;
      minDupHelper: string;
      statusHelper: string;
      daysLabel: string;
      daysFrom: string;
      daysTo: string;
      applySuggested: string;
      statusLabel: string;
      statusActive: string;
      statusPaused: string;
      statusAll: string;
      destLabel: string;
      destMessenger: string;
      destLanding: string;
      destAll: string;
      destUnknown: string;
      destNote: string;
      advancedToggle: string;
      advancedCandidateWarn: string;
      groupDupTime: string;
      groupPerformance: string;
      groupCreativeSignals: string;
      groupMarketSource: string;
      groupSort: string;
      maxDupLabel: string;
      lastSeenDaysLabel: string;
      ageDaysLabel: string;
      fromPlaceholder: string;
      toPlaceholder: string;
      spendRangeLabel: string;
      reachRangeLabel: string;
      spendTiersLabel: string;
      scoreRangeLabel: string;
      trendingRangeLabel: string;
      scalingRangeLabel: string;
      toolEstimateNote: string;
      mediaTypeLabel: string;
      mediaAll: string;
      mediaImage: string;
      mediaVideo: string;
      realThumbnailOnlyLabel: string;
      productOnlyLabel: string;
      signalsLabel: string;
      signalNewAds: string;
      signalWeeklyWinner: string;
      signalReadyToScale: string;
      signalsModeAny: string;
      signalsModeAll: string;
      explicitCountryOnlyLabel: string;
      excludeIndustriesLabel: string;
      pageNamesLabel: string;
      excludePageNamesLabel: string;
      domainsLabel: string;
      excludeDomainsLabel: string;
      chipExactHint: string;
      chipDomainHint: string;
      pageAdsCountLabel: string;
      domainAdsCountLabel: string;
      sortByLabel: string;
      sortOrderLabel: string;
      sortDesc: string;
      sortAsc: string;
      sortDuplicates: string;
      sortSpend: string;
      sortReach: string;
      sortScore: string;
      sortTrending: string;
      sortScaling: string;
      sortLastSeen: string;
      sortStartDate: string;
      sortDurationDays: string;
      minSpendLabel: string;
      minReachLabel: string;
      minScalingLabel: string;
      physicalOnlyLabel: string;
      autoScanLabel: string;
      autoScanDesc: string;
      telegramLabel: string;
      telegramDesc: string;
      telegramNeedConnect: string;
      freeLockedTitle: string;
      freeLockedDesc: string;
      criteriaChangedWarn: string;
      overLimitWarn: string;
    };
    results: {
      title: string;
      triggerManual: string;
      triggerScheduled: string;
      statusRunning: string;
      statusSucceeded: string;
      statusFailed: string;
      summaryResults: string;
      summaryNew: string;
      summaryRenotified: string;
      summaryCandidates: string;
      snapshotToggle: string;
      truncatedBanner: string;
      filterAll: string;
      filterNew: string;
      filterRenotified: string;
      filterSeen: string;
      filterBaseline: string;
      emptyTitle: string;
      emptyDesc: string;
      runErrorTitle: string;
      pollTimeout: string;
      dupUnit: string;
      noCountryLabel: string;
      destUnknown: string;
      landingAlive: string;
      landingDead: string;
      landingUnknown: string;
      landingNotChecked: string;
      fieldText: string;
      fieldHeadline: string;
      fieldDescription: string;
      spendEst: string;
      reachEst: string;
      scalingEst: string;
      startDate: string;
      lastSeen: string;
      durationDays: string;
      matchedLabel: string;
      noMedia: string;
      mediaImageBadge: string;
      mediaVideoBadge: string;
      detailsExpand: string;
      detailsCollapse: string;
      detailScore: string;
      detailTrending: string;
      detailScaling: string;
      detailTier: string;
      detailDomain: string;
      detailPageAdsCount: string;
      detailDomainAdsCount: string;
      detailSignals: string;
      detailCountrySource: string;
      detailCountryExplicit: string;
      detailCountryInferred: string;
      detailAgeDays: string;
      candidateCapNote: string;
      partialBadge: string;
      staleBadge: string;
      zeroNewTitle: string;
      zeroNewDesc: string;
      diagTitle: string;
      diagEsTotal: string;
      diagCandidates: string;
      diagTruncated: string;
      diagNotTruncated: string;
      diagReason: string;
      loosenBtn: string;
      loosenDupHint: string;
      loosenDaysHint: string;
      loosenStatusHint: string;
      loosenGenericHint: string;
      checkAgain: string;
      runningPendingDesc: string;
      failedRetryHint: string;
      errorRetryHint: string;
    };
    history: {
      title: string;
      empty: string;
      close: string;
    };
    telegram: {
      title: string;
      desc: string;
      connectedBadge: string;
      disconnectedBadge: string;
      connectedAt: string;
      connectBtn: string;
      checkAgainBtn: string;
      disconnectBtn: string;
      disconnectTitle: string;
      disconnectDesc: string;
      linkCreated: string;
      freeLock: string;
      digestNote: string;
    };
    errors: {
      loadFailed: string;
      notFound: string;
    };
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
      promoTextPrefix: "Ưu đãi tháng này (hết tháng về giá cũ 159k): Unlimited chỉ từ",
      promoTextMiddle: "• Tiết kiệm đến 38%",
      promoCta: "Xem bảng giá →",
      nav: {
        home: "Trang chủ",
        youtubeAds: "Youtube Ads",
        facebookAds: "Facebook Ads",
        winningProducts: "Winning Products",
        dataScraper: "Quét dữ liệu",
        tutorials: "Hướng dẫn",
        favorites: "Yêu thích",
        theoDoi: "Tự động hóa",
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
      flashSaleBadge: "Ưu đãi trong tháng • Giảm từ 159k xuống 119k",
      flashSaleTitle:
        "Giảm giá gói Unlimited còn 99k–119k/tháng (Hết tháng tăng lại giá cũ 159k/tháng)",
      flashSaleDeadline: "⏰ Hết tháng về giá 159k",
      cycleBadge: "Chọn chu kỳ thanh toán linh hoạt (Giá ưu đãi trong tháng)",
      cycles: {
        monthly: "Hàng tháng",
        quarterly: "Theo Quý (3T)",
        yearly: "Theo Năm (12T)",
        saveUpTo25: "TIẾT KIỆM 31%",
        saveUpTo34: "TIẾT KIỆM 38% • BEST",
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
          "Tiết kiệm tối đa 38% (chỉ 99k/tháng) khi đăng ký trọn gói Theo Năm (12 Tháng)!",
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
        colUnlimited: "Gói Không Giới Hạn (Từ 99k/th)",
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
      upgradeUltraBtn: "Nâng cấp Unlimited",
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
    boQuet: {
      tabs: {
        boQuet: "Bộ quét trên kho dữ liệu",
        desktop: "Desktop App tự quét",
        desktopComingSoon: "Sắp ra mắt",
      },
      hero: {
        badge: "Chạy ngay trên Web • Không cần cài app",
        title: "Bộ Quét Ads 1 Nút Bấm Trên Kho Dữ Liệu Sẵn Có",
        subtitle:
          "Cài tiêu chí sản phẩm một lần, bấm “Quét ngay” để lọc quảng cáo trên kho dữ liệu hệ thống, lưu lịch sử từng lần quét và bật báo Telegram sau cập nhật dữ liệu đêm (gói trả phí).",
        note: "Khác với Desktop App tự quét riêng trên máy khách (sắp ra mắt): bộ quét này chạy trực tiếp trên kho dữ liệu chung, không cần cài app, proxy hay IP riêng.",
      },
      auth: {
        title: "Đăng nhập để dùng Bộ quét Ads",
        desc: "Đăng nhập để tạo bộ tiêu chí, chạy Quét ngay trên kho dữ liệu hệ thống và quản lý lịch sử kết quả.",
        loginBtn: "Đăng nhập ngay",
      },
      quota: {
        planLabel: "Gói hiện tại",
        planFree: "Miễn phí",
        planUnlimited: "Không giới hạn",
        planUltra: "Ultra 1-1",
        setsUsed: "Bộ quét",
        runsToday: "Quét ngay hôm nay",
        upgradeCta: "Nâng cấp gói",
        analyzedAt: "Cập nhật phân tích",
        lastSeenMax: "Ad mới nhất trong kho thấy lúc",
        unknownTime: "chưa rõ",
        resetDate: "Ngày quota",
        setsLimitReached: "Đã đạt giới hạn số bộ quét của gói hiện tại.",
        runsLimitReached: "Đã hết lượt Quét ngay hôm nay.",
        dataAsOf: "Dữ liệu tính đến",
        staleTitle: "Dữ liệu đã cũ hơn 48 giờ",
        staleDesc:
          "Kho chưa cập nhật mới: kết quả dưới đây phản ánh lần thấy gần nhất trong kho, chưa chắc ad còn đang chạy thật ở hiện tại. Trạng thái “Còn thấy trong 7 ngày” cũng tính theo mốc dữ liệu này.",
      },
      actions: {
        createSet: "Tạo bộ quét",
        runNow: "Quét ngay",
        running: "Đang quét…",
        viewHistory: "Kết quả & lịch sử",
        edit: "Sửa",
        delete: "Xóa",
        retry: "Thử lại",
        refresh: "Làm mới",
        cancel: "Hủy",
        save: "Lưu bộ quét",
        saving: "Đang lưu…",
        loadMore: "Tải thêm",
        viewInTool: "Xem trong tool",
        adLibrary: "Ad Library",
        openLanding: "Mở Landing",
        showMore: "Xem thêm",
        showLess: "Thu gọn",
      },
      list: {
        title: "Danh sách bộ quét",
        subtitle: "Mỗi bộ lưu tiêu chí riêng, lịch sử các lần chạy và tùy chọn báo Telegram.",
        emptyTitle: "Chưa có bộ quét nào",
        emptyDesc: "Tạo bộ quét đầu tiên với cụm từ khóa và tiêu chí lọc của bạn.",
        neverRun: "Chưa quét lần nào",
        lastRun: "Lần chạy gần nhất",
        pausedBadge: "Tạm dừng tự động",
        telegramOn: "Telegram: Bật",
        telegramOff: "Telegram: Tắt",
        telegramWarnDisconnected: "Bộ này đang bật báo Telegram nhưng tài khoản chưa kết nối Telegram.",
        deleteTitle: "Xóa bộ quét?",
        deleteDesc: "Xóa bộ quét sẽ xóa toàn bộ lịch sử các lần chạy của bộ này và không thể khôi phục.",
        deleteConfirm: "Xóa vĩnh viễn",
        anyMode: "Khớp ít nhất 1 cụm",
        allMode: "Khớp mọi cụm",
        allCountries: "Mọi quốc gia",
        allIndustries: "Mọi ngành",
        otherCountry: "Khác / chưa có nhãn nước",
        excludePrefix: "Loại trừ",
        dupPrefix: "Duplicate ≥",
        daysRange: "Ngày chạy",
      },
      form: {
        createTitle: "Tạo bộ quét mới",
        editTitle: "Chỉnh sửa bộ quét",
        subtitle: "Thiết lập tiêu chí lọc trên kho dữ liệu sẵn có.",
        nameLabel: "Tên bộ quét",
        namePlaceholder: "VD: Đồ gia dụng VN đang scale",
        keywordsLabel: "Từ khóa sản phẩm",
        keywordsHint: "Enter hoặc dấu phẩy để thêm cụm từ",
        keywordsPlaceholder: "VD: áo mưa, máy hút bụi mini",
        excludeLabel: "Từ khóa loại trừ",
        excludePlaceholder: "VD: tuyển dụng, khóa học",
        modeLabel: "Cách khớp từ khóa",
        modeAny: "Khớp ít nhất một cụm (any)",
        modeAll: "Khớp mọi cụm (all)",
        modeHelper:
          "Ưu tiên khớp đúng cụm liền nhau; khi cần nới, hệ thống mở rộng sang cụm gần — các từ trong cụm cách nhau tối đa 2 từ — vẫn trong cùng một trường (Nội dung / Tiêu đề / Mô tả, không tính tên Page), không phân biệt dấu.",
        countriesLabel: "Quốc gia / Thị trường (bỏ trống = tất cả)",
        clearSelection: "Xóa chọn",
        industriesLabel: "Ngành hàng (bỏ trống = tất cả)",
        minDupLabel: "Duplicate tối thiểu (cùng Page + cùng creative)",
        minDupUnit: "bản",
        minDupHelper:
          "Duplicate = số bản cùng một Page đăng cùng một creative trong kho. Để ≥ 1 để lấy đủ kết quả (recall cao, gồm cả ad mới nhân bản ít); tăng lên ≥ 3 khi chỉ muốn lọc ad đã nhân bản mạnh. Bộ mới mặc định ≥ 1, bộ cũ giữ nguyên ngưỡng của bạn.",
        statusHelper:
          "“Còn thấy trong 7 ngày” tính từ lần cuối kho thấy ad, không phải cam kết ad đang chạy thật — nhất là khi dữ liệu đã cũ hơn 48 giờ.",
        daysLabel: "Cửa sổ ngày chạy (để trống = không giới hạn)",
        daysFrom: "Từ (ngày)",
        daysTo: "Đến (ngày)",
        applySuggested: "Áp gợi ý",
        statusLabel: "Trạng thái dữ liệu",
        statusActive: "Còn thấy trong 7 ngày",
        statusPaused: "Quá 7 ngày chưa thấy lại",
        statusAll: "Tất cả",
        destLabel: "Dạng chạy",
        destMessenger: "Tin nhắn (Messenger/WhatsApp)",
        destLanding: "Landing",
        destAll: "Tất cả",
        destUnknown: "Chưa rõ",
        destNote: "Lọc cứng sẽ loại bỏ quảng cáo chưa rõ dạng chạy.",
        advancedToggle: "Bộ lọc nâng cao",
        advancedCandidateWarn:
          "Media, destination và số ad page/domain được lọc trên tối đa 1.000 ứng viên.",
        groupDupTime: "Nhân bản & thời gian",
        groupPerformance: "Hiệu quả ước tính",
        groupCreativeSignals: "Creative & tín hiệu",
        groupMarketSource: "Thị trường & nguồn",
        groupSort: "Sắp xếp kết quả",
        maxDupLabel: "Duplicates tối đa",
        lastSeenDaysLabel: "Lần cuối kho thấy cách đây (0–45 ngày)",
        ageDaysLabel: "Tuổi ad (ngày)",
        fromPlaceholder: "Từ",
        toPlaceholder: "Đến",
        spendRangeLabel: "Spend USD (ước tính của tool)",
        reachRangeLabel: "Reach (ước tính của tool)",
        spendTiersLabel: "Phân hạng chi tiêu (ước tính của tool)",
        scoreRangeLabel: "Score (ước tính của tool)",
        trendingRangeLabel: "Trending (ước tính của tool)",
        scalingRangeLabel: "Scaling (ước tính của tool)",
        toolEstimateNote: "Các chỉ số hiệu quả là ước tính của tool, không phải số Meta.",
        mediaTypeLabel: "Loại creative",
        mediaAll: "Tất cả",
        mediaImage: "Ảnh",
        mediaVideo: "Video",
        realThumbnailOnlyLabel: "Chỉ thumbnail thật",
        productOnlyLabel: "Chỉ sản phẩm",
        signalsLabel: "Tín hiệu",
        signalNewAds: "Ads mới",
        signalWeeklyWinner: "Weekly Winner",
        signalReadyToScale: "Ready to Scale",
        signalsModeAny: "Bất kỳ tín hiệu nào",
        signalsModeAll: "Tất cả tín hiệu",
        explicitCountryOnlyLabel: "Chỉ nhãn nước thật (loại nước suy luận)",
        excludeIndustriesLabel: "Ngành loại trừ",
        pageNamesLabel: "Chọn Page (tên chính xác, tối đa 20)",
        excludePageNamesLabel: "Loại trừ Page (tên chính xác, tối đa 20)",
        domainsLabel: "Chọn domain (domain/subdomain, tối đa 20)",
        excludeDomainsLabel: "Loại trừ domain (domain/subdomain, tối đa 20)",
        chipExactHint: "Nhập tên chính xác rồi nhấn Enter",
        chipDomainHint: "Ví dụ: shop.vn hoặc a.shop.vn rồi nhấn Enter",
        pageAdsCountLabel: "Số ad cùng tên page trong kho",
        domainAdsCountLabel: "Số ad cùng domain trong kho",
        sortByLabel: "Sắp xếp theo",
        sortOrderLabel: "Thứ tự",
        sortDesc: "Giảm dần",
        sortAsc: "Tăng dần",
        sortDuplicates: "Duplicates",
        sortSpend: "Spend ước tính",
        sortReach: "Reach ước tính",
        sortScore: "Score",
        sortTrending: "Trending",
        sortScaling: "Scaling",
        sortLastSeen: "Lần cuối kho thấy",
        sortStartDate: "Ngày bắt đầu",
        sortDurationDays: "Ngày chạy",
        minSpendLabel: "Spend ước tính tối thiểu (USD)",
        minReachLabel: "Reach ước tính tối thiểu",
        minScalingLabel: "Scaling ước tính tối thiểu",
        physicalOnlyLabel:
          "Ưu tiên sản phẩm vật lý (loại phần lớn khóa học, dịch vụ, vé, giải trí)",
        autoScanLabel: "Quét tự động sau cập nhật dữ liệu đêm",
        autoScanDesc: "Tự động tạo bản chạy mới sau khi kho dữ liệu hoàn tất cập nhật đêm.",
        telegramLabel: "Báo Telegram",
        telegramDesc: "Gửi tin gộp (digest) sau cập nhật dữ liệu đêm cho sản phẩm mới hoặc duplicate tăng mạnh.",
        telegramNeedConnect: "Cần kết nối Telegram ở thẻ phía trên trước khi bật.",
        freeLockedTitle: "Quét tự động & Báo Telegram (Gói trả phí)",
        freeLockedDesc:
          "Gói Miễn phí: dùng Quét ngay trên web. Nâng cấp Unlimited hoặc Ultra để mở quét tự động sau cập nhật dữ liệu đêm và nhận báo gộp qua Telegram.",
        criteriaChangedWarn:
          "Nếu tiêu chí thay đổi, lần quét tới là mốc ban đầu mới và không báo Telegram cho kết quả của mốc đó.",
        overLimitWarn:
          "Bộ quét này đang vượt giới hạn từ khóa/loại trừ của gói hiện tại. Bạn vẫn sửa được tên/Telegram/tạm dừng; muốn lưu tiêu chí mới cần đưa số lượng về trong trần gói.",
      },
      results: {
        title: "Kết quả lần quét",
        triggerManual: "Quét ngay",
        triggerScheduled: "Tự động sau cập nhật dữ liệu đêm",
        statusRunning: "Đang chạy",
        statusSucceeded: "Hoàn tất",
        statusFailed: "Thất bại",
        summaryResults: "kết quả",
        summaryNew: "mới",
        summaryRenotified: "báo lại",
        summaryCandidates: "ứng viên đã xét",
        snapshotToggle: "Xem tiêu chí của lần quét này",
        truncatedBanner:
          "Đây là kết quả một phần (truncated): lần quét đã chạm giới hạn xét duyệt nên có thể còn ad khớp chưa được xét. Thu hẹp từ khóa/bộ lọc rồi quét lại để lấy đủ hơn.",
        filterAll: "Tất cả",
        filterNew: "Mới",
        filterRenotified: "Báo lại",
        filterSeen: "Đã thấy",
        filterBaseline: "Mốc ban đầu",
        emptyTitle: "Không có quảng cáo nào đạt đủ tiêu chí trong dữ liệu hiện tại",
        emptyDesc:
          "Chưa có ad nào đạt đủ mọi tiêu chí trong dữ liệu hiện tại. Xem chẩn đoán bên dưới rồi nới Duplicate về ≥ 1, mở rộng ngày chạy hoặc đổi trạng thái sang Tất cả.",
        runErrorTitle: "Lần quét này bị lỗi",
        pollTimeout: "Lần quét vẫn đang chạy trên máy chủ. Bạn có thể bấm Làm mới lịch sử sau ít phút.",
        dupUnit: "bản cùng Page + cùng creative",
        noCountryLabel: "Chưa có nhãn nước",
        destUnknown: "Chưa rõ",
        landingAlive: "Còn sống",
        landingDead: "Đã chết",
        landingUnknown: "Chưa rõ",
        landingNotChecked: "Chưa kiểm tra",
        fieldText: "Nội dung",
        fieldHeadline: "Tiêu đề",
        fieldDescription: "Mô tả",
        spendEst: "Spend ước tính",
        reachEst: "Reach ước tính",
        scalingEst: "Scaling ước tính",
        startDate: "Bắt đầu",
        lastSeen: "Lần cuối kho thấy",
        durationDays: "ngày chạy",
        matchedLabel: "Bằng chứng khớp",
        noMedia: "Không có ảnh/video xem trước",
        mediaImageBadge: "Ảnh",
        mediaVideoBadge: "Video",
        detailsExpand: "Chi tiết ước tính & nguồn",
        detailsCollapse: "Thu gọn chi tiết",
        detailScore: "Score (ước tính)",
        detailTrending: "Trending (ước tính)",
        detailScaling: "Scaling (ước tính)",
        detailTier: "Tier chi tiêu (ước tính)",
        detailDomain: "Domain",
        detailPageAdsCount: "Ad cùng tên page trong kho",
        detailDomainAdsCount: "Ad cùng domain trong kho",
        detailSignals: "Cờ tín hiệu",
        detailCountrySource: "Nhãn quốc gia",
        detailCountryExplicit: "Nhãn thật",
        detailCountryInferred: "Suy luận",
        detailAgeDays: "Tuổi ad (ngày)",
        candidateCapNote:
          "Media, destination và số ad page/domain được lọc trên tối đa 1.000 ứng viên.",
        partialBadge: "Kết quả một phần",
        staleBadge: "dữ liệu cũ",
        zeroNewTitle: "Có kết quả, nhưng 0 ad mới",
        zeroNewDesc:
          "Lần quét này vẫn tìm thấy ad khớp tiêu chí, chỉ là chưa có ad nào mới so với các lần quét trước của bộ này — khác với 0 kết quả. Muốn thấy thêm, hãy nới tiêu chí hoặc chờ dữ liệu cập nhật.",
        diagTitle: "Chẩn đoán lần quét",
        diagEsTotal: "Tổng ad khớp từ khóa trong kho (ES)",
        diagCandidates: "Ứng viên đã xét qua bộ lọc",
        diagTruncated: "Có bị cắt giới hạn xét duyệt (truncated)",
        diagNotTruncated: "Không bị cắt giới hạn xét duyệt",
        diagReason: "Lý do từ hệ thống",
        loosenBtn: "Nới tiêu chí bộ này",
        loosenDupHint: "Giảm Duplicate tối thiểu về ≥ 1 (cùng Page + cùng creative) để lấy đủ kết quả.",
        loosenDaysHint: "Mở rộng hoặc bỏ trống cửa sổ ngày chạy.",
        loosenStatusHint: "Đổi trạng thái sang Tất cả thay vì chỉ “Còn thấy trong 7 ngày”.",
        loosenGenericHint: "Bớt từ khóa loại trừ / ngành / quốc gia, hoặc dùng cụm từ ngắn hơn.",
        checkAgain: "Kiểm tra lại lần quét này",
        runningPendingDesc:
          "Lần quét đang chạy trên máy chủ (bộ quét rộng có thể lâu hơn). Đừng bấm Quét ngay lần nữa — hãy kiểm tra lại chính lần quét này hoặc làm mới lịch sử sau ít phút.",
        failedRetryHint:
          "Quét lại sẽ tạo một lần chạy mới và tính vào lượt Quét ngay hôm nay. Nếu lỗi lặp lại, hãy thu hẹp từ khóa/bộ lọc trước khi thử tiếp.",
        errorRetryHint:
          "Nếu lỗi do quá thời gian chờ, lần quét có thể vẫn đang chạy trên máy chủ: kiểm tra lịch sử trước, tránh tạo thêm lần quét trùng.",
      },
      history: {
        title: "Lịch sử các lần quét",
        empty: "Bộ quét này chưa có lần chạy nào.",
        close: "Đóng",
      },
      telegram: {
        title: "Thông báo Telegram",
        desc: "Nhận báo gộp (digest) sau cập nhật dữ liệu đêm. Lần quét đầu (baseline) không gửi báo.",
        connectedBadge: "Đã kết nối",
        disconnectedBadge: "Chưa kết nối",
        connectedAt: "Kết nối lúc",
        connectBtn: "Kết nối Telegram",
        checkAgainBtn: "Kiểm tra lại",
        disconnectBtn: "Ngắt kết nối",
        disconnectTitle: "Ngắt kết nối Telegram?",
        disconnectDesc: "Sau khi ngắt, các bộ quét sẽ dừng gửi thông báo Telegram cho tới khi bạn kết nối lại.",
        linkCreated: "Mở Telegram và bấm Start. Liên kết hết hạn sau",
        freeLock: "Gói Miễn phí không hỗ trợ báo Telegram. Nâng cấp Unlimited hoặc Ultra để bật.",
        digestNote: "Báo sau cập nhật dữ liệu đêm • Lần quét đầu là mốc ban đầu (không báo).",
      },
      errors: {
        loadFailed: "Không tải được dữ liệu bộ quét.",
        notFound: "Không tìm thấy bộ quét hoặc lần chạy theo đường dẫn này.",
      },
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
      promoTextPrefix: "本月特惠（月底恢复原价 159k）：无限版低至",
      promoTextMiddle: "• 年付立省 38%",
      promoCta: "查看价格 →",
      nav: {
        home: "首页",
        youtubeAds: "YouTube 广告",
        facebookAds: "Facebook 广告",
        winningProducts: "爆品库",
        dataScraper: "数据采集",
        tutorials: "使用教程",
        favorites: "我的收藏",
        theoDoi: "自动化",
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
      flashSaleBadge: "本月限时特惠 • 159k 立减至 119k",
      flashSaleTitle:
        "无限版套餐特价 99k–119k/月（月底结束即恢复原价 159k/月）",
      flashSaleDeadline: "⏰ 月底恢复 159k",
      cycleBadge: "选择灵活的付款周期（本月特惠价）",
      cycles: {
        monthly: "按月付",
        quarterly: "按季付 (3个月)",
        yearly: "按年付 (12个月)",
        saveUpTo25: "立省 31%",
        saveUpTo34: "立省 38% • 推荐",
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
          "选择年付 (12个月) 立省 38%，折合仅 99k/月！",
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
        colUnlimited: "无限版 (低至 99k/月)",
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
      upgradeUltraBtn: "升级无限版 (Unlimited)",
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
    boQuet: {
      tabs: {
        boQuet: "基于现有数据库的扫描器",
        desktop: "桌面端自主扫描 App",
        desktopComingSoon: "即将推出",
      },
      hero: {
        badge: "网页端即开即用 • 无需安装客户端",
        title: "一键广告扫描器（基于现有数据库）",
        subtitle:
          "一次配置筛选条件，点击“立即扫描”即可在系统现有广告库中检索，保存每次扫描历史，并支持在夜间数据更新后接收 Telegram 汇总通知（付费套餐）。",
        note: "与即将推出的桌面端自主扫描 App 不同：本扫描器直接运行在系统现有数据库上，无需安装软件、代理或独立 IP。",
      },
      auth: {
        title: "登录后使用广告扫描器",
        desc: "登录后即可创建筛选方案、在系统现有数据库中执行立即扫描并查看历史记录。",
        loginBtn: "立即登录",
      },
      quota: {
        planLabel: "当前套餐",
        planFree: "免费版",
        planUnlimited: "无限版",
        planUltra: "Ultra 1对1",
        setsUsed: "扫描方案",
        runsToday: "今日立即扫描",
        upgradeCta: "升级套餐",
        analyzedAt: "分析更新时间",
        lastSeenMax: "库内最新广告发现于",
        unknownTime: "未知",
        resetDate: "额度日期",
        setsLimitReached: "已达到当前套餐的扫描方案数量上限。",
        runsLimitReached: "今日立即扫描次数已用完。",
        dataAsOf: "数据截至",
        staleTitle: "数据已超过 48 小时未更新",
        staleDesc:
          "广告库尚未更新：以下结果反映库内最近一次发现时间，不保证广告当前仍在真实投放。“7 天内仍见到”状态同样按此数据时间计算。",
      },
      actions: {
        createSet: "创建扫描方案",
        runNow: "立即扫描",
        running: "正在扫描…",
        viewHistory: "结果与历史",
        edit: "编辑",
        delete: "删除",
        retry: "重试",
        refresh: "刷新",
        cancel: "取消",
        save: "保存方案",
        saving: "正在保存…",
        loadMore: "加载更多",
        viewInTool: "在工具中查看",
        adLibrary: "Ad Library",
        openLanding: "打开落地页",
        showMore: "展开",
        showLess: "收起",
      },
      list: {
        title: "扫描方案列表",
        subtitle: "每个方案独立保存筛选条件、历史运行记录与 Telegram 通知开关。",
        emptyTitle: "暂无扫描方案",
        emptyDesc: "创建您的第一个扫描方案，设置关键词短语和筛选条件。",
        neverRun: "尚未扫描",
        lastRun: "最近运行",
        pausedBadge: "已暂停自动扫描",
        telegramOn: "Telegram：开启",
        telegramOff: "Telegram：关闭",
        telegramWarnDisconnected: "此方案已开启 Telegram 通知，但账号尚未绑定 Telegram。",
        deleteTitle: "删除扫描方案？",
        deleteDesc: "删除后将一并清除该方案的全部历史扫描记录，且无法恢复。",
        deleteConfirm: "永久删除",
        anyMode: "匹配任一短语",
        allMode: "匹配全部短语",
        allCountries: "全部国家",
        allIndustries: "全部行业",
        otherCountry: "其他 / 未标注国家",
        excludePrefix: "排除",
        dupPrefix: "重复 ≥",
        daysRange: "投放天数",
      },
      form: {
        createTitle: "创建新扫描方案",
        editTitle: "编辑扫描方案",
        subtitle: "配置基于系统现有数据库的筛选条件。",
        nameLabel: "方案名称",
        namePlaceholder: "例如：越南家居扩量广告",
        keywordsLabel: "产品关键词",
        keywordsHint: "按 Enter 或逗号添加短语",
        keywordsPlaceholder: "例如：雨衣, 迷你吸尘器",
        excludeLabel: "排除关键词",
        excludePlaceholder: "例如：招聘, 课程",
        modeLabel: "关键词匹配方式",
        modeAny: "匹配至少一个短语 (any)",
        modeAll: "匹配全部短语 (all)",
        modeHelper:
          "优先按完整连续短语匹配；需要放宽时，系统会扩展到近似短语——短语内各词间隔最多 2 个词——仍在同一字段（正文 / 标题 / 描述，不含主页名）内匹配，不区分声调。",
        countriesLabel: "国家 / 市场（留空 = 全部）",
        clearSelection: "清空选择",
        industriesLabel: "行业（留空 = 全部）",
        minDupLabel: "最少重复数（同一主页 + 同一创意）",
        minDupUnit: "条",
        minDupHelper:
          "重复数 = 同一主页在库内发布同一创意的副本数。设为 ≥ 1 可获得更完整的结果（召回更高，包含刚开始复制的广告）；只想筛选强复制广告时再提高到 ≥ 3。新方案默认 ≥ 1，旧方案保持原阈值不变。",
        statusHelper:
          "“7 天内仍见到”按库内最近发现时间计算，不保证广告当前仍在真实投放——数据超过 48 小时未更新时尤其如此。",
        daysLabel: "投放天数区间（留空 = 不限）",
        daysFrom: "最短（天）",
        daysTo: "最长（天）",
        applySuggested: "应用建议",
        statusLabel: "数据状态",
        statusActive: "7 天内仍见到",
        statusPaused: "超过 7 天未再见到",
        statusAll: "全部",
        destLabel: "投放形式",
        destMessenger: "私信 (Messenger/WhatsApp)",
        destLanding: "落地页 (Landing)",
        destAll: "全部",
        destUnknown: "未知",
        destNote: "严格筛选会排除尚未识别投放形式的广告。",
        advancedToggle: "高级筛选",
        advancedCandidateWarn:
          "媒体类型、投放形式及主页/域名广告数将在最多 1,000 个候选广告中筛选。",
        groupDupTime: "重复数与时间",
        groupPerformance: "预估效果",
        groupCreativeSignals: "素材与信号",
        groupMarketSource: "市场与来源",
        groupSort: "结果排序",
        maxDupLabel: "最多重复数",
        lastSeenDaysLabel: "库内最近发现距今（0–45 天）",
        ageDaysLabel: "广告龄（天）",
        fromPlaceholder: "最小",
        toPlaceholder: "最大",
        spendRangeLabel: "消耗 USD（工具预估）",
        reachRangeLabel: "触达（工具预估）",
        spendTiersLabel: "消耗档位（工具预估）",
        scoreRangeLabel: "评分 Score（工具预估）",
        trendingRangeLabel: "热度 Trending（工具预估）",
        scalingRangeLabel: "起量 Scaling（工具预估）",
        toolEstimateNote: "效果指标为工具预估值，并非 Meta 官方数据。",
        mediaTypeLabel: "素材类型",
        mediaAll: "全部",
        mediaImage: "图片",
        mediaVideo: "视频",
        realThumbnailOnlyLabel: "仅真实缩略图",
        productOnlyLabel: "仅商品广告",
        signalsLabel: "信号标记",
        signalNewAds: "新广告",
        signalWeeklyWinner: "Weekly Winner",
        signalReadyToScale: "Ready to Scale",
        signalsModeAny: "满足任一信号",
        signalsModeAll: "满足全部信号",
        explicitCountryOnlyLabel: "仅真实国家标签（排除推断）",
        excludeIndustriesLabel: "排除行业",
        pageNamesLabel: "指定主页（精确名称，最多 20 个）",
        excludePageNamesLabel: "排除主页（精确名称，最多 20 个）",
        domainsLabel: "指定域名（域名/子域名，最多 20 个）",
        excludeDomainsLabel: "排除域名（域名/子域名，最多 20 个）",
        chipExactHint: "输入精确名称后按 Enter",
        chipDomainHint: "例如：shop.vn 或 a.shop.vn，按 Enter 添加",
        pageAdsCountLabel: "库内同名主页广告数",
        domainAdsCountLabel: "库内同域名广告数",
        sortByLabel: "排序字段",
        sortOrderLabel: "排序方式",
        sortDesc: "降序",
        sortAsc: "升序",
        sortDuplicates: "重复数",
        sortSpend: "预估消耗",
        sortReach: "预估触达",
        sortScore: "Score",
        sortTrending: "Trending",
        sortScaling: "Scaling",
        sortLastSeen: "库内最近发现",
        sortStartDate: "开始日期",
        sortDurationDays: "投放天数",
        minSpendLabel: "预估最低消耗 (USD)",
        minReachLabel: "预估最低触达",
        minScalingLabel: "预估最低 Scaling 分",
        physicalOnlyLabel:
          "优先实物商品（排除大部分课程、服务、票务与娱乐内容）",
        autoScanLabel: "夜间数据更新后自动扫描",
        autoScanDesc: "系统完成夜间数据更新后自动生成一次扫描结果。",
        telegramLabel: "Telegram 通知",
        telegramDesc: "在夜间数据更新后发送汇总通知（digest），仅提醒新增或重复数大幅增长的产品。",
        telegramNeedConnect: "请先在上方卡片绑定 Telegram 后再开启。",
        freeLockedTitle: "自动扫描与 Telegram 通知（付费套餐）",
        freeLockedDesc:
          "免费版支持网页端立即扫描。升级至无限版或 Ultra 即可开启夜间数据更新后的自动扫描与 Telegram 汇总通知。",
        criteriaChangedWarn:
          "若修改筛选条件，下次扫描将作为新的基线（baseline），不会为本次基线结果发送 Telegram 通知。",
        overLimitWarn:
          "该方案超出当前套餐的关键词/排除词上限。您仍可修改名称、Telegram 或暂停状态；如需保存新条件请将数量降至套餐上限内。",
      },
      results: {
        title: "扫描结果",
        triggerManual: "立即扫描",
        triggerScheduled: "夜间数据更新后自动扫描",
        statusRunning: "运行中",
        statusSucceeded: "已完成",
        statusFailed: "失败",
        summaryResults: "条结果",
        summaryNew: "新增",
        summaryRenotified: "重新提醒",
        summaryCandidates: "已检查候选",
        snapshotToggle: "查看本次扫描的条件快照",
        truncatedBanner:
          "这是部分结果（truncated）：本次扫描已触及筛选上限，可能还有符合条件的广告未被检查。缩小关键词或筛选条件后重新扫描可获得更完整结果。",
        filterAll: "全部",
        filterNew: "新增",
        filterRenotified: "重新提醒",
        filterSeen: "已见过",
        filterBaseline: "基线",
        emptyTitle: "当前数据中没有符合全部条件的广告",
        emptyDesc:
          "当前数据中没有广告满足全部条件。请查看下方诊断，并将重复数放宽到 ≥ 1、扩大投放天数区间，或将状态改为全部。",
        runErrorTitle: "本次扫描失败",
        pollTimeout: "扫描仍在服务器运行，请稍后刷新历史记录查看结果。",
        dupUnit: "条同一主页 + 同一创意副本",
        noCountryLabel: "未标注国家",
        destUnknown: "未知",
        landingAlive: "可访问",
        landingDead: "已失效",
        landingUnknown: "未知",
        landingNotChecked: "未检测",
        fieldText: "正文",
        fieldHeadline: "标题",
        fieldDescription: "描述",
        spendEst: "预估消耗",
        reachEst: "预估触达",
        scalingEst: "预估 Scaling",
        startDate: "开始日期",
        lastSeen: "库内最近发现",
        durationDays: "天",
        matchedLabel: "匹配依据",
        noMedia: "暂无预览图或视频",
        mediaImageBadge: "图片",
        mediaVideoBadge: "视频",
        detailsExpand: "预估详情与来源",
        detailsCollapse: "收起详情",
        detailScore: "Score（预估）",
        detailTrending: "Trending（预估）",
        detailScaling: "Scaling（预估）",
        detailTier: "消耗档位（预估）",
        detailDomain: "域名",
        detailPageAdsCount: "库内同名主页广告数",
        detailDomainAdsCount: "库内同域名广告数",
        detailSignals: "信号标记",
        detailCountrySource: "国家标签",
        detailCountryExplicit: "真实标签",
        detailCountryInferred: "推断",
        detailAgeDays: "广告龄（天）",
        candidateCapNote:
          "媒体类型、投放形式及主页/域名广告数将在最多 1,000 个候选广告中筛选。",
        partialBadge: "部分结果",
        staleBadge: "数据较旧",
        zeroNewTitle: "有结果，但新增为 0",
        zeroNewDesc:
          "本次扫描仍找到符合条件的广告，只是与该方案之前的扫描相比没有新增——这与 0 结果不同。想看到更多，可放宽条件或等待数据更新。",
        diagTitle: "本次扫描诊断",
        diagEsTotal: "库内匹配关键词的广告总数 (ES)",
        diagCandidates: "已通过筛选检查的候选数",
        diagTruncated: "已触及筛选上限 (truncated)",
        diagNotTruncated: "未触及筛选上限",
        diagReason: "系统给出的原因",
        loosenBtn: "放宽此方案条件",
        loosenDupHint: "将最少重复数降到 ≥ 1（同一主页 + 同一创意）以获得更完整结果。",
        loosenDaysHint: "扩大或清空投放天数区间。",
        loosenStatusHint: "将状态改为全部，而不只是“7 天内仍见到”。",
        loosenGenericHint: "减少排除词 / 行业 / 国家限制，或使用更短的短语。",
        checkAgain: "重新检查本次扫描",
        runningPendingDesc:
          "扫描正在服务器运行（范围较宽时可能更久）。请勿再次点击立即扫描——请重新检查本次扫描，或稍后刷新历史记录。",
        failedRetryHint:
          "重新扫描将创建一次新运行，并计入今日立即扫描次数。若反复失败，请先缩小关键词或筛选条件再试。",
        errorRetryHint:
          "若为超时错误，扫描可能仍在服务器运行：请先查看历史记录，避免创建重复扫描。",
      },
      history: {
        title: "扫描历史记录",
        empty: "该方案暂无扫描记录。",
        close: "关闭",
      },
      telegram: {
        title: "Telegram 通知",
        desc: "夜间数据更新后接收汇总通知（digest）。首次扫描（baseline）不发送通知。",
        connectedBadge: "已绑定",
        disconnectedBadge: "未绑定",
        connectedAt: "绑定时间",
        connectBtn: "绑定 Telegram",
        checkAgainBtn: "重新检查",
        disconnectBtn: "解除绑定",
        disconnectTitle: "解除 Telegram 绑定？",
        disconnectDesc: "解绑后所有扫描方案将停止发送 Telegram 通知，直至重新绑定。",
        linkCreated: "请打开 Telegram 并点击 Start。链接有效期为",
        freeLock: "免费版不支持 Telegram 通知，请升级至无限版或 Ultra。",
        digestNote: "夜间数据更新后汇总发送 • 首次扫描作为基线不提醒。",
      },
      errors: {
        loadFailed: "无法加载扫描器数据。",
        notFound: "未找到对应的扫描方案或运行记录。",
      },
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

