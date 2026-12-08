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
bash tools/build-production.sh
bash tools/start-production.sh
```

Script build chạy lần lượt backend rồi frontend, dừng ngay nếu một bước lỗi. Script start kiểm tra bản build, cấu hình HTTPS và bộ quản lý tiến trình, sau đó chạy cả hai ở chế độ production. Frontend lắng nghe `127.0.0.1:3000`, backend `127.0.0.1:3001`. Nhấn Ctrl+C hoặc một tiến trình thoát sẽ dừng cả hai. Chạy bằng tài khoản thường, không dùng sudo. Hai script tự tìm gốc dự án nên cũng có thể chạy từ thư mục tools.

Giữ `APP_ORIGIN` đúng URL Cloudflare, `COOKIE_SECURE=true`, `TRUST_PROXY=true` trong backend/.env. Các giá trị DB và khóa phiên được giữ nguyên. Frontend/.env vẫn dùng `BACKEND_ORIGIN=http://127.0.0.1:3001`. Dữ liệu demo giữ cờ DEMO_MODE và NEXT_PUBLIC_DEMO_MODE do setup sinh để đăng nhập được bằng tài khoản demo. Khi đổi biến NEXT_PUBLIC_ phải build lại frontend.

Build không tự chạy server, không tạo hay xóa database và không tự cài dependency. Start không build lại mã nguồn và không quản lý PostgreSQL/cloudflared. Các tiến trình vẫn chạy trong phiên terminal hiện tại, chưa được đăng ký tự khởi động bằng systemd. Cần build lại và khởi động lại sau khi sửa mã. Chưa có cơ chế chuyển phiên bản không gián đoạn, vì vậy nên dừng bản đang chạy trước khi build đè.

Kiểm tra ngày 08/12/2026: build backend/frontend thành công. Next.js 16.4.4 hiện phát cảnh báo bảo mật, npm audit báo mức moderate và đề xuất Next.js 16.5.1. Cần nâng cấp và kiểm thử trước khi vận hành production. Task thêm script chưa thay đổi dependency. Lần build đầu có thể dừng để hiển thị cảnh báo, lần chạy lại vẫn còn nhắc nâng cấp. Không coi build thành công là đã xử lý lỗ hổng.

- `setup-postgres-ubuntu.sh`: cài/cấu hình PostgreSQL và tạo dữ liệu demo. Chạy bằng tài khoản thường có quyền sudo.
- `uninstall-postgres-ubuntu.sh`: script độc lập để gỡ PostgreSQL cài bằng APT và toàn bộ database của các cluster trong phạm vi chuẩn. Chạy bằng root hoặc sudo. Mặc định chỉ xem trước, phải dùng `--purge-data` và xác nhận mới thực hiện gỡ.

```bash
sudo bash tools/uninstall-postgres-ubuntu.sh --dry-run
sudo bash tools/uninstall-postgres-ubuntu.sh --purge-data
```

Sao lưu và kiểm tra khả năng khôi phục trước khi gỡ. Xem [hướng dẫn Ubuntu](../UBUNTU-DEMO.md) để kiểm tra dịch vụ, hiểu phạm vi gỡ, các đường dẫn tùy biến bị từ chối và cách cài lại.
