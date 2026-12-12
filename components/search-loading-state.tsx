"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"

interface SearchLoadingStateProps {
  isSearching: boolean
  isPending: boolean
  searchType?: string
  className?: string
}

export function SearchLoadingState({
  isSearching,
  isPending,
  searchType = "ads",
  className = "",
}: SearchLoadingStateProps) {
  const { isZh } = useLanguage()

  if (!isSearching && !isPending) return null

  const getMessage = () => {
    return isZh ? "正在搜索..." : "Đang tìm kiếm ..."
  }

  const getDescription = () => {
    if (isPending) {
      return isZh
        ? "这可能需要一点时间，有结果后系统会自动更新。"
        : "Điều này có thể mất một thời gian. Chúng tôi sẽ tự động cập nhật khi có kết quả."
    }
    return isZh
      ? "正在为您检索最佳结果，请稍候。"
      : "Vui lòng chờ trong khi chúng tôi tìm kiếm kết quả tốt nhất cho bạn."
  }

  return (
    <Card className={`${className}`}>
      <CardContent className="flex flex-col items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin mb-4 text-primary" />
        <h3 className="text-lg font-semibold mb-2">{getMessage()}</h3>
        <p className="text-muted-foreground text-center max-w-md">
          {getDescription()}
        </p>
        {isPending && (
          <div className="mt-4 text-sm text-muted-foreground">
            {isZh ? "状态：后台正在处理中..." : "Trạng thái: Đang xử lý trong nền..."}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
