# MoneyForLife V2

Ứng dụng quản lý tài chính cá nhân, ưu tiên mobile, hỗ trợ nhiều loại tiền và lưu dữ liệu cục bộ bằng IndexedDB.

## Chạy local

Yêu cầu Node.js 18+.

```bash
npm start
```

Mở `http://localhost:4173`. Không mở `index.html` bằng `file://` vì IndexedDB module và Service Worker cần HTTP/HTTPS.

## Định hướng V2

- Phạm vi: cá nhân (single-user, không đăng nhập).
- Lưu trữ: IndexedDB trên từng trình duyệt/thiết bị.
- Tiền tệ: nhiều loại tiền; mỗi tài khoản có currency riêng.
- Đồng tiền cơ sở: do người dùng chọn để tổng hợp báo cáo.
- Tỷ giá: nhập thủ công, lưu theo ngày; không tự tải tỷ giá từ internet.
- Mobile-first: tab bar dưới, biểu mẫu bottom sheet, nút thao tác lớn.

## Các module

Dashboard, giao dịch thu/chi/chuyển khoản, tài khoản, ngân sách, danh mục, công nợ, mục tiêu tiết kiệm, tài sản, báo cáo, cài đặt và sao lưu/khôi phục JSON.

## Nguyên tắc số liệu đa tiền tệ

- Không cộng trực tiếp các số tiền có currency khác nhau.
- Giao dịch lưu `amount` và `currency` theo tài khoản nguồn.
- Khi có tỷ giá, lưu snapshot `fxRate` và `baseAmount` tại thời điểm ghi nhận.
- Báo cáo quy đổi dùng tỷ giá snapshot; với dữ liệu chưa có snapshot, dùng tỷ giá thủ công gần nhất có ngày không vượt quá ngày giao dịch.
- Nếu thiếu tỷ giá, không đưa giao dịch đó vào tổng đã quy đổi.
- Chuyển khoản khác tiền lưu `amount` (tiền đi), `toAmount` (tiền đến), `transferRate`.
- Số dư tài khoản được tính từ số dư đầu kỳ và sổ giao dịch, tránh cập nhật cộng/trừ số dư trực tiếp khi sửa giao dịch.

## Lưu ý

Dữ liệu chỉ nằm trong trình duyệt hiện tại. Xóa dữ liệu trang web, đổi trình duyệt hoặc đổi thiết bị có thể làm mất dữ liệu. Hãy xuất JSON định kỳ và cất ở nơi an toàn. Không có đồng bộ cloud hoặc tích hợp ngân hàng trong V2 nền tảng.
