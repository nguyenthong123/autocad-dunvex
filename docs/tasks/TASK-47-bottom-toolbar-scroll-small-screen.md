# TASK-47: Thanh công cụ dưới trượt ngang màn nhỏ

Trạng thái: WAITING_REVIEW — TASK-55 đã nghiệm thu bản vẽ test live 390 sáng/tối + sửa hẹp desktop1280 tràn statusbar, deploy 804a620b; chờ muse quản lý kiểm chéo mới đóng DONE. Điện thoại/Safari thật + acts có dữ liệu live còn CHƯA KIỂM.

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

## NGHIỆM THU TASK-55 (24/12/2026 đêm) — CHỜ REVIEW
- Bản vẽ test TASK51-agent-op-test live phone390 sáng/tối: statusbar 1440/390 overflow-x auto, scrollLeft 0→1050→0, nút lỗi cuối 274-311 + AI bridge 323-382 ở cuối, snap-tracking bấm true→false/khôi phục true, Command input focus active=true, overflowX=false, badge gap12 overlap=false.
- Desktop1280 trước sửa lỗi thật statusbar 1432/1280 cắt nút lỗi/AI bridge; sửa hẹp min-width:0 .left/.left.tip commit 804a620b deploy release 20261224_140002_804a620b, live lại 1280/1280 nút lỗi 1163-1201 AI bridge 1213-1272. Evidence docs/tasks/TASK-55-evidence/.
- CHƯA KIỂM: điện thoại/Safari thật; acts có dữ liệu live (bản test acts=[]). TASK-47 chỉ đóng DONE sau muse quản lý kiểm chéo.
