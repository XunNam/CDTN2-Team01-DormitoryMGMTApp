# VLU - DormFlow | Chuyên đề tốt nghiệp 2

Ứng dụng web đăng ký lưu trú, quản lý phòng và thu phí ký túc xá, kèm tài liệu cộng tác của nhóm 4 người.

## Thông tin đề tài và học phần

- **Tên đề tài:** Hệ thống web quản lý đăng ký lưu trú, phòng ở và thu phí ký túc xá.
- **Tên học phần:** Chuyên đề tốt nghiệp 2.
- **Mã học phần:** `261_71ITGR40303_01`.
- **Giảng viên hướng dẫn:** Thạc sĩ Hà Đồng Hưng.

## Thành viên nhóm

| STT | Họ và tên | MSSV |
|---|---|---|
| 1 | Bùi Thế Anh | 2374802010009 |
| 2 | Nguyễn Đỗ Tuấn Kiệt | 2374802010260 |
| 3 | Trần Quốc Vương | 2374802010577 |
| 4 | Trần Tuấn Kiệt | 2374802010263 |

## Trạng thái dự án

**Nhánh `main` đã có bộ Docker chạy frontend, backend và PostgreSQL, tự khởi tạo dữ liệu demo.** Sau khi clone, khởi động bằng một lệnh, không cần cài riêng Node.js, npm hoặc PostgreSQL.

Đã kiểm chứng build và khởi động từ source sạch, 52/52 tài khoản đăng nhập qua frontend production, form đăng nhập ba vai trò và giữ dữ liệu sau khi khởi động lại. Xem [checkpoint Docker](Coordination/tasks/DOCKER-MAIN-20261202/progress.md) về môi trường kiểm tra và giới hạn. Báo cáo backend trước đó được giữ tại [báo cáo sẵn sàng](Coordination/reports/2026-11-02-backend-readiness.md).

## Bắt đầu

Trang gốc `/` hiển thị landing page giới thiệu DormFlow với Navbar, các nhóm tính năng và Footer ghi thông tin Chuyên đề tốt nghiệp 2 cùng bốn thành viên. Chọn **Đăng nhập** để chuyển tới `/login`. Landing page dùng chung bảng màu, phông chữ và hình khối ký túc xá với giao diện ứng dụng. Bản thiết kế có thể chỉnh sửa được lưu tại `designs/dormflow-landing/`.

### Chạy demo bằng Docker sau khi clone

**Chuẩn bị máy:** cài Git và Docker Desktop có Compose, mở Docker Desktop và chờ Engine hoạt động. Trên Windows, hoàn tất cấu hình WSL 2 theo yêu cầu của Docker Desktop. Máy cần có mạng cho lần build đầu và cổng 3000 còn trống. Không cần cài riêng Node.js, npm, PostgreSQL, tạo `.env` hoặc tạo tài khoản thủ công.

Clone nhánh `main` và vào thư mục dự án:

```powershell
git clone --branch main https://github.com/XunNam/CDTN2-Team01-DormitoryMGMTApp.git
cd CDTN2-Team01-DormitoryMGMTApp
```

**Sau bước clone**, chạy đúng một lệnh để build và khởi động toàn bộ ứng dụng:

```powershell
docker compose up --build -d --wait
```

Lần đầu có thể mất vài phút để tải image, thư viện và font. Khi lệnh hoàn tất thành công, mở [trang đăng nhập](http://localhost:3000/login).

### Tài khoản và dữ liệu demo

| Vai trò | Nhóm đăng nhập | Tên đăng nhập / MSSV |
|---|---|---|
| ADMIN | Nhân sự | `admin` |
| BQL | Nhân sự | `bql` |
| Sinh viên | Sinh viên | Tên không dấu, viết liền từ họ tên (ví dụ `nguyenvana`) |

ADMIN (`admin`), BQL (`bql`) và 50 sinh viên đều được sinh mật khẩu ngẫu nhiên mạnh riêng. Mở **`demo-output/accounts.csv`** trên máy đang chạy để xem mật khẩu và phòng ban đầu. File này được tạo tự động, không có trên GitHub. Mỗi môi trường dựng mới có bộ tên và mật khẩu riêng.

Bộ demo có 20 phòng tòa I, mỗi phòng 6 chỗ. Có 40 sinh viên được xếp phòng ngẫu nhiên phù hợp giới tính và 10 sinh viên chưa có đơn đăng ký để thực hiện demo. Trong CSV, tìm trạng thái **Chưa đăng ký** để chọn tài khoản gửi đơn. Kỳ đăng ký đang mở, 40 hồ sơ ở trạng thái đã xếp phòng để tiếp tục demo nhận phòng và thu phí.

Sau khi Docker khởi tạo thành công hoặc script setup Ubuntu hoàn tất, ba tệp sau được tạo trong thư mục **`demo-output/` tại gốc dự án trên máy chạy**:

| Tệp | Nội dung |
|---|---|
| `accounts.csv` | Tên đăng nhập, mật khẩu demo ban đầu, vai trò, họ tên, phòng và trạng thái ban đầu |
| `manifest.json` | Bộ dữ liệu demo gốc, gồm định danh và mật khẩu ban đầu, dùng để khởi tạo và giữ dữ liệu nhất quán khi chạy lại |
| `runtime.json` | Khóa phiên đăng nhập của backend, không phải danh sách tài khoản |

Trên Ubuntu, xem danh sách tài khoản từ thư mục gốc dự án:

```bash
cat demo-output/accounts.csv
```

Các tệp này không có sẵn trên GitHub và được `.gitignore` bảo vệ. Giữ bản sao lưu database cùng thư mục `demo-output`, không đăng công khai hoặc đưa vào Git. Sau khi đổi mật khẩu trên giao diện, CSV và manifest vẫn lưu mật khẩu ban đầu, không tự cập nhật thành mật khẩu mới.

### Dừng, chạy lại và kiểm tra lỗi Docker

Dừng ứng dụng, giữ dữ liệu:

```powershell
docker compose down
```

Khởi động lại:

```powershell
docker compose up -d --wait
```

Dữ liệu và mật khẩu được giữ nguyên khi chạy lại. Giữ thư mục `demo-output` cùng volume DB. Không dùng `docker compose down -v` nếu muốn giữ dữ liệu, vì tùy chọn `-v` xóa volume DB.

Nếu khởi động lỗi, xem trạng thái và log:

```powershell
docker compose ps -a
docker compose logs init backend frontend
```

Nếu cổng 3000 đang được dùng, dừng ứng dụng đang chiếm cổng hoặc xem cách đổi cổng trong [hướng dẫn Docker demo](DOCKER-DEMO.md). Đây là demo HTTP cục bộ, dùng DB riêng trong Docker. Thông tin bảo vệ cấu hình và mật khẩu xem [SECURITY.md](SECURITY.md).

### Ubuntu Server không Docker

**Ưu tiên dùng máy ảo Ubuntu Server riêng cho đồ án**, chuẩn bị Node.js 26/npm >=11, quyền sudo và kết nối mạng. Nên tạo snapshot máy ảo trước khi cài đặt để thuận tiện khôi phục môi trường.

**Chuẩn bị cho lần dựng mới:** nếu máy đã cài PostgreSQL từ trước, cần sao lưu các database và cấu hình cần giữ, kiểm tra bản sao lưu, rồi gỡ bản PostgreSQL cũ trước khi chạy file setup theo quy trình môi trường sạch này. Không thực hiện trên máy đang dùng chung PostgreSQL cho ứng dụng khác. Nếu chưa thể gỡ bản cũ, dùng một máy ảo Ubuntu mới cho đồ án. Gỡ cài đặt không thay thế việc sao lưu dữ liệu.

Lưu ý này áp dụng khi **dựng môi trường mới**, không phải mỗi lần chạy lại ứng dụng. Với môi trường demo đã setup thành công, giữ PostgreSQL, database và `demo-output` để tiếp tục sử dụng. Bản thân script vẫn có khả năng nhận diện và dùng PostgreSQL từ phiên bản 18 trở lên, nhưng quy trình cài mới trong README ưu tiên máy sạch để tránh xung đột cấu hình và ảnh hưởng tài khoản `postgres` đang được dùng.

Sau khi chuẩn bị môi trường (Node.js 26, PostgreSQL 18 đã cài sẵn hoặc sẽ được script cài từ PGDG), clone dự án, vào thư mục gốc và chạy bằng tài khoản có sudo (không thêm `sudo` trước toàn bộ lệnh):

Chạy chế độ phát triển cục bộ / tunnel:

```bash
bash tools/setup-postgres-ubuntu.sh --origin https://[domain]
npm run dev
```

Hoặc dựng và chạy bản **production** trên Ubuntu Server LTS chỉ qua đúng **3 file**:

```bash
bash tools/setup-postgres-ubuntu.sh --origin https://[domain]
bash tools/build-production.sh
bash tools/start-production.sh
```

Mặc định 3 script khóa chặt **Node.js 26** và **PostgreSQL 18** để bảo đảm tái lập ổn định. Nếu máy chủ dùng Node.js `> 26` hoặc PostgreSQL `> 18`, truyền thêm `--allow-newer-versions` cho cả 3 script (lưu ý có cảnh báo nguy cơ không tương thích/lỗi build hoặc runtime).

Frontend lắng nghe `127.0.0.1:3000`, backend mặc định `127.0.0.1:3001`. Trỏ Cloudflare Tunnel cùng máy đến cổng 3000, hoặc chia path API/giao diện trên cùng hostname theo [hướng dẫn Ubuntu](UBUNTU-DEMO.md). Không truyền `--origin` nếu chỉ chạy dev cục bộ qua `http://localhost:3000` (bản production bắt buộc `--origin https://[domain]`). Script tạo role DB ít quyền riêng `dormflow_app` với mật khẩu ngẫu nhiên, không đổi mật khẩu superuser `postgres` và sinh `demo-output/accounts.csv` chứa mật khẩu ngẫu nhiên cho cả 52 tài khoản.

### Build và chạy production trên Ubuntu

Để chuyển từ demo dev sang bản production trên Ubuntu (hoặc chạy trực tiếp production sau bước `setup-postgres-ubuntu.sh --origin https://[domain]`), dừng `npm run dev` (nếu đang chạy) rồi chạy tại gốc dự án:

```bash
bash tools/build-production.sh
bash tools/start-production.sh
```

Lệnh build kiểm tra Node.js 26 (hoặc `--allow-newer-versions`), từ chối `NEXT_PUBLIC_DEMO_MODE=true`, rồi build lần lượt backend và frontend. Lệnh start kiểm tra bản build, cấu hình HTTPS (`APP_ORIGIN=https://...`, `COOKIE_SECURE=true`, `TRUST_PROXY=true`), từ chối `DEMO_MODE=true` hoặc user DB `postgres`, rồi chạy cả hai trên `127.0.0.1:3000` và `127.0.0.1:3001`. Nhấn Ctrl+C để dừng cả hai. Giữ cấu hình HTTPS của Cloudflare và xem [hướng dẫn Ubuntu](UBUNTU-DEMO.md) để biết yêu cầu cấu hình, cập nhật mã và giới hạn chạy trong phiên SSH.

Các lệnh kiểm tra PostgreSQL/backend/frontend và script gỡ PostgreSQL độc lập tại `tools/uninstall-postgres-ubuntu.sh` được mô tả trong [hướng dẫn Ubuntu](UBUNTU-DEMO.md). Script gỡ mặc định chỉ xem trước, chế độ `--purge-data` xóa toàn bộ database thuộc phạm vi quản lý, cần sao lưu trước khi dùng.

### Phát triển local với Node.js và PostgreSQL

Môi trường hiện hành dùng Node.js 26 và npm từ phiên bản 11 trở lên. Với fnm, kích hoạt Node trong phiên PowerShell trước khi chạy npm:

```powershell
fnm env --shell powershell | Out-String | Invoke-Expression
fnm use
node --version
npm.cmd --version
```

File `.node-version` ghim Node 26.13.1. Nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd` cho các lệnh bên dưới.

Chuẩn bị Node.js 26, PostgreSQL và `backend/.env` theo [hướng dẫn backend](backend/README.md). Cài thư viện một lần từ thư mục gốc:

```powershell
npm ci
npm --prefix backend ci
npm --prefix frontend ci
```

Sau đó, mỗi lần chạy chỉ cần:

```powershell
npm run dev
```

Mở [trang đăng nhập](http://localhost:3000/login). Backend mặc định chạy cổng 3001, frontend cổng 3000; giữ hai cổng này trống. Nhấn **Ctrl+C** để dừng cả hai. Nếu một tiến trình kết thúc, lệnh chung cũng dừng tiến trình còn lại. Lệnh không tự khởi động PostgreSQL hay tạo dữ liệu/tài khoản; cần chuẩn bị DB trước. `APP_ORIGIN` ở backend phải khớp `http://localhost:3000`.

### Tài liệu cộng tác

1. AI đọc [AGENTS gốc](AGENTS.md), xác định role và task với chính người giao việc.
2. Đọc [hướng dẫn cộng tác](Coordination/README.md) và [baseline đặc tả](Planning/13-SPECIFICATION-BASELINE.md).
3. Tra [danh mục API](<API Endpoint/README.md>), [chuẩn Shared](<API Endpoint/Shared/00-conventions.md>), [schema](SQL/schema.sql) và contract role.
4. Code theo [khung backend](backend/README.md), kiểm thử rồi bàn giao cho Anh review. Không tự commit/push/merge.

| Role | Contract | Code |
|---|---|---|
| SV | [Sinh viên](<API Endpoint/Student/API-Contract.md>) | backend/src/roles/student/ |
| BQL | [Ban quản lý](<API Endpoint/Dormitory Management/API-Contract.md>) | backend/src/roles/management/ |
| ADMIN | [Quản trị viên](<API Endpoint/System Admin/API-Contract.md>) | backend/src/roles/admin/ |
| Shared được giao | [Auth dùng chung](<API Endpoint/Shared/01-authentication.md>) | backend/src/shared/ |

## Các tài liệu chính

| Nội dung | File |
|---|---|
| SRS gốc và các yêu cầu đã xác nhận | [SRS baseline](Planning/01-SRS-BASELINE.md), [bản PDF](Planning/Source/SRS_v2.pdf) |
| Cây thư mục dự kiến, trách nhiệm từng file | [Cấu trúc đầu ra](Planning/02-TARGET-STRUCTURE.md) |
| Kế hoạch API cho 3 vai trò | [API](Planning/03-API-PLAN.md) |
| Kế hoạch PostgreSQL và schema.sql | [Database](Planning/04-DATABASE-PLAN.md) |
| Kế hoạch chuẩn hóa quy tắc nghiệp vụ | [Business Rules](Planning/05-BUSINESS-RULES-PLAN.md) |
| Phối hợp 4 người và AI | [Cộng tác](Planning/06-COLLABORATION-PLAN.md) |
| Kiểm thử, bảo mật, Docker và nghiệm thu | [Kiểm chứng](Planning/07-QUALITY-AND-DELIVERY-PLAN.md) |
| Công việc, phụ thuộc và lịch tới 28/11, 19/12, 23/12/2026 | [Backlog](Planning/08-WORK-BREAKDOWN.md) |
| Câu trả lời nguyên gốc đã điền | [Câu hỏi cho chủ dự án](Planning/09-OWNER-QUESTIONS.md) |
| Quyết định, thay đổi và bàn giao | [Decision log](Planning/10-DECISIONS-AND-HANDOFF.md) |
| Mâu thuẫn đã giải quyết, nội dung Q-25..Q-27 | [Rà soát](Planning/11-ANSWER-REVIEW.md) |
| Auth, role, enum, JSON/SQL, tiền/ngày và retry thống nhất | [Chuẩn kỹ thuật](Planning/12-SHARED-TECHNICAL-BASELINE.md) |

Chỉ sửa file trong repo. **AI không tự commit/push/merge; chủ dự án kiểm tra và thực hiện thủ công.**

## Môi trường cộng tác

Ba thành viên chỉ cần Node.js 26/npm >=11 để viết backend, chạy build/unit và bàn giao test tích hợp. Bùi Thế Anh chuẩn bị PostgreSQL và chạy test DB/tích hợp sau bàn giao. Đọc [phân công kiểm thử](Coordination/testing-responsibilities.md); không cần cài DB trên máy thành viên.
