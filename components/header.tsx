"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/contexts/auth-context"
import { useLanguage } from "@/contexts/language-context"
import { supabase } from "@/lib/supabase"
import { isAdminSubscriptionEnd } from "@/lib/search-quota"
import { buildAuthPageUrl } from "@/lib/auth-redirect"
import { Search, Video, TrendingUp, Heart, LayoutDashboard, User, LogOut, Menu, X, NotebookText, Sparkles, Gift, ChevronDown, Trophy, MonitorPlay, SlidersHorizontal, Radar, ShieldCheck, Trash2, Bell, Globe } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { toast } from "sonner"

export function Header() {
  const { user, signOut, loading } = useAuth()
  const { locale, setLocale, t } = useLanguage()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isAdminUser, setIsAdminUser] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    if (!user?.id) {
      setIsAdminUser(false)
      return
    }
    let cancelled = false
    supabase
      .from("user_profiles")
      .select("subscription_end")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) {
          setIsAdminUser(isAdminSubscriptionEnd(data?.subscription_end))
        }
      })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const handleSignOut = async () => {
    try {
      const { error } = await signOut()
      if (error) {
        toast.error(error.message || t.header.userMenu.logoutError)
      } else {
        toast.success(t.header.userMenu.logoutSuccess)
      }
    } catch (error) {
      toast.error(t.header.userMenu.logoutError)
    }
  }

  const navigationItems = [
    { href: "/", icon: Search, label: t.header.nav.home },
    { href: "/mkt", icon: TrendingUp, label: t.header.nav.youtubeAds },
    { href: "/facebook-ads-search", icon: Video, label: t.header.nav.facebookAds },
    { href: "/winning-products", icon: Trophy, label: t.header.nav.winningProducts },
    { href: "/data-scraper", icon: Radar, label: t.header.nav.dataScraper, badge: "Sắp ra mắt" },
    { href: "/theo-doi", icon: Bell, label: t.header.nav.theoDoi },
  ]
  return (
    <header className="sticky top-0 z-50 w-full border-b border-slate-800 bg-slate-950/90 backdrop-blur-md supports-[backdrop-filter]:bg-slate-950/80">
      {/* Year-end Promo Announcement Bar (31/12) */}
      <Link
        href="/pricing"
        className="block w-full bg-gradient-to-r from-rose-600 via-amber-500 to-rose-600 text-white hover:brightness-110 transition-all"
      >
        <div className="container px-4 md:px-6 lg:px-8 py-1.5 flex items-center justify-center gap-2 text-[11px] sm:text-xs font-bold text-center">
          <Sparkles className="h-3.5 w-3.5 text-amber-200 fill-amber-200 shrink-0 hidden sm:inline" />
          <span className="truncate sm:whitespace-normal">
            {t.header.promoTextPrefix} <strong className="underline decoration-amber-200 underline-offset-2">99k–119k/th</strong> {t.header.promoTextMiddle}
          </span>
          <span className="shrink-0 rounded-full bg-slate-950/30 border border-white/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide">
            {t.header.promoCta}
          </span>
        </div>
      </Link>
      <div className="mx-auto max-w-[1440px] px-4 md:px-6 lg:px-8 flex h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-3 2xl:gap-5 min-w-0 flex-1">
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Logo Icon with DropdownMenu for Dashboard & Blog */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="relative flex h-10 w-10 md:h-11 md:w-11 items-center justify-center rounded-full bg-slate-900 border border-indigo-500/30 shadow-lg shadow-indigo-600/20 hover:border-indigo-400 hover:ring-2 hover:ring-indigo-500/40 hover:scale-105 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/50 group"
                  title="Bấm để mở Bảng điều khiển & Blog"
                  aria-label="Menu logo"
                >
                  <div className="relative h-full w-full rounded-full overflow-hidden">
                    <Image
                      src="/ava_ads-spy_tool.png"
                      alt="Ads Spy Tool Logo"
                      fill
                      className="object-cover"
                      priority
                    />
                  </div>
                  {/* Subtle chevron indicator */}
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 border border-slate-900 text-white shadow-sm group-hover:bg-indigo-500 transition-colors">
                    <ChevronDown className="h-2.5 w-2.5" />
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-64 bg-slate-950/95 backdrop-blur-xl border border-slate-800 text-slate-200 shadow-2xl p-1.5 z-50 rounded-xl"
                align="start"
                sideOffset={8}
              >
                <div className="px-3 py-2 border-b border-slate-800/80 mb-1">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
                    <span>Lối tắt nhanh</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{t.header.logoMenu.subtitle}</p>
                </div>

                <DropdownMenuItem asChild className="focus:bg-indigo-600/15 focus:text-indigo-300 cursor-pointer rounded-lg p-2.5 transition-colors">
                  <Link href="/dashboard" className="flex items-center gap-3 w-full">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      <LayoutDashboard className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                        {t.header.logoMenu.dashboard}
                        {pathname === "/dashboard" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{t.header.logoMenu.dashboardDesc}</div>
                    </div>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem asChild className="focus:bg-sky-600/15 focus:text-sky-300 cursor-pointer rounded-lg p-2.5 transition-colors">
                  <Link href="/blog" className="flex items-center gap-3 w-full">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
                      <NotebookText className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                        {t.header.logoMenu.blog}
                        {pathname === "/blog" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{t.header.logoMenu.blogDesc}</div>
                    </div>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem asChild className="focus:bg-emerald-600/15 focus:text-emerald-300 cursor-pointer rounded-lg p-2.5 transition-colors">
                  <Link href="/affiliate" className="flex items-center gap-3 w-full">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <Gift className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                        {t.header.logoMenu.affiliate}
                        {pathname === "/affiliate" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{t.header.logoMenu.affiliateDesc}</div>
                    </div>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem asChild className="focus:bg-amber-600/15 focus:text-amber-300 cursor-pointer rounded-lg p-2.5 transition-colors">
                  <Link href="/tutorials" className="flex items-center gap-3 w-full">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      <MonitorPlay className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                        {t.header.nav.tutorials}
                        {pathname === "/tutorials" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {locale === "zh" ? "详细视频使用教程" : "Video hướng dẫn sử dụng chi tiết"}
                      </div>
                    </div>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem asChild className="focus:bg-rose-600/15 focus:text-rose-300 cursor-pointer rounded-lg p-2.5 transition-colors">
                  <Link href="/favorites" className="flex items-center gap-3 w-full">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
                      <Heart className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-white flex items-center gap-1.5">
                        {t.header.nav.favorites}
                        {pathname === "/favorites" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {locale === "zh" ? "已收藏的广告与爆品" : "Quảng cáo & sản phẩm đã lưu"}
                      </div>
                    </div>
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="bg-slate-800/80 my-1" />

                <DropdownMenuItem asChild className="focus:bg-slate-800/80 focus:text-white cursor-pointer rounded-lg px-3 py-2 text-xs text-slate-400 hover:text-white transition-colors">
                  <Link href="/" className="flex items-center gap-2">
                    <Search className="h-3.5 w-3.5" />
                    <span>{t.header.logoMenu.backHome}</span>
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Brand text links to Home */}
            <Link href="/" className="flex items-center group shrink-0 whitespace-nowrap">
              <span className="text-base md:text-lg 2xl:text-xl font-black text-white tracking-tight group-hover:text-indigo-400 transition-colors whitespace-nowrap">
                Ads Spy Tool
              </span>
            </Link>
          </div>

          {/* Desktop Navigation - Hidden on 1024px and below */}
          <nav className="hidden xl:flex items-center gap-0.5 2xl:gap-1.5 min-w-0 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {navigationItems.map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 flex items-center gap-1.5 px-2 2xl:px-2.5 py-1.5 rounded-lg text-[13px] 2xl:text-sm font-medium whitespace-nowrap transition-colors ${isActive
                    ? 'text-indigo-300 bg-indigo-500/15 border border-indigo-500/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-900'
                    }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 hidden 2xl:block" />
                  <span>{item.label}</span>
                  {/* {item.badge && (
                    <span className="text-xs sm:text-sm font-black px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 shadow-md shadow-amber-400/30 tracking-wider animate-pulse">
                      {item.badge}
                    </span>
                  )} */}
                </Link>
              )
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Mobile Menu Button - Show on 1024px and below */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="xl:hidden h-11 w-11 text-slate-300 hover:text-white hover:bg-slate-900 cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <Menu className="h-5 w-5" />
                <span className="sr-only">Mở menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[86vw] max-w-80 bg-slate-950 border-r border-slate-800 text-slate-100 p-0 flex flex-col h-[100dvh]"
            >
              <SheetHeader className="px-5 pt-5 pb-3 border-b border-slate-800/80 shrink-0">
                <SheetTitle className="flex items-center gap-3 text-white">
                  <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 border border-indigo-500/30 overflow-hidden">
                    <Image
                      src="/ava_ads-spy_tool.png"
                      alt="Ads Spy Tool Logo"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <span>Menu</span>
                </SheetTitle>
              </SheetHeader>

              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-4 overscroll-contain">
                {/* Navigation Items */}
                <div className="space-y-1">
                  {navigationItems.map((item) => {
                    const Icon = item.icon
                    const isActive = pathname === item.href
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center justify-between rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${isActive
                          ? 'text-indigo-400 bg-indigo-500/10 border border-indigo-500/20'
                          : 'text-slate-300 hover:text-white hover:bg-slate-900'
                          }`}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </div>
                        {item.badge && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30 shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    )
                  })}
                </div>

                <div className="border-t border-slate-800 pt-3 space-y-1">
                  <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {locale === "zh" ? "系统与内容" : "Hệ thống & Nội dung"}
                  </div>
                  <Link
                    href="/dashboard"
                    className={`flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${pathname === "/dashboard"
                      ? 'text-indigo-400 bg-indigo-500/10 border border-indigo-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                      }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <LayoutDashboard className="h-4 w-4 text-indigo-400 shrink-0" />
                    <span>{t.header.logoMenu.dashboard}</span>
                  </Link>
                  <Link
                    href="/blog"
                    className={`flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${pathname === "/blog"
                      ? 'text-sky-400 bg-sky-500/10 border border-sky-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                      }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <NotebookText className="h-4 w-4 text-sky-400 shrink-0" />
                    <span>{t.header.logoMenu.blog}</span>
                  </Link>
                  <Link
                    href="/affiliate"
                    className={`flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${pathname === "/affiliate"
                      ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                      }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Gift className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>{t.header.logoMenu.affiliate}</span>
                  </Link>
                  <Link
                    href="/tutorials"
                    className={`flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${pathname === "/tutorials"
                      ? 'text-amber-400 bg-amber-500/10 border border-amber-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                      }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <MonitorPlay className="h-4 w-4 text-amber-400 shrink-0" />
                    <span>{t.header.nav.tutorials}</span>
                  </Link>
                  <Link
                    href="/pricing"
                    className={`flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${pathname === "/pricing"
                      ? 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                      }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <TrendingUp className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>{t.header.nav.pricing}</span>
                  </Link>
                </div>

                {user && (
                  <div className="border-t border-slate-800 pt-3 space-y-1">
                    <div className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {locale === "zh" ? "账户" : "Tài khoản"}
                    </div>
                    {isAdminUser && (
                      <Link
                        href="/admin"
                        className={`flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${pathname === "/admin"
                          ? 'text-purple-300 bg-purple-500/15 border border-purple-500/30'
                          : 'text-purple-300 hover:text-white hover:bg-slate-900'
                          }`}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <ShieldCheck className="h-4 w-4 text-purple-400 shrink-0" />
                        <span>{t.header.userMenu.admin}</span>
                      </Link>
                    )}
                    <Link
                      href="/settings/personalization"
                      className={`flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${pathname === "/settings/personalization"
                        ? 'text-indigo-400 bg-indigo-500/10 border border-indigo-500/20'
                        : 'text-slate-300 hover:text-white hover:bg-slate-900'
                        }`}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <SlidersHorizontal className="h-4 w-4 text-indigo-400 shrink-0" />
                      <span>{t.header.userMenu.personalization}</span>
                    </Link>
                    <Link
                      href="/change-password"
                      className={`flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium transition-colors cursor-pointer ${pathname === "/change-password"
                        ? 'text-indigo-400 bg-indigo-500/10 border border-indigo-500/20'
                        : 'text-slate-300 hover:text-white hover:bg-slate-900'
                        }`}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <User className="h-4 w-4 shrink-0" />
                      <span>{t.header.userMenu.changePassword}</span>
                    </Link>
                    <Link
                      href="/settings/personalization#delete-account"
                      className="flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-sm font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Trash2 className="h-4 w-4 shrink-0" />
                      <span>{t.header.userMenu.deleteAccount}</span>
                    </Link>
                  </div>
                )}
              </div>

              {/* Pinned User / Auth Footer in Mobile Menu */}
              <div className="shrink-0 border-t border-slate-800 bg-slate-950/95 p-4">
                {user ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-2.5 bg-slate-900/70 rounded-xl border border-slate-800">
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarImage
                          src={user.user_metadata?.avatar_url}
                          alt={user.user_metadata?.full_name || user.email}
                        />
                        <AvatarFallback className="bg-indigo-600 text-white">
                          {user.user_metadata?.full_name?.charAt(0) || user.email?.charAt(0) || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col overflow-hidden min-w-0">
                        <p className="text-sm font-medium leading-none text-white truncate">
                          {user.user_metadata?.full_name || 'Người dùng'}
                        </p>
                        <p className="text-xs leading-none text-slate-400 mt-1 truncate">
                          {user.email}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await handleSignOut()
                        setMobileMenuOpen(false)
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-xl min-h-[44px] px-3 text-sm font-semibold text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href={buildAuthPageUrl("/login", pathname)}
                      className="flex items-center justify-center rounded-xl min-h-[44px] px-3 text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors border border-slate-800 cursor-pointer"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Đăng nhập
                    </Link>
                    <Link
                      href={buildAuthPageUrl("/register", pathname)}
                      className="flex items-center justify-center rounded-xl min-h-[44px] px-3 text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-500 transition-colors shadow-lg shadow-indigo-600/30 cursor-pointer"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      Đăng ký
                    </Link>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>

          {/* Language Switcher (VI / 中文) */}
          <button
            type="button"
            onClick={() => setLocale(locale === "vi" ? "zh" : "vi")}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-slate-700/80 bg-slate-900/90 hover:bg-slate-800 text-xs font-bold text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            title={t.header.languageLabel}
            aria-label={t.header.languageLabel}
          >
            <Globe className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
            <span>{locale === "zh" ? "中文" : "VI"}</span>
          </button>

          {/* Desktop Pricing Link - Hidden on mobile */}
          <Link href="/pricing" className="hidden xl:block shrink-0">
            <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white hover:bg-slate-900 whitespace-nowrap">
              {t.header.nav.pricing}
            </Button>
          </Link>

          {loading ? (
            <div className="w-20 h-8 bg-slate-900 animate-pulse rounded hidden xl:block" />
          ) : user ? (
            /* Desktop User Dropdown - Hidden on mobile */
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 rounded-full hidden xl:flex hover:bg-slate-900">
                  <Avatar className="h-8 w-8">
                    <AvatarImage
                      src={user.user_metadata?.avatar_url}
                      alt={user.user_metadata?.full_name || user.email}
                    />
                    <AvatarFallback className="bg-indigo-600 text-white">
                      {user.user_metadata?.full_name?.charAt(0) || user.email?.charAt(0) || 'U'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56 bg-slate-900 border-slate-800 text-slate-200" align="end">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none text-white">
                      {user.user_metadata?.full_name || t.header.userMenu.defaultName}
                    </p>
                    <p className="text-xs leading-none text-slate-400">
                      {user.email}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-slate-800" />
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/dashboard">
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    {t.header.logoMenu.dashboard}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/">
                    <Search className="mr-2 h-4 w-4" />
                    {t.header.nav.home}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/mkt">
                    <TrendingUp className="mr-2 h-4 w-4 text-emerald-400" />
                    {t.header.nav.youtubeAds}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/facebook-ads-search" className="flex items-center justify-between w-full">
                    <div className="flex items-center">
                      <Video className="mr-2 h-4 w-4 text-cyan-400" />
                      {t.header.nav.facebookAds}
                    </div>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/winning-products" className="flex items-center justify-between w-full">
                    <div className="flex items-center">
                      <Trophy className="mr-2 h-4 w-4 text-amber-400" />
                      {t.header.nav.winningProducts}
                    </div>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30">
                      Hot
                    </span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/favorites">
                    <Heart className="mr-2 h-4 w-4" />
                    {t.header.nav.favorites}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/affiliate">
                    <Gift className="mr-2 h-4 w-4 text-emerald-400" />
                    {t.header.logoMenu.affiliate}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-slate-800" />
                {isAdminUser && (
                  <DropdownMenuItem asChild className="focus:bg-purple-500/20 focus:text-purple-300 cursor-pointer text-purple-300">
                    <Link href="/admin">
                      <ShieldCheck className="mr-2 h-4 w-4 text-purple-400" />
                      {t.header.userMenu.admin}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/settings/personalization">
                    <SlidersHorizontal className="mr-2 h-4 w-4 text-indigo-400" />
                    {t.header.userMenu.personalization}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="focus:bg-slate-800 focus:text-white cursor-pointer">
                  <Link href="/change-password">
                    <User className="mr-2 h-4 w-4" />
                    {t.header.userMenu.changePassword}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="focus:bg-rose-500/20 focus:text-rose-300 cursor-pointer text-rose-400">
                  <Link href="/settings/personalization#delete-account">
                    <Trash2 className="mr-2 h-4 w-4" />
                    {t.header.userMenu.deleteAccount}
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-slate-800" />
                <DropdownMenuItem onClick={handleSignOut} className="focus:bg-rose-500/20 focus:text-rose-400 cursor-pointer text-rose-400">
                  <LogOut className="mr-2 h-4 w-4" />
                  {t.header.userMenu.logout}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            /* Desktop Auth Buttons - Hidden on mobile */
            <div className="hidden xl:flex items-center gap-2 shrink-0">
              <Link href={buildAuthPageUrl("/login", pathname)}>
                <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white hover:bg-slate-900 whitespace-nowrap">
                  {t.header.auth.login}
                </Button>
              </Link>
              <Link href={buildAuthPageUrl("/register", pathname)}>
                <Button size="sm" className="bg-indigo-600 text-white hover:bg-indigo-500 shadow-lg shadow-indigo-600/30 whitespace-nowrap">
                  {t.header.auth.register}
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}