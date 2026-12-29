# Cloudflare image cache proxy (free)

Thumbnail YouTube đi qua Cloudflare Worker + Cache API (TTL 30 ngày), resize/WebP
qua `cf.image` khi khả dụng, lỗi thì fallback ảnh gốc. Render/VidTao worker không
proxy ảnh nữa nên nhẹ. Free tier Workers đủ cho thumbnail; không cần secret.

## Deploy

```bash
cd cloudflare/image-proxy
npx wrangler login
npx wrangler deploy
```

Worker URL dạng `https://yt-image-proxy.<account>.workers.dev`.
Test: mở `https://yt-image-proxy.<account>.workers.dev/?url=https%3A%2F%2Fi.ytimg.com%2Fvi%2FdQw4w9WgXcQ%2Fhqdefault.jpg&w=320`

Muốn domain riêng (vd `img.ads-spy-tool.tech`): Cloudflare Dashboard → Workers →
yt-image-proxy → Settings → Domains & Routes → Add custom domain.

## Bật ở FE

Set env rồi rebuild/redeploy FE (biến NEXT_PUBLIC_* ăn lúc build):

```bash
NEXT_PUBLIC_IMAGE_PROXY_URL=https://yt-image-proxy.<account>.workers.dev
```

Chưa set env: FE dùng URL ảnh gốc như cũ. Proxy lỗi: FE tự retry ảnh gốc,
lỗi nữa mới placeholder.

## Bảo mật

Chỉ HTTPS, host allowlist YouTube/Google (`i.ytimg.com`, `yt3.ggpht.com`,
`*.googleusercontent.com`, `*.ggpht.com`), chặn IP literal/localhost/port lạ/
credentials. Thêm host qua Worker var `ALLOWED_HOSTS` (vd `cdn.example.com,*.example.net`)
rồi deploy lại. Ảnh tối đa 5MB, chỉ nhận content-type `image/*`.
