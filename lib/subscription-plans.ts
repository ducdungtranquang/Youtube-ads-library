export type BillingCycle = 'monthly' | 'quarterly' | 'yearly'

export interface BillingCycleDetail {
  id: BillingCycle
  name: string
  months: number
  monthlyPrice: number
  totalPrice: number
  monthlyPriceFormatted: string
  totalPriceFormatted: string
  label: string
  savings?: string
  popular?: boolean
}

export const BILLING_CYCLES: Record<BillingCycle, BillingCycleDetail> = {
  monthly: {
    id: 'monthly',
    name: '1 Tháng',
    months: 1,
    monthlyPrice: 159000,
    totalPrice: 159000,
    monthlyPriceFormatted: '159.000₫',
    totalPriceFormatted: '159.000₫',
    label: '159k/tháng',
  },
  quarterly: {
    id: 'quarterly',
    name: 'Theo Quý (3 Tháng)',
    months: 3,
    monthlyPrice: 119000,
    totalPrice: 357000, // 119k * 3
    monthlyPriceFormatted: '119.000₫',
    totalPriceFormatted: '357.000₫',
    label: '119k/tháng (357k/quý)',
    savings: 'Tiết kiệm 25%',
  },
  yearly: {
    id: 'yearly',
    name: 'Theo Năm (12 Tháng)',
    months: 12,
    monthlyPrice: 99000,
    totalPrice: 1188000, // 99k * 12
    monthlyPriceFormatted: '99.000₫',
    totalPriceFormatted: '1.188.000₫',
    label: '99k/tháng (1.188k/năm)',
    savings: 'Tiết kiệm 38% - Tối ưu nhất',
    popular: true,
  },
}

export const QUICKBLACK_FANPAGE_URL =
  'https://www.facebook.com/profile.php?id=61578489945935'

export const DISCOUNT_CODES: Record<
  string,
  {
    code: string
    discountByCycle: Record<BillingCycle, number>
    label: string
  }
> = {
  QUICKBLACK2027: {
    code: 'QUICKBLACK2027',
    discountByCycle: {
      monthly: 10000,
      quarterly: 30000,
      yearly: 60000,
    },
    label: 'Giảm 10k (1T) • 30k (3T) • 60k (12T)',
  },
}

export function calculateDiscountedPricing(
  cycleKey: BillingCycle,
  discountCode?: string | null
) {
  const cycle = BILLING_CYCLES[cycleKey]
  const normalized = (discountCode || '').trim().toUpperCase()
  const rule = normalized ? DISCOUNT_CODES[normalized] : undefined
  const discountAmount = rule ? rule.discountByCycle[cycleKey] : 0
  const finalTotalPrice = Math.max(0, cycle.totalPrice - discountAmount)
  const finalMonthlyPrice = Math.round(finalTotalPrice / cycle.months)

  return {
    appliedCode: rule ? rule.code : null,
    isValidCode: Boolean(rule),
    discountAmount,
    originalTotalPrice: cycle.totalPrice,
    originalMonthlyPrice: cycle.monthlyPrice,
    finalTotalPrice,
    finalMonthlyPrice,
    finalMonthlyPriceFormatted: `${finalMonthlyPrice.toLocaleString('vi-VN')}₫`,
    finalTotalPriceFormatted: `${finalTotalPrice.toLocaleString('vi-VN')}₫`,
    discountAmountFormatted: `${discountAmount.toLocaleString('vi-VN')}₫`,
  }
}

// Subscription Plans (2 Plans: Free, Unlimited)
export const SUBSCRIPTION_PLANS = {
  free: {
    id: 'free',
    name: 'Miễn phí',
    price: 0,
    description: 'Xem đầy đủ chi tiết quảng cáo, giới hạn lượt tìm kiếm và không xem được Winning Products',
    features: [
      'Xem Full thông tin quảng cáo chi tiết (YouTube & Facebook Ads)',
      'Xem video quảng cáo, kịch bản Hook 3s & Landing Page đối thủ',
      'Tra cứu dữ liệu Spend, Reach, Duplicates & Scaling score',
      'Giới hạn 5 lượt tìm kiếm/ngày',
      'Lưu tối đa 20 mục yêu thích',
      'Không xem được Kho Sản Phẩm Chiến Thắng (Winning Products)',
      'Không nhận giới thiệu 3–5 sản phẩm tiềm năng mỗi tuần',
    ],
    searchLimit: 5,
    favoriteLimit: 20,
  },
  unlimited: {
    id: 'unlimited',
    name: 'Không Giới Hạn',
    price: 159000,
    description: 'Tìm kiếm không giới hạn, xem Winning Products & nhận 3–5 sản phẩm tiềm năng mỗi tuần',
    features: [
      'Tìm kiếm KHÔNG GIỚI HẠN (Unlimited searches)',
      'Xem Full toàn bộ dữ liệu quảng cáo YouTube & Facebook Ads',
      'Độc quyền: Xem trọn bộ Kho Sản Phẩm Chiến Thắng (Winning Products) & Bảng vàng tháng',
      'ĐẶC QUYỀN: Được giới thiệu 3–5 sản phẩm tiềm năng mỗi tuần',
      'Theo dõi & gửi thông báo Ads mới qua Telegram (tối đa 5 từ khóa/Page, báo tổng hợp hằng ngày)',
      'Phân tích Product Score AI, Winning Ads & Top Creatives theo Domain',
      'Nghiên cứu video Unlisted & tải video MP4',
      'Xem chi tiết video, kịch bản Hook 3s & Landing Page đối thủ',
      'Không giới hạn mục yêu thích lưu trữ',
      'Nghiên cứu Spend, Reach, Duplicates, Scaling score chuyên sâu',
      'Phân tích phễu chuyển đổi TOF / MOF / BOF',
      'Dữ liệu phân bổ thị trường Quốc gia (Geo Tier)',
      'Hỗ trợ kỹ thuật 24/7 & Cập nhật tính năng liên tục',
    ],
    searchLimit: -1, // unlimited
    favoriteLimit: -1, // unlimited
  },
  // Backward compatibility aliases
  personal: {
    id: 'personal',
    name: 'Không Giới Hạn',
    price: 159000,
    description: 'Gói Không Giới Hạn',
    features: [],
    searchLimit: -1,
    favoriteLimit: -1,
  },
  business: {
    id: 'business',
    name: 'Không Giới Hạn',
    price: 159000,
    description: 'Gói Không Giới Hạn',
    features: [],
    searchLimit: -1,
    favoriteLimit: -1,
  },
} as const

export type PlanId = keyof typeof SUBSCRIPTION_PLANS

// Subscription Status
export type SubscriptionStatus = 'free' | 'unlimited' | 'ultra' | 'personal' | 'business' | 'expired'

export interface CreatePaymentParams {
  userId: string
  userEmail: string
  planId: PlanId
  returnUrl: string
  cancelUrl: string
}

export interface PaymentResult {
  success: boolean
  checkoutUrl?: string
  orderCode?: number
  error?: string
}

// Generate unique order code (must be positive integer, max 9007199254740991)
export function generateOrderCode(): number {
  const timestamp = Date.now()
  const random = Math.floor(Math.random() * 1000)
  return Number(`${timestamp}${random}`.slice(-13))
}
