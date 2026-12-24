# TASK-47: Thanh công cụ dưới trượt ngang màn nhỏ

Trạng thái: WAITING_REVIEW — đã deploy + fixture CSS live đạt; chưa đóng DONE tại TASK-50 vì điện thoại/Safari và bản vẽ thật màn nhỏ sáng/tối còn CHƯA KIỂM.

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

## BÀN GIAO DEPLOY 24/12/2026 — CHỜ REVIEW
- Muse quản lý duyệt deploy. Commit code `5b86d633`, release `20261224_090008_5b86d633`, DEPLOY_EXIT:0, version.json codeShort `5b86d633`, health `{"status":"ok"}`. Rollback release `20261224_084629_d074f01d`: `bash scripts/deploy-vps.sh --rollback` rồi `bash scripts/deploy-mcp.sh`. Relay chạy lại; MCP_EXIT:1 do health race connect 443, kiểm lại sau đó health 200.
- Live CSS chunk `196.08625553.css` có media max-width 680px: statusbar và acts overflow-x auto/nowrap/touch. Fixture dùng CSS live, Chrome headless viewport 500 (min window, vẫn <=680): panel scrollWidth 1570/clientWidth 500/scrollLeft 1070, nút cuối right 491.78; acts scrollWidth 644/clientWidth 468/scrollLeft 176, nút cuối right 483.92; pageOverflow=false.
- CHƯA KIỂM: điện thoại/Safari thật, trong bản vẽ thật màn nhỏ sáng/tối (headless live chỉ tới Loading), desktop sáng/tối trong bản vẽ thật.

## RÀ ĐÓNG TASK-50 (24/12/2026) — CHƯA ĐÓNG DONE
- Đã đạt: commit `5b86d633`, release `20261224_090008_5b86d633`, health ok; fixture CSS live viewport 500: statusbar 1570/500, acts 644/468, nút cuối tới được, pageOverflow=false.
- Chưa đạt nghiệm thu gốc: 390px/bản vẽ thật màn nhỏ sáng/tối và điện thoại/Safari thật. Giữ WAITING_REVIEW, giao phiếu kiểm thiết bị hẹp riêng.
