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

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Download, Info, Monitor, Smartphone, Upload, X } from "lucide-react";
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

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const labelClass = "mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500";

function TextField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className={labelClass}>{props.label}</span>
      <input
        className={inputClass}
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
      {props.hint ? <span className="mt-1 block text-xs text-slate-400">{props.hint}</span> : null}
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
  const [previewMode, setPreviewMode] = useState<"mobile" | "desktop">("mobile");
  const [imageError, setImageError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  function onUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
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
  }

  const heroIsDataUri = state.imageUrl.startsWith("data:");
  const heroUrlInvalid = !heroIsDataUri && state.imageUrl.trim() !== "" && !safeImageUrl(state.imageUrl);

  return (
    <div className="flex min-h-0 flex-col bg-slate-50 text-slate-900">
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-bold">Tạo landing page — {state.product}</h2>
          <p className="text-xs text-slate-500">
            Ảnh sản phẩm đã tự thay vào mẫu nếu có ảnh hợp lệ. Giá, đánh giá, combo và chính sách là placeholder — tự
            nhập số thật trước khi dùng.
          </p>
        </div>
        <div className="flex overflow-hidden rounded-lg border border-slate-300">
          <button
            type="button"
            onClick={() => setPreviewMode("mobile")}
            className={`flex items-center gap-1 px-3 py-2 text-sm font-medium ${previewMode === "mobile" ? "bg-indigo-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}
          >
            <Smartphone className="h-4 w-4" /> 420px
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode("desktop")}
            className={`flex items-center gap-1 px-3 py-2 text-sm font-medium ${previewMode === "desktop" ? "bg-indigo-600 text-white" : "bg-white text-slate-600 hover:bg-slate-100"}`}
          >
            <Monitor className="h-4 w-4" /> Desktop
          </button>
        </div>
        <button
          type="button"
          onClick={downloadHtml}
          className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          <Download className="h-4 w-4" /> Tải HTML
        </button>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng editor"
            className="rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[400px_minmax(0,1fr)]">
        <div className="space-y-5 overflow-y-auto border-r border-slate-200 bg-white p-4">
          <div>
            <span className={labelClass}>Mẫu landing (cột 420px)</span>
            <div className="space-y-2">
              {LANDING_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => selectTemplate(template.id)}
                  className={`w-full rounded-xl border px-3 py-2 text-left ${template.id === templateId ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100" : "border-slate-200 bg-white hover:border-slate-300"}`}
                >
                  <span className="block text-sm font-semibold text-slate-900">{template.name}</span>
                  <span className="block text-xs text-slate-500">{template.description}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <span className={labelClass}>Ảnh sản phẩm</span>
            <TextField
              label="URL ảnh chính (http/https)"
              value={heroIsDataUri ? "" : state.imageUrl}
              placeholder={heroIsDataUri ? "Đang dùng ảnh tải lên / placeholder" : "https://…/anh.jpg"}
              onChange={(value) => update({ imageUrl: value })}
            />
            {heroUrlInvalid ? (
              <p className="text-xs text-rose-600">
                URL này không dùng làm ảnh được (video .mp4/.mov/.webm hoặc không phải http/https) — preview đang dùng
                ảnh placeholder.
              </p>
            ) : null}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={onUpload}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-4 w-4" /> Tải ảnh từ máy (≤5MB)
              </button>
              <button
                type="button"
                onClick={() => update({ image2Url: state.imageUrl, image3Url: state.imageUrl })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Dùng ảnh chính cho các section
              </button>
            </div>
            {imageError ? <p className="text-xs text-rose-600">{imageError}</p> : null}
            <TextField
              label="URL ảnh section 1"
              value={state.image2Url.startsWith("data:") ? "" : state.image2Url}
              placeholder="Để trống = placeholder"
              onChange={(value) => update({ image2Url: value })}
            />
            <TextField
              label="URL ảnh section 2"
              value={state.image3Url.startsWith("data:") ? "" : state.image3Url}
              placeholder="Để trống = placeholder"
              onChange={(value) => update({ image3Url: value })}
            />
          </div>

          <div className="space-y-3">
            <TextField label="Tên sản phẩm" value={state.product} onChange={(v) => update({ product: v })} />
            <TextField label="Dòng giới thiệu ngắn" value={state.eyebrow} onChange={(v) => update({ eyebrow: v })} />
            <TextAreaField label="Tiêu đề chính" value={state.headline} rows={2} onChange={(v) => update({ headline: v })} />
            <TextAreaField label="Mô tả" value={state.description} rows={4} onChange={(v) => update({ description: v })} />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Giá (tự nhập)" value={state.price} onChange={(v) => update({ price: v })} />
              <TextField label="Giá gạch (tự nhập)" value={state.oldPrice} onChange={(v) => update({ oldPrice: v })} />
              <TextField label="Mức giảm" value={state.discount} onChange={(v) => update({ discount: v })} />
              <TextField
                label="Countdown tĩnh"
                value={state.countdown}
                placeholder="00|00|00|00"
                onChange={(v) => update({ countdown: v })}
              />
            </div>
            <TextField label="Ưu đãi / điều kiện" value={state.offerNote} onChange={(v) => update({ offerNote: v })} />
            <TextField label="Voucher | Vận chuyển" value={state.extraNote} onChange={(v) => update({ extraNote: v })} />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Nút CTA" value={state.cta} onChange={(v) => update({ cta: v })} />
              <TextField label="Liên hệ (tự nhập)" value={state.contact} onChange={(v) => update({ contact: v })} />
            </div>
            <label className="block">
              <span className={labelClass}>Màu nhấn</span>
              <span className="flex items-center gap-2">
                <input
                  type="color"
                  value={safeColor(state.accent)}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => update({ accent: event.target.value })}
                  className="h-9 w-12 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                />
                <input
                  className={inputClass}
                  value={state.accent}
                  onChange={(event: ChangeEvent<HTMLInputElement>) => update({ accent: event.target.value })}
                />
              </span>
            </label>
          </div>

          <div className="space-y-3">
            <TextAreaField
              label="Lợi ích / tính năng"
              value={state.benefits}
              hint="Mỗi dòng: Tiêu đề | Mô tả"
              onChange={(v) => update({ benefits: v })}
            />
            <TextField label="Tiêu đề chi tiết" value={state.detailsTitle} onChange={(v) => update({ detailsTitle: v })} />
            <TextAreaField label="Chi tiết / hướng dẫn" value={state.details} onChange={(v) => update({ details: v })} />
            <TextAreaField
              label="Combo trong form (tự nhập giá)"
              value={state.combos}
              hint="Mỗi dòng một combo, thành lựa chọn radio trong form."
              onChange={(v) => update({ combos: v })}
            />
            <TextField label="Đánh giá · đã bán (tự nhập)" value={state.proof} onChange={(v) => update({ proof: v })} />
            <TextAreaField
              label="Review / bình luận (tự nhập)"
              value={state.reviews}
              hint="Mỗi dòng: Tên | Nội dung đánh giá thật"
              onChange={(v) => update({ reviews: v })}
            />
            <TextAreaField label="Chính sách / ghi chú" value={state.faq} onChange={(v) => update({ faq: v })} />
          </div>

          <div>
            <span className={labelClass}>Bật / tắt section</span>
            <div className="space-y-1">
              {state.sectionOrder.map((id) => (
                <label key={id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={state.enabledSections[id]}
                    onChange={() => toggleSection(id)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  {state.sectionLabels[id]}
                </label>
              ))}
              <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={state.sampleNotice}
                  onChange={() => update({ sampleNotice: !state.sampleNotice })}
                  className="h-4 w-4 accent-indigo-600"
                />
                Dải nhắc “dữ liệu mẫu” trên đầu trang
              </label>
            </div>
          </div>

          <div className="flex gap-2 rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-xs leading-relaxed text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
            <p>
              Countdown, carousel và video trong HTML là slot tĩnh — sau khi import vào LadiPage, thay bằng phần tử
              countdown/carousel/video thật của LadiPage. Form chưa nối đi đâu: phải cấu hình kênh lưu data trong
              LadiPage rồi test gửi thử. HTML không chứa JavaScript, tracker hay pixel; muốn gắn pixel thì gắn trong
              LadiPage. Chưa test import LadiPage thật.
            </p>
          </div>
        </div>

        <div className="min-h-0 overflow-auto bg-slate-200 p-4">
          <iframe
            title="Xem trước landing page"
            sandbox=""
            srcDoc={previewHtml}
            className={`mx-auto block h-[760px] border-0 bg-white shadow-lg ${previewMode === "mobile" ? "w-[420px] max-w-full" : "w-full"}`}
          />
          <p className="mx-auto mt-2 max-w-[420px] text-center text-xs text-slate-500">
            Mẫu là cột 420px; ở desktop trang vẫn là cột 420px căn giữa như các trang LadiPage gốc.
          </p>
        </div>
      </div>
    </div>
  );
}

export default LandingEditor;
