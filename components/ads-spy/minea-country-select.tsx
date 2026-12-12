"use client";

import { useState, useMemo } from "react";
import { Check, ChevronsUpDown, Globe, Search, Star, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";

export interface CountryItem {
  code: string;
  name: string;
  zhName: string;
  enName: string;
  flag: string;
}

export const COUNTRIES: CountryItem[] = [
  { code: "VN", name: "Việt Nam", zhName: "越南", enName: "Vietnam", flag: "🇻🇳" },
  { code: "TH", name: "Thái Lan", zhName: "泰国", enName: "Thailand", flag: "🇹🇭" },
  { code: "LA", name: "Lào", zhName: "老挝", enName: "Laos", flag: "🇱🇦" },
  { code: "KH", name: "Campuchia", zhName: "柬埔寨", enName: "Cambodia", flag: "🇰🇭" },
  { code: "ID", name: "Indonesia", zhName: "印度尼西亚", enName: "Indonesia", flag: "🇮🇩" },
  { code: "OTHER", name: "Các nước khác", zhName: "其他国家", enName: "Other countries", flag: "🌐" },
];

export const POPULAR_PRESET_COUNTRIES = [
  { code: "VN", label: "Việt Nam", labelZh: "越南", flag: "🇻🇳", isPriority: true },
  { code: "TH", label: "Thái Lan", labelZh: "泰国", flag: "🇹🇭" },
  { code: "LA", label: "Lào", labelZh: "老挝", flag: "🇱🇦" },
  { code: "KH", label: "Campuchia", labelZh: "柬埔寨", flag: "🇰🇭" },
  { code: "ID", label: "Indonesia", labelZh: "印度尼西亚", flag: "🇮🇩" },
  { code: "OTHER", label: "Các nước khác", labelZh: "其他国家", flag: "🌐" },
];

interface CountrySelectProps {
  value: string;
  onChange: (code: string) => void;
  className?: string;
}

export function CountrySelect({ value, onChange, className }: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const { isZh } = useLanguage();

  const selectedCountry = useMemo(() => {
    if (!value) return null;
    const upper = value.toUpperCase();
    const matched = COUNTRIES.find((c) => c.code === upper);
    if (matched) return matched;
    return {
      code: upper,
      name: upper,
      zhName: upper,
      enName: upper,
      flag: "🌐",
    };
  }, [value]);

  return (
    <div className={cn("space-y-2", className)}>
      {/* 🇻🇳 Hàng nút chọn nhanh: Tất cả / Việt Nam / Các nước khác */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange("")}
          className={cn(
            "h-7 px-2.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer border",
            !value
              ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
          )}
        >
          <Globe className="h-3 w-3" />
          <span>{isZh ? "全部" : "Tất cả"}</span>
        </button>

        {POPULAR_PRESET_COUNTRIES.map((item) => {
          const isActive = value.toUpperCase() === item.code;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => onChange(isActive ? "" : item.code)}
              className={cn(
                "h-7 px-2.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer border",
                item.isPriority
                  ? isActive
                    ? "bg-rose-600 text-white border-rose-600 shadow-2xs ring-2 ring-rose-200"
                    : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 font-bold"
                  : isActive
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <span>{item.flag}</span>
              <span>{isZh ? item.labelZh : item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Popover Dropdown lựa chọn quốc gia (Chỉ gồm Việt Nam & Các nước khác) */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between h-9 px-3 text-xs bg-white border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg shadow-2xs font-normal"
          >
            <div className="flex items-center gap-2 truncate">
              {selectedCountry ? (
                <>
                  <span className="text-base leading-none">{selectedCountry.flag}</span>
                  <span className="font-semibold text-slate-900">{isZh ? selectedCountry.zhName : selectedCountry.name}</span>
                  <span className="text-slate-400 font-mono text-[11px]">({selectedCountry.code})</span>
                </>
              ) : (
                <>
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  <span className="text-slate-500">{isZh ? "所有国家（全球）..." : "Tất cả quốc gia (Toàn cầu)..."}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1 text-slate-400">
              {value && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange("");
                  }}
                  className="hover:text-slate-700 p-0.5 rounded cursor-pointer"
                  title={isZh ? "取消选择国家" : "Bỏ chọn quốc gia"}
                >
                  <X className="h-3.5 w-3.5" />
                </span>
              )}
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
            </div>
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-[280px] p-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 text-xs">
          {/* Lựa chọn toàn cầu */}
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            className={cn(
              "w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer",
              !value ? "bg-indigo-50 text-indigo-700 font-bold" : "hover:bg-slate-50 text-slate-700"
            )}
          >
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-indigo-600" />
              <span>{isZh ? "所有国家（全球）" : "Tất cả quốc gia (Toàn cầu)"}</span>
            </div>
            {!value && <Check className="h-4 w-4 text-indigo-600" />}
          </button>

          <div className="my-1 border-t border-slate-100" />

          {COUNTRIES.map((country) => {
            const isSelected = value.toUpperCase() === country.code;
            const isVN = country.code === "VN";
            return (
              <button
                key={country.code}
                type="button"
                onClick={() => {
                  onChange(country.code);
                  setOpen(false);
                }}
                className={cn(
                  "w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer",
                  isVN
                    ? isSelected
                      ? "bg-rose-50 text-rose-800 font-bold"
                      : "hover:bg-rose-50/50 text-slate-800 font-medium"
                    : isSelected
                      ? "bg-indigo-50 text-indigo-700 font-bold"
                      : "hover:bg-slate-50 text-slate-800 font-medium"
                )}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="text-base leading-none">{country.flag}</span>
                  <span className={cn("text-slate-900", isVN ? "font-bold" : "font-semibold")}>
                    {isZh ? country.zhName : country.name}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded font-mono font-bold",
                      isVN ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-600"
                    )}
                  >
                    {country.code}
                  </span>
                </div>
                {isSelected && (
                  <Check className={cn("h-4 w-4", isVN ? "text-rose-600" : "text-indigo-600")} />
                )}
              </button>
            );
          })}
        </PopoverContent>
      </Popover>
    </div>
  );
}
export const MineaCountrySelect = CountrySelect;
export type MineaCountrySelectProps = CountrySelectProps;
