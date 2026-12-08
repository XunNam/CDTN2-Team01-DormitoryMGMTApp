# Landing page DormFlow

OWNER_CONFIRMED ngày 08/12/2026: dùng open-artifact thiết kế landing giới thiệu ứng dụng, khớp key visual hiện có. Trang gốc hiển thị landing có Navbar, liên kết Đăng nhập tới /login, Footer ghi Chuyên đề tốt nghiệp 2 và tên thành viên lấy từ GitHub. Phạm vi frontend công khai, không đổi API/schema/session hoặc quyền. Người giao và review: Bùi Thế Anh. Không tự commit/push/triển khai.

Task đủ nhỏ để triển khai và kiểm chứng mã nguồn trong phiên. Đã đọc frontend/AGENTS.md và tài liệu CSS Modules, Link, page trong Next.js đang cài. Áp dụng open-artifact và vietwrite đã nạp trong cuộc hội thoại.

## Nguồn nội dung và thiết kế

- GitHub connector đã đọc https://github.com/XunNam/CDTN2-Team01-DormitoryMGMTApp/blob/main/README.md, dòng 1–26. Xác nhận tên học phần, mã học phần, GVHD và bốn thành viên: Bùi Thế Anh, Nguyễn Đỗ Tuấn Kiệt, Trần Quốc Vương, Trần Tuấn Kiệt.
- Dùng globals.css và login-page.module.css làm nguồn bảng màu, font, khoảng cách/radius và kiến trúc hình khối. Không có design-system artifact đăng ký, thư mục design-system cũ không còn token/README. Không tạo hay gán số liệu sử dụng thật, không dùng ảnh ngoài hoặc thêm chức năng ngoài nghiệp vụ đã chốt.
- Open Artifact: open-artifact://artifact/art_0mxenwakp6c62227895a24e67, thư mục designs/dormflow-landing, một artboard trang web co giãn. Thiết kế được tạo từ markup và CSS của component vừa viết, có inline style cho trình chỉnh sửa. Các liên kết Đăng nhập trong bản thiết kế mở URL công khai /login, còn ứng dụng dùng đường dẫn tương đối /login.

## Thực hiện

- frontend/src/components/landing/landing-page.tsx và CSS Module: Navbar, hero với hình ký túc xá cùng ngôn ngữ visual, ba tính năng, ba nhóm người dùng, CTA và Footer.
- frontend/src/app/page.tsx: thay LoginPage tại / bằng LandingPage và metadata giới thiệu. Không thay /login hay cơ chế kiểm tra phiên của các trang được bảo vệ.
- Nội dung trang công khai không gọi API, không yêu cầu đăng nhập. Liên kết tính năng/giới thiệu cuộn đến các section. Có skip link, trạng thái focus và CSS responsive cho màn hình nhỏ.
- README ghi rõ route mới và nơi lưu thiết kế. Các thay đổi script production từ task trước được giữ nguyên.

## Kiểm chứng

- Open Artifact check: 0 vấn đề.
- Frontend lint, typecheck, build: PASS. Frontend unit: 94/94 PASS.
- HTTP smoke trên Next production ở cổng test 3197: / trả 200, có navbar/footer, liên kết /login và bốn thành viên. Không có form đăng nhập trên landing. /login trả 200 và vẫn có form. Không gọi PostgreSQL hoặc đăng nhập thật. Tiến trình thử đã dừng.
- Không render/screenshot hoặc kiểm tra thị giác artboard ngoài check, theo hướng dẫn design của skill. Chưa kiểm chứng bố cục trực quan trên thiết bị thật, chưa triển khai Ubuntu/Cloudflare. Các giới hạn bảo mật dependency đã ghi trong task production trước giữ nguyên.

Trạng thái READY_FOR_OWNER_REVIEW. Người dùng có thể góp ý trực tiếp trên Open Artifact rồi Send to agent.
