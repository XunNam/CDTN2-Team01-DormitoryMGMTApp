# Hướng dẫn triển khai Ubuntu Server LTS

Script dành cho bản clone mới trên Ubuntu Server LTS có systemd, Node.js **26** (mặc định khóa phiên bản 26), npm **từ 11 trở lên**, quyền sudo và mạng đến npm/PGDG. Chạy bằng tài khoản sở hữu bản clone, không chạy toàn bộ script bằng sudo. Hỗ trợ PostgreSQL **18** đã cài sẵn nhưng chưa cấu hình (hoặc tự cài PostgreSQL 18 từ PGDG nếu chưa có). Nếu dùng Node.js `> 26` hoặc PostgreSQL `> 18`, thêm cờ `--allow-newer-versions` (có cảnh báo rủi ro không tương thích).

## Chuẩn bị môi trường sạch

**Ưu tiên máy ảo Ubuntu Server riêng cho đồ án.** Tạo snapshot trước khi cài đặt để có thể khôi phục môi trường khi cần.

Theo quy trình dựng mới của dự án, nếu máy đã có PostgreSQL, cần sao lưu database và cấu hình cần giữ, kiểm tra bản sao lưu, rồi gỡ bản PostgreSQL cũ trước khi chạy setup lần đầu trên môi trường mới. Không gỡ PostgreSQL đang phục vụ ứng dụng khác. Trong trường hợp đó, dùng máy ảo Ubuntu mới dành riêng cho đồ án. Gỡ cài đặt không thay thế việc sao lưu dữ liệu.

Đây là yêu cầu chuẩn bị môi trường sạch cho lần dựng mới. Về kỹ thuật, script vẫn hỗ trợ PostgreSQL đã cài từ phiên bản 18 trở lên như mô tả bên dưới. Sau khi demo đã setup thành công, không gỡ PostgreSQL mỗi lần chạy lại setup hoặc `npm run dev`. Giữ database và thư mục `demo-output` cùng nhau để bảo toàn tài khoản và dữ liệu.

## Quy trình 3 file trên Ubuntu Server LTS

Sau khi clone dự án về Ubuntu Server LTS (đã có Node.js 26 và PostgreSQL 18 cài sẵn hoặc để script tự cài):

1. Nếu chỉ mở trình duyệt cục bộ ở chế độ dev (`npm run dev`):

```bash
bash tools/setup-postgres-ubuntu.sh
npm run dev
```

2. Để triển khai **production** qua Cloudflare Tunnel (chỉ dùng đúng **3 file**):

```bash
bash tools/setup-postgres-ubuntu.sh --origin https://viettel-idc.buitheanh.dev
bash tools/build-production.sh
bash tools/start-production.sh
```

> Nếu máy chủ đang cài Node.js mới hơn 26 hoặc PostgreSQL mới hơn 18, truyền thêm `--allow-newer-versions` vào cả 3 lệnh trên. Script sẽ in cảnh báo tương thích vì đồ án được khóa và kiểm chứng trên Node.js 26 / PostgreSQL 18.

Mở `https://viettel-idc.buitheanh.dev/login` sau khi tunnel hoạt động. Frontend lắng nghe `127.0.0.1:3000`, backend mặc định `127.0.0.1:3001`. Không cần mở cổng 3000/3001 từ Internet. Chạy cloudflared trên cùng máy, trỏ service đến `http://127.0.0.1:3000`. Next.js tự chuyển `/api/v1` sang backend nội bộ, trình duyệt vẫn dùng cùng origin nên không cần bật CORS liên miền.

Nếu muốn tunnel trực tiếp cả hai cổng, dùng cùng hostname với quy tắc API trước quy tắc giao diện. Đoạn sau là phần ingress để ghép vào cấu hình tunnel đã có, không chứa ID hay credential:

```yaml
ingress:
  - hostname: viettel-idc.buitheanh.dev
    path: ^/api/v1(/.*)?$
    service: http://127.0.0.1:3001
  - hostname: viettel-idc.buitheanh.dev
    service: http://127.0.0.1:3000
  - service: http_status:404
```

Cả hai cách đều giữ trình duyệt gọi `https://viettel-idc.buitheanh.dev/api/v1/...`. Không đổi frontend sang gọi một hostname backend riêng vì sẽ phát sinh yêu cầu cấu hình CORS và cookie liên miền. Script chỉ cấu hình ứng dụng, không tự tạo DNS, cài cloudflared hoặc quản lý tunnel.

Khi dùng origin HTTPS, script đặt `COOKIE_SECURE=true`, `TRUST_PROXY=true`, cùng `APP_ORIGIN` ở backend/frontend và hostname được phép cho Next.js dev. Cloudflare phải giữ `Origin` và gửi `X-Forwarded-Proto: https`. Không sửa Origin thành localhost. Hai tệp `.env.tunnel.example` có các giá trị tham khảo nếu tự cấu hình. Khi đổi origin, dừng `npm run dev` rồi khởi động lại. Với `.env` do script quản lý, có thể chạy lại setup với origin mới, dữ liệu vẫn giữ nguyên.

Mặc định không truyền `--origin` vẫn là `http://localhost:3000`. Host lắng nghe và origin công khai là hai khái niệm riêng. Khi cấu hình origin HTTPS, truy cập HTTP localhost có thể xem trang nhưng không đăng nhập đầy đủ vì secure cookie và kiểm tra Origin. Muốn demo đăng nhập local thì dùng lại origin localhost.

Nguồn: [Cloudflare ingress theo hostname và path](https://developers.cloudflare.com/tunnel/features/locally-managed-tunnels/configuration-file/), [Next.js allowedDevOrigins](https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins).

`npm run dev` chạy hai tiến trình trong phiên SSH hiện tại. Nhấn Ctrl+C để dừng. Đây là chế độ phát triển, không phải dịch vụ production tự chạy sau reboot. Nếu cần chạy thường trực, cấu hình build/start và systemd trong một bước triển khai riêng. Các lệnh frontend dev/start khai báo rõ cổng 3000 để không tự chuyển sang cổng khác nếu bị chiếm.

## Chuyển sang chạy bản production

Sau khi đã kiểm tra ứng dụng bằng `npm run dev`, nhấn Ctrl+C để dừng cả hai tiến trình. Từ gốc dự án, chạy:

```bash
bash tools/build-production.sh
bash tools/start-production.sh
```

Lệnh đầu build lần lượt backend và frontend. Lệnh sau chạy cả hai bản production trong cùng terminal, giữ địa chỉ `127.0.0.1:3001` và `127.0.0.1:3000`. Cấu hình Cloudflare Tunnel và database không đổi. Với origin HTTPS, giữ `COOKIE_SECURE=true` và `TRUST_PROXY=true` trong backend/.env. Script start tự đặt NODE_ENV=production cho tiến trình con, không sửa file .env.

Nhấn Ctrl+C để dừng cả hai. Nếu một tiến trình thoát, tiến trình còn lại cũng bị dừng. Build/start không tự cài thư viện, tạo DB, chạy PostgreSQL hoặc cloudflared. Cả hai vẫn phụ thuộc phiên SSH hiện tại, muốn tự chạy sau reboot cần cấu hình systemd riêng. Xem [chi tiết công cụ](tools/README.md).

Khi cập nhật bản vá Next.js đã được kiểm tra và đưa lên GitHub, dừng ứng dụng rồi chạy `git pull --ff-only`, `npm --prefix frontend ci` và hai script build/start ở trên theo thứ tự. Chỉ tiếp tục khi bước trước thành công. Không cần cài coding agent trên Ubuntu, cài lại PostgreSQL hoặc tạo lại dữ liệu. Xem [quy trình cập nhật bản vá](tools/README.md) khi server có thay đổi local chưa xử lý.

## Script setup PostgreSQL thực hiện gì

1. Kiểm tra Ubuntu, Node 26/npm >=11 và `.env`. Từ chối ghi đè cấu hình có sẵn không do script quản lý. Nếu có cấu hình cũ, tự sao lưu rồi chuyển nó sang nơi riêng trước khi chạy. Cũng kiểm tra `.env.local` và `.env.development*` của frontend vì chúng ưu tiên hơn `.env`.
2. Chạy `npm ci` tại root, backend và frontend bằng tài khoản hiện tại. Các thư mục node_modules được dựng lại theo lockfile. Không cài npm bằng sudo.
3. Chọn cluster PostgreSQL cài qua công cụ Ubuntu có major **18** (hoặc `>= 18` nếu truyền `--allow-newer-versions`, kèm cảnh báo). Nếu có nhiều cluster cùng major, chọn tên xếp trước theo thứ tự chữ. Hiển thị cluster/cổng đã chọn. Nếu cluster này đang dừng thì khởi động nó.
4. Nếu chưa có cluster phù hợp, thêm kho APT chính thức PGDG (đối chiếu SHA-256 khóa `ACCC4CF8.asc` trước khi cài) và cài `postgresql-18` (hoặc bản ổn định mới nhất nếu truyền `--allow-newer-versions`). Giữ các cluster cũ hơn nguyên trạng, không nâng cấp hay chuyển dữ liệu của chúng. Có thể dùng cổng khác 5432 nếu cổng đó đã bị cluster cũ chiếm.
5. Tạo role sở hữu `dormflow_owner` (không đăng nhập, không superuser) và role chạy ứng dụng `dormflow_app` (ít quyền, mật khẩu CSPRNG 32 byte ngẫu nhiên), tạo database `dormflow_demo` thuộc sở hữu `dormflow_owner`. **Không thay đổi mật khẩu tài khoản superuser `postgres`.**
6. Áp dụng `SQL/schema.sql` dưới quyền `dormflow_owner`, cấp quyền tối thiểu (`SELECT/INSERT/UPDATE` trên 9 bảng nghiệp vụ, thêm `DELETE` riêng cho `sessions`, `SELECT` trên `room_availability`, `EXECUTE` trên hàm) cho `dormflow_app`. Thêm quy tắc `hostssl` (khi PostgreSQL bật SSL) hoặc `host` SCRAM dành riêng cho `dormflow_demo`/`dormflow_app` từ `127.0.0.1/32` vào `pg_hba.conf`. Sao lưu `pg_hba.conf` thành tệp có đuôi `.dormflow-before` trước lần sửa đầu. Không bật truy cập PostgreSQL từ Internet.
7. Dùng bộ tạo dữ liệu phiên bản 3 từ `SQL/schema.sql`. Tạo 10 bảng cùng view, hàm, trigger và ràng buộc theo snapshot. Dữ liệu gồm ADMIN (`admin`), BQL (`bql`) và 50 sinh viên với tên Việt giả ngẫu nhiên, tên đăng nhập không dấu viết liền — **tất cả 52 tài khoản đều có mật khẩu ngẫu nhiên mạnh riêng**. Giữ 20 phòng, 40 hồ sơ được xếp phòng và 10 sinh viên chưa đăng ký. Kỳ đăng ký mở.
8. Sinh ba tệp đúng tên hiện có của dự án trong `demo-output/` (quyền thư mục `0700`, quyền file `0600`): `demo-output/accounts.csv`, `demo-output/manifest.json`, `demo-output/runtime.json`.
9. Sinh `backend/.env` và `frontend/.env` với quyền `0600`, dùng user `dormflow_app`, bật `sslmode=require` (kèm `uselibpqcompat=true`) khi SSL bật, đặt `DEMO_MODE=false` và `NEXT_PUBLIC_DEMO_MODE=false`, và lấy `SESSION_SECRET` từ `runtime.json`.
10. Chạy `db:check` bằng đúng cấu hình backend vừa tạo. Lệnh này kiểm tra kết nối của `dormflow_app` và các đối tượng DB cần thiết.

Nguồn cài đặt: [PostgreSQL trên Ubuntu](https://www.postgresql.org/download/linux/ubuntu/).

## Chạy lại và khôi phục

- Giữ database và toàn bộ `demo-output` cùng nhau. Chạy lại script giữ manifest, mật khẩu sinh viên, dữ liệu nghiệp vụ và khóa phiên hiện tại. Không đặt lại mật khẩu ứng dụng nếu đã đổi trên giao diện. CSV là danh sách mật khẩu **ban đầu**.
- Mất CSV nhưng còn manifest: chạy lại để xuất lại CSV. Mất runtime nhưng còn manifest: tạo khóa phiên mới, các phiên cũ mất hiệu lực.
- Mất manifest trong khi DB đã có bảng: dừng, không reset DB và không tự tạo danh sách đăng nhập giả không khớp DB. Phải khôi phục manifest từ bản sao lưu. Không thể suy ra mật khẩu gốc từ hash Argon2id. Nếu muốn bỏ dữ liệu cũ để tạo bộ demo mới, cần một thao tác reset được chủ dự án cho phép riêng.
- Manifest cũ phiên bản 1 vẫn được giữ để khớp dữ liệu cũ, không tự đổi tên tài khoản đã có. Bản clone mới với DB rỗng tự nhận tên ngẫu nhiên phiên bản 2.
- Script không tải lại credential hoặc khóa phiên đã từng lộ trong lịch sử Git. Mỗi môi trường mới sinh một bộ riêng. Các tệp được ignore, chỉ đưa `.gitkeep` vào Git.
- Nếu lần chạy lỗi giữa chừng, đọc thông báo rồi chạy lại sau khi xử lý nguyên nhân. Việc cài gói/đổi mật khẩu postgres không rollback toàn bộ. Khởi tạo schema và dữ liệu demo nằm trong transaction chung.

Hai lệnh này cần Node 26/npm >=11 tương thích, server đủ RAM để chạy `next dev`, các cổng 3000/3001 trống và sudo có thể xác thực. Script không tự đổi phiên bản Node đang dùng. Bản PostgreSQL cao hơn 18 được chấp nhận theo yêu cầu mới, nhưng vẫn cần kiểm thử tích hợp trên bản thực tế đó.

## Kiểm tra dịch vụ đang chạy

### Đăng nhập đứng ở bước kiểm tra phiên sau khi nâng cấp

Nếu Console báo `Incompatible React versions` với hai mã canary khác nhau, JavaScript chưa khởi tạo được nên nút còn ở trạng thái kiểm tra phiên. Đây không phải bằng chứng backend đang kiểm tra phiên quá lâu. Next.js đóng gói cặp React/React DOM nội bộ cho App Router, vì vậy không tự đổi React của dự án sang một bản canary để chạy theo thông báo trong trình duyệt.

Sau khi cập nhật source và lockfile trên server, dừng `npm run dev` bằng Ctrl+C rồi chạy tại gốc dự án:

```bash
git pull --ff-only
npm --prefix frontend ci
npm run dev
```

Chỉ tiếp tục khi bước trước thành công. Bước predev tự kiểm tra cặp React/React DOM của ứng dụng và cặp nội bộ Next.js. Khi bộ runtime thay đổi hoặc chưa có dấu xác nhận, tự làm mới `frontend/.next/dev` để tránh dùng các chunk cũ. Cache production, .env và database được giữ nguyên. Nếu thư viện cài không đồng bộ, bước kiểm tra dừng và yêu cầu npm ci. Nếu có Next dev khác đang chạy và giữ lock, dừng tiến trình đó trước.

Sau khi server khởi động lại, tải lại trình duyệt bằng Ctrl+Shift+R hoặc dùng cửa sổ riêng tư. Nếu vẫn thấy hai mã canary khác nhau, kiểm tra Network của các request `/_next/`, tắt cache trong DevTools và kiểm tra cache Cloudflare cho hostname này. Nếu đã có quy tắc cache toàn bộ, đặt bypass cho tài nguyên dev và xóa cache cũ của hostname hoặc các URL `/_next/` bị ảnh hưởng. Không cần xóa dữ liệu PostgreSQL.

Lỗi tải `static.cloudflareinsights.com/beacon.min.js` liên quan beacon phân tích của Cloudflare. Nó không phải cùng lỗi với phiên bản React không tương thích. Có thể kiểm tra luồng đăng nhập dev bằng Playwright khi máy có trình duyệt hỗ trợ:

```bash
PLAYWRIGHT_DEV=true npm --prefix frontend run test:e2e -- e2e/login-startup.spec.ts
```

### Các lệnh trạng thái

Dự án có lệnh `db:check` và endpoint backend `/health`. Chưa có script tổng hợp trạng thái toàn bộ dịch vụ. Khi `npm run dev` đang chạy ở một terminal, mở terminal khác tại gốc dự án:

```bash
pg_lsclusters
npm --prefix backend run db:check
curl --fail --show-error --max-time 10 http://127.0.0.1:3001/health
curl --fail --show-error --head --max-time 10 http://127.0.0.1:3000/login
ss -ltn 'sport = :3000 or sport = :3001'
```

`pg_lsclusters` hiển thị cổng và trạng thái từng cluster, cần thấy cluster dùng cho đồ án ở trạng thái `online`. `db:check` phải trả `status: ok`, kiểm tra kết nối DB, 10 bảng, view và bản ghi kỳ đăng ký. `/health` chỉ xác nhận tiến trình HTTP backend phản hồi, không chứng minh DB hoặc đăng nhập hoạt động. Trang `/login` cần trả HTTP thành công. `ss` cho biết địa chỉ/cổng thực sự lắng nghe. `systemctl status postgresql` chỉ phản ánh dịch vụ điều phối PostgreSQL, không thay trạng thái từng cluster.

Nếu dùng Cloudflare, kiểm tra thêm đường đi công khai:

```bash
curl --fail --show-error --head --max-time 15 https://viettel-idc.buitheanh.dev/login
curl --fail --show-error --max-time 15 https://viettel-idc.buitheanh.dev/api/v1/auth/csrf
```

Nếu đã bật Cloudflare Access, các lệnh công khai có thể bị chuyển đến trang xác thực. Kết quả này cần được phân biệt với lỗi ứng dụng. HTTP thành công chưa thay thế kiểm tra đăng nhập bằng trình duyệt.

## Gỡ PostgreSQL trên máy ảo Ubuntu

Tệp độc lập `tools/uninstall-postgres-ubuntu.sh` không cần Node/npm, có thể chạy bằng root hoặc qua sudo. Mặc định chỉ xem trước, không dừng dịch vụ hay xóa dữ liệu:

```bash
sudo bash tools/uninstall-postgres-ubuntu.sh --dry-run
```

**Chỉ gỡ sau khi đã sao lưu và kiểm tra khả năng khôi phục.** Dừng `npm run dev` bằng Ctrl+C trước khi gỡ. Lệnh dưới gỡ các gói PostgreSQL cài bằng APT, xóa tất cả database của mọi cluster do công cụ Ubuntu quản lý, không riêng database đồ án:

```bash
sudo bash tools/uninstall-postgres-ubuntu.sh --purge-data
```

Script liệt kê gói, cluster và mô phỏng APT trước khi yêu cầu nhập chính xác `DELETE ALL POSTGRESQL`. Có thể dùng thêm `--yes` cho chạy không tương tác sau khi đã xem phạm vi và kiểm tra sao lưu. Hãy kiểm tra cả các gói phụ thuộc khác mà APT dự kiến gỡ.

Script dừng nếu gặp thư mục dữ liệu, liên kết WAL/tablespace hoặc log ngoài phạm vi chuẩn, hay volume riêng được mount trong các thư mục cần xóa. Trường hợp đó cần người vận hành xử lý thủ công. Chỉ các thư mục PostgreSQL chuẩn được dọn sau khi purge. Không dùng script để gỡ bản PostgreSQL cài ngoài APT (container, Snap hoặc source).

Giữ nguyên source dự án, `.env`, `demo-output`, thư viện dùng chung `libpq`, tài khoản hệ điều hành `postgres` và kho APT để thuận tiện cài lại. Vì vậy, đây là gỡ toàn bộ server/client PostgreSQL thuộc phạm vi APT, không phải xóa mọi phần mềm có liên quan PostgreSQL trên hệ thống. Không chạy `apt autoremove` chung để tránh gỡ gói khác ngoài phạm vi. Sau khi cài lại bằng setup trên DB rỗng, manifest được giữ sẽ dùng lại tài khoản/mật khẩu demo ban đầu, không khôi phục các thay đổi dữ liệu đã xóa.

Công cụ Ubuntu [pg_dropcluster](https://manpages.ubuntu.com/manpages/jammy/man1/pg_dropcluster.1.html) xóa cả dữ liệu, WAL và tablespace. Đây là lý do script kiểm tra đường dẫn trước khi thực hiện. Chức năng gỡ thực tế cần được kiểm chứng trên máy ảo Ubuntu dùng để thử nghiệm, chưa được thực thi trong phiên phát triển trên Windows.

## Kiểm chứng

```bash
bash -n tools/setup-postgres-ubuntu.sh
bash -n tools/uninstall-postgres-ubuntu.sh
bash tools/tests/uninstall-postgres-ubuntu.test.sh
node --test backend/tests/shared/ubuntu-setup.test.mjs
```

Kiểm tra trên Ubuntu mới: chạy hai lệnh, đăng nhập cả ba vai trò, đối chiếu 52 tài khoản trong CSV. Chạy lại setup, xác nhận dữ liệu và mật khẩu giữ nguyên. Thử thêm trường hợp PostgreSQL 18+, PostgreSQL cũ chiếm cổng 5432, DB đã có dữ liệu nhưng mất manifest. Không thực hiện thử nghiệm mất manifest/reset trên database cần giữ.
