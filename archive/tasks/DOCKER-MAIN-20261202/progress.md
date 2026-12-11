# Đồng bộ Docker từ Restore sang repo chính

Ngày: 02/12/2026, Asia/Saigon. Người triển khai: Codex. Người review: Bùi Thế Anh. Trạng thái: READY_FOR_OWNER_REVIEW.

OWNER_CONFIRMED: chuyển các thay đổi Docker/demo từ Restore sang repo GitHub chính, chạy sau clone dưới 2 lệnh khi đã có Git/Docker, không cần cài công cụ khác. Rà soát file quan trọng và API key trước khi public. Không commit/push/merge.

Phạm vi Shared/SQL: Dockerfile, Compose, init/demo tools, test demo, README, baseline và ignore. Không ghi đè schema mới, role code, .env local hoặc các quyết định Node 26 đã có. Nguồn: NFR-03/TC-N3, QT-02/04/05/09, Q-25..Q-27 và task Docker demo trước đó.

Kế hoạch:
1. Đối chiếu và chuyển source Docker/demo, giữ thay đổi mới hơn ở repo chính. Không chuyển manifest/CSV/runtime secret hoặc .env từ Restore.
2. Dựng source sạch từ tập file đủ điều kiện đưa vào Git, loại .git/.env/node_modules/demo credentials. Chạy Compose với project, volume và cổng riêng. Kiểm dữ liệu, tài khoản, khởi động lại.
3. Quét secret trong source dự kiến public và lịch sử Git local bằng Gitleaks. Kiểm ignore. Ghi kết quả, phạm vi và giới hạn trước bàn giao.

DELEGATED_SELECTION: tên Compose project chính là dormflow-demo, độc lập với dormflow-restore-demo đang chạy. Giữ 20 phòng, 6 chỗ/phòng, 25 nam/25 nữ, 40 ALLOCATED và 10 chưa đăng ký. CSV chỉ sinh tại máy chạy, mật khẩu ban đầu không public.

## Kiểm thử source sạch

- Repo chính sạch trước khi nhận task. Đã chuyển source Docker/demo có chọn lọc, giữ nguyên schema mới cho mã phòng có dấu chấm, server, router, service, lockfile và cấu hình Node 26 của repo chính. Không copy .env, manifest, CSV, khóa phiên hoặc thay đổi SQL thủ công từ Restore.
- Tạo `.qa/clean-clone/source` từ tập file tracked và untracked đủ điều kiện đưa vào Git. Không có .git, .env local, node_modules hoặc manifest/CSV cũ. Đây là mô phỏng nội dung sau commit/clone, không clone remote vì task không cho commit/push.
- Phép build sạch đầu tiên phát hiện frontend/public rỗng không được Git lưu. Đã sửa Dockerfile tự tạo public. Cho người dùng node quyền ghi cache .next trong runtime image.
- Build và khởi động bằng một lệnh Compose: PASS. Test dùng project dormflow-cleancheck, volume mới và cổng 3080 để không đụng bản Restore. DB/init/backend/frontend chạy đúng thứ tự, init thoát 0, ba dịch vụ healthy.
- Khởi tạo lần đầu từ thư mục demo-output chỉ có .gitkeep: PASS. Sinh manifest, CSV và khóa phiên mới tại máy test, không cần .env hoặc credential từ người dùng.
- PostgreSQL container: 1 ADMIN, 1 BQL, 50 SV, 20 phòng, 40 ALLOCATED, 10 chưa có đơn. Không sai giới tính hoặc vượt sức chứa.
- 52/52 tài khoản đăng nhập qua Next.js production → Express → PostgreSQL: PASS. auth/me đúng định danh/vai trò, 52 request sai quyền bị 403, logout dọn phiên thử.
- Edge form login ADMIN/BQL/SV và redirect đúng khu vực: PASS, không giả API.
- Sau down/up, fingerprint 9 bảng nghiệp vụ/identity và checksum manifest, CSV, khóa phiên giữ nguyên: PASS. 52/52 tài khoản tiếp tục đăng nhập, sai quyền bị 403, số phiên thử được dọn đúng.
- Một lượt harness giả định bảng sessions phải trống dù trình duyệt đã tạo phiên ẩn danh hợp lệ. Đã sửa harness so số phiên trước/sau, giữ các phiên có sẵn và chạy lại PASS. Không thay đổi auth của ứng dụng để né kiểm thử.
- Docker Desktop/WSL 2 trên máy hiện tại là môi trường thực thi. Chỉ dùng source đủ điều kiện public, không dùng cấu hình hoặc dữ liệu cũ. Không tuyên bố đã thử trên mọi hệ điều hành hoặc một máy vật lý khác.

## Rà soát bí mật

- Gitleaks 8.30.1, image digest sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f.
- Source dự kiến public và 30 commit ở các ref Git local: chưa phát hiện leak theo rule mặc định, không dùng allowlist/baseline để che phát hiện.
- Không có .env thật, khóa riêng, backup DB hoặc credential demo được Git theo dõi. Kiểm tra 20 trường hợp ignore và giữ file mẫu: PASS. Bổ sung ignore cho cấu hình npm/netrc, thư mục .aws/.ssh và loại khỏi build context.
- Gitleaks log/report chỉ lưu tại .qa bị ignore. Không xuất secret vào báo cáo public. SECURITY.md mô tả phạm vi quét và cách xử lý nếu có khóa thật bị lộ trong tương lai.
- Giới hạn: không kiểm các commit remote chưa tải về hoặc secrets của GitHub/Cloud. Giá trị mật khẩu DB trong Compose là mẫu demo cho DB riêng không mở cổng, không phải secret cá nhân. Không thay đổi lịch sử Git hoặc cấu hình repo.

## Bàn giao

- Mã và hướng dẫn đã nằm trong repo GitHub chính. Chạy sau clone tại gốc bằng `docker compose up --build -d --wait`, không cần .env, Node/npm/PostgreSQL trên host. Docker Engine/Compose cần hoạt động, có mạng và cổng 3000 trống.
- Các file quan trọng: compose.yaml, backend/Dockerfile, frontend/Dockerfile, backend/tools/demo-*.mjs, backend/tools/docker-start.mjs, DOCKER-DEMO.md, SECURITY.md, .gitignore và .dockerignore. Chỉ .gitkeep trong demo-output là source public.
- Bộ container kiểm thử riêng được dừng sau kiểm chứng, giữ volume và các kết quả trong .qa. Không dừng hoặc reset bộ Restore và PostgreSQL local.
- `git diff --check` đạt. Không commit/push/merge, không đổi remote hoặc lịch sử Git. Chủ dự án cần review và tự commit/push các file mới lẫn file sửa thì người khác clone mới có tính năng.
- Chưa chạy lại mọi business integration/system test hoặc toàn bộ TC-N3 qua GUI tạo phòng/duyệt đơn. Task này kiểm chứng đóng gói sạch, seed, auth/role, proxy và giữ dữ liệu, không tự đánh dấu toàn hệ thống/NFR-03 DONE.

## Ủy quyền Git tiếp theo

OWNER_CONFIRMED ngày 02/12/2026: chủ dự án yêu cầu tạo nhánh `deploy`, commit và push bộ chỉnh sửa này từ repo GitHub chính. Ủy quyền này thay giới hạn không commit/push cho đúng lượt bàn giao hiện tại. Không merge, tag, force-push hoặc triển khai Cloud. Chỉ stage các file source, cấu hình và tài liệu của task, không đưa dữ liệu riêng trong .qa hoặc demo-output vào commit.
