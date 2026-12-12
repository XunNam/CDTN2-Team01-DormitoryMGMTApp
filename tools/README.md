# Công cụ kiểm tra bộ đặc tả

Dùng Python3.10+ chuẩn thư viện; không cần pip cho hai script dưới đây. Từ repo root:

```powershell
python tools/build_contract_artifacts.py
python tools/check_specification.py
```

Script build dẫn xuất README API, OpenAPI JSON và request HTTP từ manifest, schemas và các ví dụ operation trong Markdown; không sửa bản dẫn xuất riêng. Script check kiểm tra liên kết, JSON, operation duy nhất, sourcehashSRS và schema/response mẫu. Đây là kiểm tra tài liệu, không là runtime API/DB hoặcNFR.

SQL/tools/build_dictionary.py dùng để cập nhật data dictionary sau thay đổi schema đã được giao. Backend kiểm riêng bằng npm run check. .qa chứa các phụ thuộc/kết quả kiểm tra tạm, không đưa lênGit.

## Công cụ Ubuntu

### Build và chạy production

Sau khi setup thành công, dừng `npm run dev` bằng Ctrl+C rồi chạy tại gốc dự án:

```bash
bash tools/setup-postgres-ubuntu.sh --origin https://[domain]
bash tools/build-production.sh
bash tools/start-production.sh
```

Script build chạy lần lượt backend rồi frontend, dừng ngay nếu một bước lỗi. Script start kiểm tra bản build, cấu hình HTTPS (`APP_ORIGIN=https://...`, `COOKIE_SECURE=true`, `TRUST_PROXY=true`), từ chối `DEMO_MODE=true` hoặc user DB `postgres`, sau đó chạy cả hai ở chế độ production. Frontend lắng nghe `127.0.0.1:3000`, backend `127.0.0.1:3001`. Nhấn Ctrl+C hoặc một tiến trình thoát sẽ dừng cả hai. Chạy bằng tài khoản thường, không dùng sudo cho build/start. Cả 3 script tự tìm gốc dự án nên cũng có thể chạy từ thư mục `tools`. Mặc định khóa Node.js 26 và PostgreSQL 18; truyền `--allow-newer-versions` nếu muốn bỏ qua giới hạn phiên bản (có cảnh báo tương thích).

Giữ `APP_ORIGIN` đúng URL Cloudflare, `COOKIE_SECURE=true`, `TRUST_PROXY=true`, `DEMO_MODE=false` trong `backend/.env`. Các giá trị DB (`dormflow_app`) và khóa phiên được giữ nguyên. Frontend `.env` dùng `BACKEND_ORIGIN=http://127.0.0.1:3001` và `NEXT_PUBLIC_DEMO_MODE=false`. Khi đổi biến `NEXT_PUBLIC_` phải build lại frontend.

Build không tự chạy server, không tạo hay xóa database và không tự cài dependency. Start không build lại mã nguồn và không quản lý PostgreSQL/cloudflared. Các tiến trình vẫn chạy trong phiên terminal hiện tại, chưa được đăng ký tự khởi động bằng systemd. Cần build lại và khởi động lại sau khi sửa mã. Chưa có cơ chế chuyển phiên bản không gián đoạn, vì vậy nên dừng bản đang chạy trước khi build đè.

Ngày 08/12/2026 đã nâng Next.js và eslint-config-next lên 16.5.1, cập nhật lockfile và các dependency lint có bản vá tương thích. npm audit sau nâng cấp không báo lỗ hổng. Giữ chính sách nhắc nâng cấp bảo mật của Next.js bằng experimental.agentUpgrade=security.

Script build xóa dấu xác nhận của lần build cũ trước khi chạy, sau đó kiểm tra backend có tạo server.js và frontend có BUILD_ID mới cùng routes-manifest.json. Nếu Next.js chỉ chạy trình nâng cấp rồi trả mã thoát 0, script vẫn báo lỗi thay vì in Build complete. Dừng ứng dụng trước khi build lại vì các dấu xác nhận cũ bị xóa.

### Cập nhật bản vá lên Ubuntu đang chạy

Sau khi chủ dự án kiểm tra, commit và push các thay đổi từ máy phát triển lên GitHub, dừng bản dev/production đang chạy bằng Ctrl+C. Tại thư mục gốc dự án trên Ubuntu:

```bash
git pull --ff-only
npm --prefix frontend ci
bash tools/build-production.sh
bash tools/start-production.sh
```

Chỉ chạy lệnh tiếp theo khi lệnh trước thành công. Nếu Git báo có thay đổi local gây xung đột, dừng để kiểm tra, không dùng reset/clean để bỏ chúng. Server không cần cài coding agent hay chạy next upgrade. npm ci lấy đúng phiên bản đã chốt trong lockfile. Không cần cài lại PostgreSQL hoặc chạy lại setup DB. Các tệp .env và demo-output hiện có được giữ nguyên.

- `setup-postgres-ubuntu.sh`: cài/cấu hình PostgreSQL và tạo dữ liệu demo. Chạy bằng tài khoản thường có quyền sudo.
- `uninstall-postgres-ubuntu.sh`: script độc lập để gỡ PostgreSQL cài bằng APT và toàn bộ database của các cluster trong phạm vi chuẩn. Chạy bằng root hoặc sudo. Mặc định chỉ xem trước, phải dùng `--purge-data` và xác nhận mới thực hiện gỡ.

```bash
sudo bash tools/uninstall-postgres-ubuntu.sh --dry-run
sudo bash tools/uninstall-postgres-ubuntu.sh --purge-data
```

Sao lưu và kiểm tra khả năng khôi phục trước khi gỡ. Xem [hướng dẫn Ubuntu](../UBUNTU-DEMO.md) để kiểm tra dịch vụ, hiểu phạm vi gỡ, các đường dẫn tùy biến bị từ chối và cách cài lại.

## Công cụ Raspberry Pi OS (64-bit)

Bộ script dành riêng cho **Raspberry Pi chạy hệ điều hành 64-bit (`aarch64`/`arm64`)** (khuyến nghị Raspberry Pi 4 hoặc Raspberry Pi 5 với Raspberry Pi OS Bookworm/Trixie 64-bit, hoặc Ubuntu Server for Raspberry Pi; tối thiểu **2 GB RAM + swap** khi build Next.js, khuyến nghị 4 GB+):

```bash
bash tools/setup-postgres-rpi.sh --origin https://[domain]
bash tools/build-production-rpi.sh
bash tools/start-production-rpi.sh
```

- **Bắt buộc bản 64-bit (`aarch64`):** Cả 3 script từ chối hệ điều hành 32-bit (`armv7l`/`armhf`) vì Node.js 26, Next.js 16 SWC và kho PGDG PostgreSQL 18 không hỗ trợ ARM 32-bit.
- **Kho PGDG `arm64` & bảo mật tương đương bản Ubuntu:** `setup-postgres-rpi.sh` ghim kiến trúc `arch=arm64` cho kho APT PGDG, kiểm tra SHA-256 khóa ký PostgreSQL, tạo role ít quyền `dormflow_app` với mật khẩu 32 byte ngẫu nhiên và tự bật `hostssl` khi PostgreSQL hỗ trợ SSL.
- **Tối ưu bộ nhớ lúc build:** `build-production-rpi.sh` tự đọc `/proc/meminfo` và đặt `NODE_OPTIONS=--max-old-space-size=...` phù hợp nếu Pi có dưới 4 GB RAM (và cảnh báo nếu tổng RAM + swap nhỏ hơn 2 GB).
- **Khóa phiên bản mặc định:** Tương tự bộ script Ubuntu, mặc định khóa **Node.js 26** (`linux-arm64`) và **PostgreSQL 18**; truyền thêm `--allow-newer-versions` nếu muốn chạy trên phiên bản mới hơn (kèm cảnh báo tương thích).
- **Truy cập HTTPS từ ngoài:** Dùng `cloudflared` bản `linux-arm64` trỏ về `http://127.0.0.1:3000`, giữ `APP_ORIGIN=https://[domain]`, `COOKIE_SECURE=true` và `TRUST_PROXY=true`.

