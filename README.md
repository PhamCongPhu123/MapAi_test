# MapAI

Nhánh **`work-unified`** tích hợp bản đồ Đà Nẵng, trợ lý giọng nói, Sổ tay SOS, Lập lịch trình AI, Quét dịch và Hộ chiếu Check-in. Web và ứng dụng Android/iOS dùng chung React và Capacitor.

## Lấy mã nguồn

Cài Git và **Node.js 22.12 trở lên** kèm npm. Để chạy cùng backend, cài thêm **.NET 9 SDK** và chuẩn bị PostgreSQL.

```bash
git clone --branch work-unified https://github.com/PhamCongPhu123/MapAi_test.git
cd MapAi_test
```

Nếu đã tải kho mã, chạy `git fetch origin`, `git switch work-unified` rồi `git pull --ff-only origin work-unified`.

## Chạy nhanh bản đồ ngoại tuyến trên web

Bản demo dùng gói Đà Nẵng có sẵn và chỉ cần Node.js. Chạy các lệnh dưới đây từ thư mục gốc của dự án.

```bash
cd MapAI_FE-feature-map-api
npm ci
npm run build
npm run preview -- --port 4173 --strictPort
```

1. Mở [bản đồ tại localhost:4173/map](http://localhost:4173/map).
2. Chờ **Đà Nẵng sẵn sàng**. Trên màn hình nhỏ, mở **Dữ liệu** để kiểm tra gói.
3. Bật **Giả lập Offline** trong **Dữ liệu** để thử tìm `mi quang`, tính đường A* hoặc dùng trợ lý cục bộ. Để kiểm tra tải lại ngoại tuyến, ngắt mạng sau khi ứng dụng đã tải xong rồi tải lại trang.

Bản đồ dùng OpenFreeMap Liberty và gói PMTiles có sẵn, gồm 28 địa điểm và mạng đường quanh trung tâm Đà Nẵng. Service Worker dùng được trên localhost hoặc HTTPS. Mở bản build bằng `npm run preview` để kiểm tra tải lại ngoại tuyến. [Hướng dẫn PWA và dữ liệu bản đồ](MapAI_FE-feature-map-api/docs/OFFLINE.md)

## Chạy đầy đủ trên web

### 1. Chuẩn bị PostgreSQL

Ví dụ dưới đây tạo cơ sở dữ liệu **mới** trên máy bằng Docker. Nếu bạn dùng PostgreSQL có sẵn, tạo database phát triển riêng và dùng thông tin kết nối của database đó ở bước 2.

```bash
docker run -d --name mapai-postgres -e POSTGRES_DB=mapai -e POSTGRES_PASSWORD=mapai-local-dev -p 127.0.0.1:5433:5432 postgres:16
docker exec mapai-postgres pg_isready -h 127.0.0.1 -U postgres -d mapai
```

Lặp lại lệnh `pg_isready` đến khi thấy `accepting connections`. Mật khẩu ví dụ chỉ dùng với container cục bộ. Khi quay lại dự án, dùng `docker start mapai-postgres` nếu container đã dừng.

**Nếu dùng Supabase hoặc database đã có dữ liệu**, lấy chuỗi kết nối PostgreSQL từ dự án của bạn, sao lưu dữ liệu và kiểm tra `__EFMigrationsHistory` trước khi chạy EF. Migration đầu `20260325135420_TestCheck` xóa các bảng `Users`, `Locations` và `AccountTokens` nếu chúng tồn tại. Nếu database đã có các bảng đó mà chưa ghi nhận migration này, hãy dùng database phát triển mới để làm theo hướng dẫn.

### 2. Cấu hình backend và tạo bảng

Mở terminal ở thư mục gốc rồi vào `MapAI_BE-main`. Lưu cấu hình local bằng .NET User Secrets. Thay giá trị `Jwt:Secret` bằng chuỗi ngẫu nhiên của bạn dài ít nhất 32 byte. Có thể tạo chuỗi bằng `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.

```bash
cd MapAI_BE-main
dotnet user-secrets set --project src/MapAI.API "ConnectionStrings:DefaultConnection" "Host=127.0.0.1;Port=5433;Database=mapai;Username=postgres;Password=mapai-local-dev"
dotnet user-secrets set --project src/MapAI.API "Jwt:Secret" "<chuỗi-ngẫu-nhiên-riêng>"
dotnet user-secrets set --project src/MapAI.API "FrontendUrl" "http://localhost:5173"
dotnet tool restore
dotnet tool run dotnet-ef database update --project src/MapAI.Infrastructure --startup-project src/MapAI.API
```

EF tạo bảng ứng dụng và áp dụng các migration cho dữ liệu cộng đồng, đồng bộ tài khoản và chỉ mục địa điểm. Sau đó áp dụng thêm hai tệp SQL cho **Lịch trình** và **Hộ chiếu** vào đúng database. Trên container mới ở bước 1, tạo hai vai trò PostgreSQL một lần rồi chạy SQL.

```bash
docker exec mapai-postgres psql -U postgres -d mapai -v ON_ERROR_STOP=1 -c "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;"
docker cp supabase/migrations/. mapai-postgres:/tmp/
docker exec mapai-postgres psql -U postgres -d mapai -v ON_ERROR_STOP=1 -f /tmp/202612010001_trip_plans.sql -f /tmp/202612010002_user_passports.sql
```

Với PostgreSQL cài trực tiếp, dùng `psql` trên máy để tạo hai vai trò nếu chưa có và chạy cùng hai tệp. Với Supabase, dùng SQL Editor để chạy hai tệp theo thứ tự sau. Supabase đã có sẵn các vai trò `anon` và `authenticated`.

1. [Tạo bảng `trip_plans`](MapAI_BE-main/supabase/migrations/202612010001_trip_plans.sql)
2. [Tạo bảng `user_passports`](MapAI_BE-main/supabase/migrations/202612010002_user_passports.sql)

Khởi động API và giữ terminal này mở.

```bash
dotnet run --project src/MapAI.API --launch-profile http
```

Kiểm tra backend qua [Swagger tại localhost:5281](http://localhost:5281/swagger) và [API danh sách địa điểm](http://localhost:5281/api/v1/location). JSON `[]` là kết quả bình thường với database mới chưa có địa điểm.

### 3. Mở frontend

Trong terminal thứ hai, tạo tệp **`MapAI_FE-feature-map-api/.env.local`** với dòng sau.

```dotenv
VITE_API_BASE_URL=http://localhost:5281/api/v1
```

Chạy các lệnh dưới đây từ thư mục gốc.

```bash
cd MapAI_FE-feature-map-api
npm ci
npm run dev -- --port 5173 --strictPort
```

Bộ chuyển **VI/EN** nằm trên thanh điều hướng. Nếu đổi cổng web hoặc API, cập nhật `FrontendUrl` hoặc `VITE_API_BASE_URL` tương ứng và khởi động lại tiến trình. [Mở MapAI tại localhost:5173](http://localhost:5173)

Tìm địa điểm quanh GPS kết hợp đóng góp đã duyệt của MapAI với kết quả OpenStreetMap từ Overpass. Khi cả hai máy chủ Overpass gặp lỗi, backend dùng bản lưu OpenStreetMap trong vùng gói Đà Nẵng, từ 15,97° đến 16,16° vĩ Bắc và 108,14° đến 108,33° kinh Đông. Để tạo lại bản lưu từ các tệp OpenFreeMap và chỉ mục OSM trong repo, chạy `node scripts/build-nearby-osm-snapshot.mjs` từ `MapAI_FE-feature-map-api` sau khi cài dependencies. [Dữ liệu © OpenStreetMap contributors, ODbL 1.0](https://www.openstreetmap.org/copyright)

### 4. Cấu hình các dịch vụ dùng theo tính năng

| Tính năng | Cấu hình |
| --- | --- |
| Tạo lịch trình, dịch ảnh và hội thoại Gemini | Đặt `GeminiConfig:ApiKey` ở backend. Dùng `GeminiConfig:VisionModel` nếu muốn chọn model riêng cho dịch ảnh. [Thiết lập Gemini](MapAI_BE-main/AI_CHAT_SETUP.md) |
| Đặt lại mật khẩu và gửi lại xác thực cho tài khoản cũ | Thiết lập `MailSetting:Host`, `Port`, `Mail` và `Password` cho SMTP STARTTLS. Tài khoản mới đăng nhập bằng email và mật khẩu ngay sau khi đăng ký. [Thiết lập email](MapAI_BE-main/MAIL_SENDER_SETUP.md) |
| Đăng nhập Google trên web | Đặt `Google:ClientId` ở backend và thêm địa chỉ frontend vào Authorized JavaScript origins trong Google Cloud. [Hướng dẫn xác thực](MapAI_BE-main/AUTH_INTEGRATION.md#5-google-login-flow) |
| Tải ảnh hồ sơ và ảnh đóng góp | Cấu hình `Supabase:Url` và `Supabase:ServiceRoleKey` ở backend. [Hướng dẫn đóng góp](COMMUNITY.md) |

Giữ khóa Gemini, JWT, mật khẩu SMTP, chuỗi kết nối PostgreSQL và khóa Supabase ở phía backend. Vite đưa các biến `VITE_*` vào bản web và ứng dụng đã đóng gói.

## Chạy trên điện thoại

**Android offline.** Cài Android Studio, Android SDK Platform 36 và JDK 21. Chạy các lệnh dưới đây từ `MapAI_FE-feature-map-api`.

```bash
npm ci
npm run mobile:sync:offline
cd android
./gradlew assembleDebug
```

Trên Windows, dùng `.\gradlew.bat assembleDebug`. Từ thư mục `android`, APK nằm tại `app/build/outputs/apk/debug/app-debug.apk`. Ứng dụng mở thẳng bản đồ với gói Đà Nẵng đã đóng sẵn.

**Android có backend.** Chạy API trên máy tính bằng `dotnet run --project src/MapAI.API --launch-profile http --urls http://0.0.0.0:5281` từ `MapAI_BE-main` trong mạng phát triển tin cậy. Sao chép `.env.mobile-development.example` thành `.env.mobile-development.local` trong frontend rồi đặt `VITE_API_BASE_URL` theo thiết bị.

- Android Emulator dùng `http://10.0.2.2:5281/api/v1`.
- Điện thoại cùng Wi-Fi dùng `http://<IP-LAN-máy-tính>:5281/api/v1`.

Từ frontend, chạy `npm run mobile:sync:dev` rồi `npm run android:open`. Chọn thiết bị trong Android Studio và bấm **Run**. Bản production và iOS dùng URL API HTTPS trong `.env.mobile.local`. iOS cần macOS và Xcode. [Hướng dẫn Capacitor và build APK](MapAI_FE-feature-map-api/MOBILE.md)

## Thử Hộ chiếu và các tiện ích

| Đường dẫn | Cách thử |
| --- | --- |
| `/map` | Mở bản đồ và dùng **Dữ liệu** để kiểm tra gói Đà Nẵng. Các URL cũ `/offline` và `/map/online` chuyển về đây. |
| `/travel-passport` | Đăng nhập online, mở **Hộ chiếu** để tải danh mục, rồi dùng GPS tại điểm cách bạn tối đa **150 m** để đóng dấu. Dấu và huy hiệu được lưu trên thiết bị rồi đồng bộ lại khi có mạng. |
| `/trip-planner` | Đăng nhập, nhập nhu cầu và tạo lịch trình với Gemini. Chờ lưu lịch trình và mạng đường để xem lại và chỉ đường offline. |
| `/visual-translator` | Chụp hoặc chọn ảnh khi có Internet để dịch. Lịch sử bản dịch mở được khi mất mạng. |
| `/offline-toolkit` | Mở SOS, lưu địa chỉ lưu trú và quy đổi tiền tệ theo tỷ giá đã lưu. |

Khi Overpass hết thời gian chờ, API Lịch trình dùng mạng đường đi bộ và danh mục Đà Nẵng có sẵn trong backend. Dữ liệu bản đồ © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Sau khi cập nhật gói ngoại tuyến trên frontend, chạy `node MapAI_BE-main/scripts/build-trip-map-fallback.mjs` từ thư mục gốc để đóng gói lại dữ liệu dự phòng.

Hộ chiếu lấy danh mục từ các địa điểm đã công bố trong database MapAI. Với database mới, nhập dữ liệu địa điểm của nhóm hoặc thêm và duyệt một địa điểm Đà Nẵng thuộc nhóm **Ẩm thực**, **Biển đảo** hoặc **Văn hóa**. [API danh mục Check-in](http://localhost:5281/api/v1/travel-passport/destinations) · [Hướng dẫn từng tiện ích](MapAI_FE-feature-map-api/README.md)

<details>
<summary>Thêm một điểm mẫu vào database phát triển</summary>

Chạy câu SQL sau trong `psql` hoặc Supabase SQL Editor sau khi tạo các bảng. Điểm Cầu Rồng thuộc nhóm **Văn hóa**. Nếu trước đó bạn đã mở Hộ chiếu, khởi động lại API để làm mới danh mục đã cache.

```sql
INSERT INTO public."Locations" (
  "Id", "Title", "Address", "Latitude", "Longitude", "Category", "NormalizedName", "CreatedAt", "IsDeleted"
) VALUES (
  'mapai-demo-cau-rong', 'Cầu Rồng', 'Đà Nẵng', 16.0611, 108.2266, 'culture', 'cau rong', now(), false
)
ON CONFLICT ("Id") DO NOTHING;
```

</details>

## Tài liệu và kiểm thử

- Đồng bộ yêu thích, hàng đợi đóng góp, dữ liệu đã tải và migration tài khoản. [Đồng bộ dữ liệu theo tài khoản](MapAI_FE-feature-map-api/docs/SYNC.md)
- Cách dùng micro, đổi ngôn ngữ nhận dạng và phát giọng nói. [Trợ lý giọng nói](MapAI_FE-feature-map-api/docs/VOICE_ASSISTANT.md)
- Cấu trúc dự án và luồng dữ liệu. [Kiến trúc 3 lớp](ARCHITECTURE.md)
- Chạy `npm test` trong `MapAI_FE-feature-map-api` và `dotnet test tests/MapAI.Tests/MapAI.Tests.csproj` trong `MapAI_BE-main`.
