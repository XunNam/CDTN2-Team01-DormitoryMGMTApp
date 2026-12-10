# Chạy DormFlow với dữ liệu minh họa

Sau khi clone repo, mở terminal tại thư mục gốc, bảo đảm Docker Engine đang chạy và chạy:

```powershell
docker compose up --build -d --wait
```

Mở http://localhost:3000/login. Sau bước clone, chỉ có một lệnh khởi động. Không cần cài Node.js, npm, PostgreSQL, psql hoặc công cụ seed trên máy host. Không phải tạo `.env`, tự tạo DB hoặc nhập mật khẩu trước. Docker cần có Compose, đã khởi động thành công và có mạng để tải image, thư viện npm và Google Fonts. Trên Windows, hoàn tất WSL 2/ảo hóa trong bước cài Docker Desktop. Bộ Docker dùng Node.js 26, npm 11 và PostgreSQL 18.6. Nếu máy còn chạy `npm run dev`, dừng tiến trình đó trước để giải phóng cổng 3000. Hoặc đặt `$env:DEMO_PORT = '3080'` trước lệnh chạy rồi mở http://localhost:3080/login.

## Tài khoản và dữ liệu ban đầu

Sau khi init thành công, mở `demo-output/accounts.csv` bằng Excel hoặc trình soạn thảo. CSV có đủ loại đăng nhập, vai trò, tên đăng nhập/MSSV, mật khẩu demo ban đầu, tên minh họa, giới tính, phòng và trạng thái ban đầu.

- ADMIN: `admin`, chọn nhóm Nhân sự trên trang đăng nhập.
- BQL: `bql`, chọn nhóm Nhân sự.
- Sinh viên: Tên không dấu, viết liền từ họ tên (ví dụ `nguyenvana`), chọn nhóm Sinh viên.
- ADMIN: mật khẩu ngẫu nhiên mạnh riêng, tra `demo-output/accounts.csv`.
- BQL: mật khẩu ngẫu nhiên mạnh riêng, tra `demo-output/accounts.csv`.
- Sinh viên: mật khẩu ngẫu nhiên riêng, tra CSV.
- Tòa I có 20 phòng I101 đến I120, mỗi phòng 6 chỗ, phí minh họa 1.000.000 đồng. I101–I110 dành cho nam, I111–I120 dành cho nữ.
- 50 hồ sơ giả, gồm 25 nam và 25 nữ. Chọn ngẫu nhiên 20 nam và 20 nữ để tạo đơn đã duyệt và hồ sơ ALLOCATED trong phòng phù hợp. 10 sinh viên còn lại chưa có đơn hoặc hồ sơ lưu trú, xem dòng “Chưa đăng ký” trong CSV để demo gửi đơn.
- Kỳ đăng ký mở. Chưa nhận phòng và chưa có phiếu thu, thuận tiện demo các thao tác tiếp theo.

CSV mô tả trạng thái và mật khẩu ban đầu. Nếu đổi mật khẩu hoặc thao tác trên ứng dụng, file không phải báo cáo trạng thái hiện tại và không tự lấy lại mật khẩu mới.

## Khởi động lại và lưu dữ liệu

```powershell
docker compose down
docker compose up -d --wait
```

Dữ liệu PostgreSQL được giữ trong named volume `demo-db` của project `dormflow-demo`. Không dùng `down -v` nếu cần giữ dữ liệu. Toàn bộ dữ liệu minh họa được tạo trong một transaction có khóa chung. Lỗi khởi tạo được rollback. Khởi động lại giữ dữ liệu, mật khẩu, cách xếp phòng và các thao tác demo đã thực hiện. Không tự xóa hoặc reset CSDL.

Giữ cùng nhau volume DB và thư mục `demo-output`. `manifest.json` lưu bộ tài khoản và cách xếp phòng ban đầu để phục hồi xuất CSV, `runtime.json` lưu khóa phiên riêng của môi trường. Các file này bị Git ignore và không được đưa vào Docker image. Không đưa CSV hoặc các file đó lên Git. Nếu mất manifest nhưng DB đã có dữ liệu, init sẽ dừng để tránh ghi đè. Khôi phục manifest từ bản sao lưu tương ứng trước khi chạy tiếp.

DB Docker độc lập với PostgreSQL local và bộ Docker của bản Restore. Không công khai cổng DB/backend ra host. Bộ này chỉ phục vụ demo HTTP cục bộ, frontend mở tại loopback. Backend chạy bản đã biên dịch với cấu hình cookie HTTP local, không phải cấu hình Cloud production. Để đưa lên Cloud cần cấu hình HTTPS, origin, proxy, secure cookie và thông tin DB riêng.

Mật khẩu DB trong Compose là giá trị minh họa công khai, chỉ dùng cho DB Docker riêng không mở cổng. Đây không phải mật khẩu PostgreSQL cá nhân hoặc API key. Mật khẩu ban đầu của ADMIN (`admin`), BQL (`bql`), 50 sinh viên và khóa phiên đều được sinh ngẫu nhiên trên máy chạy; không dùng mật khẩu ngắn mặc định và tắt `DEMO_MODE`/`NEXT_PUBLIC_DEMO_MODE`. Chỉ `.gitkeep` của thư mục `demo-output` được đưa vào Git.

## Kiểm tra khi lỗi

```powershell
docker compose ps -a
docker compose logs init backend frontend
```

Init chỉ chạy sau khi DB healthy. Backend chờ init thành công. Frontend chờ backend healthy. Có thể chạy lại `docker compose up -d --wait` để init xuất lại CSV từ manifest đã lưu. Công cụ từ chối tạo demo trên DB có dữ liệu không thuộc bộ demo này.

## Kết quả kiểm tra ngày 02/12/2026

Kết quả chạy từ source sạch của repo chính, kiểm tra đăng nhập và giữ dữ liệu sau khi chạy lại được ghi tại [checkpoint](Coordination/tasks/DOCKER-MAIN-20261202/progress.md). Không suy ra kết quả kiểm chứng repo chính chỉ từ bản Restore.

Đã kiểm build/khởi động từ tập source không kèm .env, node_modules hoặc credential cũ. Tự tạo đầy đủ dữ liệu demo, 52/52 tài khoản đăng nhập qua proxy production, form Edge cho ba role đạt. Sau down/up dữ liệu và mật khẩu giữ nguyên. Rà soát secret và lịch sử Git local xem [SECURITY.md](SECURITY.md).

Bộ dữ liệu phiên bản 3 sinh mật khẩu ngẫu nhiên mạnh cho toàn bộ 52 tài khoản (`admin`, `bql` và 50 sinh viên), dùng tên sinh viên giả sinh ngẫu nhiên. Tên đăng nhập được chuyển không dấu, bỏ khoảng trắng, viết thường. Khi lưu vào trường mã sinh viên hiện có, backend chuẩn hóa viết hoa theo contract. Có thể nhập tên viết thường trong CSV để đăng nhập. Bộ dữ liệu cũ (v1/v2) vẫn được giữ nguyên khi chạy lại, không tự đổi mã SV hoặc mật khẩu đã tồn tại. Máy clone mới với DB trống tự nhận bộ dữ liệu mới bằng lệnh Compose như trên.
