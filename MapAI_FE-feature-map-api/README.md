# MapAI - Trải Nghiệm Bản Đồ Thông Minh Thế Hệ Mới

Chào mừng bạn đến với **MapAI** — trải nghiệm bản đồ thông minh kết hợp giữa thế giới 3D sống động và khả năng hỗ trợ bằng AI. Với MapAI, việc khám phá thành phố, đặc biệt là Đà Nẵng, trở nên dễ dàng, chính xác và đầy cảm hứng hơn.
aaaa
---

## 🚀 Tính Năng Chính

### 1. Bản Đồ Tương Tác 3D (MapLibre GL)
*   **Hiển thị Vector & Terrain:** Tích hợp dữ liệu địa hình 3D sinh động từ MapTiler.
*   **Tương tác POV:** Chế độ Focus Mode cho phép dẫn đường góc nhìn thứ nhất với camera tự động xoay.
*   **Place Details:** Hiển thị thông tin chi tiết địa điểm (ảnh, rating, mô tả) qua giao diện Glassmorphism hiện đại.

### 2. Trợ Lý AI MapAI Assistant (Gemini)
*   **Hội thoại thông minh:** Trò chuyện trực tiếp để tìm kiếm thông tin du lịch, món ăn, và lịch trình.
*   **AI Action Parser:** Tự động điều khiển bản đồ (`flyTo`, `drawRoute`) dựa trên yêu cầu của người dùng trong ô chat.

### 3. Hệ Thống Quản Trị Toàn Diện (Admin Center)
*   **Dashboard Thống kê:** Theo dõi sức khỏe hệ thống, biểu đồ tăng trưởng người dùng và cơ cấu địa điểm.
*   **Quản lý Người dùng:** Phân quyền (Admin/User), khóa/mở khóa tài khoản và xóa người dùng.
*   **Quản lý Địa điểm (POI):** Thêm, sửa, xóa các điểm trên bản đồ với tọa độ chính xác và tải ảnh trực tiếp.

### 4. Xác Thực & Bảo Mật
*   **Google OAuth & Email/Password:** Đăng nhập linh hoạt và an toàn.
*   **Xác thực Email:** Quy trình đăng ký đi kèm xác nhận email để đảm bảo bảo mật.
*   **Phân quyền (RBAC):** Bảo vệ các route Admin và User một cách chặt chẽ.

---

## 🛠 Công Nghệ Sử Dụng

- **Frontend:** React 19, Vite 8, Tailwind CSS v4.
- **Bản Đồ:** MapLibre GL, OSRM (Routing), Nominatim (Search).
- **Trí Tuệ Nhân Tạo:** Gemini AI Assistant.
- **Backend/Storage:** Tích hợp Supabase cho Authentication, Database và Storage.
- **Hiệu Ứng:** Framer Motion (Animation), Lucide React (Icons).

---

## 📂 Cấu Trúc Thư Mục

- `src/components/`: Các UI component dùng chung và logic bản đồ.
- `src/pages/`: Các trang chính (Home, Map, Admin Dashboard, Profile...).
- `src/services/`: Logic gọi API và xử lý dữ liệu (auth, admin, location, ai).
- `src/context/`: Quản lý trạng thái toàn cục (Toast, Auth).
- `src/hooks/`: Custom hooks để tái sử dụng logic.

---

## 💻 Hướng Dẫn Chạy Dự Án

1. **Cài đặt dependencies**:
   ```bash
   npm install
   ```

2. **Cấu hình môi trường**:
   Tạo file `.env` dựa trên các biến cần thiết (VITE_API_BASE_URL, VITE_MAPTILER_KEY...).

3. **Chạy Development**:
   ```bash
   npm run dev
   ```

4. **Build Production**:
   ```bash
   npm run build
   ```

### Ngôn ngữ giao diện

Chọn **VI** hoặc **EN** trên thanh điều hướng. Lựa chọn được lưu trên thiết bị và áp dụng cả khi mở các tiện ích ngoại tuyến. Lịch trình và phản hồi AI mới dùng ngôn ngữ đang chọn. Quét dịch vẫn hiển thị nội dung Việt–Anh trên từng thẻ.

### Sổ tay khẩn cấp và tiện ích du khách

Mở nút **SOS** trên thanh điều hướng hoặc truy cập `/offline-toolkit`. Địa chỉ lưu trú, số tiền hay dùng và tỷ giá được lưu bằng Dexie trong IndexedDB. Tỷ giá tham khảo lấy từ [Currency API](https://github.com/fawazahmed0/exchange-api), có dữ liệu đi kèm bản build và được kiểm tra lại sau mỗi 6 giờ khi sổ tay mở và có Internet. Số hỗ trợ du khách lấy từ [Cổng thông tin du lịch Đà Nẵng](https://danangfantasticity.com/lien-he/).

- **Web/PWA** — chạy `npm run build` rồi `npm run preview`. Mở ứng dụng khi còn kết nối để service worker lưu tài nguyên, sau đó ngắt mạng và tải lại `/offline-toolkit`. Service worker hoạt động trên HTTPS và localhost.
- **Capacitor** — cấu hình lấy tệp từ `dist`. Sau khi build, dùng `npx cap add android` hoặc `npx cap add ios` cho lần thiết lập đầu tiên, sau đó dùng `npx cap sync` để cập nhật gói ứng dụng. Android cần Android Studio và SDK tương ứng. iOS cần macOS và Xcode.
- **Gọi điện** — liên kết `tel:` mở ứng dụng điện thoại mặc định. Cuộc gọi dùng dịch vụ thoại của thiết bị.

### Lập lịch trình du lịch thông minh

Mở **Lịch trình** hoặc truy cập `/trip-planner`. Sau khi đăng nhập và có Internet, chọn số ngày, số người, ngân sách cả nhóm và sở thích. API MapAI gửi danh sách địa điểm từ MapAI và OpenStreetMap cho Gemini. Mức chi phí hiển thị là ước tính.

- **Máy chủ** — dùng `ConnectionStrings:DefaultConnection` và `GeminiConfig:ApiKey` của API MapAI. Áp dụng [migration tạo bảng lịch trình](../MapAI_BE-main/supabase/migrations/202612010001_trip_plans.sql) vào cơ sở dữ liệu Supabase đang chứa bảng `Users`. API đồng bộ qua phiên đăng nhập MapAI. Đặt `VITE_API_BASE_URL` thành địa chỉ API mà trình duyệt hoặc điện thoại truy cập được. Có thể cấu hình máy chủ Overpass bằng `TripPlanner:OverpassUrl`.
- **Ngoại tuyến** — chờ trạng thái **Đã lưu lịch trình và mạng đường** trước khi ngắt mạng. Bản PWA cần mở khi có mạng để service worker lưu tài nguyên. Lịch trình và mạng đường đi bộ trong vùng trung tâm Đà Nẵng nằm trong IndexedDB. Chặng đầu từ vị trí hiện tại cần quyền định vị và vị trí nằm gần mạng đường đã tải.
- **Định vị trên Capacitor** — khai báo `ACCESS_COARSE_LOCATION` và `ACCESS_FINE_LOCATION` trong `AndroidManifest.xml` cho bản Android, hoặc `NSLocationWhenInUseUsageDescription` trong `Info.plist` cho bản iOS nếu dùng vị trí hiện tại.
- **Đồng bộ** — ứng dụng tự gửi và nhận thay đổi khi mở lại hoặc có kết nối. Thiết bị mới tải lịch trình và mạng đường khi có Internet. Nếu hai thiết bị cùng sửa một lịch trình, bản chỉnh sửa ngoại tuyến có thể xuất hiện dưới dạng một lịch trình riêng.

### Quét dịch thực đơn và biển báo

Mở biểu tượng **Quét dịch** trên thanh điều hướng hoặc truy cập `/visual-translator`. Chọn **Thực đơn** hoặc **Biển báo**, chụp hay chọn ảnh, rồi bấm **Dịch ảnh**. Thẻ kết quả có nội dung Việt–Anh, ghi chú món ăn hoặc biển báo và nút phát âm. Giá có đơn vị VND rõ ràng hoặc ký hiệu `k` được quy đổi tham khảo theo tỷ giá USD đã lưu từ sổ tay du khách.

- **Máy chủ** — endpoint `POST /api/v1/visual-translator/scan` nhận ảnh JPEG base64 tối đa 3 MB. Đặt `GeminiConfig:ApiKey` ở backend và dùng `VITE_API_BASE_URL` trỏ tới API. Có thể chọn mô hình hỗ trợ ảnh riêng bằng `GeminiConfig:VisionModel`. Mặc định dịch ảnh dùng mô hình Gemini được cấu hình cho MapAI.
- **Web/PWA** — webcam cần HTTPS hoặc localhost và quyền camera. Có thể chọn ảnh từ tệp trên thiết bị. PWA cần mở khi có mạng để lưu tài nguyên ứng dụng. IndexedDB giữ bản dịch và ảnh thu nhỏ của 20 lượt gần nhất. Mở **Lịch sử đã quét** để xem lại khi ngoại tuyến. Phát âm ngoại tuyến cần giọng đọc tương ứng đã cài trên thiết bị.
- **Capacitor** — build rồi chạy `npx cap sync` để cập nhật Camera và Text-to-Speech trong dự án Android/iOS. Trên iOS, khai báo mục đích `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription` và `NSPhotoLibraryAddUsageDescription` trong `Info.plist` theo yêu cầu của plugin Camera. Khi dùng camera hệ thống, điều khiển đèn nằm trong giao diện camera của thiết bị.

### Hộ chiếu check-in Đà Nẵng

Mở **Hộ chiếu** trên thanh điều hướng hoặc vào `/travel-passport`. Đăng nhập và mở hộ chiếu khi có Internet để tải các điểm check-in từ danh mục MapAI. Chọn **Dùng vị trí của tôi**, sau đó bấm **Đóng dấu Check-in** ở điểm đủ điều kiện. Ứng dụng kiểm tra lại GPS ngay khi đóng dấu. Phạm vi là 150 m và độ chính xác báo về từ thiết bị phải trong 75 m.

- **Ngoại tuyến** — IndexedDB lưu danh mục, con dấu và huy hiệu theo tài khoản trên thiết bị. Huy hiệu mở khi đạt 5 dấu Ẩm thực, 3 dấu Biển đảo hoặc 3 dấu Văn hóa. Bản PWA cần được mở một lần khi có mạng để tải tài nguyên ứng dụng. Định vị Web cần HTTPS hoặc localhost và quyền vị trí.
- **Supabase** — áp dụng [migration tạo bảng hộ chiếu](../MapAI_BE-main/supabase/migrations/202612010002_user_passports.sql) vào cơ sở dữ liệu của MapAI. API xác thực phiên đăng nhập, hợp nhất một con dấu cho mỗi địa điểm và cập nhật huy hiệu. Ứng dụng tự gửi và nhận lại dữ liệu khi có mạng. Gói đồng bộ chứa ID địa điểm và thời gian check-in, còn tọa độ GPS chỉ được xử lý trên thiết bị.
- **Capacitor** — chạy `npx cap sync` sau khi build. Trên Android, khai báo `ACCESS_COARSE_LOCATION` và `ACCESS_FINE_LOCATION` trong `AndroidManifest.xml`. Trên iOS, điền `NSLocationWhenInUseUsageDescription` và `NSLocationAlwaysAndWhenInUseUsageDescription` trong `Info.plist` theo yêu cầu của plugin Geolocation. Tính năng định vị hoạt động khi người dùng tương tác trong ứng dụng.

---
*© 2026 MapAI Team - Khám phá Đà Nẵng theo cách của bạn.*
