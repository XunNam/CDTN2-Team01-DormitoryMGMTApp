# Khắc phục runtime dev lệch sau nâng cấp

OWNER_CONFIRMED ngày 08/12/2026: đăng nhập trên npm run dev kẹt ở bước kiểm tra phiên. Console chủ dự án cung cấp báo React 19.3.0-canary-89d7b2b4-20261123 và React DOM 19.3.0-canary-278794d7-20261002 không cùng phiên bản. Có thêm lỗi tải beacon Cloudflare Insights. Phạm vi frontend/tooling, không đổi xác thực backend, API, schema hoặc dữ liệu. Chủ dự án review: Bùi Thế Anh. Không commit/push/triển khai.

## Chẩn đoán

- Cặp React và ReactDOM trực tiếp trong bản cài local đều 19.3.0. Cặp bundled runtime của Next.js 16.5.1 đều canary-89d7b2b4-20261123. Không nhầm các bản canary được Next đóng gói với dependency React stable của ứng dụng.
- Trước khi sửa đã chạy Next dev thật và browser test với auth/me 401 giả lập: trang hydrate và nút đăng nhập enabled bình thường. Không tái hiện được lỗi trên bản cài local đồng bộ.
- Chứng cứ Console xác nhận trình duyệt của server nhận runtime lệch. Chưa xác minh trực tiếp được nguyên nhân nằm ở node_modules, cache dev, cache trình duyệt hay Cloudflare. Không kết luận Next.js 16.5.1 tự đóng gói cặp lệch. Không sửa hoặc nới guard auth/session để che lỗi hydration.

## Thực hiện

- Thêm frontend/tools/prepare-dev.mjs và lifecycle predev. Kiểm tra phiên bản cặp app và cặp bundled React, dừng với hướng dẫn npm ci nếu không khớp.
- Lưu fingerprint runtime dưới .next. Khi fingerprint đổi hoặc chưa có, xóa riêng .next/dev rồi ghi dấu xác nhận mới. Kiểm tra đường dẫn thực trước khi xóa, từ chối cache trỏ ra ngoài frontend và từ chối dọn cache đang có lock dev. Giữ production BUILD_ID, .env và DB.
- Thêm 4 unit test cho cache cũ, giữ cache đúng phiên bản, thay đổi runtime, mismatch và lock. Thêm browser regression cho hydration và phiên ẩn danh. Playwright config hỗ trợ PLAYWRIGHT_DEV=true, vẫn mặc định kiểm tra production.
- UBUNTU-DEMO.md có quy trình dừng ứng dụng, git pull, npm ci, chạy lại dev và làm mới cache browser/Cloudflare nếu còn lệch. Không đổi version React sang canary, không gỡ PostgreSQL.
- Next dev 16.5.1 tự bổ sung block nextjs-agent-upgrade vào frontend/AGENTS.md. Giữ block được tạo tự động, không chỉnh lại chỉ dẫn khác.

## Kiểm chứng

- Frontend lint, typecheck và 98/98 unit test PASS.
- Next.js production build PASS, không ảnh hưởng route production.
- Edge trên Next dev: 2/2 browser test PASS, gồm anonymous session không kẹt và đăng nhập sinh viên chuyển về trang riêng. API giả lập, không dùng PostgreSQL thật.
- Chưa triển khai bản vá lên server hoặc kiểm chứng cache Cloudflare thật. Chưa kết luận triệu chứng trên server đã được giải quyết cho đến khi cài thư viện sạch, làm mới runtime và thử trên trình duyệt của chủ dự án.

Trạng thái READY_FOR_OWNER_REVIEW. Không thay đổi hoặc xóa dữ liệu demo.
