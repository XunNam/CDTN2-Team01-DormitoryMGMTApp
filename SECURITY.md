# Bảo vệ cấu hình riêng và dữ liệu demo

Không đưa `.env` thật, API key, token truy cập, khóa riêng, bản sao lưu DB hoặc danh sách mật khẩu demo vào Git. Các file này được chặn bằng `.gitignore` và `.dockerignore`. Giữ `.env.example` và `.env.test.example` làm mẫu, chỉ điền giá trị minh họa. Ignore không tự bỏ theo dõi file đã được commit trước đó.

Docker demo không cần API key hoặc mật khẩu cá nhân để chạy sau clone. Mật khẩu ban đầu của `admin`, `bql`, 50 sinh viên và khóa phiên đều được sinh ngẫu nhiên tại máy chạy và lưu trong `demo-output/` (quyền `0700`/`0600`). `demo-output/manifest.json`, `accounts.csv` và `runtime.json` chỉ giữ local, không được copy sang repo hoặc Docker image. Mật khẩu DB công khai trong Compose chỉ là giá trị mẫu cho DB demo riêng không mở cổng ra host, không sử dụng cho môi trường thật. Trên Ubuntu Server LTS, script thiết lập tạo role ứng dụng ít quyền (`dormflow_app`) với mật khẩu ngẫu nhiên và không sử dụng superuser `postgres` để chạy ứng dụng.

Trước khi commit/push, xem `git status`, `git diff` và danh sách file mới. Chỉ đưa `.gitkeep` của thư mục demo-output vào Git. Không thêm file bí mật bằng `git add -f`. Nếu phát hiện khóa thật đã công khai, thu hồi/đổi khóa ở nhà cung cấp trước, sau đó chủ dự án phối hợp xử lý lịch sử Git. Chỉ xóa file ở commit mới không làm mất bí mật trong lịch sử.

## Rà soát ngày 02/12/2026

Đã dùng Gitleaks 8.30.1 trên tập source dự kiến đưa vào Git và 30 commit thuộc các ref Git local có sẵn. Chưa phát hiện secret theo bộ quy tắc mặc định. Đã kiểm tra đường dẫn nhạy cảm được Git theo dõi và các trường hợp ignore. Báo cáo máy quét lưu riêng trong `.qa/`, không public. Kết quả chi tiết tại [checkpoint](Coordination/tasks/DOCKER-MAIN-20261202/progress.md).

Phạm vi này không bao gồm các commit remote chưa tải về, GitHub Actions secrets, tài khoản Cloud hoặc file ngoài repo. Kết quả quét không thay thế việc rà diff và thu hồi khóa thật nếu có dấu hiệu lộ lọt.

## Sửa cấu hình ngày 03/12/2026

Commit f32fce3 trước lượt sửa đã đưa CSV, manifest và runtime.json demo vào Git. Phiên bản mới bỏ theo dõi các file này, khôi phục ignore và chỉ sinh dữ liệu trên máy chạy. Init tự thay khóa phiên runtime cũ một lần, giữ khóa mới ở các lần chạy sau. Phiên cũ có thể cần đăng nhập lại. Dữ liệu nghiệp vụ và tài khoản cũ được giữ nguyên. Commit cũ vẫn tồn tại trong lịch sử Git, không tự sửa lịch sử hoặc force-push. Nếu chủ dự án muốn xóa hoàn toàn 3 tệp đó khỏi lịch sử công khai sau này, có thể chủ động chạy `git filter-repo --invert-paths --path demo-output/accounts.csv --path demo-output/manifest.json --path demo-output/runtime.json` trên bản clone sạch và phối hợp lực lượng đẩy (force-push) thủ công sau khi đã xoay khóa trên mọi môi trường.
