# HOME-NAVIGATION-20261208

- Trạng thái: READY_FOR_OWNER.
- Người giao, phụ trách frontend và rà soát: Bùi Thế Anh.
- Nguồn: yêu cầu trực tiếp ngày 08/12/2026, OWNER_CONFIRMED.
- Phạm vi: liên kết về landing page từ login và thanh bên ADMIN, BQL, SV. Không thay contract, API, quyền hoặc dữ liệu.
- Kế hoạch: hoàn tất thiết kế, tích hợp và kiểm tra trong một phiên. Dùng bố cục, màu và kiểu liên kết sẵn có.

## Đã thực hiện

- Thêm HomeIcon dùng chung và liên kết `Về trang chủ` đến `/` phía trên tiêu đề login.
- Thêm cùng liên kết ngay trên `Đổi mật khẩu` trong cả ba shell vai trò. Dùng các Link wrapper hiện hành và giữ phiên đăng nhập.
- Bổ sung artboard `Navigation.dc.html` trong Open Artifact landing hiện có. Giữ nguyên artboard landing và cấu hình canvas để xem hai artboard.
- Thêm `frontend/e2e/home-navigation.spec.ts` kiểm tra login và ba vai trò ở chiều rộng 1440, 390. Kiểm tra đích liên kết, vị trí trước đổi mật khẩu và không gọi logout khi về trang chủ.

## Kiểm chứng

- Frontend lint, typecheck, production build: đạt, chuỗi lệnh kết thúc với mã 0.
- Playwright qua Microsoft Edge, dev server, API giả lập: 8 trường hợp đạt. `frontend/test-results/.last-run.json` báo passed, không có failedTests.
- Open Artifact check: 0 vấn đề.
- Không chạy kiểm thử PostgreSQL vì thay đổi chỉ điều hướng giao diện. Chưa kiểm chứng bản triển khai Ubuntu của chủ dự án.

## Bàn giao

- Không còn lỗi hoặc thao tác triển khai đang dở trong phạm vi này. Chủ dự án xem lại rồi tự tích hợp và cập nhật server.
- Không commit, push hay triển khai.
- `_agent/view-context.json` thay đổi tự động khi mở bản mẫu, không phải cấu hình ứng dụng.
