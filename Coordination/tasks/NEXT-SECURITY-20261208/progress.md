# Nâng cấp bảo mật Next.js

OWNER_CONFIRMED ngày 08/12/2026: chủ dự án yêu cầu thực hiện nâng cấp bảo mật sau khi build trên Ubuntu bị chuyển sang trình nâng cấp mà không thực sự build frontend. Phạm vi dependency frontend và tooling build, không đổi nghiệp vụ, schema, tài khoản hoặc database. Chủ dự án review: Bùi Thế Anh. Thực hiện trong checkout hiện tại, không tự commit/push hoặc triển khai server.

## Nguồn và thực hiện

- Tra npm registry xác nhận Next.js 16.5.1 và eslint-config-next 16.5.1 có sẵn. Peer dependencies chấp nhận React 19.3.0 hiện tại, Node >=20.9.0 tương thích với Node 26 của dự án.
- npm audit --omit=dev trước nâng cấp báo Next.js 16.4.4 bị ảnh hưởng, mức moderate, đề xuất 16.5.1.
- Nâng hai dependency trực tiếp lên đúng 16.5.1, giữ React/ReactDOM và các phiên bản trực tiếp khác. Đồng bộ package-lock.json, gồm các optional dependency native cho Linux/Windows.
- Kiểm tra sau nâng cấp phát hiện thêm dependency lint cũ, gồm cross-spawn và minimatch. Áp dụng npm audit fix --ignore-scripts, không --force, để lấy các bản vá tương thích. Audit toàn bộ frontend sau cùng báo 0 lỗ hổng tại thời điểm kiểm tra.
- next.config.ts đặt experimental.agentUpgrade=security, tùy chọn đã xác nhận trong type definition của bản mới. Giữ rewrite nội bộ, allowedDevOrigins, hostname và cổng.
- build-production.sh bỏ marker cũ trước khi build, kiểm tra đầu ra backend và BUILD_ID mới của frontend cùng routes-manifest.json trước khi báo thành công. Kiểm tra đường dẫn đầu ra không trỏ ra ngoài checkout trước khi xóa marker. Không xóa DB, .env hay toàn bộ cache build.
- Regression test bổ sung trường hợp npm frontend trả 0 mà không build, kể cả có BUILD_ID cũ. Không coi marker từ lần build trước là bằng chứng lần này thành công.
- Cập nhật tools/README.md và UBUNTU-DEMO.md: sau khi chủ dự án commit/push, server git pull --ff-only, npm --prefix frontend ci, build rồi start. Không cần coding agent trên server hoặc chạy lại setup PostgreSQL.

## Kiểm chứng

- Bash syntax và 6/6 test fixture production scripts PASS. Build/runner trong fixture được giả lập, không thay DB.
- Frontend lint và typecheck PASS. 94/94 frontend unit test PASS.
- Chạy build-production.sh thật: backend TypeScript PASS, Next.js 16.5.1 production build PASS, không còn cảnh báo bản 16.4.4 bị ảnh hưởng. Điều kiện marker mới PASS.
- HTTP smoke Next production: / và /login trả 200, landing có Navbar/Footer/thành viên và liên kết login, /login vẫn trả form. Không dùng database.
- npm audit toàn bộ frontend: 0 info/low/moderate/high/critical. Kết quả audit là kiểm tra advisory tại thời điểm chạy, không phải chứng nhận không còn mọi rủi ro.
- Browser E2E: 41/41 PASS trên Edge, 56,5 giây, kiểm tra ba role với API giả lập. Sandbox ban đầu không truy cập được Edge, nên dừng lượt đó và chạy lại ngoài sandbox với Edge đã cài. Không gọi đây là kiểm chứng PostgreSQL thật.

Chưa triển khai Ubuntu/Cloudflare hoặc kết nối PostgreSQL trên server. Không tự commit/push/merge.

Trạng thái: READY_FOR_OWNER_REVIEW. Bản vá và lockfile sẵn sàng để chủ dự án kiểm tra, commit/push rồi cập nhật server theo hướng dẫn.
