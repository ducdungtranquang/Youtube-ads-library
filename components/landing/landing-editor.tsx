"use client";

/**
 * Editor tạo landing page từ một sản phẩm Winning — client state thuần,
 * không DB, không gọi API. Ảnh sản phẩm (nếu hợp lệ, không phải video) tự
 * vào hero + các slot section; mọi trường sửa được. Giá/giảm/đánh giá/
 * combo/chính sách/liên hệ là placeholder để user tự nhập — không bịa số.
 *
 * HTML tải xuống: thuần HTML+CSS, không JS/tracker/pixel, form action="#".
 * Countdown/carousel/video là slot tĩnh; sau khi import LadiPage cần thay
 * bằng phần tử thật và cấu hình kênh lưu data cho form (đã ghi trong UI).
 * Chưa test import LadiPage thật.
 */

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Info,
  Layers,
  LayoutTemplate,
  ListChecks,
  Monitor,
  Palette,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  LANDING_TEMPLATES,
  renderLanding,
  safeColor,
  safeImageUrl,
  stateFromWinningProduct,
  type LandingSectionId,
  type LandingState,
  type LandingTemplateId,
  type WinningProductInput,
} from "@/lib/landing/renderer";

export interface LandingEditorProps {
  /** Dữ liệu thật của sản phẩm Winning; trường thiếu giữ placeholder. */
  initialProduct: WinningProductInput;
  /** Ảnh dự phòng thật (thumbnail_r2) nếu ảnh đầu không tải được. */
  initialImageFallbackUrl?: string | null;
  initialTemplateId?: LandingTemplateId;
  onClose?: () => void;
}

type EditorTabId = "template" | "content" | "media" | "sections";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
// Ảnh upload được nhúng data URI và lặp lại nhiều lần trong HTML xuất
// (hero + thumbs + section: đo thật 7-9 bản sao, ảnh 5MB cho HTML tới
// 60MiB), nên phải thu nhỏ trước khi nhúng. Cột landing rộng 420px,
// 840px là đủ nét 2x; ảnh dọc dài hoặc nhiều chi tiết còn bị hạ chất
// lượng rồi thu tiếp kích thước tới khi data URI đủ nhẹ.
const MAX_EMBED_WIDTH = 840;
const MAX_EMBED_DATA_URI_CHARS = 350 * 1024;

async function shrinkImageForEmbed(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const initialScale = Math.min(1, MAX_EMBED_WIDTH / bitmap.width);
    let hasAlpha: boolean | null = null;
    let dataUrl = "";
    // Thu dần tới 1/5 kích thước ban đầu nếu cần; vòng lặp luôn kết thúc.
    for (let scale = initialScale; ; scale *= 0.75) {
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no-2d-context");
      ctx.drawImage(bitmap, 0, 0, width, height);
      if (hasAlpha === null) {
        // Chỉ ảnh thật sự có trong suốt mới giữ PNG; PNG/WebP/GIF đục
        // chuyển JPEG cho gọn. JPEG hoá ảnh trong suốt sẽ thành nền đen.
        const pixels = ctx.getImageData(0, 0, width, height).data;
        hasAlpha = false;
        for (let i = 3; i < pixels.length; i += 4) {
          if (pixels[i] < 255) {
            hasAlpha = true;
            break;
          }
        }
      }
      if (hasAlpha) {
        dataUrl = canvas.toDataURL("image/png");
      } else {
        for (const quality of [0.82, 0.7, 0.58, 0.45]) {
          dataUrl = canvas.toDataURL("image/jpeg", quality);
          if (dataUrl.length <= MAX_EMBED_DATA_URI_CHARS) break;
        }
      }
      if (dataUrl.length <= MAX_EMBED_DATA_URI_CHARS || scale <= initialScale * 0.2) return dataUrl;
    }
  } finally {
    bitmap.close();
  }
}

const PREVIEW_DEBOUNCE_MS = 300;
const IMAGE_PROBE_TIMEOUT_MS = 5000;

/**
 * Preview chỉ render lại sau khi user ngừng sửa một nhịp ngắn. HTML có thể
 * nặng vài MB khi đã upload ảnh, nên không nạp lại iframe theo từng phím.
 * Đường tải HTML không dùng bản này mà render state mới nhất ngay lập tức.
 */
function useDebouncedPreviewHtml(state: LandingState): string {
  const [html, setHtml] = useState(() => renderLanding(state));

  useEffect(() => {
    const timer = window.setTimeout(() => setHtml(renderLanding(state)), PREVIEW_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  return html;
}

function initialImageCandidates(
  primary: string | null | undefined,
  fallback: string | null | undefined
): string[] {
  const candidates: string[] = [];
  for (const value of [primary, fallback]) {
    const safe = safeImageUrl(value || "");
    if (safe && !candidates.includes(safe)) candidates.push(safe);
  }
  return candidates;
}

function probeImage(
  url: string,
  cleanups: Set<() => void>,
  timeoutMs = IMAGE_PROBE_TIMEOUT_MS
): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image();
    let settled = false;
    let timer = 0;
    const cleanup = () => finish(false, true);
    const finish = (loaded: boolean, stopLoading = false) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      cleanups.delete(cleanup);
      if (stopLoading) image.removeAttribute("src");
      resolve(loaded);
    };
    timer = window.setTimeout(() => finish(false, true), timeoutMs);
    cleanups.add(cleanup);
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = url;
  });
}

async function resolveInitialImage(
  candidates: string[],
  cleanups: Set<() => void>,
  timeoutMs = IMAGE_PROBE_TIMEOUT_MS,
  isCancelled: () => boolean = () => false
): Promise<string> {
  for (const candidate of candidates) {
    if (isCancelled()) return "";
    if (await probeImage(candidate, cleanups, timeoutMs)) return isCancelled() ? "" : candidate;
  }
  return "";
}

/**
 * Chỉ thay những slot còn nguyên ảnh ban đầu. Ảnh user đã upload, nhập URL
 * hoặc sửa riêng trong lúc probe đang chờ không bao giờ bị kết quả probe đè.
 */
function replaceSeededImage(state: LandingState, seeded: string, resolved: string): LandingState {
  if (!seeded || seeded === resolved) return state;
  const patch: Partial<Pick<LandingState, "imageUrl" | "image2Url" | "image3Url">> = {};
  if (state.imageUrl === seeded) patch.imageUrl = resolved;
  if (state.image2Url === seeded) patch.image2Url = resolved;
  if (state.image3Url === seeded) patch.image3Url = resolved;
  return Object.keys(patch).length ? { ...state, ...patch } : state;
}

const UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

const ACCENT_PRESETS = [
  "#4f46e5",
  "#2563eb",
  "#0f766e",
  "#d97706",
  "#dc2626",
  "#db2777",
];

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15";
const labelClass = "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500";

function TextField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  mono?: boolean;
}) {
  return (
    <label className="block">
      <span className={labelClass}>{props.label}</span>
      <input
        className={`${inputClass} ${props.mono ? "font-mono text-xs" : ""}`}
        value={props.value}
        placeholder={props.placeholder}
        onChange={(event: ChangeEvent<HTMLInputElement>) => props.onChange(event.target.value)}
      />
    </label>
  );
}

function TextAreaField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className={labelClass}>{props.label}</span>
      <textarea
        className={inputClass}
        value={props.value}
        rows={props.rows ?? 4}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => props.onChange(event.target.value)}
      />
      {props.hint ? <span className="mt-1 block text-[11px] text-slate-400">{props.hint}</span> : null}
    </label>
  );
}

function slugify(value: string): string {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || "landing";
}

export function LandingEditor({
  initialProduct,
  initialImageFallbackUrl,
  initialTemplateId = "cod-co-dien",
  onClose,
}: LandingEditorProps) {
  const [templateId, setTemplateId] = useState<LandingTemplateId>(initialTemplateId);
  const imageCandidates = useMemo(
    () => initialImageCandidates(initialProduct.imageUrl, initialImageFallbackUrl),
    [initialProduct.imageUrl, initialImageFallbackUrl]
  );
  const seededImage = imageCandidates[0] ?? "";
  // Template mở sau khi probe xong phải dùng ảnh cuối cùng đã chọn, không
  // quay lại thumbnail hỏng. Rỗng nghĩa là renderer dùng placeholder.
  const resolvedInitialImageRef = useRef(seededImage);
  // Giữ riêng bản sửa của từng template; template mở lần đầu lấy từ sản phẩm.
  const [states, setStates] = useState<Partial<Record<LandingTemplateId, LandingState>>>(() => ({
    [initialTemplateId]: stateFromWinningProduct(
      { ...initialProduct, imageUrl: seededImage || null },
      initialTemplateId
    ),
  }));
  const [activeTab, setActiveTab] = useState<EditorTabId>("template");
  const [mobilePane, setMobilePane] = useState<"edit" | "preview">("edit");
  const [previewMode, setPreviewMode] = useState<"mobile" | "desktop">("mobile");
  const [imageError, setImageError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [downloadedFeedback, setDownloadedFeedback] = useState(false);
  const [showLadiInfo, setShowLadiInfo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Lock background scroll and support Escape key when used as modal
  useEffect(() => {
    if (!onClose) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  function stateForTemplate(id: LandingTemplateId): LandingState {
    return stateFromWinningProduct(
      { ...initialProduct, imageUrl: resolvedInitialImageRef.current || null },
      id
    );
  }

  useEffect(() => {
    if (!seededImage) return;
    const cleanups = new Set<() => void>();
    let cancelled = false;
    resolveInitialImage(imageCandidates, cleanups, IMAGE_PROBE_TIMEOUT_MS, () => cancelled).then((resolved) => {
      if (cancelled) return;
      resolvedInitialImageRef.current = resolved;
      if (resolved === seededImage) return;
      setStates((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [id, current] of Object.entries(prev) as Array<
          [LandingTemplateId, LandingState | undefined]
        >) {
          if (!current) continue;
          const replaced = replaceSeededImage(current, seededImage, resolved);
          if (replaced !== current) {
            next[id] = replaced;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
    return () => {
      cancelled = true;
      cleanups.forEach((cleanup) => cleanup());
      cleanups.clear();
    };
  }, [imageCandidates, seededImage]);

  const state = states[templateId] ?? stateForTemplate(templateId);
  const previewHtml = useDebouncedPreviewHtml(state);

  function update(patch: Partial<LandingState>) {
    setStates((prev) => ({ ...prev, [templateId]: { ...state, ...patch } }));
  }

  function selectTemplate(id: LandingTemplateId) {
    setStates((prev) => (prev[id] ? prev : { ...prev, [id]: stateForTemplate(id) }));
    setTemplateId(id);
    setImageError("");
  }

  function toggleSection(id: LandingSectionId) {
    update({ enabledSections: { ...state.enabledSections, [id]: !state.enabledSections[id] } });
  }

  function processUploadedFile(file: File | undefined) {
    if (!file) return;
    if (!UPLOAD_TYPES.includes(file.type)) {
      setImageError("Chỉ nhận ảnh PNG/JPEG/WebP/GIF (không nhận video hay SVG tải lên).");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setImageError("Ảnh quá 5MB — ảnh tải lên được nhúng thẳng vào HTML nên cần ảnh gọn.");
      return;
    }
    // Nén bất đồng bộ: chốt template lúc chọn file và ghi theo state mới
    // nhất, tránh đè mất phần user sửa trong lúc chờ hoặc khi đã đổi mẫu.
    // GIF động sẽ thành ảnh tĩnh khung đầu.
    const targetTemplateId = templateId;
    shrinkImageForEmbed(file)
      .then((dataUrl) => {
        if (!safeImageUrl(dataUrl)) {
          setImageError("Không đọc được ảnh này, thử file khác.");
          return;
        }
        setImageError("");
        setStates((prev) => ({
          ...prev,
          [targetTemplateId]: {
            ...(prev[targetTemplateId] ?? stateForTemplate(targetTemplateId)),
            imageUrl: dataUrl,
          },
        }));
      })
      .catch(() => setImageError("Không đọc được ảnh này, thử file khác."));
  }

  function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    processUploadedFile(file);
  }

  function onDropFile(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    processUploadedFile(event.dataTransfer.files?.[0]);
  }

  function downloadHtml() {
    // Không dùng preview đã debounce: file tải xuống luôn có lần sửa cuối.
    const blob = new Blob([renderLanding(state)], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugify(state.product)}-${state.templateId}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setDownloadedFeedback(true);
    window.setTimeout(() => setDownloadedFeedback(false), 1800);
  }

  const heroIsDataUri = state.imageUrl.startsWith("data:");
  const heroUrlInvalid = !heroIsDataUri && state.imageUrl.trim() !== "" && !safeImageUrl(state.imageUrl);
  const validHeroPreview = safeImageUrl(state.imageUrl);

  const editorTabs: Array<{ id: EditorTabId; label: string; icon: typeof LayoutTemplate }> = [
    { id: "template", label: "Mẫu & Giao diện", icon: LayoutTemplate },
    { id: "content", label: "Nội dung & Giá", icon: FileText },
    { id: "media", label: "Hình ảnh", icon: ImageIcon },
    { id: "sections", label: "Chi tiết", icon: ListChecks },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-50 text-slate-900">
      {/* Studio Top Bar matching Ads Spy Tool dark hero concept */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-3 text-white sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/20 text-indigo-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-bold text-white sm:text-base">
                Tạo Landing Page — {state.product}
              </h2>
              <span className="hidden rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-200 sm:inline-flex">
                HTML LadiPage
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-400">
              Giá, đánh giá, combo & chính sách là placeholder — tự nhập số thật trước khi xuất bản.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Desktop Viewport Switcher */}
          <div className="hidden items-center overflow-hidden rounded-xl border border-slate-800 bg-slate-900 p-0.5 sm:flex">
            <button
              type="button"
              onClick={() => setPreviewMode("mobile")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                previewMode === "mobile"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="font-mono">420px</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("desktop")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                previewMode === "desktop"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Desktop</span>
            </button>
          </div>

          <a
            href="https://app.ladipage.com/ladipage/html-to-ladipage"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-indigo-400/50 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:text-sm"
            title="Mở công cụ chuyển HTML sang LadiPage"
          >
            <ExternalLink className="h-3.5 w-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Import LadiPage</span>
            <span className="sm:hidden">LadiPage</span>
          </a>

          <button
            type="button"
            onClick={downloadHtml}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-indigo-500 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:text-sm"
          >
            {downloadedFeedback ? (
              <>
                <Check className="h-4 w-4 text-emerald-300" />
                <span>Đã tải HTML</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Tải HTML</span>
              </>
            )}
          </button>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng editor"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </header>

      {/* Mobile Edit / Preview Switcher (< lg) */}
      <div className="grid grid-cols-2 border-b border-slate-200 bg-white p-1.5 lg:hidden">
        <button
          type="button"
          onClick={() => setMobilePane("edit")}
          className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
            mobilePane === "edit"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Chỉnh sửa</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("preview")}
          className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
            mobilePane === "preview"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Xem trước</span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid min-h-0 flex-1 lg:grid-cols-[440px_minmax(0,1fr)]">
        {/* Left Sidebar: Segmented Tabs + Scrollable Form */}
        <aside
          className={`min-h-0 flex-col border-r border-slate-200 bg-white ${
            mobilePane === "edit" ? "flex" : "hidden lg:flex"
          }`}
        >
          {/* Category Tabs */}
          <div className="grid grid-cols-4 gap-1 border-b border-slate-200 bg-slate-50/80 p-2">
            {editorTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    active
                      ? "bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200"
                      : "text-slate-500 hover:bg-white/60 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? "text-indigo-600" : "text-slate-400"}`} />
                  <span className="truncate max-w-full">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
            {activeTab === "template" && (
              <>
                <div className="space-y-2.5">
                  <span className={labelClass}>Chọn mẫu landing (cột 420px)</span>
                  <div className="space-y-2">
                    {LANDING_TEMPLATES.map((template) => {
                      const selected = template.id === templateId;
                      return (
                        <button
                          key={template.id}
                          type="button"
                          onClick={() => selectTemplate(template.id)}
                          className={`group flex w-full cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                            selected
                              ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/15"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                          }`}
                        >
                          <div className="space-y-1">
                            <span className="block text-sm font-bold text-slate-900">
                              {template.name}
                            </span>
                            <span className="block text-xs leading-relaxed text-slate-500">
                              {template.description}
                            </span>
                          </div>
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              selected
                                ? "border-indigo-600 bg-indigo-600 text-white"
                                : "border-slate-300 bg-white text-transparent group-hover:border-slate-400"
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accent Color */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                      <Palette className="h-3.5 w-3.5 text-indigo-600" />
                      Màu nhấn chủ đạo
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {safeColor(state.accent)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => update({ accent: preset })}
                        aria-label={`Chọn màu ${preset}`}
                        style={{ backgroundColor: preset }}
                        className={`h-7 w-7 cursor-pointer rounded-full border-2 transition-transform hover:scale-110 ${
                          safeColor(state.accent) === preset
                            ? "border-slate-900 ring-2 ring-indigo-500/30"
                            : "border-white shadow-xs"
                        }`}
                      />
                    ))}
                    <div className="ml-auto flex items-center gap-1.5">
                      <input
                        type="color"
                        aria-label="Chọn màu tùy chỉnh"
                        value={safeColor(state.accent)}
                        onChange={(event: ChangeEvent<HTMLInputElement>) =>
                          update({ accent: event.target.value })
                        }
                        className="h-8 w-10 cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                      />
                      <input
                        className="h-8 w-24 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500"
                        value={state.accent}
                        onChange={(event: ChangeEvent<HTMLInputElement>) =>
                          update({ accent: event.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Section Toggles */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <Layers className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Bật / tắt khối hiển thị</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {state.sectionOrder.map((id) => (
                      <div key={id} className="flex items-center justify-between gap-3 py-2">
                        <label
                          htmlFor={`section-toggle-${id}`}
                          className="cursor-pointer text-sm font-medium text-slate-700"
                        >
                          {state.sectionLabels[id]}
                        </label>
                        <Switch
                          id={`section-toggle-${id}`}
                          checked={state.enabledSections[id]}
                          onCheckedChange={() => toggleSection(id)}
                        />
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-3 pt-2.5">
                      <label
                        htmlFor="section-toggle-sample"
                        className="cursor-pointer text-sm font-medium text-slate-700"
                      >
                        Dải nhắc “dữ liệu mẫu” trên đầu trang
                      </label>
                      <Switch
                        id="section-toggle-sample"
                        checked={state.sampleNotice}
                        onCheckedChange={() => update({ sampleNotice: !state.sampleNotice })}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === "content" && (
              <div className="space-y-4">
                <div className="space-y-3">
                  <TextField
                    label="Tên sản phẩm"
                    value={state.product}
                    onChange={(v) => update({ product: v })}
                  />
                  <TextField
                    label="Dòng giới thiệu ngắn"
                    value={state.eyebrow}
                    onChange={(v) => update({ eyebrow: v })}
                  />
                  <TextAreaField
                    label="Tiêu đề chính"
                    value={state.headline}
                    rows={2}
                    onChange={(v) => update({ headline: v })}
                  />
                  <TextAreaField
                    label="Mô tả sản phẩm"
                    value={state.description}
                    rows={3}
                    onChange={(v) => update({ description: v })}
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                    Giá bán & Ưu đãi (tự nhập)
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <TextField
                      label="Giá bán"
                      value={state.price}
                      onChange={(v) => update({ price: v })}
                    />
                    <TextField
                      label="Giá gạch"
                      value={state.oldPrice}
                      onChange={(v) => update({ oldPrice: v })}
                    />
                    <TextField
                      label="Mức giảm"
                      value={state.discount}
                      onChange={(v) => update({ discount: v })}
                    />
                    <TextField
                      label="Countdown tĩnh"
                      value={state.countdown}
                      placeholder="00|00|00|00"
                      mono
                      onChange={(v) => update({ countdown: v })}
                    />
                  </div>
                  <TextField
                    label="Ưu đãi / điều kiện"
                    value={state.offerNote}
                    onChange={(v) => update({ offerNote: v })}
                  />
                  <TextField
                    label="Voucher | Vận chuyển"
                    value={state.extraNote}
                    onChange={(v) => update({ extraNote: v })}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <TextField
                      label="Nút CTA"
                      value={state.cta}
                      onChange={(v) => update({ cta: v })}
                    />
                    <TextField
                      label="Liên hệ (tự nhập)"
                      value={state.contact}
                      onChange={(v) => update({ contact: v })}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "media" && (
              <div className="space-y-4">
                {/* Upload Dropzone with Hero Preview */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={onUpload}
                />
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={onDropFile}
                  className={`rounded-2xl border-2 border-dashed p-4 transition-colors ${
                    isDragging
                      ? "border-indigo-500 bg-indigo-50/70"
                      : "border-slate-200 bg-slate-50/60"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                      {validHeroPreview ? (
                        <img
                          src={validHeroPreview}
                          alt={state.product}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="text-xs font-bold text-slate-800">
                        Ảnh chính sản phẩm
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Kéo thả ảnh vào đây hoặc tải lên (PNG/JPG/WebP/GIF ≤ 5MB).
                      </p>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-indigo-500"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Tải ảnh từ máy</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            update({ image2Url: state.imageUrl, image3Url: state.imageUrl })
                          }
                          className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                        >
                          Áp cho các section
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {imageError ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {imageError}
                  </p>
                ) : null}

                <div className="space-y-3">
                  <TextField
                    label="URL ảnh chính (http/https)"
                    value={heroIsDataUri ? "" : state.imageUrl}
                    placeholder={
                      heroIsDataUri ? "Đang dùng ảnh tải lên / placeholder" : "https://…/anh.jpg"
                    }
                    mono
                    onChange={(value) => update({ imageUrl: value })}
                  />
                  {heroUrlInvalid ? (
                    <p className="text-xs text-rose-600">
                      URL này không dùng làm ảnh được (video .mp4/.mov/.webm hoặc không phải
                      http/https) — preview đang dùng ảnh placeholder.
                    </p>
                  ) : null}
                  <TextField
                    label="URL ảnh section 1"
                    value={state.image2Url.startsWith("data:") ? "" : state.image2Url}
                    placeholder="Để trống = placeholder"
                    mono
                    onChange={(value) => update({ image2Url: value })}
                  />
                  <TextField
                    label="URL ảnh section 2"
                    value={state.image3Url.startsWith("data:") ? "" : state.image3Url}
                    placeholder="Để trống = placeholder"
                    mono
                    onChange={(value) => update({ image3Url: value })}
                  />
                </div>
              </div>
            )}

            {activeTab === "sections" && (
              <div className="space-y-3.5">
                <TextAreaField
                  label="Lợi ích / tính năng"
                  value={state.benefits}
                  rows={3}
                  hint="Mỗi dòng: Tiêu đề | Mô tả"
                  onChange={(v) => update({ benefits: v })}
                />
                <TextField
                  label="Tiêu đề chi tiết"
                  value={state.detailsTitle}
                  onChange={(v) => update({ detailsTitle: v })}
                />
                <TextAreaField
                  label="Chi tiết / hướng dẫn"
                  value={state.details}
                  rows={3}
                  onChange={(v) => update({ details: v })}
                />
                <TextAreaField
                  label="Combo trong form (tự nhập giá)"
                  value={state.combos}
                  rows={3}
                  hint="Mỗi dòng một combo, thành lựa chọn radio trong form."
                  onChange={(v) => update({ combos: v })}
                />
                <TextField
                  label="Đánh giá · đã bán (tự nhập)"
                  value={state.proof}
                  onChange={(v) => update({ proof: v })}
                />
                <TextAreaField
                  label="Review / bình luận (tự nhập)"
                  value={state.reviews}
                  rows={3}
                  hint="Mỗi dòng: Tên | Nội dung đánh giá thật"
                  onChange={(v) => update({ reviews: v })}
                />
                <TextAreaField
                  label="Chính sách / ghi chú"
                  value={state.faq}
                  rows={3}
                  onChange={(v) => update({ faq: v })}
                />
              </div>
            )}

            {/* Compact Collapsible LadiPage Import Notice */}
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-slate-600">
              <button
                type="button"
                onClick={() => setShowLadiInfo((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left font-semibold text-indigo-900"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Info className="h-4 w-4 shrink-0 text-indigo-600" />
                  <span>Lưu ý khi import vào LadiPage</span>
                </span>
                <span className="text-[11px] font-medium text-indigo-600">
                  {showLadiInfo ? "Thu gọn" : "Xem"}
                </span>
              </button>
              {showLadiInfo && (
                <div className="mt-2 space-y-2">
                  <p className="leading-relaxed text-slate-600">
                    Countdown, carousel và video trong HTML là slot tĩnh — sau khi import vào LadiPage,
                    thay bằng phần tử countdown/carousel/video thật của LadiPage. Form chưa nối đi đâu:
                    phải cấu hình kênh lưu data trong LadiPage rồi test gửi thử. HTML không chứa
                    JavaScript, tracker hay pixel; muốn gắn pixel thì gắn trong LadiPage. Chưa test
                    import LadiPage thật.
                  </p>
                  <a
                    href="https://app.ladipage.com/ladipage/html-to-ladipage"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 hover:text-indigo-600 hover:underline"
                  >
                    <span>Mở LadiPage HTML Importer</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Canvas: Live Preview */}
        <section
          className={`min-h-0 flex-col items-center overflow-y-auto bg-slate-100 p-4 sm:p-6 ${
            mobilePane === "preview" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div
            className={`w-full transition-all duration-200 ${
              previewMode === "mobile" ? "max-w-[432px]" : "max-w-full"
            }`}
          >
            <div
              className={
                previewMode === "mobile"
                  ? "overflow-hidden rounded-[28px] border-[6px] border-slate-900 bg-white shadow-2xl"
                  : "overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
              }
            >
              <iframe
                title="Xem trước landing page"
                sandbox=""
                srcDoc={previewHtml}
                className="block h-[720px] w-full border-0 bg-white sm:h-[760px]"
              />
            </div>
          </div>
          <p className="mx-auto mt-3 max-w-[420px] text-center text-xs text-slate-500">
            Mẫu là cột 420px; ở desktop trang vẫn là cột 420px căn giữa như các trang LadiPage gốc.
          </p>
        </section>
      </div>
    </div>
  );
}

export default LandingEditor;
