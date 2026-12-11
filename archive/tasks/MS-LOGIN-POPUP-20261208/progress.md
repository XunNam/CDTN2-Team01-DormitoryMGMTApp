# Kiểm tra popup mã khóa và tài khoản Microsoft

OWNER_CONFIRMED ngày 08/12/2026: sau khi đăng nhập dev hoạt động lại, trình duyệt Windows hiển thị xác thực mã khóa rồi cửa sổ đăng nhập Microsoft. Chủ dự án yêu cầu kiểm tra có phải do chỉnh sửa trước và khắc phục. Chưa có hostname hoặc ảnh hộp thoại Microsoft. Không truy cập hay thay đổi tài khoản, mật khẩu đã lưu hoặc cài đặt Windows của người dùng.

## Chứng cứ

- Rà frontend/src, public, dependencies trực tiếp và auth backend: không có Microsoft OAuth/MSAL, WebAuthn, passkey hoặc navigator.credentials.get/create. Form dùng autocomplete=username và current-password.
- Git diff từ commit favicon 358912f5 đến HEAD cho login-page.tsx, auth client và auth backend không có thay đổi. Các sửa cache dev không thêm cơ chế đăng nhập.
- Đọc hướng dẫn Microsoft về Password Manager dùng xác thực thiết bị trước khi autofill. Cloudflare Access cũng có thể dùng Microsoft làm identity provider. Chưa đủ bằng chứng chọn nguyên nhân cho trường hợp của người dùng.

## Kiểm chứng

- Bổ sung browser regression vào e2e/login-startup.spec.ts. Theo dõi get/create của Credential Management API, popup và điều hướng ngoài origin khi đăng nhập bằng mật khẩu.
- Edge trên Next dev, hồ sơ sạch và API giả lập: 2/2 test PASS. Có request auth/login, chuyển tới /student, không gọi Credential Management API, không popup và không điều hướng ngoài DormFlow.
- Lint PASS. Typecheck phát hiện kiểu dữ liệu của hàm exposeFunction trong test, đã sửa và typecheck PASS. git diff --check PASS.
- Đây không phải kiểm chứng profile Edge/Windows hoặc cấu hình Cloudflare Access của người dùng. Chưa tái hiện popup. Chưa thay đổi luồng đăng nhập, không vô hiệu hóa autocomplete hoặc Windows Hello và không bỏ lớp bảo vệ Access.

## Kết luận sau khi nhận ảnh

Chủ dự án cung cấp hai ảnh bổ sung: phía sau đã là trang quản trị với tài khoản đăng nhập thành công. Edge hiện lời nhắc Lưu mật khẩu của bạn, ghi mật khẩu sẽ được lưu vào tài khoản Microsoft. Hộp thoại Windows Security hiển thị mã khóa dành cho login.microsoft.com và cửa sổ Microsoft yêu cầu xác thực bằng khuôn mặt/vân tay/PIN/khóa bảo mật.

Các hộp thoại phù hợp với luồng Password Manager của Edge và xác thực tài khoản Microsoft đi kèm, không phải màn hình xác thực của DormFlow. Kết hợp với diff không thay auth và E2E không có yêu cầu Credential Management API/popup bên ngoài, không có bằng chứng bản sửa thêm Microsoft SSO hay mã khóa vào ứng dụng. Ảnh không chứng minh chính xác lựa chọn nào đã được lưu hoặc quyền tài khoản nào được chấp thuận. Việc popup không xuất hiện lại có thể do trạng thái xác thực/lựa chọn đã được ghi nhớ, không dùng làm bằng chứng về cấp quyền.

Không cần chỉnh auth frontend, tắt Windows Hello hoặc thay Cloudflare Access dựa trên các ảnh này. Có thể kiểm tra mục Microsoft Password Manager cho hostname đồ án nếu muốn xác nhận mật khẩu đã được lưu. Không đổi cài đặt browser hoặc truy cập mật khẩu đã lưu trong task này. Không commit/push/triển khai.
