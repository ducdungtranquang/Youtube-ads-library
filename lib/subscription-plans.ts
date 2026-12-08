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
    monthlyPrice: 119000,
    totalPrice: 119000,
    monthlyPriceFormatted: '119.000₫',
    totalPriceFormatted: '119.000₫',
    label: '119k/tháng',
  },
  quarterly: {
    id: 'quarterly',
    name: 'Theo Quý (3 Tháng)',
    months: 3,
    monthlyPrice: 109000,
    totalPrice: 327000, // 109k * 3
    monthlyPriceFormatted: '109.000₫',
    totalPriceFormatted: '327.000₫',
    label: '109k/tháng (327k/quý)',
    savings: 'Tiết kiệm 8%',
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
    savings: 'Tiết kiệm 17% - Tối ưu nhất',
    popular: true,
  },
}

export const ULTRA_BILLING_CYCLES: Record<BillingCycle, BillingCycleDetail> = {
  monthly: {
    id: 'monthly',
    name: '1 Tháng',
    months: 1,
    monthlyPrice: 399000,
    totalPrice: 399000,
    monthlyPriceFormatted: '399.000₫',
    totalPriceFormatted: '399.000₫',
    label: '399k/tháng',
  },
  quarterly: {
    id: 'quarterly',
    name: 'Theo Quý (3 Tháng)',
    months: 3,
    monthlyPrice: 359000,
    totalPrice: 1077000, // 359k * 3
    monthlyPriceFormatted: '359.000₫',
    totalPriceFormatted: '1.077.000₫',
    label: '359k/tháng (1.077k/quý)',
    savings: 'Tiết kiệm 10%',
  },
  yearly: {
    id: 'yearly',
    name: 'Theo Năm (12 Tháng)',
    months: 12,
    monthlyPrice: 319000,
    totalPrice: 3828000, // 319k * 12
    monthlyPriceFormatted: '319.000₫',
    totalPriceFormatted: '3.828.000₫',
    label: '319k/tháng (3.828k/năm)',
    savings: 'Tiết kiệm 20% - Tối ưu nhất',
    popular: true,
  },
}

// Subscription Plans (3 Plans: Free, Unlimited, Ultra)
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
    price: 119000,
    description: 'Tìm kiếm không giới hạn, xem Winning Products & nhận 3–5 sản phẩm tiềm năng mỗi tuần',
    features: [
      'Tìm kiếm KHÔNG GIỚI HẠN (Unlimited searches)',
      'Xem Full toàn bộ dữ liệu quảng cáo YouTube & Facebook Ads',
      'Độc quyền: Xem trọn bộ Kho Sản Phẩm Chiến Thắng (Winning Products) & Bảng vàng tháng',
      'ĐẶC QUYỀN: Được giới thiệu 3–5 sản phẩm tiềm năng mỗi tuần',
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
  ultra: {
    id: 'ultra',
    name: 'Ultra (Hỗ trợ 1-1)',
    price: 399000,
    description: 'Không cần vào app vẫn tìm ra hàng Win: Chỉ cần để lại SĐT/Zalo để được hỗ trợ 1-1, gửi danh sách hàng win theo yêu cầu cá nhân',
    features: [
      'Không cần vào app vẫn tìm ra hàng Win — chỉ cần để lại SĐT / Zalo để team liên hệ',
      'Được hướng dẫn, cầm tay chỉ việc cách tìm hàng Win 1-1',
      'Toàn bộ quyền lợi của Gói Không Giới Hạn (Unlimited)',
      'Hỗ trợ 1-1 trực tiếp, cá nhân hóa trợ giúp theo nhu cầu riêng',
      'Gửi danh sách hàng Win theo yêu cầu cá nhân',
      'Đồng hành hỗ trợ tìm hàng Win thì thôi',
    ],
    searchLimit: -1, // unlimited
    favoriteLimit: -1, // unlimited
  },
  // Backward compatibility aliases
  personal: {
    id: 'personal',
    name: 'Không Giới Hạn',
    price: 119000,
    description: 'Gói Không Giới Hạn',
    features: [],
    searchLimit: -1,
    favoriteLimit: -1,
  },
  business: {
    id: 'business',
    name: 'Không Giới Hạn',
    price: 119000,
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
