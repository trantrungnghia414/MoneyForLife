# Changelog

## V3.0.0

- Giao diện mới: thẻ số dư, chuyển tháng ‹ ›, chế độ sáng/tối/tự động, bottom-sheet trên điện thoại.
- Bỏ hộp thoại prompt(): mọi thao tác thêm/sửa/xóa đều dùng form rõ ràng.
- Giao dịch: nhóm theo ngày, tìm kiếm, lọc loại, chọn danh mục bằng chip, xóa có Hoàn tác, gợi ý số tiền nhận khi chuyển khoản khác tiền.
- Tài khoản, ngân sách (hằng tháng hoặc riêng tháng), danh mục, tài sản: sửa và xóa đầy đủ, có kiểm tra ràng buộc.
- Công nợ: ghi thanh toán từng phần, thanh tiến độ, hạn trả. Tiết kiệm: nạp/rút, hạn mục tiêu.
- Báo cáo: chi/thu theo danh mục, xu hướng 6 tháng, tỷ lệ tiết kiệm, danh sách giao dịch thiếu tỷ giá, xuất CSV.
- Biểu đồ vẽ bằng CSS, không còn phụ thuộc Chart.js nên chạy offline. Sửa lỗi ô chọn đồng tiền trong form tài khoản.
- Dữ liệu V2 giữ nguyên (IndexedDB schema 2).


## V2.0.0

- Chốt phạm vi cá nhân, lưu trữ local, đa tiền tệ.
- Nâng IndexedDB lên schema version 2 và giữ nguyên dữ liệu V1.
- Thêm đồng tiền riêng cho tài khoản và giao dịch.
- Thêm đồng tiền cơ sở, tỷ giá thủ công theo ngày và snapshot quy đổi.
- Chuyển khoản giữa hai tài khoản khác tiền có số tiền nhận và tỷ giá riêng.
- Chuyển số dư tài khoản sang tính từ sổ giao dịch; tự tính số dư đầu kỳ khi nâng cấp V1.
- Thiết kế lại mobile-first: thanh tab dưới, thao tác nhanh, bottom-sheet form, safe-area.
- Bổ sung README, database schema, architecture và roadmap.
- Bổ sung server Node.js tối giản để chạy local bằng `npm start`.
