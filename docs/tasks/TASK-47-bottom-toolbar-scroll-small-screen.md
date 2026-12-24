# TASK-47: Thanh công cụ dưới trượt ngang màn nhỏ

Trạng thái: ĐANG LÀM — sau TASK-46.

## Phạm vi
- Màn nhỏ: thanh công cụ dưới (statusbar + acts trong viewport) trượt ngang được, mọi nút chạm tới được, không ẩn/cắt nút.
- Desktop giữ nguyên. Kiểm 390px sáng/tối, build/test liên quan.

## Nghiệm thu
- 390px: overflow-x auto, nút cuối cuộn tới được, trang không tràn ngang.
- CHƯA KIỂM ghi rõ.

## BÀN GIAO 24/12/2026 — CHỜ REVIEW
- Statusbar <=680px: bỏ ẩn .left, panel overflow-x auto/nowrap/touch, mọi nút flex none, tip không cắt.
- Acts dưới viewport <=680px: border block max-width calc(100%-16px), acts overflow-x auto/nowrap/touch.
- Fixture CSS thật Chrome headless viewport 500 (min window, vẫn <=680): scrollWidth 856 > clientWidth 500, scrollLeft 356, nút cuối right 492 trong viewport, pageOverflow=false.
- Build SKIP_TYPECHECK=true exit 0. npm run build thường fail 27 lỗi TS cũ TASK-46 (agentOpsApply index signature), không phải CSS này.
- CHƯA KIỂM: điện thoại/Safari thật, trong bản vẽ thật màn nhỏ sáng/tối, chưa deploy.
