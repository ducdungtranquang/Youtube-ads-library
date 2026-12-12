export interface IndustryOption {
  value: string;
  label: string;
  labelZh: string;
  iconName?: string;
}

export const INDUSTRIES: IndustryOption[] = [
  { value: "beauty_health", label: "Làm đẹp & Sức khỏe", labelZh: "美妆与健康", iconName: "Sparkles" },
  { value: "electronics", label: "Điện tử & Công nghệ", labelZh: "电子与科技", iconName: "Laptop" },
  { value: "fashion", label: "Thời trang", labelZh: "时尚服饰", iconName: "Shirt" },
  { value: "home_living", label: "Nhà cửa & Đời sống", labelZh: "家居生活", iconName: "Home" },
  { value: "food_beverage", label: "Ẩm thực & Đồ uống", labelZh: "餐饮美食", iconName: "Utensils" },
  { value: "real_estate", label: "Bất động sản", labelZh: "房地产", iconName: "Building2" },
  { value: "finance", label: "Tài chính & Đầu tư", labelZh: "金融与投资", iconName: "Landmark" },
  { value: "education", label: "Giáo dục & Khóa học", labelZh: "教育与课程", iconName: "GraduationCap" },
  { value: "automotive", label: "Ô tô & Xe cộ", labelZh: "汽车与出行", iconName: "Car" },
  { value: "pets", label: "Thú cưng", labelZh: "宠物用品", iconName: "Dog" },
  { value: "travel", label: "Du lịch & Nghỉ dưỡng", labelZh: "旅游度假", iconName: "Plane" },
  { value: "entertainment", label: "Giải trí & Game", labelZh: "娱乐与游戏", iconName: "Gamepad2" },
  { value: "gambling", label: "Cá cược & Casino", labelZh: "博彩娱乐", iconName: "Dices" },
  { value: "other", label: "Khác", labelZh: "其他", iconName: "MoreHorizontal" },
];

export const INDUSTRY_MAP = new Map<string, string>(
  INDUSTRIES.map((ind) => [ind.value, ind.label])
);

export const INDUSTRY_ZH_MAP = new Map<string, string>(
  INDUSTRIES.map((ind) => [ind.value, ind.labelZh])
);

export function getIndustryLabel(value?: string | null, isZh = false): string | null {
  if (!value) return null;
  const key = String(value).trim().toLowerCase();
  if (isZh) {
    return INDUSTRY_ZH_MAP.get(key) || INDUSTRY_MAP.get(key) || value;
  }
  return INDUSTRY_MAP.get(key) || value;
}
