# Bàn giao đồ án DormFlow cho AI Agent kiểm tra bảo mật

Ngày tổng hợp: **10/12/2026**, múi giờ Asia/Saigon. Dự án: **VLU DormFlow**, hệ thống web quản lý đăng ký lưu trú, phòng ở và thu phí ký túc xá, thuộc học phần Chuyên đề tốt nghiệp 2.

Tài liệu mô tả công việc đã có trong kho mã nguồn, kiến trúc, quyền truy cập, dữ liệu, cách kiểm chứng và phạm vi cần rà soát. Đây là đầu vào cho cuộc kiểm tra bảo mật, không phải kết luận hệ thống an toàn hoặc báo cáo lỗ hổng đã được tái hiện.

## 1. Mốc mã nguồn và cách đọc bằng chứng

| Nội dung | Giá trị hoặc cách hiểu |
|---|---|
| Kho mã nguồn | `XunNam/CDTN2-Team01-DormitoryMGMTApp` |
| Thư mục trên máy lập tài liệu | `D:\Đồ án\CĐTN2\CDTN2-Team01-DormitoryMGMTApp` |
| Nhánh khi khảo sát | `main` |
| HEAD trước khi thêm tài liệu này | `581a2107d47cdf4b6d4f6fbc25781045b9ca3368` |
| Working tree trước khi lập tài liệu | `git status --short` không có thay đổi |
| Phạm vi khảo sát hiện tại | Đọc mã nguồn, schema, cấu hình mẫu, script và biên bản kiểm thử local. Không truy cập cấu hình bí mật, không kiểm tra server đang triển khai |
| “Có mã” trong tài liệu | Có implementation tương ứng trong source. Không mặc nhiên đồng nghĩa đã được kiểm thử đầy đủ |
| “Theo biên bản” | Kết quả được ghi nhận ở phiên trước và gắn với môi trường, thời điểm của biên bản đó |
| Kiểm thử thực thi trong lượt lập tài liệu | Không chạy lại ứng dụng, test nghiệp vụ, quét dependency hay kiểm thử xâm nhập |
| Tài liệu có trạng thái cũ | `AGENTS.md`, `Coordination/README.md`, phần đầu OpenAPI và một số README còn ghi scaffold/chưa triển khai hoặc phiên bản Next.js cũ. Dùng chúng để hiểu quy tắc, đối chiếu hiện trạng với source, package-lock và checkpoint mới hơn |

Nếu đánh giá một checkout khác, Agent phải ghi lại HEAD, diff và môi trường của checkout đó. Không chuyển nguyên kết quả kiểm thử cũ thành kết quả của phiên kiểm tra mới.

## 2. Đồ án giải quyết việc gì

Luồng chính: BQL tạo hồ sơ sinh viên → ADMIN cấp tài khoản → sinh viên đăng nhập, xem phòng và gửi đơn → BQL xét duyệt và xếp phòng → nhận phòng → lập phiếu thu, ghi nhận đủ tiền → trả phòng. Phiếu thu cũng có thể được lập khi mới xếp phòng, trước khi nhận phòng.

| Nhóm chức năng | Phạm vi đã có trong source | Nguồn yêu cầu |
|---|---|---|
| Tài khoản và quyền | Đăng nhập, đăng xuất, đổi mật khẩu, nhận diện phiên, cấp tài khoản, khóa và mở khóa | FR-01, NFR-01 |
| Hồ sơ sinh viên | BQL tạo, tìm, xem và cập nhật hồ sơ. SV xem hồ sơ riêng, sửa điện thoại/email | FR-02 |
| Tòa nhà và phòng | BQL quản lý tòa, phòng, sức chứa, giới tính, phí và trạng thái. SV tra cứu phòng | FR-03 |
| Đăng ký | BQL mở/đóng kỳ duy nhất. SV gửi và theo dõi đơn | FR-04 |
| Xét duyệt | BQL duyệt và xếp phòng hoặc từ chối có lý do | FR-05 |
| Lưu trú | Nhận phòng, hủy xếp phòng khi chưa nhận, trả phòng, xem lịch sử | FR-06 |
| Thu phí | Lập một phiếu cho mỗi hồ sơ lưu trú, chốt giá khi lập, xác nhận thanh toán đủ tiền | FR-07 |
| Thống kê | Bốn chỉ số: phòng hoạt động, chỗ trống, người đang ở, phiếu chưa thanh toán | FR-08, mức SHOULD trong SRS |
| Giới thiệu và điều hướng | Landing page `/`, trang `/login`, ba khu vực theo vai trò, liên kết về trang chủ | Các task giao diện tháng 12 |

SRS được mô tả trong `Planning/01-SRS-BASELINE.md`: 8 FR, 3 NFR, 17 QT, 27 UC, 19 ca kiểm thử chức năng và 3 ca phi chức năng. PDF gốc ở `Planning/Source/SRS_v2.pdf`. Quyết định bổ sung ở `Planning/10-DECISIONS-AND-HANDOFF.md`, `Planning/11-ANSWER-REVIEW.md`, `Planning/12-SHARED-TECHNICAL-BASELINE.md` và `Planning/13-SPECIFICATION-BASELINE.md`.

Ngoài phạm vi hiện tại: tự đăng ký tài khoản, reset mật khẩu người khác qua API, sinh viên tự hủy đơn, chuyển phòng, gia hạn, thanh toán trực tuyến, hoàn tiền, điện nước, nhiều kỳ đồng thời, email/SMS, Microsoft SSO và WebAuthn. Không báo thiếu các tính năng này là lỗi triển khai nếu chưa có yêu cầu thay đổi.

## 3. Bảng công việc đã thực hiện

| Hạng mục | Công việc và đầu ra hiện có | Vị trí để kiểm tra | Trạng thái và giới hạn |
|---|---|---|---|
| Chuẩn hóa yêu cầu | Tổng hợp SRS, quyết định chủ dự án, quy tắc dùng chung, danh mục công việc và quy trình bàn giao | `Planning/`, `Business Rules/`, `Coordination/` | Có tài liệu. Một số đoạn là kế hoạch lịch sử |
| Đặc tả API | Contract ba vai trò, quy tắc auth, DTO, mã lỗi, ví dụ, OpenAPI, HTTP requests và manifest | `API Endpoint/`, `Coordination/contract-manifest.json` | Revision 1.0.0. Phần mô tả trạng thái trong OpenAPI chưa phản ánh hết code hiện có |
| Thiết kế PostgreSQL | 10 bảng, view tính chỗ, khóa ngoại, CHECK, index, trigger, kiểm tra cặp đơn/hồ sơ khi commit | `SQL/schema.sql`, `SQL/01-data-dictionary.md` | Có DDL và kiểm thử invariant. Cần kiểm database thực tế có đúng schema này |
| Chính sách thay đổi schema | Hướng dẫn migration, kiểm chứng schema, migration cho mã phòng có dấu chấm | `SQL/05-migration-policy.md`, `SQL/06-schema-verification.md`, `SQL/migrations/0001_room_code_dots.sql` | Không tự áp schema mới lên DB đang có dữ liệu |
| Nền backend | Express, TypeScript ESM, Pool dùng chung, envelope, lỗi, transport, health, shutdown | `backend/src/app.ts`, `backend/src/server.ts`, `backend/src/shared/` | Có implementation |
| Xác thực dùng chung | 5 API, Argon2id, session PostgreSQL, CSRF, kiểm Origin, khóa tài khoản và phiên bản mật khẩu | `backend/src/shared/auth/` | Có implementation và test auth |
| API ADMIN | 5 thao tác tìm/xem/cấp tài khoản, chọn hồ sơ chưa có tài khoản, khóa/mở | `backend/src/roles/admin/`, `backend/tests/admin/` | Có code và nhóm test tích hợp riêng |
| API BQL | 28 thao tác hồ sơ, tòa/phòng, kỳ, đơn, lưu trú, phiếu thu và thống kê | `backend/src/roles/management/`, `backend/tests/management/` | Có code, kiểm thử tích hợp và luồng hệ thống |
| API sinh viên | 13 thao tác hồ sơ riêng, tra cứu phòng/kỳ, đăng ký, lịch sử lưu trú và phiếu thu riêng | `backend/src/roles/student/`, `backend/tests/student/` | Có code. Các truy vấn riêng gắn với studentId từ actor |
| Nhất quán dữ liệu | Giao dịch ghi với khóa advisory chung, kiểm lại actor trong giao dịch, snapshot đọc | `backend/src/shared/db/`, `SQL/04-transactions-and-locking.md` | Có helper và trigger yêu cầu khóa. Cần thử cạnh tranh thật |
| Giao diện xác thực | Login hai nhóm STUDENT/STAFF, chuyển trang theo role, đổi mật khẩu, đăng xuất và xử lý hết phiên | `frontend/src/components/auth/`, `frontend/src/lib/auth/` | Có code và test trình duyệt giả API |
| Giao diện ba vai trò | Các trang ADMIN, BQL, SV, biểu mẫu, bảng, lọc, chi tiết, xử lý xung đột và mất phản hồi | `frontend/src/app/`, `frontend/src/components/`, `frontend/src/lib/` | Có implementation cho cả ba role, dù README frontend còn một số mô tả task cũ |
| Kết nối frontend/backend | Next.js rewrite `/api/v1/*`, client cookie cùng origin, CSRF trong bộ nhớ | `frontend/next.config.ts`, `frontend/src/lib/api/client.ts` | Không kết nối DB trực tiếp từ frontend |
| Bộ kiểm thử | Unit, integration, system, hiệu năng, kiểm API qua Next.js thật, Playwright giả API | `backend/tests/`, `frontend/tests/`, `frontend/e2e/` | Kết quả và giới hạn xem mục 10 |
| Docker demo | Image frontend/backend, PostgreSQL, init theo thứ tự, healthcheck, volume giữ dữ liệu | `compose.yaml`, `backend/Dockerfile`, `frontend/Dockerfile` | Theo checkpoint 02/12 đã build sạch, đăng nhập 52 tài khoản và giữ dữ liệu sau restart |
| Sinh dữ liệu demo | 1 ADMIN, 1 BQL, 50 SV, 20 phòng, 40 hồ sơ ALLOCATED, 10 SV chưa đăng ký | `backend/tools/demo-data.mjs`, `backend/tools/demo-init.mjs` | Chỉ khởi tạo DB trống, sinh CSV/manifest/runtime local. Đã đổi quy tắc tên và khóa runtime ngày 03/12 |
| Công cụ Ubuntu | Setup PostgreSQL/demo, sinh cấu hình, hỗ trợ origin HTTPS qua tunnel, script gỡ riêng | `tools/setup-postgres-ubuntu.sh`, `backend/tools/setup-ubuntu-demo.mjs`, `tools/uninstall-postgres-ubuntu.sh` | Dành cho môi trường demo riêng. Gỡ/cài DB là thao tác quản trị có thể ảnh hưởng dữ liệu |
| Build và chạy production | Build cả hai phần, kiểm đầu ra mới, chạy đồng thời và dừng tiến trình cùng nhau | `tools/build-production.sh`, `tools/start-production.sh` | Có test fixture. Khởi động/dừng Ubuntu production với DB thật còn chờ chủ dự án theo checkpoint |
| Quản lý bí mật | Ignore cấu hình, credentials demo và báo cáo quét. Ghi quy trình xử lý bí mật lộ | `SECURITY.md`, `.gitignore`, `.dockerignore` | Có sự kiện file demo từng vào lịch sử Git, cần xem mục 9 |
| Cập nhật bảo mật frontend | Nâng Next.js và eslint-config-next lên 16.5.1, cập nhật lockfile, chặn build báo thành công mà thiếu output mới | `Coordination/tasks/NEXT-SECURITY-20261208/progress.md` | Theo biên bản 08/12 audit frontend trả 0 advisory. Chưa phải kết luận hiện tại hoặc toàn hệ thống |
| Sửa runtime phát triển | Kiểm phiên bản React/ReactDOM, fingerprint runtime, dọn riêng cache dev khi đổi runtime | `frontend/tools/prepare-dev.mjs`, `Coordination/tasks/LOGIN-DEV-RUNTIME-20261208/progress.md` | Có test. Chưa xác minh cache server/Cloudflare thực tế |
| Điều tra popup Microsoft | Rà mã auth, theo dõi popup/Credential Management API trong test, đối chiếu ảnh trình duyệt | `Coordination/tasks/MS-LOGIN-POPUP-20261208/progress.md` | Biên bản xác định ảnh phù hợp Password Manager của Edge. Không có bằng chứng app tích hợp Microsoft SSO |
| Landing và điều hướng | Landing, thông tin nhóm, favicon, liên kết về trang chủ từ login và ba shell | `frontend/src/components/landing/`, `frontend/src/components/shared/`, `designs/dormflow-landing/` | Theo checkpoint 08/12 có 8 ca điều hướng đạt với API giả |

## 4. Kiến trúc và bề mặt tiếp nhận dữ liệu

| Thành phần | Công nghệ khai báo trong source | Vai trò và ranh giới tin cậy |
|---|---|---|
| Môi trường | Node.js `>=26 <27`, npm `>=11`, `.node-version` ghim 26.13.1 | Tài liệu Node 24 là lịch sử. Docker dùng tag `node:26-bookworm-slim` |
| Frontend | Next.js 16.5.1, React/ReactDOM 19.3.0, TypeScript, App Router, CSS Modules | Nhận dữ liệu không tin cậy từ biểu mẫu, URL và API. UI ẩn nút không thay quyền API |
| Backend | Express 5.3.0, TypeScript 5.9.3, Zod 4.6.7 | Router → controller → validation → service → repository |
| CSDL | PostgreSQL, Compose ghim `postgres:18.6-bookworm`, `pg` 8.23.1 | Lưu dữ liệu nghiệp vụ, hash mật khẩu và phiên. DB không tự chứng minh ownership HTTP |
| Phiên | `express-session` 1.19.0, `connect-pg-simple` 10.0.0 | Cookie định danh phiên, nội dung phiên phía server trong bảng `sessions` |
| Băm mật khẩu | `argon2` 0.44.0 | Argon2id, memory 65536 KiB, time 3, parallelism 1, hashLength 64 byte |
| Trình duyệt tới API | URL cùng origin `/api/v1/*` → Next rewrite → Express | Kiểm cả request qua proxy và gọi thẳng API, không chỉ UI |
| Tunnel tùy môi trường | Cloudflare Tunnel đến loopback frontend hoặc tách path API/frontend theo hướng dẫn | Cần xác minh cấu hình thực tế của forwarding headers, cookie Secure và trust proxy |
| Phụ thuộc build | npm registry, image nền và `next/font/google` | Build có thể cần mạng. Phiên bản thực cài xác định bằng lockfile và `npm ls` |

Luồng tin cậy: trình duyệt gửi cookie và dữ liệu → Next.js chuyển API → Express kiểm transport/Origin/CSRF/actor/role → validation → service kiểm trạng thái và ownership → SQL tham số hóa → PostgreSQL kiểm constraint/trigger → DTO trả về trình duyệt.

`/health` là liveness công khai và hiện trả scope `backend-scaffold`. Nó không chứng nhận DB khỏe sau khởi động. Server có `SELECT 1` trước khi listen. Frontend có `/`, `/login`, `/admin`, `/management`, `/student` cùng các trang con. API đầy đủ nằm ở mục 14.

## 5. Ma trận quyền cần bảo toàn

| Chủ thể | Được phép | Phải bị từ chối |
|---|---|---|
| Chưa đăng nhập | Landing/login, lấy CSRF, thử đăng nhập, health | Mọi dữ liệu và thao tác trong namespace role |
| SV | Hồ sơ, liên hệ, đơn, lưu trú và phiếu thu của chính mình. Tra cứu tòa/phòng/kỳ theo contract | Dữ liệu SV khác, trường hồ sơ ngoài liên hệ, duyệt đơn, thay trạng thái lưu trú/phiếu, cấp hoặc khóa tài khoản |
| BQL | Hồ sơ SV và toàn bộ nghiệp vụ ký túc xá, bốn số liệu thống kê | Cấp/khóa tài khoản, đổi role, gọi namespace ADMIN |
| ADMIN | Tìm/xem/cấp tài khoản, chọn hồ sơ chưa có tài khoản, khóa/mở khóa | API nghiệp vụ BQL và API dữ liệu riêng SV chỉ vì có role ADMIN |
| Tài khoản khóa | Đăng xuất theo ngoại lệ auth | Đăng nhập và request bảo vệ kế tiếp |
| Phiên sai version/hết hạn | Phục hồi luồng đăng nhập/CSRF theo contract, đăng xuất theo ngoại lệ | Dùng quyền từ phiên cũ để tiếp tục thao tác |

Role là `SV/BQL/ADMIN`, nhóm định danh là `STUDENT/STAFF`, không dùng thay thế nhau. Role bất biến sau khi cấp. Tài khoản SV tham chiếu hồ sơ có trước. ADMIN được tự khóa và được khóa ADMIN cuối theo quyết định hiện hành. Đây là hành vi cần phân tích ảnh hưởng khi vận hành, không tự kết luận là lỗi trái đặc tả.

## 6. Phiên đăng nhập và kiểm tra đầu vào

| Cơ chế | Hành vi trong code | Điểm Agent cần xác minh |
|---|---|---|
| Cookie | `dormflow.sid`, HttpOnly, SameSite=Lax, maxAge 30 phút, Secure tùy cấu hình, `saveUninitialized=false` | Cờ thực tế qua proxy, domain/path, xóa cookie, replay và truy cập qua HTTP |
| Nội dung phiên | actorKind, accountId, sessionVersion, lastSeenAt và csrfToken | Không tin role hoặc studentId do client gửi. Kiểm dữ liệu phiên sai kiểu và phiên quá hạn |
| Kiểm actor | Đọc lại tài khoản mỗi request bảo vệ, kiểm khóa, role, version và idle 30 phút | Request đang chạy, mở lại tài khoản, hai request đồng thời, store touch có hồi sinh phiên không |
| Đổi mật khẩu | Xác minh mật khẩu hiện tại, tăng session_version, tạo hash mới, regenerate session và CSRF | Phiên cũ bị chặn. Lỗi lưu phiên sau COMMIT không có nghĩa mật khẩu đã rollback |
| Đăng nhập | Verify hash thật hoặc dummy hash, đọc lại tài khoản dưới khóa trước thành công, regenerate phiên | Session fixation, dò tài khoản, brute force và chi phí Argon2 khi nhiều request |
| CSRF | Token ngẫu nhiên 32 byte dạng 64 hex, header `X-CSRF-Token`, so sánh timing-safe | Login cũng cần CSRF. Logout chỉ bắt token khi còn phiên hiện hành theo `hasCurrentSession` |
| Origin | Phương thức ngoài GET/HEAD/OPTIONS phải khớp chính xác origin cấu hình | Origin thiếu/sai, hostname phụ, port, đường đi qua tunnel và phương thức ngoài contract |
| Transport | POST/PATCH chỉ JSON object, giới hạn 32 KiB. GET/HEAD không body. Strict routing | Body lồng sâu, kiểu dữ liệu lạ, query lặp/object/array, Content-Type và đường dẫn biến thể |
| Validation | Allowlist, field lạ bị loại, tiền dùng chuỗi, ngày theo lịch Việt Nam, không trim password | Mass assignment vào role/status/studentId/audit/amount. Đọc schema chi tiết từng operation |
| Truy vấn | Repository dùng tham số, một số cấu trúc SQL được ghép từ mã nội bộ | Phân biệt placeholder với giá trị ghép trực tiếp. Kiểm cả LIKE escape, filter, phân trang và sort |
| Lỗi | Envelope lỗi cố định, lỗi bất ngờ không serialize stack/SQL, lỗi DB khả dụng map 503 | Dữ liệu nhạy cảm trong response, log, trace, cache, lỗi proxy và lỗi session store |
| Frontend | Cookie same-origin, CSRF giữ bộ nhớ, fetch no-store, timeout 15 giây, mutation không tự retry | XSS, rò dữ liệu khi đổi role/đăng xuất, tải lại trang, stale response và kết quả ghi không rõ |

Quy trình thử API: GET `/api/v1/auth/csrf` với cookie jar → POST `/api/v1/auth/login` kèm cookie, Origin, JSON và token → lấy lại CSRF sau login → gọi API theo role. Login nhận `{accountType, identifier, password}`. STUDENT chuẩn hóa identifier viết hoa, STAFF viết thường. Đổi mật khẩu cũng làm đổi token.

Mật khẩu thông thường dài 8–128 Unicode code point, không trim/normalize. `DEMO_MODE=true` cho phép đúng cặp tài khoản nhân sự demo công khai dùng mật khẩu ngắn khi login. Chính sách cấp tài khoản và mật khẩu mới vẫn cần kiểm theo validation tương ứng. Các giá trị demo công khai được mô tả trong README, tài liệu này không sao chép khóa hay mật khẩu local.

## 7. Dữ liệu và quy tắc nghiệp vụ quan trọng với bảo mật

| Bảng hoặc view | Nội dung | Ràng buộc cần kiểm |
|---|---|---|
| `student_profiles` | Mã SV, họ tên, giới tính, lớp, khoa, điện thoại, email, ngày sinh, địa chỉ | Mã duy nhất, immutable. Dữ liệu nhận dạng cá nhân cần bảo vệ ownership và quyền BQL |
| `student_accounts` | Hồ sơ liên kết, hash, role SV, khóa, version | Mỗi hồ sơ tối đa một tài khoản. Không đổi hồ sơ liên kết hoặc role |
| `staff_accounts` | Username, tên hiển thị, role BQL/ADMIN, hash, khóa, version | Username duy nhất và bất biến, role bất biến, version tăng khi đổi hash |
| `buildings` | Mã và tên tòa | Mã duy nhất, không đổi mã sau tạo |
| `rooms` | Tòa, mã phòng, sức chứa, giới tính, phí VND, ACTIVE/INACTIVE | Mã duy nhất trong tòa, không giảm sức chứa dưới số đã phân bổ, không dừng phòng đang có người được phân bổ |
| `registration_period` | Một hàng `id=1`, OPEN/CLOSED | Một kỳ duy nhất. Thao tác đổi trạng thái phải có BQL hợp lệ |
| `applications` | SV, phòng nguyện vọng, trạng thái, lý do từ chối và người duyệt | PENDING → APPROVED/REJECTED. Mỗi SV tối đa một PENDING |
| `residence_records` | Đơn, SV, phòng, trạng thái, mốc nhận/trả/hủy, người thao tác | ALLOCATED → CHECKED_IN → ENDED, hoặc ALLOCATED → CANCELLED. Một hồ sơ mở mỗi SV |
| `room_fee_receipts` | Hồ sơ lưu trú, số tiền snapshot, trạng thái, người/ngày thu | Một phiếu mỗi hồ sơ, UNPAID → PAID, số tiền không sửa sau lập |
| `sessions` | sid, JSON phiên, hạn lưu | Không trả qua API hoặc đưa vào bản bàn giao công khai |
| `room_availability` | Phòng/tòa cùng allocated_places và available_places | Số đã phân bổ đếm ALLOCATED + CHECKED_IN. Chỗ trống bằng capacity trừ số đó |

| Quy tắc | Tình huống cần dùng khi kiểm tra |
|---|---|
| Gửi đơn chưa giữ chỗ | Gửi nhiều đơn từ các SV khác nhau không được làm giảm chỗ |
| Duyệt và tạo hồ sơ là một giao dịch | Không tồn tại đơn APPROVED thiếu hồ sơ hoặc hồ sơ không khớp đơn sau COMMIT |
| Không vượt sức chứa | Hai BQL duyệt hai đơn vào chỗ cuối phải chỉ có một thành công |
| Không trùng hồ sơ mở | Hai đơn/thao tác đồng thời không tạo hai hồ sơ ALLOCATED/CHECKED_IN cho một SV |
| Nhận phòng không trừ chỗ lần hai | ALLOCATED và CHECKED_IN đều đã chiếm chỗ |
| Kết thúc/hủy giải phóng đúng một lần | Lặp hoặc chạy đồng thời check-out/cancel không giải phóng hai lần |
| Giá do server quyết định | Lập phiếu lấy giá phòng trong DB, không tin amount client. Đổi giá phòng sau đó không đổi phiếu cũ |
| Lịch sử được giữ | Hồ sơ kết thúc vẫn giữ phiếu chưa trả. Trigger chặn DELETE/TRUNCATE cho các bảng lịch sử được chỉ định |
| Ngày và tiền | VND là bigint trong DB, chuỗi số trong JSON, không dùng JS Number để tính tiền. DATE giữ YYYY-MM-DD, timestamp UTC có mili giây |
| Thống kê | totalRooms đếm ACTIVE, availablePlaces cộng chỗ trống phòng ACTIVE, currentResidents chỉ CHECKED_IN, unpaidReceipts tính cả hồ sơ đã kết thúc |

Mọi ghi nghiệp vụ qua `withBusinessTransaction`: BEGIN READ COMMITTED → `pg_advisory_xact_lock(724006, 1)` → kiểm actor mới → kiểm và ghi → COMMIT. Trigger `require_business_lock` kiểm khóa cho 9 bảng nghiệp vụ/tài khoản. Khóa chung đơn giản hóa cạnh tranh nhưng cần đánh giá nghẽn và từ chối dịch vụ. Pool max 10, chờ kết nối 5 giây, lock timeout 5 giây, statement timeout 15 giây. Các GET nhiều truy vấn dùng snapshot REPEATABLE READ READ ONLY.

Trigger dữ liệu và khóa advisory không thay thế phân quyền ứng dụng. Cần xem DB role thực có quyền tắt trigger, sửa schema hay sửa bảng ngoài luồng ứng dụng không.

## 8. Cách chạy và cấu hình cần đối chiếu

| Chế độ | Lệnh hoặc cấu hình | Lưu ý khi kiểm tra |
|---|---|---|
| Docker demo | Từ gốc: `docker compose up --build -d --wait` | Frontend publish `127.0.0.1:${DEMO_PORT:-3000}:3000`. DB/backend không publish cổng host |
| Nội bộ Docker | Frontend → `http://backend:3001`, backend → DB cổng 5432 | Backend build sẵn nhưng NODE_ENV=development, COOKIE_SECURE=false, TRUST_PROXY=false, DEMO_MODE=true. Đây là cấu hình demo HTTP |
| Local Node | `npm ci`, `npm --prefix backend ci`, `npm --prefix frontend ci`, sau khi chuẩn bị DB/config thì `npm run dev` | Frontend 127.0.0.1:3000, backend mặc định 127.0.0.1:3001 |
| Ubuntu demo | `bash tools/setup-postgres-ubuntu.sh --origin https://<hostname>` rồi `npm run dev` | Script có thao tác cài/cấu hình PostgreSQL và tạo dữ liệu. Không chạy lại để phục vụ kiểm tra tĩnh |
| Ubuntu production | `bash tools/build-production.sh`, `bash tools/start-production.sh` | NODE_ENV=production, backend cần COOKIE_SECURE=true, origin HTTPS qua tunnel cần TRUST_PROXY=true theo script |
| Proxy API | `BACKEND_ORIGIN` chỉ là HTTP(S) origin, không credentials/path/query/hash | Rewrite nằm trong Next config, cần kiểm cấu hình hiệu lực sau build |
| Dừng Docker giữ dữ liệu | `docker compose down` | Không dùng `down -v` khi cần giữ DB |

| Biến cấu hình | Mục đích và điều cần kiểm |
|---|---|
| `DATABASE_URL` | Kết nối runtime. Không ghi ra report/log. Kiểm quyền DB role và bảo vệ kết nối phù hợp môi trường |
| `TEST_DATABASE_URL` | DB/schema test dùng riêng, không fallback development |
| `SESSION_SECRET` | Ít nhất 32 ký tự theo startup guard, cần ngẫu nhiên. Docker đọc khóa từ runtime local |
| `APP_ORIGIN` | Origin trình duyệt chính xác, gồm scheme/host/port |
| `COOKIE_SECURE`, `TRUST_PROXY` | Cờ cookie và tin một proxy khi bật. Kiểm với số proxy thực và headers nhận được |
| `HOST`, `PORT`, `NODE_ENV` | Địa chỉ bind, cổng backend, chế độ chạy |
| `BACKEND_ORIGIN` | Đích proxy server-side của frontend, không dùng biến NEXT_PUBLIC cho URL bí mật |
| `DEMO_MODE`, `NEXT_PUBLIC_DEMO_MODE` | Bật hành vi demo backend/frontend. Cần xác định có còn bật trên môi trường công khai không |
| `DEMO_OUTPUT_DIR` | Nơi lưu manifest, CSV và khóa runtime, cần bảo vệ quyền đọc |
| `DORMFLOW_ADMIN_USERNAME/NAME/PASSWORD` | Bootstrap ADMIN đầu tiên. Chỉ dùng khi staff_accounts rỗng, bỏ khỏi cấu hình sau khi dùng |

Nguồn: các `.env*.example`, `compose.yaml`, Dockerfile, `UBUNTU-DEMO.md`, `DOCKER-DEMO.md`, `tools/README.md`. Giá trị hiệu lực trên server chưa được khảo sát trong lượt lập tài liệu.

## 9. Dữ liệu nhạy cảm và lịch sử liên quan

| Vị trí hoặc sự kiện | Thông tin liên quan đến kiểm tra |
|---|---|
| `.env`, `.env.test`, cấu hình local | Có thể chứa URL DB, session secret và bootstrap password. Chỉ báo tên biến, che giá trị trong kết quả |
| `demo-output/accounts.csv` | Tài khoản và mật khẩu demo ban đầu dạng rõ. Không tự cập nhật sau đổi mật khẩu |
| `demo-output/manifest.json` | Bộ dữ liệu khởi tạo và mật khẩu ban đầu. Cần được giữ cùng DB khi chạy lại |
| `demo-output/runtime.json` | Khóa phiên runtime. Không phải danh sách tài khoản |
| Hash và session DB | Hash Argon2id và session token cũng là dữ liệu nhạy cảm. Không xuất nguyên bảng vào prompt hoặc log công khai |
| Source/ảnh/report | Screenshot, trace, SQL dump và `.qa/` có thể chứa dữ liệu hoặc trạng thái xác thực, cần kiểm trước khi chia sẻ |
| Sự kiện 03/12 | `SECURITY.md` ghi commit `f32fce3` từng đưa CSV, manifest và runtime vào Git. Sau đó bỏ theo dõi và thay khóa runtime cũ một lần. Lịch sử cũ vẫn còn |
| Quét 02/12 | Theo biên bản: Gitleaks 8.30.1 quét tập source dự kiến public và 30 commit local không phát hiện theo rule mặc định. Mốc này trước sự kiện 03/12 |
| Mật khẩu demo cố định | Có credential nhân sự và DB mẫu công khai theo thiết kế demo. Cần đánh giá mức phơi bày khi dùng ngoài local |
| DB trên Ubuntu demo | Script setup dùng tài khoản `postgres` và mật khẩu demo cố định theo yêu cầu. Cần xem xét tách runtime role ít quyền khi vận hành công khai |

Không suy ra `.gitignore` đã xóa dữ liệu khỏi Git history. Khi rà lịch sử, ghi đường dẫn, commit, loại bí mật và trạng thái thu hồi/đổi khóa, không chép giá trị bí mật vào phát hiện. Không tự sửa lịch sử hoặc force-push.

## 10. Kiểm thử đã ghi nhận và lệnh chạy lại

| Mốc | Kết quả theo biên bản | Giới hạn phải giữ nguyên |
|---|---|---|
| 20/11 | Backend 101 unit, 28 integration, 2 system đạt. Frontend 93 unit, 41 Playwright đạt. API qua Next thật 51/51 đạt ở lần chạy lại | PostgreSQL 16.15, source commit `09d2093`. Build frontend/test proxy dùng bản sao bỏ Google Fonts do giới hạn mạng. Playwright dùng API giả |
| 20/11 hiệu năng | 100 SV + 100 phòng, 20 người dùng, 100 request tra cứu đều dưới 2 giây, p95 89 ms | Loopback, không là phép đo server/tunnel hiện tại |
| 02/12 Docker | Build source sạch mô phỏng clone, init đúng dữ liệu, 52/52 login, sai quyền 403, restart giữ dữ liệu | Docker Desktop/WSL 2. Không chạy lại toàn bộ business suite hoặc toàn bộ TC-N3 qua GUI |
| 08/12 nâng Next.js | Lint/typecheck/build đạt, 94 frontend unit và 41 E2E đạt, audit toàn frontend trả 0 | Mốc trước các thay đổi frontend tiếp theo. Không xác nhận Ubuntu/Cloudflare đã được cập nhật |
| 08/12 runtime dev | 98 frontend unit, build và 2 test trình duyệt dev đạt | API giả, chưa chứng minh nguyên nhân hoặc trạng thái cache server thực |
| 08/12 điều hướng | Lint/typecheck/build và 8 ca về trang chủ đạt | Dev server, API giả. Không phải E2E DB thật |

Nguồn chính: `Coordination/reports/2026-11-20-buoi8-test-report.md`, `Coordination/tasks/DOCKER-MAIN-20261202/progress.md`, `Coordination/tasks/NEXT-SECURITY-20261208/progress.md`, `Coordination/tasks/LOGIN-DEV-RUNTIME-20261208/progress.md`, `Coordination/tasks/HOME-NAVIGATION-20261208/progress.md`.

| Mục đích | Lệnh từ gốc repo | Điều kiện |
|---|---|---|
| Backend build và unit | `npm --prefix backend run check` | Node/npm và dependency đúng lockfile. Không cần DB |
| Frontend lint/type/unit/build | `npm --prefix frontend run check` | Build có thể cần mạng để tải font |
| Integration DB | `npm --prefix backend run test:integration` | `.env.test` riêng, DB/schema dùng một lần, fixture phù hợp |
| Luồng hệ thống và hiệu năng | `npm --prefix backend run test:system` | Có đủ ba module và DB test, không chạy song song cùng schema |
| API qua proxy Next thật | `npm --prefix backend run test:frontend` | Frontend đã cài dependency, DB test, cổng 3200 trống, trình duyệt phù hợp |
| Playwright | `npm --prefix frontend run test:e2e` | Production build có trước, cổng 3100 trống. Có thể đặt PLAYWRIGHT_CHANNEL=chrome hoặc msedge nếu máy đã cài |
| Playwright dev | Đặt `PLAYWRIGHT_DEV=true`, chạy lệnh E2E | Không dùng kết quả giả API để xác nhận DB |
| DB khả dụng | `npm --prefix backend run db:check` | Kết nối DB đã chuẩn bị, không kiểm toàn bộ cấu trúc |
| Schema và invariant | `npm --prefix backend run db:verify` | Có tạo schema kiểm chứng, cần đọc công cụ và chọn DB phù hợp trước |
| Chuẩn bị schema test | `npm --prefix backend run db:prepare-test -- codex_review_<ten_moi>` | Có tạo dữ liệu/schema. Đọc `backend/tools/prepare-review-db.mjs`, không dùng DB thật hoặc ghi đè `.env.test` |
| Dependency advisory | `npm --prefix backend audit`, `npm --prefix frontend audit` | Cần mạng. Ghi ngày, phạm vi prod/dev và phiên bản. Không tự chạy audit fix trong một task chỉ kiểm tra |

## 11. Bảng ưu tiên cho Agent kiểm tra bảo mật

Các mục dưới đây là hướng kiểm tra và giả thuyết, chưa phải lỗ hổng đã xác nhận. Mức ưu tiên phản ánh ảnh hưởng tiềm tàng, Agent phải đánh giá mức độ sau khi có bằng chứng.

| Ưu tiên khảo sát | Chủ đề | Tình huống cần kiểm | Điểm vào hoặc mã nguồn |
|---|---|---|---|
| Cao | Truy cập dữ liệu SV khác, IDOR/BOLA | SV A dùng applicationId/residenceId/receiptId của B. Thử cả list/filter/detail và giá trị không tồn tại | `student/controller.ts`, `service.ts`, `repository.ts` |
| Cao | Vượt quyền theo chức năng | SV/BQL/ADMIN gọi chéo namespace, đổi actorKind, gửi role giả, dùng tài khoản bị khóa | `app.ts`, `guard.ts`, router/controller từng role |
| Cao | Phiên và đổi mật khẩu | Fixation, cookie cũ sau login/password change, session_version cũ, idle hết hạn, song song khóa/ghi | Auth controller/service/store, `transaction.ts` |
| Cao | CSRF và proxy | Thiếu/sai token, thiếu/sai Origin, token của phiên khác, logout phiên cũ, headers giả qua tunnel | `security.ts`, auth controller, Next rewrite, TRUST_PROXY |
| Cao | Dữ liệu demo lộ hoặc quyền DB quá lớn | Public deployment còn demo mode, credential cố định, CSV/runtime trong image/static/backup, DB role owner/superuser | `SECURITY.md`, Git history, Compose, setup/demo tools |
| Cao | Cạnh tranh và trạng thái | Hai duyệt chỗ cuối, hai đơn cùng SV, lập/thu phiếu lặp, sửa phòng khi đang duyệt, hủy/trả đồng thời | Role service, `SQL/schema.sql`, system/concurrency tests |
| Cao | Sửa trường ngoài quyền | Thêm studentId, role, isLocked, status, paidBy, amountVnd, trường audit vào body hoặc query | Validation cả backend và schema API |
| Cao | SQL injection | Chuỗi tìm kiếm, UUID/path, query lặp, sort/filter, phân trang cực lớn, wildcard LIKE | Toàn bộ repository và query builder |
| Vừa đến cao | XSS và dữ liệu render | Tên, khoa, địa chỉ, lý do từ chối/hủy, chuỗi lỗi, URL điều hướng | Frontend components, link/router, kiểm nơi dùng HTML trực tiếp nếu có |
| Vừa đến cao | Dò mật khẩu và cạn tài nguyên | Kiểm rate limit ở app/proxy, số request login/CSRF, chi phí Argon2, session ẩn danh và khóa ghi chung | `app.ts`, auth service, pool, hạ tầng thực tế |
| Vừa | Rò thông tin và cache | DTO lộ hash/secret, response riêng bị cache, dữ liệu còn hiển thị khi logout/đổi người dùng, log chứa body | DTO mapper, error handler, Next/client và log hạ tầng |
| Vừa | Header trình duyệt | CSP, chống nhúng trang, nosniff, HSTS khi HTTPS, Referrer-Policy và giới hạn tài nguyên ngoài | Response thực qua public origin, Next/Express/proxy |
| Vừa | Container và chuỗi cung ứng | Quyền runtime backend, USER image, tag nền chưa ghim digest, dependency native, build context | Hai Dockerfile, `.dockerignore`, lockfile |
| Vừa | Script quản trị | Symlink/path, quyền file 0600, origin đầu vào, setup DB, gỡ PostgreSQL, dọn cache và marker build | `tools/`, `backend/tools/`, `frontend/tools/` |
| Vừa | Sai số/ngày/phân trang | VND vượt Number an toàn, biên bigint, Unicode, ngày không tồn tại, múi giờ, OFFSET rất lớn | Validation, datetime, mapper, repository |

Đọc source hiện tại chưa cho thấy middleware rate limit hoặc bộ security headers tập trung trong `app.ts`. Cần kiểm toàn bộ tầng frontend/proxy và response thực trước khi kết luận thiếu biện pháp bảo vệ hoặc có đường khai thác. Với mỗi phát hiện, phân biệt sai đặc tả, rủi ro thiết kế demo và sai cấu hình vận hành.

## 12. Chỉ dẫn bàn giao có thể gửi nguyên văn cho Agent khác

```text
Bạn kiểm tra bảo mật đồ án VLU DormFlow trong repository này.
Đọc SECURITY-AUDIT-HANDOFF.md trước, sau đó đọc AGENTS.md áp dụng,
README, SECURITY.md, contract API, Business Rules và SQL/schema.sql.
Đối chiếu với source hiện tại vì một số trạng thái tài liệu là lịch sử.

Mục tiêu: tìm rủi ro có bằng chứng trong xác thực, phiên, CSRF,
phân quyền theo role và ownership, injection, XSS, rò dữ liệu,
logic lưu trú/thu phí, cạnh tranh, dependency và cấu hình triển khai.

Trước tiên ghi HEAD, diff, phiên bản dependency và phạm vi môi trường.
Lập bản đồ nguồn dữ liệu không tin cậy, kiểm soát và điểm sử dụng.
Kiểm API trực tiếp, không suy luận quyền từ UI.
Không coi ADMIN là BQL. Không thêm tính năng ngoài SRS.
Không dùng kết quả test cũ hoặc mock để khẳng định DB/server hiện tại đạt.

Chỉ kiểm tra hệ thống thuộc phạm vi được chủ dự án cho phép.
Dùng dữ liệu giả và DB/schema test riêng. Không chạy trên dữ liệu thật.
Không tự chạy setup/gỡ/reset DB, migration hoặc kiểm thử gây quá tải.
Không thay đổi logic, audit fix, commit, push, merge hoặc triển khai
trong nhiệm vụ chỉ rà soát. Không sửa lịch sử Git.
Không in giá trị secret, mật khẩu, cookie, token, hash hoặc dữ liệu cá nhân.

Mỗi phát hiện cần có: tiêu đề, mức độ và lý do, điều kiện khai thác,
file/dòng tại HEAD đã kiểm, endpoint/role, bước tái hiện bằng dữ liệu giả,
kết quả mong đợi và thực tế, ảnh hưởng, đề xuất sửa và ca kiểm thử hồi quy.
Gắn nhãn ĐÃ TÁI HIỆN, SUY LUẬN TỪ MÃ hoặc CẦN XÁC MINH.
Không gán CVE hoặc tuyên bố thư viện bị ảnh hưởng nếu chưa kiểm
advisory và phiên bản thực tế. Ghi rõ các phần chưa kiểm tra.
```

## 13. Những tệp nên gửi kèm tài liệu

| Mức cần thiết | Tệp hoặc thư mục | Mục đích |
|---|---|---|
| Bắt buộc | Source `backend/src/`, `frontend/src/`, `frontend/next.config.ts` | Agent cần mã để chứng minh phát hiện, riêng bản mô tả không đủ |
| Bắt buộc | Ba `package.json`, các `package-lock.json`, `.node-version` | Xác định dependency, phiên bản và lệnh chạy |
| Bắt buộc | `SQL/`, `API Endpoint/`, `Business Rules/` | Hiểu dữ liệu, quyền và logic đúng |
| Bắt buộc | `AGENTS.md` áp dụng, `README.md`, `SECURITY.md` | Giới hạn cộng tác và vận hành |
| Nên có | `backend/tests/`, `frontend/tests/`, `frontend/e2e/`, công cụ test | Tái hiện và bổ sung kiểm chứng đúng tầng |
| Nên có | Compose, Dockerfile, `tools/`, `backend/tools/`, `frontend/tools/`, các `.env*.example` | Kiểm demo, cấu hình và script |
| Nên có | `Planning/`, `Coordination/reports/`, `Coordination/tasks/` | Truy vết quyết định và kết quả lịch sử |
| Khi kiểm triển khai | Cấu hình proxy/tunnel đã che bí mật, HTTP headers đã lọc cookie/token, phiên bản DB và quyền runtime role | Phân biệt source với môi trường đang chạy |
| Khi kiểm Git history | Quyền đọc lịch sử repository local hoặc bản sao được cho phép | Kiểm sự kiện file demo từng bị theo dõi mà không phát tán lại bí mật |
| Không gửi nguyên trạng | `.env` thật, `demo-output/`, DB dump, cookie jar, `.qa/`, trace/screenshot chưa lọc dữ liệu | Tránh biến gói bàn giao thành nguồn lộ bí mật |

## 14. Danh mục API để kiểm tra quyền và đầu vào

Danh mục dưới đây đối chiếu đường dẫn và operationId trong OpenAPI với khai báo router hiện có. Có **51 operation nghiệp vụ/auth** gồm Shared 5, ADMIN 5, BQL 28 và SV 13. `/health` được liệt kê riêng, không thuộc 51 operation. Request/response đầy đủ và mã lỗi tra tại contract role và `API Endpoint/Shared/schemas.json`.

### Shared gồm 5 thao tác

| HTTP | Đường dẫn | operationId | Query | Trường body |
|---|---|---|---|---|
| GET | `/api/v1/auth/csrf` | `getCsrfToken` | Không | Không |
| POST | `/api/v1/auth/login` | `login` | Không | accountType (*), identifier (*), password (*) |
| POST | `/api/v1/auth/logout` | `logout` | Không | Object rỗng `{}` |
| POST | `/api/v1/auth/change-password` | `changePassword` | Không | currentPassword (*), newPassword (*) |
| GET | `/api/v1/auth/me` | `getCurrentIdentity` | Không | Không |

### ADMIN gồm 5 thao tác

| HTTP | Đường dẫn | operationId | Query | Trường body |
|---|---|---|---|---|
| GET | `/api/v1/admin/accounts` | `adminListAccounts` | page, pageSize, q, actorKind, role, isLocked | Không |
| POST | `/api/v1/admin/accounts` | `adminCreateAccount` | Không | accountType (*), studentId (*), role (*), password (*) / accountType (*), username (*), displayName (*), role (*), password (*) |
| GET | `/api/v1/admin/accounts/{actorKind}/{accountId}` | `adminGetAccount` | Không | Không |
| PATCH | `/api/v1/admin/accounts/{actorKind}/{accountId}/lock` | `adminSetAccountLock` | Không | isLocked (*) |
| GET | `/api/v1/admin/student-profiles/candidates` | `adminListProfileCandidates` | page, pageSize, q | Không |

### BQL gồm 28 thao tác

| HTTP | Đường dẫn | operationId | Query | Trường body |
|---|---|---|---|---|
| GET | `/api/v1/management/student-profiles` | `managementListProfiles` | page, pageSize, q, gender | Không |
| POST | `/api/v1/management/student-profiles` | `managementCreateProfile` | Không | studentCode (*), fullName (*), gender (*), className (*), faculty (*), phone, email, dateOfBirth, permanentAddress |
| GET | `/api/v1/management/student-profiles/{studentId}` | `managementGetProfile` | Không | Không |
| PATCH | `/api/v1/management/student-profiles/{studentId}` | `managementUpdateProfile` | Không | fullName, gender, className, faculty, phone, email, dateOfBirth, permanentAddress |
| GET | `/api/v1/management/buildings` | `managementListBuildings` | page, pageSize, q | Không |
| POST | `/api/v1/management/buildings` | `managementCreateBuilding` | Không | code (*), name (*) |
| GET | `/api/v1/management/buildings/{buildingId}` | `managementGetBuilding` | Không | Không |
| PATCH | `/api/v1/management/buildings/{buildingId}` | `managementUpdateBuilding` | Không | name (*) |
| GET | `/api/v1/management/rooms` | `managementListRooms` | page, pageSize, q, buildingId, gender, hasAvailability, status | Không |
| POST | `/api/v1/management/rooms` | `managementCreateRoom` | Không | buildingId (*), code (*), capacity (*), gender (*), feeVnd (*), status (*) |
| GET | `/api/v1/management/rooms/{roomId}` | `managementGetRoom` | Không | Không |
| PATCH | `/api/v1/management/rooms/{roomId}` | `managementUpdateRoom` | Không | capacity, gender, feeVnd, status |
| GET | `/api/v1/management/registration-period` | `managementGetPeriod` | Không | Không |
| PATCH | `/api/v1/management/registration-period` | `managementUpdatePeriod` | Không | status (*) |
| GET | `/api/v1/management/applications` | `managementListApplications` | page, pageSize, status, studentId, preferredRoomId | Không |
| GET | `/api/v1/management/applications/{applicationId}` | `managementGetApplication` | Không | Không |
| POST | `/api/v1/management/applications/{applicationId}/approve` | `managementApproveApplication` | Không | roomId (*) |
| POST | `/api/v1/management/applications/{applicationId}/reject` | `managementRejectApplication` | Không | reason (*) |
| GET | `/api/v1/management/residences` | `managementListResidences` | page, pageSize, status, studentId, roomId | Không |
| GET | `/api/v1/management/residences/{residenceId}` | `managementGetResidence` | Không | Không |
| POST | `/api/v1/management/residences/{residenceId}/check-in` | `managementCheckIn` | Không | checkInDate (*) |
| POST | `/api/v1/management/residences/{residenceId}/cancel` | `managementCancelAllocation` | Không | reason (*) |
| POST | `/api/v1/management/residences/{residenceId}/check-out` | `managementCheckOut` | Không | checkOutDate (*) |
| GET | `/api/v1/management/receipts` | `managementListReceipts` | page, pageSize, status, studentId, residenceId | Không |
| POST | `/api/v1/management/receipts` | `managementCreateReceipt` | Không | residenceId (*) |
| GET | `/api/v1/management/receipts/{receiptId}` | `managementGetReceipt` | Không | Không |
| POST | `/api/v1/management/receipts/{receiptId}/pay` | `managementPayReceipt` | Không | paymentDate (*) |
| GET | `/api/v1/management/statistics` | `managementGetStatistics` | Không | Không |

### SV gồm 13 thao tác

| HTTP | Đường dẫn | operationId | Query | Trường body |
|---|---|---|---|---|
| GET | `/api/v1/student/profile` | `studentGetProfile` | Không | Không |
| PATCH | `/api/v1/student/profile` | `studentUpdateContact` | Không | phone, email |
| GET | `/api/v1/student/buildings` | `studentListBuildings` | page, pageSize | Không |
| GET | `/api/v1/student/rooms` | `studentListRooms` | page, pageSize, q, buildingId, gender, hasAvailability | Không |
| GET | `/api/v1/student/rooms/{roomId}` | `studentGetRoom` | Không | Không |
| GET | `/api/v1/student/registration-period` | `studentGetPeriod` | Không | Không |
| POST | `/api/v1/student/applications` | `studentCreateApplication` | Không | preferredRoomId (*) |
| GET | `/api/v1/student/applications` | `studentListApplications` | page, pageSize, status | Không |
| GET | `/api/v1/student/applications/{applicationId}` | `studentGetApplication` | Không | Không |
| GET | `/api/v1/student/residences` | `studentListResidences` | page, pageSize, status | Không |
| GET | `/api/v1/student/residences/{residenceId}` | `studentGetResidence` | Không | Không |
| GET | `/api/v1/student/receipts` | `studentListReceipts` | page, pageSize, status | Không |
| GET | `/api/v1/student/receipts/{receiptId}` | `studentGetReceipt` | Không | Không |

`(*)` là trường bắt buộc trong nhánh schema tương ứng. Dấu `/` ngăn các biến thể body, không có nghĩa gửi gộp các biến thể. Schema là nguồn đầy đủ cho required, enum, giới hạn, nullable và điều kiện liên trường.

### Health công khai

| HTTP | Đường dẫn | Hành vi |
|---|---|---|
| GET | `/health` | Liveness backend, không thay kiểm chứng database hoặc readiness nghiệp vụ |
