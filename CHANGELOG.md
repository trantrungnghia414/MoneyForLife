# Changelog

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
