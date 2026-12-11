'use client'

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Header } from "@/components/header"
import { SiteFooter } from "@/components/site-footer"
import { Check, CheckCircle, X, Sparkles, ArrowRight, Zap, Shield, Users, Loader2, CreditCard, Clock, Crown, Headphones, PhoneCall, Send } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { toast } from "sonner"
import { BILLING_CYCLES, ULTRA_BILLING_CYCLES, BillingCycle } from "@/lib/subscription-plans"

export default function PricingPage() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const [hasMounted, setHasMounted] = useState(false)
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('quarterly')
  const [showModal, setShowModal] = useState(false)
  const [processingPlan, setProcessingPlan] = useState<'unlimited' | 'ultra' | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    subject: '',
    message: ''
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState('')
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    setHasMounted(true)
  }, [])

  const activeCycle = BILLING_CYCLES[billingCycle]
  const activeUltraCycle = ULTRA_BILLING_CYCLES[billingCycle]

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  // Handle PayOS payment for Unlimited or Ultra plan
  const handlePayment = async (planId: 'unlimited' | 'ultra', cycle: BillingCycle = billingCycle) => {
    const planLabel = planId === 'ultra' ? 'Gói Ultra 1-1' : 'Gói Không Giới Hạn'
    if (!user) {
      toast.error(`Vui lòng đăng nhập để nâng cấp ${planLabel}`)
      router.push('/login?redirect=/pricing')
      return
    }

    setProcessingPlan(planId)
    try {
      const refCode = typeof window !== 'undefined' ? localStorage.getItem('ads_spy_ref') : null
      const response = await fetch('/api/payment/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user.id,
          userEmail: user.email,
          planId,
          billingCycle: cycle,
          referralCode: refCode || undefined,
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success || !data.checkoutUrl) {
        throw new Error(data.error || 'Không thể tạo liên kết thanh toán. Vui lòng thử lại sau.')
      }

      window.location.href = data.checkoutUrl
    } catch (error: any) {
      toast.error(error?.message || 'Đã có lỗi xảy ra khi tạo thanh toán')
    } finally {
      setProcessingPlan(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    setSubmitStatus('')
    try {
      const scriptURL = 'https://script.google.com/macros/s/AKfycbxlZrmJH2N_9b4MK5LVtZc6OCQ6lT4CV8nmd4FTtHWvnrPoXCNywMZV0mvaDjrlGoZ6/exec'
      const formDataToSend = new FormData()
      formDataToSend.append('name', formData.name)
      formDataToSend.append('phone', formData.phone)
      formDataToSend.append('email', formData.email)
      formDataToSend.append('subject', formData.subject)
      formDataToSend.append('message', formData.phone ? `[SĐT/Zalo: ${formData.phone}]\n${formData.message}` : formData.message)
      formDataToSend.append('timestamp', new Date().toISOString())
      const response = await fetch(scriptURL, {
        method: 'POST',
        body: formDataToSend,
      })
      if (response.ok) {
        setSubmitStatus('success')
        setFormData({ name: '', phone: '', email: '', subject: '', message: '' })
      } else {
        setSubmitStatus('error')
      }
    } catch (error) {
      setSubmitStatus('error')
    } finally {
      setIsSubmitting(false)
    }
  }

  const openModal = (preset: 'unlimited' | 'ultra' = 'ultra') => {
    setShowModal(true)
    if (preset === 'ultra') {
      setFormData(f => ({
        ...f,
        subject: 'Đăng ký tư vấn Gói Ultra 1-1',
        message: 'Tôi muốn để lại SĐT/Zalo để được hỗ trợ 1-1 và nhận danh sách hàng Win theo yêu cầu.'
      }))
    } else {
      setFormData(f => ({
        ...f,
        subject: 'Tư vấn gói Không Giới Hạn',
        message: 'Tôi muốn tìm hiểu thêm về gói Không Giới Hạn và các tính năng Nghiên cứu.'
      }))
    }
  }

  const closeModal = () => {
    setShowModal(false)
    setSubmitStatus('')
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Hero Section */}
      <section className="relative w-full overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 py-16 md:py-20 text-white border-b border-slate-800">
        <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center opacity-10" />
        <div className="absolute top-10 left-10 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-10 right-10 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />

        <div className="container relative z-10 mx-auto px-4">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-indigo-500/20 border border-indigo-400/30 backdrop-blur-sm px-4 py-1.5 text-xs font-bold text-indigo-300 uppercase tracking-wider shadow-lg">
              <Sparkles className="h-4 w-4 text-indigo-400" />
              Chính sách bảng giá & Lượt tìm kiếm 2026
            </div>
            <h1 className="mb-4 text-3xl font-black tracking-tight text-white md:text-5xl lg:text-6xl leading-tight">
              Bảng Giá Dịch Vụ Ads Spy Tool
            </h1>
            <p className="text-base md:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
              Lựa chọn gói dịch vụ tối ưu để Nghiên cứu ngân sách, kịch bản video triệu view và sản phẩm win trên YouTube Ads & Facebook Ads.
            </p>
          </div>
        </div>
      </section>

      <main className="container py-12 -mt-10 relative z-20">
        {/* 12/12 Promo Banner */}
        <div className="mb-8 max-w-4xl mx-auto px-4">
          <div className="relative overflow-hidden rounded-2xl border-2 border-rose-400/80 bg-gradient-to-r from-rose-600 via-amber-500 to-rose-600 p-4 sm:p-5 text-white shadow-xl shadow-rose-500/20">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-0.5 text-[11px] font-black uppercase tracking-wider">
                  <Sparkles className="h-3.5 w-3.5 text-amber-200 fill-amber-200" />
                  Flash Sale 12/12 • Chỉ đến hết ngày 12/12
                </div>
                <p className="text-sm sm:text-base font-black leading-snug">
                  Giảm giá đặc biệt: Unlimited chỉ từ <span className="underline decoration-amber-200 underline-offset-2">79k–99k/tháng</span> • Ultra 1-1 chỉ từ <span className="underline decoration-amber-200 underline-offset-2">289k–329k/tháng</span>
                </p>
              </div>
              <div className="shrink-0 rounded-xl bg-slate-950/30 border border-white/25 px-3.5 py-2 text-xs font-extrabold whitespace-nowrap">
                ⏰ Hết hạn: 23:59 • 12/12
              </div>
            </div>
          </div>
        </div>

        {/* Billing Cycle Switcher */}
        <div className="flex flex-col items-center justify-center mb-12 max-w-2xl mx-auto px-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50/90 border border-indigo-200/80 text-indigo-700 text-xs font-bold uppercase tracking-wider mb-4 shadow-xs">
            <Zap className="h-3.5 w-3.5 text-indigo-600 fill-indigo-600" />
            Chọn chu kỳ thanh toán linh hoạt (Giá ưu đãi 12/12)
          </div>

          <div className="grid grid-cols-3 p-1.5 rounded-2xl bg-slate-100/90 border border-slate-200/80 shadow-inner w-full max-w-xl gap-1.5">
            {/* Monthly */}
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`relative px-3 sm:px-4 py-3 rounded-xl text-center transition-all cursor-pointer ${billingCycle === 'monthly'
                ? 'bg-white text-indigo-600 shadow-md shadow-indigo-100/80 border border-slate-200/60 font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 font-semibold'
                }`}
            >
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-extrabold shadow-sm whitespace-nowrap">
                GIẢM 119K → 99K
              </span>
              <div className="text-xs sm:text-sm">Hàng tháng</div>
              <div className={`text-[11px] sm:text-xs mt-0.5 ${billingCycle === 'monthly' ? 'text-indigo-600 font-extrabold' : 'text-slate-500 font-medium'}`}>
                99k • Ultra 329k
              </div>
            </button>

            {/* Quarterly */}
            <button
              type="button"
              onClick={() => setBillingCycle('quarterly')}
              className={`relative px-3 sm:px-4 py-3 rounded-xl text-center transition-all cursor-pointer ${billingCycle === 'quarterly'
                ? 'bg-white text-indigo-600 shadow-md shadow-indigo-100/80 border border-slate-200/60 font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 font-semibold'
                }`}
            >
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-extrabold shadow-sm whitespace-nowrap">
                TIẾT KIỆM ĐẾN 25%
              </span>
              <div className="text-xs sm:text-sm">Theo Quý (3T)</div>
              <div className={`text-[11px] sm:text-xs mt-0.5 ${billingCycle === 'quarterly' ? 'text-emerald-600 font-extrabold' : 'text-emerald-700 font-medium'}`}>
                89k • Ultra 309k
              </div>
            </button>

            {/* Yearly */}
            <button
              type="button"
              onClick={() => setBillingCycle('yearly')}
              className={`relative px-3 sm:px-4 py-3 rounded-xl text-center transition-all cursor-pointer ${billingCycle === 'yearly'
                ? 'bg-white text-indigo-600 shadow-md shadow-indigo-100/80 border border-slate-200/60 font-black ring-2 ring-indigo-500/20'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 font-semibold'
                }`}
            >
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white text-[9px] font-extrabold shadow-md shadow-indigo-500/25 whitespace-nowrap">
                TIẾT KIỆM ĐẾN 34% • BEST
              </span>
              <div className="text-xs sm:text-sm">Theo Năm (12T)</div>
              <div className={`text-[11px] sm:text-xs mt-0.5 ${billingCycle === 'yearly' ? 'text-purple-600 font-extrabold' : 'text-purple-700 font-medium'}`}>
                79k • Ultra 289k
              </div>
            </button>
          </div>
        </div>

        {/* Pricing Cards Grid (3 Plans: Free, Unlimited, Ultra 1-1) */}
        <div className="grid gap-6 xl:gap-8 grid-cols-1 lg:grid-cols-3 max-w-7xl mx-auto items-stretch">
          {/* 1. Gói Miễn Phí */}
          <Card className="min-w-0 border border-slate-200/80 bg-white/95 backdrop-blur-xl shadow-xl shadow-slate-200/50 rounded-3xl flex flex-col justify-between hover:border-slate-300 transition-all duration-300">
            <div>
              <CardHeader className="pb-6 pt-8 px-6 sm:px-8 border-b border-slate-100">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold uppercase tracking-wider w-fit mb-3">
                  Khởi đầu
                </div>
                <CardTitle className="text-2xl font-black text-slate-900">Gói Miễn Phí</CardTitle>
                <CardDescription className="text-sm text-slate-500 mt-1">
                  Xem Full thông tin quảng cáo, giới hạn lượt tìm kiếm và không xem được Winning Products
                </CardDescription>

                <div className="mt-5 p-4 rounded-2xl bg-slate-50 border border-slate-200/60">
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                    <span className="text-3xl sm:text-4xl lg:text-3xl xl:text-4xl font-black text-slate-900 tracking-tight">0₫</span>
                    <span className="text-slate-500 text-sm font-bold whitespace-nowrap">/ tháng</span>
                  </div>
                  <div className="mt-2 pt-2 border-t border-slate-200/60 text-xs text-slate-500 font-medium">
                    Miễn phí trọn đời • Không cần thẻ tín dụng
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-6 pt-6 px-6 sm:px-8">
                <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200/80 text-xs text-amber-900 font-medium leading-relaxed">
                  ⚡ <strong>5 lượt tìm kiếm/ngày:</strong> Giới hạn 5 lượt tra cứu mỗi ngày cho toàn bộ YouTube Ads & Facebook Ads. Vẫn xem được Full chi tiết quảng cáo.
                </div>

                <ul className="space-y-3.5 text-sm text-slate-700">
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span><strong>5 lượt tìm kiếm/ngày</strong> (YouTube & FB Ads)</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span><strong>Xem Full thông tin quảng cáo:</strong> Chi tiết ad, kịch bản, thời gian chạy, domain & fanpage</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Xem video quảng cáo, kịch bản Hook 3s & Landing Page đối thủ</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Tra cứu dữ liệu Spend, Reach, Duplicates & Scaling score</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5" />
                    </div>
                    <span>Lưu tối đa 20 mục yêu thích</span>
                  </li>
                  <li className="flex items-start gap-3 text-rose-600 bg-rose-50/70 p-2.5 rounded-xl border border-rose-200/70">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-100 text-rose-600 mt-0.5 shrink-0">
                      <X className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span className="text-xs leading-relaxed font-semibold">
                      <strong>Không xem được Winning Products:</strong> Kho sản phẩm chiến thắng bị khóa
                    </span>
                  </li>
                  <li className="flex items-start gap-3 text-slate-400">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-400 mt-0.5 shrink-0">
                      <X className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-xs leading-relaxed">Không nhận gợi ý 3–5 sản phẩm tiềm năng mỗi tuần</span>
                  </li>
                </ul>
              </CardContent>
            </div>

            <div className="p-6 sm:p-8 pt-0 space-y-3">
              <Button asChild variant="outline" className="w-full h-14 rounded-2xl border-slate-300 hover:bg-slate-100 font-bold text-slate-800 cursor-pointer shadow-xs transition-all group px-4">
                <Link href={hasMounted && user ? "/facebook-ads-search" : "/register"} className="flex items-center justify-center gap-2">
                  <span>{hasMounted && user ? "Trải nghiệm ngay" : "Bắt đầu miễn phí"}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 text-slate-500 group-hover:text-slate-900" />
                </Link>
              </Button>
              <p className="text-center text-[11px] text-slate-400">
                Không yêu cầu thẻ tín dụng • Miễn phí trọn đời
              </p>
            </div>
          </Card>

          {/* 2. Gói Không Giới Hạn (Unlimited) */}
          <Card className="min-w-0 border-2 border-indigo-600 bg-white shadow-2xl shadow-indigo-600/15 rounded-3xl flex flex-col justify-between relative z-10 ring-4 ring-indigo-500/10">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 px-4 py-1.5 text-xs font-black text-white shadow-lg shadow-indigo-600/30 whitespace-nowrap uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5 text-amber-300 fill-amber-300" />
                Marketer & Media Buyer Tin Dùng
              </div>
            </div>

            <div>
              <CardHeader className="pb-6 pt-10 px-6 sm:px-7 border-b border-indigo-50 bg-gradient-to-b from-indigo-50/70 via-indigo-50/30 to-transparent rounded-t-3xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold uppercase tracking-wider w-fit whitespace-nowrap">
                    Gói Không Giới Hạn
                  </div>
                  {activeCycle.savings && (
                    <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full shadow-2xs whitespace-nowrap">
                      {activeCycle.savings}
                    </span>
                  )}
                </div>

                <CardTitle className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">Unlimited Plan</CardTitle>
                <CardDescription className="text-sm text-slate-600 mt-1">
                  Tìm kiếm không giới hạn, xem Winning Products & nhận 3–5 sản phẩm tiềm năng mỗi tuần
                </CardDescription>

                {/* Price Display Box */}
                <div className="mt-5 p-4 rounded-2xl bg-gradient-to-br from-indigo-50/80 via-white to-purple-50/80 border border-indigo-100">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-sm xl:text-base font-bold text-slate-400 line-through whitespace-nowrap">119.000₫</span>
                    <span className="text-3xl sm:text-4xl lg:text-3xl xl:text-4xl font-black text-indigo-600 tracking-tight whitespace-nowrap">
                      {activeCycle.monthlyPriceFormatted}
                    </span>
                    <span className="text-slate-500 text-sm font-bold whitespace-nowrap">/ tháng</span>
                  </div>

                  <div className="mt-2 pt-2 border-t border-indigo-100/60 flex items-center justify-between gap-2 text-xs text-slate-600">
                    <span className="font-medium">
                      {billingCycle === 'monthly' && 'Thanh toán hàng tháng:'}
                      {billingCycle === 'quarterly' && 'Thanh toán 1 lần cho 3 tháng:'}
                      {billingCycle === 'yearly' && 'Thanh toán 1 lần cho 12 tháng:'}
                    </span>
                    <span className="font-black text-indigo-700 text-sm shrink-0 whitespace-nowrap">
                      {activeCycle.totalPriceFormatted}
                    </span>
                  </div>

                  <div className={`mt-3 rounded-xl px-3 py-2 text-[11px] font-bold leading-snug border ${
                    billingCycle === 'yearly'
                      ? 'bg-gradient-to-r from-amber-50 to-orange-50 border-amber-300 text-amber-900 shadow-2xs'
                      : 'bg-indigo-50/70 border-indigo-200/80 text-indigo-900'
                  }`}>
                    🎁 <strong>Ưu đãi Gói Năm:</strong> Mua Unlimited Theo Năm (12T) được <span className="text-amber-700 font-black">chuyển thẳng lên Gói Ultra (Hỗ trợ 1-1)</span>!
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-6 pt-6 px-6 sm:px-8">
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-indigo-50 via-purple-50/50 to-indigo-50 border border-indigo-200 text-xs text-indigo-950 font-medium leading-relaxed">
                  👑 <strong>Tìm kiếm KHÔNG GIỚI HẠN:</strong> Thỏa sức phân tích đối thủ, mở khóa Winning Products và nhận 3–5 sản phẩm tiềm năng được chọn lọc mỗi tuần.
                </div>

                <ul className="space-y-3.5 text-sm text-slate-700">
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span><strong className="text-indigo-950 font-black">Tìm kiếm KHÔNG GIỚI HẠN (∞)</strong> (YouTube & FB Ads)</span>
                  </li>
                  <li className="flex items-start gap-3 bg-amber-50/80 p-2.5 rounded-xl border border-amber-200">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-700 mt-0.5 shrink-0 shadow-2xs">
                      <Sparkles className="h-3.5 w-3.5 font-bold text-amber-600 fill-amber-600" />
                    </div>
                    <span className="text-xs sm:text-sm"><strong className="text-amber-950 font-black">ĐỘC QUYỀN: Xem Kho Sản Phẩm Chiến Thắng (Winning Products)</strong> & Bảng vàng tháng</span>
                  </li>
                  <li className="flex items-start gap-3 bg-gradient-to-r from-indigo-50 via-purple-50/70 to-indigo-50 p-2.5 rounded-xl border border-indigo-200">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0 shadow-2xs">
                      <Sparkles className="h-3.5 w-3.5 font-bold text-indigo-600 fill-indigo-600" />
                    </div>
                    <span className="text-xs sm:text-sm"><strong className="text-indigo-950 font-black">ĐẶC QUYỀN: Giới thiệu 3–5 sản phẩm tiềm năng mỗi tuần</strong> (Tuyển chọn độc quyền)</span>
                  </li>
                  <li className="flex items-start gap-3 bg-sky-50/80 p-2.5 rounded-xl border border-sky-200">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-sky-700 mt-0.5 shrink-0 shadow-2xs">
                      <Send className="h-3.5 w-3.5 font-bold text-sky-600" />
                    </div>
                    <span className="text-xs sm:text-sm"><strong className="text-sky-950 font-black">Gửi thông báo Ads mới về Telegram:</strong> Theo dõi tối đa 5 từ khóa / Page (báo tổng hợp hằng ngày)</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Phân tích điểm Product Score AI, Winning Ads & Top Creatives theo Domain</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Xem chi tiết video, Hook 3s & Landing Page đối thủ</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Nghiên cứu video Unlisted & tải video MP4</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Ước tính Spend, Reach, Duplicates & Scaling score</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Phân tích phễu chuyển đổi TOF / MOF / BOF & Thị trường Quốc tế</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span><strong>Không giới hạn</strong> mục yêu thích lưu trữ</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Hỗ trợ kỹ thuật ưu tiên 24/7</span>
                  </li>
                </ul>
              </CardContent>
            </div>

            <div className="p-6 sm:p-8 pt-0 space-y-4">
              {/* Payment Warning Notice */}
              <div className="rounded-2xl bg-amber-50/90 border border-amber-200/90 p-3.5 text-xs text-amber-900 flex items-start gap-3 shadow-2xs">
                <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-amber-950 flex items-center gap-1.5">
                    <span>Lưu ý thanh toán VietQR:</span>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 border border-amber-300">
                      Hiệu lực 24 giờ
                    </span>
                  </p>
                  <p className="text-amber-800 leading-relaxed text-[11px]">
                    Mã VietQR có hiệu lực trong vòng <strong>24 giờ</strong> kể từ lúc khởi tạo. Vui lòng chuyển khoản đúng số tiền &amp; nội dung trên màn hình để hệ thống <strong>kích hoạt gói tự động ngay lập tức</strong>.
                  </p>
                </div>
              </div>

              <Button
                onClick={() => handlePayment('unlimited', billingCycle)}
                disabled={processingPlan !== null}
                className="w-full h-14 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 hover:from-indigo-700 hover:via-indigo-600 hover:to-purple-700 text-white font-extrabold text-base shadow-xl shadow-indigo-600/30 hover:shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer px-4"
              >
                {processingPlan === 'unlimited' ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Đang kết nối cổng thanh toán...
                  </span>
                ) : (
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-5 w-5" />
                      <span>
                        {billingCycle === 'yearly'
                          ? 'Nâng Cấp Gói Năm (Lên Ultra 1-1)'
                          : 'Nâng Cấp Gói Không Giới Hạn'}
                      </span>
                    </div>
                    <ArrowRight className="h-5 w-5" />
                  </div>
                )}
              </Button>

              <div className="flex items-center justify-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3 w-3 text-emerald-600" />
                  Bảo mật VietQR PayOS
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Zap className="h-3 w-3 text-amber-500" />
                  Kích hoạt tự động ngay sau khi quét mã
                </span>
              </div>
            </div>
          </Card>

          {/* 3. Gói Ultra (Hỗ trợ 1-1) */}
          <Card className="min-w-0 border-2 border-amber-500 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white shadow-2xl shadow-amber-500/20 rounded-3xl flex flex-col justify-between relative z-10 ring-4 ring-amber-400/15">
            <div className="absolute -top-4 left-1/2 -translate-x-1/2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-4 py-1.5 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/30 whitespace-nowrap uppercase tracking-wider">
                <Crown className="h-3.5 w-3.5 text-slate-950 fill-slate-950" />
                Hỗ Trợ 1-1 Độc Quyền
              </div>
            </div>

            <div>
              <CardHeader className="pb-6 pt-10 px-6 sm:px-7 border-b border-slate-800 bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent rounded-t-3xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-bold uppercase tracking-wider w-fit whitespace-nowrap">
                    Gói Ultra 1-1
                  </div>
                  {activeUltraCycle.savings && (
                    <span className="text-xs font-extrabold text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 rounded-full shadow-2xs whitespace-nowrap">
                      {activeUltraCycle.savings}
                    </span>
                  )}
                </div>

                <CardTitle className="text-2xl sm:text-3xl font-black text-white mt-2">Ultra Plan (1-1)</CardTitle>
                <CardDescription className="text-sm text-slate-300 mt-1">
                  Không cần vào app vẫn tìm ra hàng Win — chỉ cần để lại SĐT / Zalo để team hỗ trợ 1-1 &amp; gửi list hàng Win tận tay
                </CardDescription>

                {/* Price Display Box */}
                <div className="mt-5 p-4 rounded-2xl bg-slate-900/90 border border-amber-500/30">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-sm xl:text-base font-bold text-slate-500 line-through whitespace-nowrap">399.000₫</span>
                    <span className="text-3xl sm:text-4xl lg:text-3xl xl:text-4xl font-black text-amber-400 tracking-tight whitespace-nowrap">
                      {activeUltraCycle.monthlyPriceFormatted}
                    </span>
                    <span className="text-slate-400 text-sm font-bold whitespace-nowrap">/ tháng</span>
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-300">
                    <span className="font-medium">
                      {billingCycle === 'monthly' && 'Thanh toán hàng tháng:'}
                      {billingCycle === 'quarterly' && 'Thanh toán 1 lần cho 3 tháng:'}
                      {billingCycle === 'yearly' && 'Thanh toán 1 lần cho 12 tháng:'}
                    </span>
                    <span className="font-black text-amber-300 text-sm shrink-0 whitespace-nowrap">
                      {activeUltraCycle.totalPriceFormatted}
                    </span>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-6 pt-6 px-6 sm:px-8">
                <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/25 via-orange-500/20 to-amber-500/25 border-2 border-amber-400/70 text-xs text-amber-50 font-medium leading-relaxed shadow-lg shadow-amber-500/10">
                  <div className="flex items-center gap-2 text-amber-300 font-black text-xs sm:text-sm uppercase tracking-wide mb-1">
                    <Crown className="h-4 w-4 text-amber-300 fill-amber-300 shrink-0" />
                    <span>CAM KẾT CHẮC CHẮN TÌM ĐƯỢC HÀNG WIN</span>
                  </div>
                  <p className="text-amber-100/95 leading-relaxed">
                    Bảo đảm đồng hành &amp; hỗ trợ 1-1 đến khi bạn <strong className="text-white underline decoration-amber-400/80 underline-offset-2">chắc chắn tìm ra hàng Win</strong>. Không cần vào app vẫn tìm được hàng Win — chỉ cần để lại SĐT / Zalo!
                  </p>
                </div>

                <ul className="space-y-3.5 text-sm text-slate-200">
                  <li className="flex items-start gap-3 bg-emerald-500/15 p-2.5 rounded-xl border border-emerald-400/30">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300 mt-0.5 shrink-0">
                      <PhoneCall className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span className="text-xs sm:text-sm"><strong className="text-emerald-300 font-black">Không cần tự tìm trên app:</strong> Chỉ cần để lại SĐT / Zalo để liên hệ, team gửi hàng Win trực tiếp qua Zalo cho bạn</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span><strong className="text-white font-black">Toàn bộ quyền lợi Gói Không Giới Hạn</strong> (Tìm kiếm ∞, Winning Products, AI Score...)</span>
                  </li>
                  <li className="flex items-start gap-3 bg-sky-500/15 p-2.5 rounded-xl border border-sky-400/30">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-400/20 text-sky-300 mt-0.5 shrink-0">
                      <Send className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span className="text-xs sm:text-sm"><strong className="text-sky-300 font-black">Gửi thông báo Ads mới về Telegram KHÔNG GIỚI HẠN:</strong> Theo dõi không giới hạn từ khóa / Page, báo ngay lập tức khi có ad mới</span>
                  </li>
                  <li className="flex items-start gap-3 bg-amber-500/15 p-2.5 rounded-xl border border-amber-400/30">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 mt-0.5 shrink-0">
                      <Headphones className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span className="text-xs sm:text-sm"><strong className="text-amber-300 font-black">Được hướng dẫn, cầm tay chỉ việc cách tìm hàng Win 1-1:</strong> Cá nhân hóa trợ giúp riêng theo sản phẩm, thị trường & mô hình kinh doanh</span>
                  </li>
                  <li className="flex items-start gap-3 bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 p-2.5 rounded-xl border border-amber-400/30">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 mt-0.5 shrink-0">
                      <Sparkles className="h-3.5 w-3.5 font-bold text-amber-300 fill-amber-300" />
                    </div>
                    <span className="text-xs sm:text-sm"><strong className="text-amber-300 font-black">Gửi danh sách hàng Win theo yêu cầu cá nhân:</strong> Lọc & đề xuất riêng theo ngách bạn cần</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span><strong className="text-amber-300 font-black">Chắc chắn tìm được hàng Win:</strong> Đồng hành sát sao, rà soát creative &amp; landing page đối thủ đến khi ra sản phẩm Win</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 mt-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5 font-bold" />
                    </div>
                    <span>Ưu tiên xử lý yêu cầu tìm sản phẩm & dữ liệu nhanh nhất</span>
                  </li>
                </ul>
              </CardContent>
            </div>

            <div className="p-6 sm:p-8 pt-0 space-y-4">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 text-xs text-slate-300 flex items-start gap-3">
                <Clock className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-white flex items-center gap-1.5">
                    <span>Giá ưu đãi đến hết 12/12:</span>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                      329k → 289k/th
                    </span>
                  </p>
                  <p className="text-slate-400 leading-relaxed text-[11px]">
                    1 tháng: <strong className="text-slate-200">329k/th</strong> • 3 tháng: <strong className="text-slate-200">309k/th</strong> • 12 tháng: <strong className="text-amber-300">289k/th</strong>. Kích hoạt tự động qua VietQR PayOS.
                  </p>
                </div>
              </div>

              <Button
                onClick={() => handlePayment('ultra', billingCycle)}
                disabled={processingPlan !== null}
                className="w-full h-14 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:from-amber-400 hover:via-orange-400 hover:to-amber-400 text-slate-950 font-extrabold text-base shadow-xl shadow-amber-500/25 hover:shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer px-4"
              >
                {processingPlan === 'ultra' ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Đang kết nối cổng thanh toán...
                  </span>
                ) : (
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2">
                      <Crown className="h-5 w-5" />
                      <span>Nâng Cấp Gói Ultra 1-1</span>
                    </div>
                    <ArrowRight className="h-5 w-5" />
                  </div>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => openModal('ultra')}
                className="w-full min-h-[44px] rounded-xl border-amber-400/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 hover:text-amber-200 font-semibold text-xs sm:text-sm cursor-pointer transition-colors"
              >
                <PhoneCall className="h-4 w-4 mr-2 shrink-0" />
                <span>Để lại SĐT / Zalo để được liên hệ tư vấn 1-1</span>
              </Button>

              <div className="flex items-center justify-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3 w-3 text-emerald-400" />
                  Bảo mật VietQR PayOS
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Headphones className="h-3 w-3 text-amber-400" />
                  Kích hoạt & kết nối hỗ trợ 1-1 ngay
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Feature Comparison Table */}
        <div className="mt-20 max-w-7xl mx-auto">
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">So Sánh Chi Tiết Quyền Lợi</h2>
            <p className="text-slate-500 text-sm mt-1">So sánh chi tiết tính năng giữa 3 gói dịch vụ</p>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider">
                <tr>
                  <th className="py-4 px-6">Tính năng</th>
                  <th className="py-4 px-6 text-center">Gói Miễn phí (0₫)</th>
                  <th className="py-4 px-6 text-center bg-indigo-50/70 text-indigo-900">Gói Không Giới Hạn (Từ 79k/th)</th>
                  <th className="py-4 px-6 text-center bg-amber-50/90 text-amber-950">Gói Ultra 1-1 (Từ 289k/th)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                <tr>
                  <td className="py-4 px-6 font-semibold text-slate-900">Lượt tìm kiếm mỗi ngày</td>
                  <td className="py-4 px-6 text-center font-bold text-amber-600">5 lượt / ngày</td>
                  <td className="py-4 px-6 text-center font-black text-indigo-600 bg-indigo-50/30">Không giới hạn (∞)</td>
                  <td className="py-4 px-6 text-center font-black text-amber-700 bg-amber-50/40">Không giới hạn (∞)</td>
                </tr>
                <tr className="bg-amber-50/30">
                  <td className="py-4 px-6 font-bold text-amber-950 flex items-center gap-2">
                    <Crown className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>Hướng dẫn cầm tay chỉ việc 1-1 &amp; đồng hành tìm hàng Win</span>
                  </td>
                  <td className="py-4 px-6 text-center"><X className="h-4 w-4 text-slate-300 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30"><X className="h-4 w-4 text-slate-300 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-amber-100/60 font-black text-amber-900">
                    Cầm tay chỉ việc 1-1 đến khi tìm được hàng Win
                  </td>
                </tr>
                <tr className="bg-amber-50/20">
                  <td className="py-4 px-6 font-bold text-amber-950 flex items-center gap-2">
                    <Headphones className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>Gửi danh sách hàng Win theo yêu cầu cá nhân</span>
                  </td>
                  <td className="py-4 px-6 text-center"><X className="h-4 w-4 text-slate-300 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30"><X className="h-4 w-4 text-slate-300 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-amber-100/60 font-black text-amber-900">
                    Lọc & gửi riêng theo ngách cá nhân
                  </td>
                </tr>
                <tr className="bg-sky-50/30">
                  <td className="py-4 px-6 font-bold text-slate-900 flex items-center gap-2">
                    <Send className="h-4 w-4 text-sky-600 shrink-0" />
                    <span>Theo dõi &amp; gửi thông báo Ads mới về Telegram</span>
                  </td>
                  <td className="py-4 px-6 text-center"><X className="h-4 w-4 text-slate-300 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/40 font-bold text-indigo-800">
                    Tối đa 5 theo dõi (Báo 1 lần/ngày)
                  </td>
                  <td className="py-4 px-6 text-center bg-amber-50/50 font-black text-amber-900">
                    Không giới hạn (Báo ngay lập tức)
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Xem Full thông tin quảng cáo (Chi tiết, Fanpage, Domain, Kịch bản)</td>
                  <td className="py-4 px-6 text-center font-bold text-emerald-600"><Check className="h-4 w-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30 font-bold text-indigo-700"><Check className="h-4 w-4 text-indigo-600 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-amber-50/40 font-bold text-amber-700"><Check className="h-4 w-4 text-amber-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Tìm kiếm YouTube Ads & Facebook Ads</td>
                  <td className="py-4 px-6 text-center"><Check className="h-4 w-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30 font-bold text-indigo-700">Không giới hạn</td>
                  <td className="py-4 px-6 text-center bg-amber-50/40 font-bold text-amber-700">Không giới hạn</td>
                </tr>
                <tr className="bg-amber-50/20">
                  <td className="py-4 px-6 font-bold text-slate-900 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-500 fill-amber-500 shrink-0" />
                    <span>Kho Sản Phẩm Chiến Thắng (Winning Products)</span>
                  </td>
                  <td className="py-4 px-6 text-center">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                      <X className="h-3 w-3" /> Bị khóa
                    </span>
                  </td>
                  <td className="py-4 px-6 text-center bg-indigo-50/40 font-black text-amber-700">
                    Mở khóa toàn bộ (Tra cứu & Bảng vàng tháng)
                  </td>
                  <td className="py-4 px-6 text-center bg-amber-50/50 font-black text-amber-800">
                    Mở khóa toàn bộ + Tùy chỉnh theo yêu cầu
                  </td>
                </tr>
                <tr className="bg-indigo-50/30">
                  <td className="py-4 px-6 font-bold text-indigo-950 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-600 fill-indigo-600 shrink-0" />
                    <span>Giới thiệu 3–5 sản phẩm tiềm năng hàng tuần</span>
                  </td>
                  <td className="py-4 px-6 text-center">
                    <X className="h-4 w-4 text-slate-300 mx-auto" />
                  </td>
                  <td className="py-4 px-6 text-center bg-indigo-100/50 font-black text-indigo-700">
                    Độc quyền (Tuyển chọn gửi định kỳ mỗi tuần)
                  </td>
                  <td className="py-4 px-6 text-center bg-amber-50/50 font-black text-amber-800">
                    Bao gồm + Gửi thêm list Win cá nhân hóa
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Phân tích Product Score & Top Ads theo Store</td>
                  <td className="py-4 px-6 text-center"><X className="h-4 w-4 text-slate-300 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30 font-bold text-indigo-700">Đầy đủ & chuyên sâu</td>
                  <td className="py-4 px-6 text-center bg-amber-50/40 font-bold text-amber-700">Đầy đủ & chuyên sâu</td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Nghiên cứu video Unlisted & tải MP4</td>
                  <td className="py-4 px-6 text-center text-xs text-slate-500">Xem video</td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30"><Check className="h-4 w-4 text-emerald-600 mx-auto font-bold" /></td>
                  <td className="py-4 px-6 text-center bg-amber-50/40"><Check className="h-4 w-4 text-amber-600 mx-auto font-bold" /></td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Xem Hook 3s & Landing Page đối thủ</td>
                  <td className="py-4 px-6 text-center"><Check className="h-4 w-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30"><Check className="h-4 w-4 text-emerald-600 mx-auto font-bold" /></td>
                  <td className="py-4 px-6 text-center bg-amber-50/40"><Check className="h-4 w-4 text-amber-600 mx-auto font-bold" /></td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Ước tính Spend, Reach & Duplicates</td>
                  <td className="py-4 px-6 text-center text-xs font-semibold text-emerald-700">Đầy đủ</td>
                  <td className="py-4 px-6 text-center text-xs font-bold text-indigo-700 bg-indigo-50/30">Đầy đủ & chuyên sâu</td>
                  <td className="py-4 px-6 text-center text-xs font-bold text-amber-800 bg-amber-50/40">Đầy đủ & chuyên sâu</td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Phân tích phễu TOF / MOF / BOF</td>
                  <td className="py-4 px-6 text-center"><X className="h-4 w-4 text-slate-300 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30"><Check className="h-4 w-4 text-emerald-600 mx-auto font-bold" /></td>
                  <td className="py-4 px-6 text-center bg-amber-50/40"><Check className="h-4 w-4 text-amber-600 mx-auto font-bold" /></td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Dữ liệu phân bổ thị trường Quốc tế</td>
                  <td className="py-4 px-6 text-center"><X className="h-4 w-4 text-slate-300 mx-auto" /></td>
                  <td className="py-4 px-6 text-center bg-indigo-50/30"><Check className="h-4 w-4 text-emerald-600 mx-auto font-bold" /></td>
                  <td className="py-4 px-6 text-center bg-amber-50/40"><Check className="h-4 w-4 text-amber-600 mx-auto font-bold" /></td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Mục yêu thích lưu trữ</td>
                  <td className="py-4 px-6 text-center">20 mục</td>
                  <td className="py-4 px-6 text-center font-bold text-indigo-600 bg-indigo-50/30">Không giới hạn</td>
                  <td className="py-4 px-6 text-center font-bold text-amber-700 bg-amber-50/40">Không giới hạn</td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-medium text-slate-900">Hỗ trợ kỹ thuật</td>
                  <td className="py-4 px-6 text-center text-xs">Cộng đồng</td>
                  <td className="py-4 px-6 text-center text-xs font-bold text-indigo-700 bg-indigo-50/30">Ưu tiên 24/7</td>
                  <td className="py-4 px-6 text-center text-xs font-black text-amber-800 bg-amber-50/40">Hỗ trợ 1-1 VIP</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Benefits Section */}
        <div className="mt-16 max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold text-foreground mb-2">Tại sao chọn chúng tôi?</h2>
            <p className="text-muted-foreground">Những lợi ích khi sử dụng nền tảng của chúng tôi</p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="flex flex-col items-center text-center p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white mb-4">
                <Zap className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">Cập nhật realtime</h3>
              <p className="text-sm text-muted-foreground">
                Dữ liệu được cập nhật liên tục 24/7, không bỏ lỡ bất kỳ xu hướng nào
              </p>
            </div>

            <div className="flex flex-col items-center text-center p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-green-500 to-green-600 text-white mb-4">
                <Shield className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">Bảo mật dữ liệu</h3>
              <p className="text-sm text-muted-foreground">
                Thông tin của bạn được bảo vệ với các tiêu chuẩn bảo mật cao nhất
              </p>
            </div>

            <div className="flex flex-col items-center text-center p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 text-white mb-4">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-foreground mb-2">Hỗ trợ tận tâm</h3>
              <p className="text-sm text-muted-foreground">
                Đội ngũ hỗ trợ sẵn sàng giúp đỡ bạn mọi lúc mọi nơi
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Modal Form for Business Plan */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-background rounded-2xl shadow-2xl max-w-lg w-full mx-4 relative animate-fadeInUp border">
            <button
              className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              onClick={closeModal}
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="p-6">
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-primary/10 mb-4">
                  <Sparkles className="h-6 w-6 text-primary" />
                </div>
                <h2 className="text-xl font-bold text-foreground">
                  Tư vấn & Hỗ trợ giải pháp Ads Spy
                </h2>
                <p className="text-sm text-muted-foreground mt-2">
                  Điền thông tin để được đội ngũ kỹ thuật liên hệ tư vấn, giải đáp thắc mắc và hỗ trợ triển khai nhanh nhất.
                </p>
              </div>

              <form ref={formRef} className="space-y-4" onSubmit={handleSubmit}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="Họ và tên"
                    required
                    className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary text-foreground placeholder-muted-foreground transition-colors"
                  />
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="Số điện thoại / Zalo"
                    required
                    className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary text-foreground placeholder-muted-foreground transition-colors"
                  />
                </div>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="Email (không bắt buộc)"
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary text-foreground placeholder-muted-foreground transition-colors"
                />
                <input
                  type="text"
                  name="subject"
                  value={formData.subject}
                  onChange={handleInputChange}
                  placeholder="Chủ đề"
                  required
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary text-foreground placeholder-muted-foreground transition-colors"
                />
                <textarea
                  rows={4}
                  name="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  placeholder="Ngách sản phẩm hoặc yêu cầu tìm hàng Win của bạn..."
                  required
                  className="w-full px-4 py-3 bg-background border border-border rounded-lg focus:border-primary focus:ring-1 focus:ring-primary text-foreground placeholder-muted-foreground resize-none transition-colors"
                ></textarea>
                {submitStatus === 'success' && (
                  <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 flex items-center gap-2 text-sm">
                    <CheckCircle className="w-5 h-5" /> Gửi thành công! Chúng tôi sẽ liên hệ lại sớm nhất.
                  </div>
                )}
                {submitStatus === 'error' && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 flex items-center gap-2 text-sm">
                    Đã có lỗi xảy ra, vui lòng thử lại sau.
                  </div>
                )}
                <Button type="submit" size="lg" className="w-full font-semibold cursor-pointer" disabled={isSubmitting}>
                  {isSubmitting ? 'Đang gửi...' : 'Gửi đăng ký'}
                  {!isSubmitting && <ArrowRight className="ml-2 h-4 w-4" />}
                </Button>
              </form>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  )
}
