# WEBSITE ĐẤU GIÁ CHỢ ĐỒ CŨ PTIT (SECOND-HAND AUCTION)
Bài tập lớn cuối kỳ - Học viện Công nghệ Bưu chính Viễn thông (PTIT)

## 1. Giới thiệu dự án
Ứng dụng web fullstack hỗ trợ người dùng đăng bán các mặt hàng đồ cũ (máy ảnh film, đàn guitar, đồng hồ cơ, xe đạp cổ...) và tham gia trả giá trực tuyến. Hệ thống hoàn thiện đầy đủ 5 mục bắt buộc và mục 6 nâng cao theo yêu cầu kỹ thuật của học phần.

## 2. Công nghệ sử dụng
- **Frontend**: React (Vite), React Router DOM, Tailwind CSS (giao diện responsive trên Desktop & Mobile) với 6 màn hình chức năng.
- **Quản lý State**:
  - `React Context API` (`AuthContext.jsx`): Quản lý trạng thái đăng nhập và thông tin người dùng.
  - `Zustand` (`store/filterStore.js`): Quản lý bộ lọc và phân trang trang chủ.
- **Backend**: Node.js, Express.js, thiết kế REST API đúng HTTP method, mã trạng thái chuẩn và có middleware xử lý lỗi tập trung (`authErrorMiddleware.js`).
- **Cơ sở dữ liệu**: MongoDB & Mongoose gồm 4 collections có quan hệ tham chiếu (`ref`): `User`, `Category`, `Product`, `Bid`.
- **Nâng cao**: Xác thực bằng `JWT`, mã hóa mật khẩu với `bcryptjs`, phân quyền người dùng (`user` / `admin`).

## 3. Phân công công việc theo chức năng (Khớp lịch sử Commit Git)
Mỗi thành viên phụ trách trọn vẹn một chức năng từ **Giao diện → API → Cơ sở dữ liệu** và đều có đủ các thao tác **Thêm, Sửa, Xóa (CRUD)**:

| Thành viên | Chức năng phụ trách | File Giao diện (Frontend) | File API & Middleware (Backend) | Model CSDL |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Trần Anh Tú** <br>(TV1) | **Hệ thống & Xác thực (Auth & Security)** |• Thiết kế User Schema, viết API Đăng ký (`/api/auth/register`), Đăng nhập (`/api/auth/login`) tích hợp `bcrypt` và `JWT`.<br>• Viết Middleware xử lý lỗi tập trung (`errorHandler`) và Middleware xác thực token (`verifyToken`).<br>• Xây dựng giao diện Form Đăng nhập/Đăng ký (Responsive), `AuthContext`, và `ProtectedRoute`. |
| **2** | **Vũ Duy Anh** <br>(TV2) | **Quản lý Sản phẩm Đấu giá (Products)** | • Khởi tạo repository Git và khung cấu trúc dự án.<br>  • Thiết kế Product Schema liên kết với Users.<br>• Viết các API CRUD sản phẩm (`POST`, `PUT`, `DELETE /api/products`) yêu cầu qua `verifyToken`.<br>• Viết logic validate dữ liệu đầu vào (giá khởi điểm > 0, thời gian kết thúc > thời gian hiện tại).<br>• Xây dựng giao diện Trang đăng bán sản phẩm và Trang quản lý cá nhân (Sửa/Xóa sản phẩm đã đăng). |
| **3** | **Ngô Quốc Việt** <br>(TV3) | **Luồng Đấu giá thời gian thực (Bidding)** | • Thiết kế Bid Schema (lưu trữ lịch sử đặt giá, số tiền, người đặt).<br>• Viết API Đặt giá (`POST /api/bids`) kiểm tra thời gian đấu giá và bước giá hợp lệ.<br>• Xây dựng logic tự động cập nhật trường `currentPrice` của sản phẩm khi có lượt đặt giá cao hơn.<br>• Xây dựng giao diện Trang chi tiết sản phẩm tích hợp đồng hồ đếm ngược (Countdown Timer) và lịch sử bid. |
| **4** | **Đỗ Viết Anh Khôi** <br>(TV4) | **Bộ lọc, Lịch sử & Thống kê (Dashboard)** | • Nâng cấp API lấy danh sách sản phẩm (`GET /api/products`) hỗ trợ tìm kiếm theo tên, lọc khoảng giá và phân trang.<br>• Viết API trả về lịch sử hoạt động cá nhân (`GET /api/users/dashboard`) gồm các sản phẩm đã tham gia đấu giá và đã thắng.<br>• Thiết kế Trang chủ với thanh tìm kiếm và bộ lọc.<br>• Thiết lập quản lý state bộ lọc bằng Zustand và xây dựng Trang lịch sử cá nhân. |

---
## 4. Danh sách REST API chính
### Chức năng 1: Người dùng & Xác thực (`/api/users` - Trần Anh Tú)
- `POST /api/auth/register` : Đăng ký và gửi mã xác thực email
- `POST /api/auth/verify-email` : Xác thực email bằng mã 6 chữ số
- `POST /api/auth/resend-verification` : Gửi lại mã xác thực email
- `POST /api/auth/login` : Đăng nhập bằng tên đăng nhập hoặc email
- `POST /api/auth/forgot-password` và `POST /api/auth/reset-password` : Gửi mã và đặt lại mật khẩu
- `GET /api/auth/me` : Xem thông tin người dùng hiện tại
- `PUT /api/auth/profile` và `DELETE /api/auth/profile` : Cập nhật hoặc xóa tài khoản
### Chức năng 2: Tin đăng Đấu giá & Danh mục (`/api/products`, `/api/categories` - Vũ Duy Anh)
- `GET /api/products` : Lấy danh sách sản phẩm (tìm kiếm, lọc theo danh mục/khoảng giá, sắp xếp, phân trang)
- `GET /api/products/deals` : Gợi ý các sản phẩm "Giá tốt" (chênh lệch cao so với giá thị trường)
- `GET /api/products/:id` : Xem chi tiết 1 sản phẩm đấu giá
- `POST /api/products` : Đăng tin đấu giá đồ cũ mới (Thêm)
- `PUT /api/products/:id` : Chỉnh sửa thông tin bài đăng (Sửa)
- `DELETE /api/products/:id` : Xóa bài đăng đấu giá (Xóa)
- `GET /api/categories` : Danh sách danh mục kèm số lượng sản phẩm đang đấu giá
### Chức năng 3: Đặt giá (`/api/bids` - Ngô Quốc Việt)
- `GET /api/bids/auction/:auctionId` : Xem lịch sử trả giá của sản phẩm
- `POST /api/bids` : Đặt mức giá mới cao hơn giá hiện tại + bước giá (Thêm)
- `PUT /api/bids/:id` : Sửa ghi chú lượt đặt giá của bản thân (Sửa)
- `DELETE /api/bids/:id` : Rút lại lượt đặt giá và cập nhật lại giá dẫn đầu (Xóa)
### Chức năng 4: Quản trị & Danh mục (`/api/admin` - Đỗ Viết Anh Khôi)
- `GET /api/admin/categories` : Lấy danh sách danh mục đồ cũ
- `POST /api/admin/categories` : Tạo danh mục mới (Thêm - Admin)
- `PUT /api/admin/categories/:id` : Cập nhật danh mục (Sửa - Admin)
- `DELETE /api/admin/categories/:id` : Xóa danh mục (Xóa - Admin)
- `PUT /api/admin/auctions/:id/status` : Duyệt hoặc từ chối bài đăng đấu giá (Admin)
- `GET /api/admin/stats` : Thống kê tổng quan hệ thống (Admin)

## 5. Hướng dẫn cài đặt và chạy chương trình
### Yêu cầu môi trường
- Node.js (v18 trở lên)
- MongoDB (chạy local tại `mongodb://127.0.0.1:27017` hoặc MongoDB Atlas)

### Bước 1: Cài đặt và khởi chạy Backend
1. Mở Terminal, di chuyển vào thư mục `server` và cài đặt thư viện:
```bash
cd server
npm install
```
2. Tạo file `.env` trong thư mục `server` (không commit file `.env` lên Git) với nội dung:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/chodocu_ptit
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
GMAIL_USER=your-account@gmail.com
GMAIL_APP_PASSWORD=your-google-app-password
```
Có thể sao chép `server/.env.example` thành `server/.env`. Để gửi email, bật xác minh 2 bước cho Google Account rồi tạo **App Password**; không dùng mật khẩu Gmail thông thường và không commit App Password. Khi chạy trên Vercel, thêm `GMAIL_USER` và `GMAIL_APP_PASSWORD` vào Environment Variables của project backend.
3. Chạy server Backend:
```bash
npm run dev
```

### Bước 2: Cài đặt và khởi chạy Frontend
1. Mở một cửa sổ Terminal mới, di chuyển vào thư mục `client` và cài đặt thư viện:
```bash
cd client
npm install
```
2. Khởi chạy giao diện người dùng:
```bash
npm run dev
```
3. Mở trình duyệt tại địa chỉ `http://localhost:5173`.

## 6. Tài khoản và dữ liệu dùng thử
- Tạo tài khoản người dùng bằng màn hình đăng ký.
- Tài khoản admin do quản trị viên hệ thống cấp bằng API hoặc nâng quyền trong trang Admin.

## 7. Deploy lên Vercel
Deploy frontend và backend thành hai project riêng từ cùng GitHub repository:

### Frontend
1. Tạo project mới trong Vercel và chọn repository này.
2. Đặt **Root Directory** là `client`; Vercel tự nhận Vite.
3. Thêm biến môi trường `VITE_API_URL` bằng URL deployment backend, ví dụ `https://auction-api.vercel.app` (không thêm `/api`).
4. Deploy. `client/vercel.json` đã cấu hình fallback cho React Router.

### Backend
1. Tạo project Vercel thứ hai từ cùng repository; đặt **Root Directory** là `server`.
2. Vercel nhận diện Express từ `src/index.js`; API sẽ được phục vụ từ deployment backend.
3. Thêm biến môi trường `MONGO_URI` (MongoDB Atlas URI), `JWT_SECRET` (secret ngẫu nhiên đủ mạnh), `CRON_SECRET` (chuỗi ngẫu nhiên riêng cho cron), `BLOB_READ_WRITE_TOKEN`, `GMAIL_USER` và `GMAIL_APP_PASSWORD`.
4. Trong MongoDB Atlas, cho phép network access từ Vercel và cấp database user quyền đọc/ghi.
5. Tạo Vercel Blob store trong project backend để cấp `BLOB_READ_WRITE_TOKEN`. Ảnh tải lên được lưu bền vững ở Blob; kích thước tối đa hiện tại là 4MB.
6. Deploy backend, sau đó cập nhật `VITE_API_URL` của project frontend bằng URL backend thật và redeploy frontend.

Không commit `.env` hay đưa secret vào biến `VITE_*`; các biến `VITE_*` được nhúng vào mã frontend công khai.
Vercel Hobby chỉ cho cron chạy mỗi ngày một lần; các phiên quá hạn cũng được đồng bộ khi có yêu cầu tải danh sách sản phẩm. Muốn cron chạy thường xuyên hơn thì cần gói hỗ trợ lịch chạy theo phút.
