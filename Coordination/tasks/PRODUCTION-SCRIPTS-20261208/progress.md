# Script build và chạy production

OWNER_CONFIRMED ngày 08/12/2026: thêm hai script, một lệnh build backend/frontend và một lệnh khởi động cả hai cùng lúc. Phạm vi tooling, không đổi nghiệp vụ, schema hoặc dependency. Chủ dự án review: Bùi Thế Anh. Không commit/push/triển khai. Task đủ nhỏ để hoàn thiện và kiểm tra trong phiên.

- tools/build-production.sh tự tìm repo, build backend trước frontend, dừng khi một bước lỗi.
- tools/start-production.sh kiểm tra output build, cấu hình backend và concurrently đã cài. Chạy NODE_ENV=production, HOST=127.0.0.1, PORT=3001 cho backend, frontend dùng CLI port 3000. Giữ nguyên .env và database.
- Dùng concurrently có sẵn với kill-others, success all, SIGTERM và timeout 10 giây. Không tạo trình quản lý tiến trình riêng. Không tự khởi động PostgreSQL/cloudflared hay cài systemd.
- Đồng bộ README, UBUNTU-DEMO.md và tools/README.md.

## Kiểm chứng

- Bash syntax hai script PASS.
- 5 test fixture PASS: tự tìm repo, thứ tự build, dừng khi backend build lỗi, từ chối thiếu build/insecure cookie, chuyển đúng env và hai lệnh start cho runner. Các test mock npm/build và runner, không xác nhận DB hay shutdown tiến trình thật.
- Chạy build-production.sh thật trên Windows/Git Bash với Node 26/npm 11: backend build PASS, frontend build PASS ở lần chạy lại. Không khởi động production với database hiện tại. Ubuntu production startup/stop với PostgreSQL thật: NOT_RUN_PENDING_OWNER.
- Lần build đầu bị Next.js SecurityFatalError dừng ở cuối, lần chạy lại thành công nhưng vẫn cảnh báo. npm audit --omit=dev xác nhận Next.js 16.4.4 thuộc các advisory mức moderate, đề xuất 16.5.1. Không tự nâng cấp trong task này. Kết quả audit để trong .qa, không đưa vào Git. Cần nâng cấp và kiểm thử trước khi vận hành production.
- Không báo build thành công là đã vá bảo mật hoặc đã triển khai server.
