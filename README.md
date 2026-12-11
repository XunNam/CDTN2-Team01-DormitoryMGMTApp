# VLU - DormFlow | Chuyên đề tốt nghiệp 2

Ứng dụng web quản lý đăng ký lưu trú, phòng ở và thu phí ký túc xá, kèm bộ tài liệu đặc tả và cộng tác của nhóm 4 thành viên.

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

---

## Tổng quan ứng dụng

- **Công nghệ:** Next.js 16 (App Router, TypeScript), Express 5 (TypeScript ESM), PostgreSQL 18, Argon2id, phiên lưu phía server (`sessions`) kèm CSRF và kiểm tra `Origin`.
- **Luồng nghiệp vụ chính:** BQL tạo hồ sơ sinh viên → ADMIN cấp tài khoản → Sinh viên đăng nhập, tra cứu phòng và gửi đơn → BQL duyệt và xếp phòng → Nhận phòng → Lập phiếu thu và ghi nhận thanh toán → Trả phòng.
- **Điểm vào giao diện:** Trang giới thiệu `/`, trang đăng nhập `/login`, cùng 3 khu vực tách quyền `/student`, `/management`, `/admin`.

---

## Yêu cầu môi trường

| Thành phần | Phiên bản yêu cầu | Ghi chú |
|---|---|---|
| **Hệ điều hành (khuyến nghị)** | Ubuntu Server LTS | Hỗ trợ cài đặt và chạy tự động qua 3 script trong `tools/` |
| **Node.js** | **26** (khóa mặc định; `.node-version` ghim `26.13.1`) | Cần `npm >= 11` |
| **PostgreSQL** | **18** (khóa mặc định) | Có thể cài sẵn (chưa cấu hình) hoặc để script tự cài từ PGDG |
| **Cổng cục bộ** | `3000` (frontend), `3001` (backend) | Lắng nghe trên `127.0.0.1`, không tự đổi cổng khi bị chiếm |

> **Khóa phiên bản mặc định:** Bộ script Ubuntu mặc định yêu cầu đúng **Node.js 26** và **PostgreSQL 18** để bảo đảm khả năng tái lập ổn định. Nếu máy chủ dùng Node.js `> 26` hoặc PostgreSQL `> 18`, có thể thêm cờ `--allow-newer-versions` (script sẽ in cảnh báo nguy cơ không tương thích khi build hoặc chạy).

---

## Hướng dẫn cài đặt và chạy nhanh trên Ubuntu Server LTS

> **Lưu ý:** Chạy bằng tài khoản thường sở hữu thư mục repo và có quyền `sudo` — **không** thêm `sudo` trước toàn bộ lệnh. Script chỉ xin quyền `sudo` riêng cho bước cấu hình PostgreSQL.

### Bước 1 — Clone mã nguồn

```bash
git clone --branch main https://github.com/XunNam/CDTN2-Team01-DormitoryMGMTApp.git
cd CDTN2-Team01-DormitoryMGMTApp
```

### Bước 2 — Chọn chế độ khởi chạy

#### Cách A: Chạy bản Production qua HTTPS / Cloudflare Tunnel (3 lệnh)

Phù hợp khi triển khai trên Ubuntu Server LTS có tên miền HTTPS (ví dụ qua Cloudflare Tunnel hoặc reverse proxy HTTPS trỏ về `http://127.0.0.1:3000`):

```bash
# 1. Cài dependency, cấu hình PostgreSQL 18 (role ít quyền dormflow_app), khởi tạo DB và .env
bash tools/setup-postgres-ubuntu.sh --origin https://<ten-mien-cua-ban>

# 2. Xây dựng bản production cho backend và frontend
bash tools/build-production.sh

# 3. Khởi chạy đồng thời backend (127.0.0.1:3001) và frontend (127.0.0.1:3000)
bash tools/start-production.sh
```

- Sau khi lệnh 3 chạy thành công và tunnel đang hoạt động, mở `https://<ten-mien-cua-ban>/login`.
- Nhấn **Ctrl+C** để dừng đồng thời cả hai tiến trình.
- Nếu muốn bỏ qua khóa phiên bản trên Node.js `> 26` hoặc PostgreSQL `> 18`, truyền thêm `--allow-newer-versions` cho cả 3 lệnh trên.

#### Cách B: Chạy nhanh cục bộ không cần HTTPS (chế độ Development, 2 lệnh)

Phù hợp khi kiểm tra trực tiếp trên máy Ubuntu ở `http://localhost:3000`:

```bash
# 1. Cài dependency, cấu hình PostgreSQL 18, khởi tạo dữ liệu và .env cục bộ
bash tools/setup-postgres-ubuntu.sh

# 2. Chạy đồng thời backend và frontend ở chế độ dev
npm run dev
```

- Mở `http://localhost:3000` (trang giới thiệu) hoặc `http://localhost:3000/login` (đăng nhập).
- Nhấn **Ctrl+C** để dừng cả hai tiến trình.

### Script setup làm gì với PostgreSQL?

- Nếu máy đã cài sẵn **PostgreSQL 18** (chưa cấu hình), script tự nhận diện, khởi động cluster và cấu hình ngay; nếu chưa có PostgreSQL 18, script thêm kho PGDG chính thức (có kiểm tra SHA-256 khóa ký) và cài đặt `postgresql-18` mà không đụng tới các cluster cũ hơn.
- Tạo role sở hữu `dormflow_owner` (`NOLOGIN`) và role ứng dụng ít quyền `dormflow_app` với mật khẩu ngẫu nhiên 32 byte, **không thay đổi mật khẩu superuser `postgres`**.
- Tự bật `hostssl` + `sslmode=require` (khi PostgreSQL bật SSL) trên `127.0.0.1/32` và chỉ cấp quyền `SELECT/INSERT/UPDATE` trên 9 bảng nghiệp vụ (riêng `sessions` có thêm `DELETE`).
- Chi tiết cấu hình Cloudflare Tunnel, kiểm tra trạng thái dịch vụ và script gỡ PostgreSQL (`tools/uninstall-postgres-ubuntu.sh`) xem tại [UBUNTU-DEMO.md](UBUNTU-DEMO.md) và [tools/README.md](tools/README.md).

---

## Tài khoản và dữ liệu khởi tạo

Ở lần chạy `setup-postgres-ubuntu.sh` đầu tiên trên DB trống, hệ thống tự khởi tạo bộ dữ liệu mẫu gồm **52 tài khoản**, **20 phòng** (`I.01.01`–`I.01.20`, 6 chỗ/phòng, phí 1.000.000 VNĐ), **40 sinh viên đã xếp phòng** (20 nam, 20 nữ), **10 sinh viên chưa đăng ký** và kỳ đăng ký đang mở:

| Vai trò | Nhóm đăng nhập trên `/login` | Tên đăng nhập / MSSV | Mật khẩu ban đầu |
|---|---|---|---|
| **ADMIN** | Nhân sự | `admin` | Sinh ngẫu nhiên mạnh riêng cho từng máy |
| **BQL** | Nhân sự | `bql` | Sinh ngẫu nhiên mạnh riêng cho từng máy |
| **Sinh viên** | Sinh viên | Tên không dấu, viết liền từ họ tên (ví dụ `nguyenvanminh`) | Sinh ngẫu nhiên mạnh riêng cho từng sinh viên |

Xem danh sách đầy đủ tài khoản, mật khẩu ban đầu và trạng thái phòng tại gốc dự án:

```bash
cat demo-output/accounts.csv
```

*(Trong file CSV, chọn các dòng có trạng thái **Chưa đăng ký** để thử luồng sinh viên gửi đơn đăng ký phòng.)*

Ba tệp được sinh tự động trong thư mục `demo-output/` (quyền thư mục `0700`, quyền tệp `0600`, được `.gitignore` chặn đưa lên Git):

| Tệp | Mục đích |
|---|---|
| `accounts.csv` | Danh sách tên đăng nhập, mật khẩu ban đầu, vai trò, họ tên, phòng và trạng thái ban đầu |
| `manifest.json` | Bản mô tả bộ dữ liệu gốc; chạy lại setup sẽ đọc tệp này để giữ nguyên dữ liệu và không sinh lại tài khoản mới |
| `runtime.json` | Khóa ký phiên (`SESSION_SECRET`) riêng của môi trường đang chạy |

> Giữ thư mục `demo-output/` đi cùng database khi sao lưu hoặc khởi động lại. Không chia sẻ công khai hay đưa các tệp này vào Git (xem [SECURITY.md](SECURITY.md)). Khi đổi mật khẩu trên ứng dụng, `accounts.csv` vẫn chỉ lưu mật khẩu ban đầu.

---

## Chạy phát triển cục bộ (Windows / macOS / Linux thủ công)

Nếu không dùng script Ubuntu (ví dụ phát triển trên Windows với PostgreSQL 18 cục bộ):

1. Kích hoạt **Node.js 26** và **npm >= 11** (ví dụ với `fnm` trên PowerShell):

```powershell
fnm env --shell powershell | Out-String | Invoke-Expression
fnm use
node --version
npm.cmd --version
```

*(Nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd` cho các lệnh dưới đây.)*

2. Chuẩn bị PostgreSQL 18, áp dụng [SQL/schema.sql](SQL/schema.sql), cấp quyền role ứng dụng theo [SQL/grant-local-app-access.sql](SQL/grant-local-app-access.sql), tạo `backend/.env` từ `backend/.env.example` (`APP_ORIGIN=http://localhost:3000`) và bootstrap tài khoản ADMIN đầu tiên theo [backend/README.md](backend/README.md).

3. Cài đặt thư viện một lần từ thư mục gốc:

```powershell
npm ci
npm --prefix backend ci
npm --prefix frontend ci
```

4. Khởi chạy đồng thời backend (`127.0.0.1:3001`) và frontend (`127.0.0.1:3000`):

```powershell
npm run dev
```

Mở `http://localhost:3000/login`. Nhấn **Ctrl+C** để dừng cả hai tiến trình.

---

## Kiểm tra nhanh sau khi cài đặt

```bash
# Kiểm tra kết nối PostgreSQL và đủ bảng/view/bản ghi kỳ đăng ký
npm --prefix backend run db:check

# Chạy build + unit test backend (không cần DB)
npm --prefix backend run check

# Chạy lint + typecheck + unit test + production build frontend
npm --prefix frontend run check
```

Báo cáo kiểm thử tổng hợp các vòng trước xem tại [báo cáo kiểm thử Buổi 8](archive/reports/2026-11-20-buoi8-test-report.md).

---

## Tài liệu cộng tác và đặc tả

1. AI đọc [AGENTS gốc](AGENTS.md), xác định role và task với chính người giao việc.
2. Đọc [hướng dẫn cộng tác](Coordination/README.md) và [baseline đặc tả](archive/planning/13-SPECIFICATION-BASELINE.md).
3. Tra [danh mục API](<API Endpoint/README.md>), [chuẩn Shared](<API Endpoint/Shared/00-conventions.md>), [schema](SQL/schema.sql) và contract role.
4. Code theo [khung backend](backend/README.md), kiểm thử rồi bàn giao để rà soát. **Không tự commit/push/merge.**

| Role | Contract | Code |
|---|---|---|
| SV | [Sinh viên](<API Endpoint/Student/API-Contract.md>) | `backend/src/roles/student/` |
| BQL | [Ban quản lý](<API Endpoint/Dormitory Management/API-Contract.md>) | `backend/src/roles/management/` |
| ADMIN | [Quản trị viên](<API Endpoint/System Admin/API-Contract.md>) | `backend/src/roles/admin/` |
| Shared | [Auth dùng chung](<API Endpoint/Shared/01-authentication.md>) | `backend/src/shared/` |

### Các tài liệu chính

| Nội dung | File |
|---|---|
| Hướng dẫn triển khai Ubuntu Server LTS & Cloudflare Tunnel | [UBUNTU-DEMO.md](UBUNTU-DEMO.md), [tools/README.md](tools/README.md) |
| Bảo vệ bí mật, cấu hình và quy trình xử lý sự cố | [SECURITY.md](SECURITY.md) |
| Kho lưu trữ báo cáo, log AI và kế hoạch | [archive/README.md](archive/README.md) |
| SRS gốc và các yêu cầu đã xác nhận | [SRS baseline](archive/planning/01-SRS-BASELINE.md), [bản PDF](Planning/Source/SRS_v2.pdf) |
| Cây thư mục dự kiến, trách nhiệm từng file | [Cấu trúc đầu ra](archive/planning/02-TARGET-STRUCTURE.md) |
| Kế hoạch API cho 3 vai trò | [API](archive/planning/03-API-PLAN.md) |
| Kế hoạch PostgreSQL và `schema.sql` | [Database](archive/planning/04-DATABASE-PLAN.md) |
| Kế hoạch chuẩn hóa quy tắc nghiệp vụ | [Business Rules](archive/planning/05-BUSINESS-RULES-PLAN.md) |
| Phối hợp 4 người và AI | [Cộng tác](archive/planning/06-COLLABORATION-PLAN.md) |
| Kiểm thử, bảo mật và nghiệm thu | [Kiểm chứng](archive/planning/07-QUALITY-AND-DELIVERY-PLAN.md) |
| Công việc, phụ thuộc và lịch trình | [Backlog](archive/planning/08-WORK-BREAKDOWN.md) |
| Câu trả lời nguyên gốc đã điền | [Câu hỏi cho chủ dự án](archive/planning/09-OWNER-QUESTIONS.md) |
| Quyết định, thay đổi và bàn giao | [Decision log](archive/planning/10-DECISIONS-AND-HANDOFF.md) |
| Mâu thuẫn đã giải quyết, nội dung Q-25..Q-27 | [Rà soát](archive/planning/11-ANSWER-REVIEW.md) |
| Auth, role, enum, JSON/SQL, tiền/ngày và retry thống nhất | [Chuẩn kỹ thuật](archive/planning/12-SHARED-TECHNICAL-BASELINE.md) |

### Môi trường cộng tác

Ba thành viên chỉ cần Node.js 26 và npm >= 11 để viết backend, chạy build/unit và bàn giao test tích hợp. Bùi Thế Anh chuẩn bị PostgreSQL và chạy test DB/tích hợp sau bàn giao. Xem chi tiết tại [phân công kiểm thử](Coordination/testing-responsibilities.md).

Chỉ sửa file trong repo. **AI không tự commit/push/merge; chủ dự án kiểm tra và thực hiện thủ công.**

---

## Lưu ý

- **Đã loại bỏ hướng dẫn chạy bằng Docker:** Dự án không còn ưu tiên hoặc hỗ trợ triển khai và vận hành thông qua Docker; vui lòng sử dụng quy trình chạy trực tiếp trên **Ubuntu Server LTS** (3 lệnh production hoặc 2 lệnh dev) hoặc chạy cục bộ bằng **Node.js 26 + PostgreSQL 18** như hướng dẫn ở trên.
- Các báo cáo kiểm thử, nhật ký chạy AI và tài liệu kế hoạch/bàn giao lịch sử đã được gom gọn vào thư mục [archive/](archive/README.md).
