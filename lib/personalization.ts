export const ACCESS_TOKEN_COOKIE = 'ast_access_token'

export type MarketCode = 'vn' | 'th' | 'kh' | 'la' | 'id' | 'other'
export type BudgetRange = 'under_10m' | '10_50m' | '50_200m' | '200m_1b' | 'over_1b' | 'none'
export type UseCaseType = 'find_winning' | 'spy_competitor' | 'research' | 'other'

export interface UserPreferences {
  user_id: string
  markets: string[]
  industries: string[]
  budget_range: BudgetRange | null
  use_case: UseCaseType | null
  onboarded_at: string | null
  onboarding_skipped_at: string | null
  updated_at: string
}

export interface FrequentKeyword {
  keyword: string
  keyword_norm: string
  count: number
}

export const MARKET_OPTIONS: Array<{ value: MarketCode; label: string; flag: string }> = [
  { value: 'vn', label: 'Việt Nam', flag: '🇻🇳' },
  { value: 'th', label: 'Thái Lan', flag: '🇹🇭' },
  { value: 'kh', label: 'Campuchia', flag: '🇰🇭' },
  { value: 'la', label: 'Lào', flag: '🇱🇦' },
  { value: 'id', label: 'Indonesia', flag: '🇮🇩' },
  { value: 'other', label: 'Khác', flag: '🌐' },
]

export const BUDGET_OPTIONS: Array<{ value: BudgetRange; label: string }> = [
  { value: 'under_10m', label: 'Dưới 10 triệu' },
  { value: '10_50m', label: '10 – 50 triệu' },
  { value: '50_200m', label: '50 – 200 triệu' },
  { value: '200m_1b', label: '200 triệu – 1 tỷ' },
  { value: 'over_1b', label: 'Trên 1 tỷ' },
  { value: 'none', label: 'Chưa chạy' },
]

export const USE_CASE_OPTIONS: Array<{ value: UseCaseType; label: string }> = [
  { value: 'find_winning', label: 'Tìm sản phẩm win' },
  { value: 'spy_competitor', label: 'Theo dõi đối thủ' },
  { value: 'research', label: 'Nghiên cứu thị trường' },
  { value: 'other', label: 'Khác' },
]

interface RawSearchRow {
  keyword: string
  keyword_norm: string
  created_at: string
}

/**
 * Gom nhóm lịch sử tìm kiếm theo keyword_norm, lấy tối đa maxItems từ khóa
 * xuất hiện nhiều nhất kèm keyword gốc gần nhất.
 */
export function aggregateFrequentKeywords(
  rows: RawSearchRow[],
  maxItems = 8
): FrequentKeyword[] {
  const map = new Map<
    string,
    { keyword: string; keyword_norm: string; count: number; latestAt: number }
  >()

  for (const row of rows) {
    const norm = (row.keyword_norm || '').trim()
    const orig = (row.keyword || '').trim()
    if (!norm || !orig) continue

    const ts = Date.parse(row.created_at) || 0
    const existing = map.get(norm)
    if (!existing) {
      map.set(norm, { keyword: orig, keyword_norm: norm, count: 1, latestAt: ts })
    } else {
      existing.count += 1
      if (ts > existing.latestAt) {
        existing.keyword = orig
        existing.latestAt = ts
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || b.latestAt - a.latestAt)
    .slice(0, maxItems)
    .map(({ keyword, keyword_norm, count }) => ({ keyword, keyword_norm, count }))
}

