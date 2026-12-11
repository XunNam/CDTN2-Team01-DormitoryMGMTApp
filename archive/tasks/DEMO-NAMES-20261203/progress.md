# Cập nhật tên và tài khoản demo

OWNER_CONFIRMED ngày 03/12/2026: tên sinh viên sinh ngẫu nhiên, tên đăng nhập từ tên không dấu viết liền. ADMIN admin/Admin/admin, BQL bql/BQL/bql. Giữ một lệnh Compose sau clone. Cho phép commit có mô tả chi tiết và push trực tiếp main. Người review: Bùi Thế Anh.

DELEGATED_SELECTION: không đổi schema. Mã SV trong DB chuẩn hóa viết hoa, nhận tên đăng nhập viết thường trong CSV. Sinh tên giả theo họ/tên đệm/tên phù hợp giới tính, loại trùng tên đăng nhập. Giữ 50 SV, 40 xếp phòng và 10 chưa đăng ký. Manifest v2 khởi tạo mới, đọc được v1 và không reset dữ liệu đang có.

Ngoại lệ demo chỉ cho login nhân sự đúng admin/admin, bql/bql khi backend DEMO_MODE=true và frontend build NEXT_PUBLIC_DEMO_MODE=true. Mật khẩu được băm như trước. Cho phép nhập mật khẩu demo hiện tại khi đổi mật khẩu, mật khẩu mới và cấp tài khoản vẫn phải 8–128 ký tự. Ngoài demo không chấp nhận ngoại lệ.

Trạng thái: READY_FOR_OWNER_REVIEW. Phạm vi kiểm thử: backend build/unit, frontend unit, Docker build từ source sạch, 52 lượt login qua proxy và form Edge, đối chiếu dữ liệu sau restart. Không đưa credential sinh viên/khóa phiên vào Git, không đổi hoặc reset dữ liệu local/Restore.

## Kết quả và bàn giao

- Backend build và 102 unit PASS. Frontend 94 unit PASS. Kiểm tra bổ sung đổi mật khẩu từ mật khẩu demo hiện tại PASS, mật khẩu mới ngắn vẫn bị từ chối.
- 30 manifest được sinh và kiểm tra: mỗi bộ 50 tên đăng nhập duy nhất khớp họ tên bỏ dấu, giữ 40 xếp phòng và 10 chưa đăng ký. Manifest v1 cũ vẫn đọc được.
- Source sạch không có manifest sinh sẵn: Compose build/up PASS, DB/init/backend/frontend healthy. 52/52 tài khoản đăng nhập qua proxy production đúng tên hiển thị và định danh, 52 sai quyền bị 403. Edge form login ADMIN/BQL/SV PASS.
- Phát hiện commit f32fce3 trước task đã đưa manifest/CSV/runtime vào Git và bỏ ignore, khiến clone nhận dữ liệu cũ. Bỏ theo dõi các file này, giữ bản local, khôi phục .gitkeep/ignore. Không sửa lịch sử Git. Init đổi khóa phiên runtime cũ một lần sang version 2 và giữ khóa mới sau đó.
- Kiểm tra giữ dữ liệu sau restart được thực hiện trên project Docker riêng dormflow-names-v2, không reset DB local hoặc dữ liệu Restore.
- Tên và tài khoản mới áp dụng cho DB trống trên clone mới. Bộ dữ liệu cũ được giữ nguyên theo quyết định trước, không tự đổi mã SV hoặc mật khẩu đã tồn tại.
- Chủ dự án đã cho phép commit mô tả chi tiết và push trực tiếp main. Không merge, tag hoặc force-push.

Sau down/up, fingerprint 9 bảng và checksum manifest/CSV/runtime giữ nguyên, 52/52 lượt login lặp lại PASS. Runtime version 2 không bị đổi khóa thêm khi restart. Git diff check và Gitleaks phần nội dung thêm mới PASS.
