# Kiểm tra dịch vụ và script gỡ PostgreSQL

OWNER_CONFIRMED ngày 08/12/2026: kiểm tra các công cụ trạng thái dịch vụ hiện có và tạo file gỡ toàn bộ PostgreSQL độc lập trong tools. Phạm vi tooling/tài liệu, không sửa nghiệp vụ hoặc database hiện tại. Chủ dự án review: Bùi Thế Anh. Không commit/push/triển khai. Task đủ nhỏ để hoàn thiện trong phiên, kiểm chứng gỡ thực tế chờ máy ảo Ubuntu dùng để thử nghiệm.

## Kiểm tra dịch vụ

Đã xác nhận db:check tại backend/tools/check-db.mjs và endpoint /health. db:check kiểm tra kết nối, các bảng/view và singleton kỳ đăng ký. /health chỉ là HTTP liveness. Chưa có script tổng hợp mọi dịch vụ. UBUNTU-DEMO.md bổ sung các lệnh kiểm tra cluster, DB, hai cổng và frontend, cùng đường đi qua tunnel.

## Gỡ PostgreSQL

Thêm tools/uninstall-postgres-ubuntu.sh độc lập, không cần npm hay file khác của repo. Mặc định chỉ preview gói APT, cluster và mô phỏng purge. Chế độ --purge-data cần root, xác nhận nhập chính xác hoặc --yes có chủ đích.

Gỡ mọi cluster Ubuntu và gói postgresql/ postgresql-* cài bằng APT. Kiểm tra các đường dẫn chuẩn, liên kết WAL/tablespace và mount trước khi pg_dropcluster. Từ chối dữ liệu đặt ngoài phạm vi. Dọn các thư mục PostgreSQL chuẩn, giữ source, .env, demo-output, libpq, OS account và APT repo. Không autoremove chung, không quản lý Docker/Snap/source. Đã tra pg_dropcluster và pg_conftool --short qua tài liệu Ubuntu/Debian.

## Kiểm chứng

Bash syntax PASS. Các bài kiểm thử hành vi dùng lệnh giả lập, không thực thi apt purge, pg_dropcluster hoặc rm thật. Kiểm tra preview không mutation, đối số sai, danh sách gói, ranh giới đường dẫn và từ chối đường dẫn/link ngoài phạm vi. Gỡ thực tế và cài lại trên Ubuntu VM: NOT_RUN_PENDING_OWNER. Không gỡ hoặc thay đổi PostgreSQL trên máy hiện tại.
