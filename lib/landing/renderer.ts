/**
 * Landing-page renderer — 3 LadiPage-concept templates (cột 420px).
 *
 * Trích và type hoá từ prototype 2026-12-16 (khối RENDERER_START/END trong
 * landing-ladipage-prototype-2026-12-16/index.html), CHỈ lấy 3 template
 * concept: cod-co-dien / cao-cap-serif / flash-sale. Việc này khả thi vì
 * renderConceptLanding() trong prototype độc lập hoàn toàn với 3 template
 * cũ (cod/lead/messenger) — chỉ dùng chung helper escape/màu/URL/ảnh mẫu.
 *
 * Khác prototype (chủ đích, cho tích hợp web):
 * - Giá / giá gạch / liên hệ mặc định là placeholder rõ ràng
 *   ("[Giá do user nhập]"...), KHÔNG còn giá mẫu kiểu 299.000đ hay
 *   hotline mẫu 0900 000 000. Combo/review/proof giữ placeholder như prototype.
 * - Ảnh .mp4/.mov/.webm/.m4v (thumbnail video của ads) bị từ chối, không bao
 *   giờ đưa vào <img>; thay bằng ảnh placeholder SVG nội bộ.
 * - Không có kind/messengerUrl (chỉ thuộc template cũ), không inspectLadipageText.
 *
 * HTML xuất ra: thuần HTML + CSS inline, không JavaScript, không tracker/
 * pixel, form action="#" (không endpoint thật). Countdown/carousel/video là
 * slot tĩnh — sau khi import LadiPage phải thay bằng phần tử thật và cấu
 * hình kênh lưu data cho form. Deterministic: cùng state -> cùng HTML.
 */

export type LandingTemplateId = "cod-co-dien" | "cao-cap-serif" | "flash-sale";
export type LandingSectionId = "benefits" | "details" | "offer" | "faq" | "action";

export interface LandingState {
  templateId: LandingTemplateId;
  concept: "classic" | "premium" | "flash";
  accent: string;
  product: string;
  eyebrow: string;
  headline: string;
  description: string;
  /** Placeholder hoặc giá user tự nhập — renderer không bao giờ bịa giá. */
  price: string;
  oldPrice: string;
  discount: string;
  /** "ngày|giờ|phút|giây" hiển thị tĩnh, vd "00|00|00|00". */
  countdown: string;
  /** Đánh giá/đã bán — chỉ placeholder hoặc user nhập. */
  proof: string;
  offerNote: string;
  cta: string;
  contact: string;
  imageUrl: string;
  imageAlt: string;
  image2Url: string;
  image3Url: string;
  /** Mỗi dòng "Tiêu đề | Mô tả". */
  benefits: string;
  detailsTitle: string;
  details: string;
  /** Mỗi dòng một combo, render thành radio trong form. */
  combos: string;
  /** Mỗi dòng "Tên | Nội dung" — placeholder hoặc user nhập. */
  reviews: string;
  extraNote: string;
  /** Chính sách / ghi chú, mỗi dòng một mục. */
  faq: string;
  sampleNotice: boolean;
  sectionOrder: LandingSectionId[];
  enabledSections: Record<LandingSectionId, boolean>;
  sectionLabels: Record<LandingSectionId, string>;
}

/** Dữ liệu thật lấy từ một sản phẩm Winning — mọi trường đều tuỳ chọn. */
export interface WinningProductInput {
  productName?: string | null;
  title?: string | null;
  imageUrl?: string | null;
  industry?: string | null;
  description?: string | null;
}

export interface LandingTemplateInfo {
  id: LandingTemplateId;
  name: string;
  description: string;
}

export const LANDING_TEMPLATES: LandingTemplateInfo[] = [
  {
    id: "cod-co-dien",
    name: "COD cổ điển xanh/kem",
    description: "Cột 420px, carousel, sale/countdown, đánh giá user nhập, form radio combo và sticky bar.",
  },
  {
    id: "cao-cap-serif",
    name: "Cao cấp serif/vàng",
    description: "Kem/vàng, serif, countdown tròn, tính năng đánh số xen kẽ, form và bình luận user nhập.",
  },
  {
    id: "flash-sale",
    name: "Marketplace / flash sale",
    description: "Carousel, dải flash sale, voucher/vận chuyển placeholder, form turquoise và sticky kiểu sàn.",
  },
];

export const LANDING_SECTION_IDS: LandingSectionId[] = ["benefits", "details", "offer", "faq", "action"];

export function escapeHtml(value: unknown): string {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function textWithBreaks(value: unknown): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br>");
}

export function safeColor(value: unknown): string {
  return /^#[0-9a-f]{6}$/i.test(String(value || "")) ? String(value).toLowerCase() : "#3b5bdb";
}

function safeHttpUrl(value: unknown): string {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    if (url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}

const VIDEO_EXTENSION = /\.(?:mp4|mov|webm|m4v)$/i;

/**
 * URL ảnh an toàn, hoặc "" nếu không dùng được.
 * Chấp nhận http/https (không credential) và data:image (png/jpeg/webp/gif/svg).
 * Từ chối javascript:/data:text/... và file video (.mp4/.mov/.webm/.m4v,
 * kể cả khi có query string) — thumbnail video của ads không được vào <img>.
 */
export function safeImageUrl(value: unknown): string {
  const raw = String(value || "").trim();
  const http = safeHttpUrl(raw);
  if (http) {
    try {
      return VIDEO_EXTENSION.test(new URL(http).pathname) ? "" : http;
    } catch {
      return "";
    }
  }
  if (/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(raw)) return raw;
  if (/^data:image\/svg\+xml;(?:charset=UTF-8,|base64,)[\s\S]+$/i.test(raw)) return raw;
  return "";
}

/** Ảnh placeholder SVG nội bộ (data URI) khi chưa có ảnh thật. */
export function placeholderImage(label: string, accent: string): string {
  const color = safeColor(accent);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">',
    '<rect width="1200" height="900" fill="#eef2ff"/>',
    '<circle cx="970" cy="130" r="190" fill="' + color + '" opacity="0.14"/>',
    '<circle cx="120" cy="790" r="220" fill="' + color + '" opacity="0.10"/>',
    '<rect x="300" y="210" width="600" height="430" rx="42" fill="#ffffff" stroke="#dbe2f1" stroke-width="4"/>',
    '<rect x="365" y="285" width="470" height="72" rx="20" fill="' + color + '"/>',
    '<rect x="365" y="400" width="205" height="150" rx="24" fill="#e8edf8"/>',
    '<rect x="600" y="400" width="235" height="150" rx="24" fill="#e8edf8"/>',
    '<path d="M430 210c25-70 90-105 170-105s145 35 170 105" fill="none" stroke="' + color + '" stroke-width="24" stroke-linecap="round"/>',
    '<text x="600" y="725" text-anchor="middle" font-family="Arial, sans-serif" font-size="38" font-weight="700" fill="#172033">' + escapeHtml(label) + "</text>",
    '<text x="600" y="780" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" fill="#5b667a">Thay bằng ảnh thật của user</text>',
    "</svg>",
  ].join("");
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
}

function cleanLines(value: string, limit: number): string[] {
  return String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, limit || 12);
}

function splitPair(line: string): { title: string; body: string } {
  const index = line.indexOf("|");
  if (index < 0) return { title: line.trim(), body: "" };
  return { title: line.slice(0, index).trim(), body: line.slice(index + 1).trim() };
}

function sanitizedOrder(order: readonly string[] | undefined): LandingSectionId[] {
  const result: LandingSectionId[] = [];
  (Array.isArray(order) ? order : []).forEach((id) => {
    if (LANDING_SECTION_IDS.includes(id as LandingSectionId) && !result.includes(id as LandingSectionId)) {
      result.push(id as LandingSectionId);
    }
  });
  LANDING_SECTION_IDS.forEach((id) => {
    if (!result.includes(id)) result.push(id);
  });
  return result;
}

type BaseOverrides = Omit<LandingState, "sampleNotice" | "sectionOrder" | "enabledSections"> &
  Partial<Pick<LandingState, "sampleNotice" | "sectionOrder" | "enabledSections">>;

function baseState(values: BaseOverrides): LandingState {
  return {
    sampleNotice: true,
    sectionOrder: LANDING_SECTION_IDS.slice(),
    enabledSections: { benefits: true, details: true, offer: true, faq: true, action: true },
    ...values,
  };
}

/** Placeholder chung — không giá/giảm/đánh giá/đã bán/voucher bịa. */
const conceptDefaults = {
  price: "[Giá do user nhập]",
  oldPrice: "[Giá gạch do user nhập]",
  discount: "[Mức giảm]",
  countdown: "00|00|00|00",
  proof: "[Đánh giá do user nhập] · [Số đã bán do user nhập]",
  reviews:
    "Khách hàng mẫu 1 | [Nội dung đánh giá thật do user nhập]\nKhách hàng mẫu 2 | [Nội dung đánh giá thật do user nhập]\nKhách hàng mẫu 3 | [Nội dung đánh giá thật do user nhập]",
  extraNote: "[Voucher do user nhập] | [Thông tin vận chuyển do user nhập]",
  contact: "[Liên hệ do user nhập]",
  offerNote: "[Ưu đãi và điều kiện áp dụng do user nhập]",
  image2Url: "",
  image3Url: "",
};

const TEMPLATE_FACTORIES: Record<LandingTemplateId, () => LandingState> = {
  "cod-co-dien": () =>
    baseState({
      ...conceptDefaults,
      templateId: "cod-co-dien",
      concept: "classic",
      accent: "#0e7a3d",
      sectionLabels: { benefits: "Lợi ích", details: "Chi tiết", offer: "Đánh giá (user nhập)", faq: "Chính sách / ghi chú", action: "Form đặt hàng" },
      product: "Sản phẩm gia dụng mẫu",
      eyebrow: "Dòng giới thiệu ngắn do user nhập",
      headline: "TIÊU ĐỀ SẢN PHẨM MẪU\nDỄ DÙNG MỖI NGÀY",
      description: "Mô tả mẫu. User thay ảnh, thông số, giá và chính sách thật trước khi xuất bản.",
      cta: "ĐẶT HÀNG NGAY",
      imageUrl: placeholderImage("ẢNH SẢN PHẨM MẪU", "#0e7a3d"),
      imageAlt: "Ảnh sản phẩm mẫu",
      benefits: "Lợi ích mẫu 1 | Mô tả ngắn do user nhập.\nLợi ích mẫu 2 | Mô tả ngắn do user nhập.\nLợi ích mẫu 3 | Mô tả ngắn do user nhập.\nLợi ích mẫu 4 | Mô tả ngắn do user nhập.",
      detailsTitle: "THÔNG TIN CHI TIẾT",
      details: "Chất liệu/kích thước: [user nhập]\nMàu sắc/phiên bản: [user nhập]\nHướng dẫn sử dụng: [user nhập]\nNội dung trong hộp: [user nhập]",
      combos: "1 sản phẩm — [giá] + [phí ship]\n2 sản phẩm — [giá] + [quà/ship nếu có]\n3 sản phẩm — [giá] + [quà/ship nếu có]\n4 sản phẩm — [giá] + [quà/ship nếu có]",
      faq: "[Chính sách giao hàng do user nhập]\n[Chính sách kiểm tra/đổi trả do user nhập]\n[Thông tin hỗ trợ do user nhập]",
    }),
  "cao-cap-serif": () =>
    baseState({
      ...conceptDefaults,
      templateId: "cao-cap-serif",
      concept: "premium",
      accent: "#c99700",
      sectionOrder: ["benefits", "details", "offer", "action", "faq"],
      sectionLabels: { benefits: "Video & tính năng", details: "Ý nghĩa & chất lượng", offer: "Ưu đãi / countdown", faq: "Bình luận (user nhập)", action: "Form đặt hàng" },
      product: "Sản phẩm trang trí mẫu",
      eyebrow: "Thiết kế tinh tế — nội dung mẫu",
      headline: "Điểm nhấn ấm áp cho không gian sống",
      description: "Giới thiệu mẫu bằng giọng serif. User thay câu chuyện, chất liệu, kích thước và chính sách thật.",
      cta: "ĐẶT HÀNG NGAY",
      imageUrl: placeholderImage("ẢNH SẢN PHẨM MẪU", "#c99700"),
      imageAlt: "Ảnh sản phẩm mẫu",
      benefits: "Thiết kế | Mô tả tính năng do user nhập.\nChất liệu | Mô tả tính năng do user nhập.\nCách dùng | Mô tả tính năng do user nhập.\nBảo quản | Mô tả tính năng do user nhập.",
      detailsTitle: "Ý nghĩa và chi tiết",
      details: "[Ý nghĩa sản phẩm do user nhập]\n[Kích thước và phiên bản do user nhập]\n[Chất lượng/thiết kế do user nhập]\n[Nội dung trong hộp do user nhập]",
      combos: "1 sản phẩm — [giá] + [phí ship]\n2 sản phẩm — [giá] + [quà/ship nếu có]",
      faq: "[Chính sách giao hàng do user nhập]\n[Chính sách đổi trả do user nhập]",
    }),
  "flash-sale": () =>
    baseState({
      ...conceptDefaults,
      templateId: "flash-sale",
      concept: "flash",
      accent: "#ee2a35",
      sectionLabels: { benefits: "Mô tả", details: "Đánh giá (user nhập)", offer: "Hướng dẫn & chính sách", faq: "Video", action: "Form đặt hàng" },
      product: "Sản phẩm mẫu trên sàn",
      eyebrow: "FLASH SALE MẪU",
      headline: "Tên sản phẩm mẫu — phiên bản và kích thước do user nhập",
      description: "Mô tả mẫu. Đánh giá, số đã bán, voucher, giá và chính sách phải do user nhập từ dữ liệu thật.",
      offerNote: "[Điều kiện ưu đãi do user nhập]",
      cta: "MUA NGAY",
      imageUrl: placeholderImage("ẢNH SẢN PHẨM MẪU", "#ee2a35"),
      imageAlt: "Ảnh sản phẩm mẫu",
      benefits: "Đặc điểm mẫu 1 | Mô tả do user nhập.\nĐặc điểm mẫu 2 | Mô tả do user nhập.\nĐặc điểm mẫu 3 | Mô tả do user nhập.\nĐặc điểm mẫu 4 | Mô tả do user nhập.",
      detailsTitle: "HƯỚNG DẪN SỬ DỤNG",
      details: "Bước 1: [user nhập]\nBước 2: [user nhập]\nBước 3: [user nhập]\nLưu ý: [user nhập]",
      combos: "1 sản phẩm — [giá] + [phí ship]\n2 sản phẩm — [giá] + [quà/ship nếu có]\n3 sản phẩm — [giá] + [quà/ship nếu có]\n4 sản phẩm — [giá] + [quà/ship nếu có]",
      faq: "[Chính sách giao hàng do user nhập]\n[Chính sách kiểm tra/đổi trả do user nhập]\n[Thông tin hỗ trợ do user nhập]",
    }),
};

export function createTemplateState(id?: string | null): LandingState {
  const factory = id ? TEMPLATE_FACTORIES[id as LandingTemplateId] : undefined;
  return (factory || TEMPLATE_FACTORIES["cod-co-dien"])();
}

function cleanSupplied(value: string | null | undefined, limit: number): string {
  return String(value == null ? "" : value).trim().slice(0, limit);
}

/**
 * State khởi đầu từ một sản phẩm Winning: chỉ điền trường thật được cấp
 * (tên/tiêu đề/mô tả/ngành/ảnh). Giá, giảm, đánh giá, combo, chính sách,
 * liên hệ giữ placeholder — không bịa. Ảnh hợp lệ (http/https, không phải
 * video) đi vào hero + 2 slot ảnh section; ảnh thiếu/video/URL xấu thì giữ
 * placeholder. `industry` (nếu có) thành dòng giới thiệu ngắn — caller nên
 * truyền nhãn đọc được, không phải slug.
 */
export function stateFromWinningProduct(
  input: WinningProductInput,
  templateId: LandingTemplateId = "cod-co-dien"
): LandingState {
  const state = createTemplateState(templateId);
  const productName = cleanSupplied(input?.productName, 200);
  const title = cleanSupplied(input?.title, 200);
  const description = cleanSupplied(input?.description, 1000);
  const industry = cleanSupplied(input?.industry, 120);
  const image = safeImageUrl(input?.imageUrl || "");

  if (productName || title) {
    state.product = productName || title;
    state.headline = title || productName;
  }
  if (description) state.description = description;
  if (industry) state.eyebrow = industry;
  if (image) {
    state.imageUrl = image;
    state.image2Url = image;
    state.image3Url = image;
    state.imageAlt = state.product;
  }
  return state;
}

function renderConceptLanding(state: LandingState): string {
  const accent = safeColor(state.accent);
  const enabled = state.enabledSections;
  const image = safeImageUrl(state.imageUrl) || placeholderImage("ẢNH MẪU", accent);
  const image2 = safeImageUrl(state.image2Url) || placeholderImage("ẢNH SECTION 1", accent);
  const image3 = safeImageUrl(state.image3Url) || placeholderImage("ẢNH SECTION 2", accent);
  const href = enabled.action === false ? "#thong-tin-lien-he" : "#dang-ky";
  const cta = (cls?: string, label?: string) => '<a class="cta ' + (cls || "") + '" href="' + href + '">' + escapeHtml(label || state.cta || "ĐẶT HÀNG NGAY") + '</a>';
  const benefits = cleanLines(state.benefits, 8).map(splitPair);
  const reviews = cleanLines(state.reviews, 6).map(splitPair);
  const detailLines = cleanLines(state.details, 10);
  const policyLines = cleanLines(state.faq, 8);
  const countdown = (round: boolean) => {
    const values = String(state.countdown || "00|00|00|00").split(/[|,]/).map((v) => v.trim()).filter(Boolean);
    while (values.length < 4) values.push("00");
    return '<div class="countdown' + (round ? ' round' : '') + '" aria-label="Khối countdown hiển thị mẫu">' +
      ["Ngày", "Giờ", "Phút", "Giây"].map((label, i) => '<span><strong>' + escapeHtml((values[i] ?? "00").slice(0, 3)) + '</strong><small>' + label + '</small></span>').join("") +
      '</div><p class="count-note">Countdown hiển thị mẫu — thay bằng phần tử countdown LadiPage sau import.</p>';
  };
  const carousel = () => '<div class="carousel"><span class="arrow" aria-hidden="true">‹</span><img src="' + escapeHtml(image) + '" alt="' + escapeHtml(state.imageAlt || state.product) + '"><span class="arrow" aria-hidden="true">›</span></div>' +
    '<div class="thumbs">' + [image, image2, image3, image2, image].map((src, i) => '<img src="' + escapeHtml(src) + '" alt="Ảnh xem trước mẫu ' + (i + 1) + '">').join("") + '</div>';
  const video = () => '<div class="video-slot" role="img" aria-label="Vị trí video thay thế"><span class="play">▶</span><strong>SLOT VIDEO</strong><small>Thay bằng phần tử video trong LadiPage</small></div>';
  const checklist = (items: Array<{ title: string; body?: string }>, cls?: string) => '<ul class="checklist ' + (cls || "") + '">' + items.map((item) => '<li><span>✓</span><div><strong>' + escapeHtml(item.title) + '</strong>' + (item.body ? '<p>' + escapeHtml(item.body) + '</p>' : '') + '</div></li>').join("") + '</ul>';
  const reviewCards = (comments: boolean) => '<div class="' + (comments ? 'comments' : 'reviews') + '">' + reviews.map((item) =>
    '<article>' + (comments ? '<span class="avatar" aria-hidden="true">KH</span>' : '') + '<div><strong>' + escapeHtml(item.title) + '</strong><p>' + escapeHtml(item.body || "[Nội dung đánh giá thật do user nhập]") + '</p></div></article>').join("") + '</div>';
  const priceLine = (cls?: string) => '<p class="price ' + (cls || "") + '">' + escapeHtml(state.price) + '</p><p class="old-price"><s>' + escapeHtml(state.oldPrice) + '</s> <span class="discount">' + escapeHtml(state.discount) + '</span></p>';
  const pageBg = state.concept === "classic" ? "#f3ecc3" : state.concept === "premium" ? "#fff6dc" : "#fdeba8";
  const formBg = state.concept === "classic" ? "#fff3b0" : state.concept === "premium" ? "#fff0c2" : "#45c8d8";
  const form = (cls: string) => '<section class="order ' + cls + '" id="dang-ky" style="background-color:' + formBg + ';"><div class="form-card"><h2>ĐẶT HÀNG</h2><p class="center muted">' + escapeHtml(state.offerNote) + '</p>' + countdown(false) +
    '<form method="post" action="#">' +
    '<label for="ho-ten">Họ và tên *</label><input id="ho-ten" name="ho_ten" type="text" autocomplete="name" placeholder="Nhập họ và tên" required>' +
    '<label for="so-dien-thoai">Số điện thoại *</label><input id="so-dien-thoai" name="so_dien_thoai" type="tel" autocomplete="tel" placeholder="Nhập số điện thoại" required>' +
    '<label for="dia-chi">Địa chỉ nhận hàng *</label><input id="dia-chi" name="dia_chi" type="text" autocomplete="street-address" placeholder="Nhập địa chỉ đầy đủ" required>' +
    '<fieldset><legend>Chọn combo *</legend>' + cleanLines(state.combos, 8).map((item, i) =>
      '<label class="radio"><input type="radio" name="combo" value="' + escapeHtml(item) + '" required' + (i === 0 ? ' checked' : '') + '><span>' + escapeHtml(item) + '</span></label>').join("") + '</fieldset>' +
    '<button class="cta submit" type="submit">' + escapeHtml(state.cta || "ĐẶT HÀNG NGAY") + '</button></form>' +
    '<p class="form-note">Vui lòng nhập đúng số điện thoại. [Chính sách kiểm tra hàng do user xác nhận.] Sau import cần cấu hình kênh lưu data trong LadiPage.</p></div></section>';
  const footer = '<footer id="thong-tin-lien-he" style="background-color:#1b2a4a;"><strong>' + escapeHtml(state.product) + '</strong><div class="footer-grid"><p>Hỗ trợ khách hàng<br>' + escapeHtml(state.contact) + '</p><p>[Địa chỉ/chính sách do user nhập]</p></div></footer>';

  let hero = "";
  let sections: Partial<Record<LandingSectionId, () => string>> = {};
  let sticky = "";
  if (state.concept === "classic") {
    hero = '<section class="hero classic-hero" style="background-color:#f3ecc3;"><h1>' + textWithBreaks(state.headline) + '</h1><p class="tagline">' + escapeHtml(state.eyebrow) + '</p>' + carousel() +
      checklist(benefits.slice(0, 3), "lime") + video() + '<div class="sale">' + priceLine() + countdown(false) + cta() + '</div></section>';
    sections = {
      benefits: () => '<section class="block" id="loi-ich" style="background-color:#f3ecc3;"><h2 class="red">LỢI ÍCH NỔI BẬT</h2>' + checklist(benefits.slice(0, 4)) + '<img class="section-img" src="' + escapeHtml(image2) + '" alt="Ảnh lợi ích mẫu"></section>',
      details: () => '<section class="block" id="chi-tiet" style="background-color:#f3ecc3;"><h2>' + escapeHtml(state.detailsTitle) + '</h2><div class="gray-box"><ul>' + detailLines.map((v) => '<li>' + escapeHtml(v) + '</li>').join("") + '</ul></div><img class="section-img" src="' + escapeHtml(image3) + '" alt="Ảnh chi tiết mẫu"></section>',
      offer: () => '<section class="block" id="danh-gia" style="background-color:#f3ecc3;"><h2 class="red">ĐÁNH GIÁ DO USER NHẬP</h2><p class="center muted">' + escapeHtml(state.proof) + '</p>' + reviewCards(false) + cta() + '</section>',
      faq: () => '<section class="block" id="chinh-sach" style="background-color:#f3ecc3;"><h2>CHÍNH SÁCH</h2>' + checklist(policyLines.map((title) => ({ title }))) + '</section>',
      action: () => form("classic-form")
    };
    sticky = '<div class="sticky classic-sticky"><strong>' + escapeHtml(state.discount) + '</strong>' + cta("blue") + '</div>';
  } else if (state.concept === "premium") {
    hero = '<header class="premium-head" style="background-color:#ffebd1;background:linear-gradient(135deg,#ffe0bd,#fff0d6);"><div><strong>' + escapeHtml(state.eyebrow) + '</strong><p>' + escapeHtml(state.offerNote) + '</p></div>' + countdown(true) + '</header>' +
      '<section class="hero premium-hero" style="background-color:#fff6dc;"><div class="price-row"><div>' + priceLine("orange") + '</div>' + cta("sky", "ĐẶT NGAY") + '</div>' +
      '<img class="hero-square" src="' + escapeHtml(image) + '" alt="' + escapeHtml(state.imageAlt || state.product) + '">' +
      '<h1>' + textWithBreaks(state.headline) + '</h1><p class="serif-sub">' + escapeHtml(state.description) + '</p>' + cta() +
      '<div class="sale">' + priceLine("orange") + '<p class="saving">[Mức tiết kiệm do user nhập]</p>' + cta("wide") + countdown(false) + cta() + '</div></section>';
    sections = {
      benefits: () => '<section class="block" id="loi-ich" style="background-color:#fff6dc;">' + video() + '<h2>Giới thiệu</h2><p class="center">' + escapeHtml(state.description) + '</p><img class="section-img rounded" src="' + escapeHtml(image2) + '" alt="Ảnh giới thiệu mẫu">' +
        benefits.slice(0, 4).map((item, i) => '<article class="feature' + (i % 2 ? ' reverse' : '') + '"><div><span class="big-number">' + (i + 1) + '</span><h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.body) + '</p></div><img src="' + escapeHtml(i % 2 ? image3 : image2) + '" alt="Ảnh tính năng mẫu ' + (i + 1) + '"></article>').join("") + '</section>',
      details: () => '<section class="block" id="chi-tiet" style="background-color:#fff6dc;"><h2>' + escapeHtml(state.detailsTitle) + '</h2><ul class="plain">' + detailLines.map((v) => '<li>' + escapeHtml(v) + '</li>').join("") + '</ul><img class="section-img rounded" src="' + escapeHtml(image3) + '" alt="Ảnh chi tiết mẫu"><h2>Chất lượng &amp; thiết kế</h2><p class="center">[Thông tin thật do user nhập]</p><img class="section-img rounded" src="' + escapeHtml(image2) + '" alt="Ảnh chất lượng mẫu"></section>',
      offer: () => '<section class="block center" id="uu-dai" style="background-color:#fff6dc;">' + priceLine("orange") + countdown(false) + cta() + '</section>',
      faq: () => '<section class="block" id="binh-luan" style="background-color:#fff6dc;"><h2>Bình luận do user nhập</h2><p class="center muted">' + escapeHtml(state.proof) + '</p>' + reviewCards(true) + '</section>',
      action: () => form("premium-form")
    };
    sticky = '<div class="sticky premium-sticky"><img src="' + escapeHtml(image) + '" alt=""><span>' + escapeHtml(state.offerNote) + '</span>' + cta() + '</div>';
  } else {
    const extra = splitPair(state.extraNote || "");
    hero = '<section class="hero flash-hero" style="background-color:#fdeba8;">' + carousel() + '<p class="badge-line"><span class="discount">' + escapeHtml(state.discount) + '</span></p>' +
      '<div class="flash-band"><div><strong>' + escapeHtml(state.eyebrow) + '</strong><p class="flash-price">' + escapeHtml(state.price) + '</p><s>' + escapeHtml(state.oldPrice) + '</s></div><div class="flash-count">' + countdown(false) + '</div></div>' +
      '<h1>' + textWithBreaks(state.headline) + '</h1><p class="proof">' + escapeHtml(state.proof) + ' · [Ship do user nhập]</p>' +
      '<div class="voucher"><span>' + escapeHtml(extra.title) + '</span><a href="' + href + '">Nhận</a></div><p class="shipping">' + escapeHtml(extra.body || "[Thông tin vận chuyển do user nhập]") + '</p></section>';
    sections = {
      benefits: () => '<section class="block white" id="mo-ta" style="background-color:#ffffff;"><h2 class="left">MÔ TẢ SẢN PHẨM</h2><p>' + escapeHtml(state.description) + '</p>' + checklist(benefits) + '<img class="section-img tall" src="' + escapeHtml(image2) + '" alt="Ảnh mô tả mẫu"></section>',
      details: () => '<section class="block white" id="danh-gia" style="background-color:#ffffff;"><h2 class="left">ĐÁNH GIÁ DO USER NHẬP</h2><p class="muted">' + escapeHtml(state.proof) + '</p>' + reviewCards(false) + '</section>',
      offer: () => '<section class="block white" id="huong-dan" style="background-color:#ffffff;"><h2 class="left">' + escapeHtml(state.detailsTitle) + '</h2><ol class="steps">' + detailLines.map((v) => '<li>' + escapeHtml(v) + '</li>').join("") + '</ol><h2 class="left">CHÍNH SÁCH</h2>' + checklist(policyLines.map((title) => ({ title }))) + '</section>',
      faq: () => '<section class="block white" id="video" style="background-color:#ffffff;">' + video() + '</section>',
      action: () => form("flash-form")
    };
    sticky = '<div class="sticky flash-sticky"><span>Shop</span><span>Chat</span><a class="cart" href="' + href + '">Giỏ hàng</a>' + cta("pink", "Mua ngay") + '</div>';
  }

  const body = sanitizedOrder(state.sectionOrder)
    .map((id) => (enabled[id] === false ? "" : sections[id]?.() ?? ""))
    .filter(Boolean)
    .join("\n");
  const css = `
    *{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#e7e7e7;color:#20242a;font-family:Arial,Helvetica,sans-serif;line-height:1.5;padding-bottom:82px}
    .page{width:100%;max-width:420px;margin:0 auto;background:${pageBg};overflow:hidden;box-shadow:0 0 24px rgba(0,0,0,.12)}
    img{display:block;max-width:100%}.sample{background:#172033;color:#fff;text-align:center;padding:8px 12px;font-size:12px;font-weight:700}
    h1,h2,h3{line-height:1.2;margin:0 0 14px;overflow-wrap:anywhere}h1{font-size:28px;font-weight:900;text-align:center}h2{font-size:24px;font-weight:900;text-align:center}h2.left{text-align:left;font-size:20px}
    p{margin:0 0 12px}.center{text-align:center}.muted{color:#626873;font-size:14px}.red{color:#f40009}.hero,.block{padding:20px 14px;background-color:${pageBg}}.block{border-top:1px solid rgba(0,0,0,.06)}.white{background-color:#fff;margin-top:8px}
    .classic-hero h1{color:${accent};text-transform:uppercase}.tagline{text-align:center;color:#f40009;font-weight:800;font-size:17px}
    .carousel{display:flex;align-items:center;gap:2px;margin:14px -8px 8px}.carousel img{width:calc(100% - 44px);height:330px;object-fit:cover;background:#fff}.arrow{width:20px;text-align:center;font-size:34px;font-weight:700;color:#555}
    .thumbs{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:16px}.thumbs img{width:100%;height:66px;object-fit:cover;border:2px solid #fff}
    .checklist{list-style:none;padding:0;margin:14px 0}.checklist li{display:flex;gap:10px;align-items:flex-start;padding:8px 0}.checklist li>span{flex:0 0 24px;height:24px;border-radius:50%;background:${accent};color:#fff;text-align:center;font-weight:900}.checklist.lime li>span{background:#7ed321;color:#173b00}.checklist p{color:#555d66;margin:2px 0 0}
    .video-slot{aspect-ratio:16/9;background:#263238;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;margin:18px 0;text-align:center}.play{width:54px;height:54px;border-radius:50%;background:#f40009;display:grid;place-items:center;font-size:22px}.video-slot small{color:#cfd8dc}
    .sale{text-align:center;padding:10px 0}.price{font-size:32px;line-height:1.1;font-weight:900;color:#f40009;margin:8px 0 2px;overflow-wrap:anywhere}.price.orange{color:#f28c00}.old-price{color:#666;line-height:1.7}.discount{display:inline-block;white-space:nowrap;vertical-align:middle;background:#f40009;color:#fff;border-radius:5px;padding:2px 7px;font-weight:900;font-size:13px}
    .countdown{display:flex;justify-content:center;gap:7px;margin:12px 0 3px}.countdown span{background:#fff;border:1px solid #ddd;border-radius:7px;min-width:56px;padding:6px 4px;text-align:center}.countdown strong{display:block;font-size:21px;line-height:1}.countdown small{font-size:10px;text-transform:uppercase}.countdown.round span{border-radius:50%;width:52px;height:52px;min-width:52px;padding-top:9px}.count-note{text-align:center;font-size:10px;color:#777;margin:2px 0 10px}
    .cta{display:block;background:#e8000d;color:#fff;border:0;border-radius:999px;padding:15px 18px;margin:12px auto;text-align:center;text-decoration:none;font-size:17px;font-weight:900;cursor:pointer;width:100%}.cta.blue{background:#0047bb}.cta.sky{background:#0090ff}.cta.pink{background:#ff0a6b;border-radius:4px}.cta.wide{padding:17px}
    .section-img{width:100%;aspect-ratio:4/3;object-fit:cover;margin:16px 0}.section-img.tall{aspect-ratio:3/4}.rounded{border-radius:18px}.gray-box{background:#eceff1;border-radius:14px;padding:16px 18px}.gray-box ul,.plain{margin:0;padding-left:20px}.gray-box li,.plain li{padding:5px 0}
    .reviews article,.comments article{background:#fff;border-radius:12px;padding:15px;margin:10px 0;text-align:left;box-shadow:0 2px 8px rgba(0,0,0,.06)}.reviews p,.comments p{margin:5px 0 0;color:#555}.comments article{display:flex;gap:12px}.avatar{flex:0 0 44px;height:44px;border-radius:50%;background:#f3d7a0;display:grid;place-items:center;font-weight:800;color:#7a5600}
    .order{padding:18px 12px}.classic-form{background:#fff3b0}.flash-form{background:#45c8d8}.premium-form{background:#fff0c2}.form-card{background:#fff;border:3px solid #f40009;border-radius:16px;padding:20px 16px}.premium-form .form-card{border:1px solid #e4c66a;box-shadow:0 8px 24px rgba(120,80,0,.12)}
    form label{display:block;font-weight:800;font-size:14px;margin:12px 0 5px}form input[type=text],form input[type=tel]{width:100%;height:48px;border:1px solid #c9ced6;border-radius:8px;padding:10px 12px;font:inherit}fieldset{border:0;padding:0;margin:16px 0 4px}legend{font-weight:900}.radio{display:flex!important;gap:9px;align-items:flex-start;border:1px solid #d8dde5;border-radius:9px;padding:11px;margin:8px 0!important;font-weight:600!important}.radio input{margin-top:3px;accent-color:#e8000d}.form-note{font-size:12px;color:#666;text-align:center}
    footer{background:#1b2a4a;color:#fff;padding:24px 16px}footer>strong{font-size:18px}.footer-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:14px;font-size:13px;color:#d6deee}
    .sticky{position:fixed;left:50%;transform:translateX(-50%);bottom:0;width:min(420px,100%);min-height:68px;z-index:10;display:flex;align-items:center;gap:10px;padding:8px 12px}.sticky .cta{margin:0;width:auto;flex:1;padding:12px}.classic-sticky{background:#7ed321}.classic-sticky strong{color:#d40000;font-size:19px}
    .premium-head{background-color:#ffebd1;background:linear-gradient(135deg,#ffe0bd,#fff0d6);padding:16px 12px;text-align:center}.premium-head .countdown{gap:5px}.premium-hero h1,.premium-hero h2,.block h2{font-family:inherit}
    .concept-premium h1,.concept-premium h2,.concept-premium h3,.serif-sub{font-family:Georgia,"Times New Roman",serif}.concept-premium h1,.concept-premium h2{color:#d40000}.concept-premium h1{font-size:30px}.serif-sub{text-align:center;font-style:italic;font-size:17px}.hero-square{width:100%;aspect-ratio:1;object-fit:cover;border-radius:18px;margin:14px 0}.price-row{display:flex;gap:12px;align-items:center}.price-row>div{flex:1;min-width:0}.price-row .cta{width:132px;margin:0}.saving{color:${accent};font-weight:800}
    .feature{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:center;margin:22px 0}.feature.reverse div{order:2}.feature img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px}.big-number{font-family:Georgia,serif;font-size:46px;color:${accent};font-weight:700}.feature p{font-family:Georgia,serif;font-style:italic}
    .premium-sticky{background:linear-gradient(90deg,#ffc400,#ff8a00)}.premium-sticky img{width:48px;height:48px;object-fit:cover;border-radius:8px}.premium-sticky span{flex:1;font-size:11px;font-weight:700;min-width:0}.premium-sticky .cta{flex:0 0 128px}
    .flash-hero{padding-top:8px}.flash-hero h1{text-align:left;font-size:20px;margin-top:14px}.badge-line{text-align:right;margin:0}.flash-band{display:grid;grid-template-columns:1.1fr 1fr;margin:8px -14px 0}.flash-band>div:first-child{background:${accent};color:#fff;padding:12px}.flash-count{background:#ffc400;padding:8px 5px}.flash-price{font-size:25px;font-weight:900;margin:3px 0}.flash-count .countdown{gap:3px}.flash-count .countdown span{min-width:38px;padding:5px 2px}.flash-count .countdown strong{font-size:16px}.flash-count .count-note{font-size:8px}
    .proof{font-size:13px;color:#555}.voucher{background:#ff9e8a;border-radius:8px;padding:12px;display:flex;justify-content:space-between;gap:10px;align-items:center;font-weight:800}.voucher a{background:#fff;color:#d40000;border-radius:5px;padding:6px 12px;text-decoration:none}.shipping{font-size:13px;padding:10px 2px}.steps li{padding:7px 0}
    .flash-sticky{background:#fff;box-shadow:0 -2px 12px rgba(0,0,0,.12);font-size:12px}.flash-sticky .cart{border:1px solid #ff0a6b;color:#ff0a6b;border-radius:4px;padding:11px 8px;text-decoration:none;font-weight:800;white-space:nowrap}.flash-sticky .cta{font-size:14px}
    @media(max-width:360px){.countdown span{min-width:50px}.premium-sticky span{display:none}.price{font-size:28px}.flash-band{grid-template-columns:1fr}.flash-count .countdown span{min-width:54px}}
  `;
  return '<!doctype html>\n<html lang="vi">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + escapeHtml(state.product || "Landing page") + '</title>\n<meta name="description" content="' + escapeHtml(String(state.description || "").replace(/\s+/g, " ").slice(0, 180)) + '">\n' +
    '<style>' + css + '</style>\n</head>\n<body class="concept-' + state.concept + '">\n<div class="page">\n' +
    (state.sampleNotice ? '<div class="sample" style="background-color:#172033;">DỮ LIỆU MẪU — thay ảnh, giá, đánh giá, chính sách và liên hệ thật</div>\n' : '') +
    '<main>\n' + hero + '\n' + body + '\n</main>\n' + footer + '\n</div>\n' + sticky + '\n</body>\n</html>\n';
}

/**
 * Render HTML hoàn chỉnh từ state (thiếu trường nào lấy mặc định của
 * template đó; templateId lạ rơi về cod-co-dien). templateId/concept luôn
 * lấy từ template gốc để state lệch không render sai concept.
 */
export function renderLanding(input?: Partial<LandingState> | null): string {
  const base = createTemplateState(input?.templateId);
  const state: LandingState = {
    ...base,
    ...(input || {}),
    templateId: base.templateId,
    concept: base.concept,
    enabledSections: { ...base.enabledSections, ...(input?.enabledSections || {}) },
    sectionLabels: { ...base.sectionLabels, ...(input?.sectionLabels || {}) },
    sectionOrder: input?.sectionOrder ? sanitizedOrder(input.sectionOrder) : base.sectionOrder,
  };
  return renderConceptLanding(state);
}
