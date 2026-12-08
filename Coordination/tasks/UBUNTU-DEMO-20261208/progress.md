# Script PostgreSQL và demo Ubuntu

OWNER_CONFIRMED ngày 08/12/2026: hỗ trợ flow hai lệnh sau clone trên Ubuntu, tự phát hiện PostgreSQL >=18 hoặc cài bản ổn định mới nhất, dùng postgres/postgres@adminpostgres, tạo schema và dữ liệu theo commit 870d2bf với tên sinh viên ngẫu nhiên. Sinh accounts.csv, manifest.json, runtime.json tại máy chạy và cấu hình để npm run dev chạy cả frontend/backend. Không commit, push hoặc triển khai trong task này.

Phạm vi Shared/tooling, không đổi operationId, nghiệp vụ hoặc schema. Người giao và review: Bùi Thế Anh. Task đủ nhỏ để hoàn thiện script, tài liệu và kiểm tra cục bộ trong một phiên. Kiểm thử Ubuntu thực tế phụ thuộc môi trường Linux riêng, không chạy cài đặt PostgreSQL trên máy Windows hiện tại.

## Thực hiện

- Tái sử dụng backend/tools/demo-init.mjs và demo-data.mjs từ commit đã đối chiếu bằng git local và GitHub connector.
- Thêm tools/setup-postgres-ubuntu.sh và backend/tools/setup-ubuntu-demo.mjs. Sudo chỉ cho khâu provisioning PostgreSQL, npm chạy bằng người sở hữu clone.
- Giữ cluster cũ, chọn cluster >=18 hoặc cài bản ổn định mới nhất từ PGDG. Đặt lại mật khẩu postgres theo yêu cầu, thêm HBA riêng cho DB demo và loopback.
- Giữ manifest và dữ liệu khi chạy lại. Không reset DB, không khôi phục mật khẩu từ hash, không đưa credential cũ trong Git vào bản clone mới.
- Từ chối ghi đè env không được script quản lý. Từ chối env frontend ưu tiên cao hơn để tránh kết nối hoặc cờ demo bị lệch.
- Bổ sung README và UBUNTU-DEMO.md. .gitignore có thay đổi sẵn từ trước task, chỉ bổ sung bảo vệ output demo và tệp env tạm, không hoàn nguyên nội dung khác.

## Kiểm chứng và giới hạn

- Node syntax và 3 test mới về origin, bảo vệ cấu hình và bộ dữ liệu ngẫu nhiên: PASS.
- `npm --prefix backend run check`: TypeScript build PASS, 105/105 unit test PASS, gồm 3 test mới. Không kết nối DB thật.
- Bash syntax bằng Git Bash: PASS. Không thực thi script cài đặt trên Windows.
- Ubuntu/PGDG/systemd/HBA, khởi tạo DB thật và đăng nhập trình duyệt theo flow hai lệnh: NOT_RUN_PENDING_OWNER. Máy hiện tại không có Ubuntu/WSL. Các tình huống kiểm chứng được ghi trong UBUNTU-DEMO.md.
- Bản PostgreSQL >18 được chấp nhận theo yêu cầu, chưa tuyên bố kiểm chứng tương thích mọi major tương lai.
- Đây là HTTP demo dùng npm run dev. Không thay việc triển khai HTTPS, systemd hay firewall của cloud.

Trạng thái: READY_FOR_OWNER_REVIEW, cần kiểm chứng Ubuntu thực tế trước nghiệm thu. Không tự commit/push/merge.

## Rà soát gitignore

Yêu cầu bổ sung ngày 08/12/2026: kiểm tra không chặn file quan trọng, giữ backend 3001/frontend 3000, mặc định lắng nghe localhost và dùng Cloudflare Tunnel. Chủ dự án xác nhận hostname giao diện `viettel-idc.buitheanh.dev`.

- Không có file đang được Git theo dõi nào bị quy tắc ignore hiện tại đánh dấu ignored.
- Sửa frontend/.gitignore để cho phép `.env.test.example` và `.env.*.example`, trước đó bị quy tắc `.env*` của thư mục con chặn.
- Các tệp source, schema, manifest package/lockfile, cấu hình mẫu, script và tài liệu vẫn có thể đưa vào Git. `.env` thật, demo-output chứa credential, node_modules, bản build, lịch sử canvas và log tiếp tục được ignore có chủ đích. next-env.d.ts là tệp sinh tự động của Next.js.

## Cổng và địa chỉ lắng nghe

- server.ts mặc định HOST=127.0.0.1, PORT=3001, giữ khả năng override cho kiểm thử và Docker.
- Frontend dev/start khai báo hostname 127.0.0.1, port 3000. Không tự chuyển cổng khi cổng mặc định bận.
- Docker backend khai báo HOST=0.0.0.0 riêng bên trong container để frontend container vẫn kết nối được. Không mở thêm cổng host.
- Script Ubuntu sinh HOST=127.0.0.1 và hai cổng đúng yêu cầu.

## Cloudflare Tunnel

- APP_ORIGIN công khai độc lập với địa chỉ lắng nghe. Setup chấp nhận HTTPS origin, bật COOKIE_SECURE/TRUST_PROXY, cấu hình allowedDevOrigins từ hostname công khai của frontend.
- Thêm backend/frontend `.env.tunnel.example` cho hostname đã xác nhận. Cập nhật README/UBUNTU-DEMO.md, gồm một route tới cổng 3000 hoặc hai route cùng hostname chia API/giao diện cho cổng 3001/3000. Không thêm CORS wildcard hoặc đổi client sang hostname API khác.
- Backend build và 106/106 unit test PASS. Frontend typecheck và 94/94 test PASS. git diff --check PASS.
- Smoke test Next.js thật 127.0.0.1:3000 chuyển tiếp Express thật 127.0.0.1:3001 PASS: header HTTPS, cookie Secure/HttpOnly, logout 204 và origin lạ 403. Dùng MemoryStore và pool giả không truy vấn DB, không gọi đây là kiểm chứng PostgreSQL. Tiến trình thử đã dừng sau kiểm tra.
- Chưa cấu hình DNS/tunnel thật, chưa kiểm chứng Cloudflare hoặc Ubuntu/PostgreSQL thực tế. Chủ dự án chạy setup với origin HTTPS rồi tự cấu hình cloudflared theo hướng dẫn.
