# Tăng cường bảo mật view và hàm khóa PostgreSQL

Nguồn OWNER_CONFIRMED ngày 10/12/2026: chủ dự án yêu cầu khắc phục các rủi ro bảo mật đã rà soát mà không thay đổi nghiệp vụ hay happy path.

Áp dụng `0002_security_hardening.sql` đúng một lần trên database đã khởi tạo từ snapshot trước đó (không chạy lại `SQL/schema.sql` lên DB đang có dữ liệu):

- Đặt `security_invoker = true` cho view `room_availability` (PostgreSQL 15+, phù hợp baseline PostgreSQL 18) để view luôn đánh giá quyền theo người gọi thực tế thay vì chủ sở hữu view.
- Gắn tiền tố `pg_catalog.` cho các tham chiếu hệ thống (`pg_locks`, `pg_database`, `pg_backend_pid()`, `current_database()`, `current_setting()`) trong hàm `require_business_lock()`.

Migration chạy trong một transaction (`BEGIN; ... COMMIT;`), không sửa dữ liệu hay bảng nghiệp vụ và có thể kiểm tra lại bằng `npm --prefix backend run db:verify` trên schema test riêng. Nếu cần quay lại trên PostgreSQL đã chạy migration, đặt lại `ALTER VIEW room_availability RESET (security_invoker);`.
