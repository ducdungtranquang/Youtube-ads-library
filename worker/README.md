# VidTao worker (free, no paid services)

Tách job VidTao khỏi web process. Web chỉ enqueue `search_cache` pending;
worker claim (lease bằng `updated_at` heartbeat), gọi VidTao với timeout rõ
ràng, xoay account + sticky proxy theo account, luôn ghi completed/error —
không còn pending kẹt im lặng. Không proxy ảnh (bỏ để nhẹ).

## Bật external mode
Web app env:
```
VIDTAO_WORKER_MODE=external
VIDTAO_WORKER_WAKE_URL=https://<worker>.onrender.com/ping   # chỉ Render free
```
Chưa set `external` thì web chạy inline như cũ nhưng đã fix timeout/stale —
deploy code trước, dựng worker sau cũng không vỡ.

Worker env (chỉ trên worker host, không commit):
```
NEXT_PUBLIC_SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
VIDTAO_EMAIL_1=...  VIDTAO_PASSWORD_1=...  VIDTAO_PROXY_1=http://user:pass@host:port
VIDTAO_EMAIL_2=...  VIDTAO_PASSWORD_2=...  VIDTAO_PROXY_2=...
```
Proxy chỉ cho VidTao API, sticky theo account; dùng proxy thì worker host cần
`npm i undici`. Không proxy thì không cần cài gì (Node 20+ là đủ).

## Option A — Render free web service (0đ, yếu nhất)
Dùng `render.yaml` ở root, plan `free`, start `node worker/vidtao-worker.mjs`.
- Bryan đã có uptime ping mỗi 5 phút nên instance gần như không ngủ.
  Ping vào `/ping` (hoặc `/health`): endpoint nhẹ, trả JSON ngay, chỉ trigger
  drain queue async single-flight (tối đa 20 job/lần, một job một lúc) +
  kiểm tra pending stale qua lease heartbeat — không làm việc nặng trong ping.
- Nếu ping ngừng >15 phút thì vẫn ngủ như free tier thường; FE poll
  `/api/cache/status` ping `VIDTAO_WORKER_WAKE_URL` để đánh thức (~1 phút).
- 750 giờ/tháng, 512MB RAM. Job đang chạy mà instance bị spin-down/restart
  thì pending thành stale (>150s không heartbeat) và tự requeue khi FE poll
  tiếp — không mất job, chỉ chậm thêm một vòng.
- Hợp khi traffic thấp; search đầu tiên sau lúc ngủ sẽ chậm ~1 phút + VidTao.

## Option B — Oracle Cloud Always Free VM (0đ, ổn nhất)
ARM VM Always Free chạy 24/7 không ngủ. Clone repo nhánh đã merge, tạo `.env`
(chmod 600), `npm i undici` nếu dùng proxy, rồi:
```
pm2 start worker/ecosystem.config.cjs && pm2 save
```
Đúng 1 instance. Không cần mở port public (đặt `VIDTAO_WORKER_HTTP=0` nếu
không muốn HTTP wake server). Lưu ý: đăng ký Oracle cần thẻ xác minh, region
có thể hết slot ARM, tài khoản free có thể bị thu hồi nếu idle lâu — giữ
worker poll đều là đủ hoạt động.

## Option C — VM/bot sẵn có của Bryan
Như Option B, PM2 1 instance, tránh VM_DB_Core (RAM đã căng). Worker nhẹ
(<400MB), không build Next.js.

## So sánh nhanh
| | Render free | Oracle Always Free | VM/bot nhà |
|---|---|---|---|
| Chi phí | 0 | 0 | 0 (máy sẵn) |
| Ngủ | Có, wake ~1 phút | Không | Không (nếu máy bật) |
| Ổn định | Thấp nhất | Cao | Phụ thuộc điện/mạng nhà |
| RAM | 512MB | Tới 24GB ARM | Tùy máy |
| Rủi ro | Spin-down giữa job (đã có requeue) | Hết slot/thu hồi idle | Máy tắt là dừng |

Khuyến nghị: thử Render free trước vì dựng nhanh; nếu wake chậm gây khó chịu
thì chuyển nguyên worker sang Oracle Always Free, không sửa code.

## Timeout/lease mặc định (env chỉnh được)
`VIDTAO_FETCH_TIMEOUT_MS=240000`, `VIDTAO_JOB_TIMEOUT_MS=300000`,
`VIDTAO_STALE_PENDING_MS=150000`, `VIDTAO_HEARTBEAT_MS=30000`,
`VIDTAO_WORKER_POLL_MS=5000`, `VIDTAO_REQUEST_LIMIT=100`/giờ/account.
