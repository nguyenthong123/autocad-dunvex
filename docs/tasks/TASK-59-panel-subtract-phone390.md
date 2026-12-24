# TASK-59 — Sửa hẹp panel Cắt khối (Subtract) chồng chữ trên phone 390

Trạng thái: DONE sau kiểm chéo muse quản lý 25/12/2026. TASK-58 DONE sau kiểm chéo muse quản lý 24/12/2026 đêm; lỗi panel này muse quản lý tự xem evidence TASK-58 xác nhận chồng chữ thật.

## Bằng chứng lỗi
- Evidence `docs/tasks/TASK-58-evidence/task58-phone390-subtract-panel.png`: ở 390px panel Subtract đè nhãn `[Khối đặc & Khung dây]`, số `0` và chữ `Đã chọn` chồng lên `Giữ lại công cụ`, chữ khó đọc. Nút ✓/✕ còn thấy nhưng bố cục vỡ. Desktop 1280 panel bình thường (evidence shell-tool-reject).

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Tìm component/style panel lệnh Subtract (gợi ý: panel lệnh dùng chung, `packages/ui/src/ribbon/commandContext.ts`, lệnh `packages/app/src/commands/boolean.ts`) và sửa hẹp responsive cho màn hẹp: panel vừa trong viewport 390, không chồng chữ/nhãn viewport, `Giữ lại công cụ` + checkbox + số đã chọn + nút ✓/✕ đọc/bấm được, desktop 1280 giữ nguyên bố cục. Không đổi logic Boolean/chọn.
3. Test tự động ca lỗi (DOM/CSS hoặc test component liên quan) + test liên quan boolean/selection chạy lại, tsc/Biome/diff-check.
4. Commit/push dev + deploy frontend + health/version/rollback, kiểm live thật bản vẽ test (dùng lại TASK58-boolean-cut-test hoặc bản test riêng): mở lệnh SU/Subtract ở phone390 sáng/tối chụp evidence panel không chồng, bấm được ✓/✕/checkbox; desktop1280 sáng/tối panel như cũ; overflowX/overlap badge-Command=false. Nếu chọn được target Shell trên phone thì kiểm luôn toast lỗi phone (nợ TASK-58), không được thì ghi CHƯA KIỂM rõ.
5. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW, không tự đóng TASK-59/28. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Logic Boolean, bản vẽ/link MCP thật, Dự án 2/3, server Go, key AI/OTP, điện thoại/Safari thật (CHƯA KIỂM ghi rõ). Không lộ token/mật khẩu.

## Duyệt commit/push/deploy
[TASK59-APPROVE-20261224-2330] Muse quản lý duyệt ai thợ push commit đóng/giao, sửa hẹp panel Subtract responsive phone390 kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live bản test desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.


## BÀN GIAO 25/12/2026 — CHỜ REVIEW
- Push đầu `f6e40ace` origin/dev EXIT 0 (`05b3e6a3..f6e40ace`), cây sạch trước sửa.
- Nguyên nhân: `fitWidth` đặt width vượt trần 90% viewport, hàng flex bị ép chồng chữ; nhãn `Giữ lại công cụ` tràn cột 4.5em.
- Sửa 3 file `commandContext.ts` (cap width 90%), `commandContext.module.css` (media ≤640px wrap thanh đếm/✓/✕ hàng riêng, panel tránh nhãn viewport), `commandContext.test.ts` (test trần phone390). Không đổi logic Boolean. Commit `bbd983d8`+`aaad77e7` push EXIT 0.
- Test 7 file 169/169 PASS, tsc exit 0, Biome format exit 0, diff-check exit 0.
- Deploy release `20261224_165247_aaad77e7`, rollback `20261224_163321_bbd983d8`; health 200, version `aaad77e7`.
- Live bản test TASK58: phone390 sáng/tối panel 353x104 overflowX=false overlapPanelVp=false checkbox/✓/✕ bấm được, nhãn viewport hiện đủ; desktop1280 sáng/tối panel 501x63 như cũ overlap=false. Evidence `docs/tasks/TASK-59-evidence/`.
- CHƯA KIỂM toast phone Shell (đã thử chọn, không ra toast đích danh), điện thoại/Safari thật, bản vẽ thật. TASK-59/28 WAITING_REVIEW, dừng CHỜ REVIEW.

## Kiểm chéo muse quản lý 25/12/2026 — ĐẠT, đóng DONE
- Mac HEAD=origin/dev `fa485b72`, cây sạch trước đóng; diff code `bbd983d8`+`aaad77e7` đúng 3 file panel (`commandContext.module.css` media ≤640px wrap + tránh nhãn viewport, `commandContext.ts` cap width trần 90%, `commandContext.test.ts`), không đổi logic Boolean; docs `fa485b72` chỉ ROADMAP/PLAN/phiếu/evidence.
- Tự xem evidence phone390 sáng/tối: panel không chồng chữ, nhãn `[Khối đặc & Khung dây]` hiện đủ phía trên panel, `Giữ lại công cụ` + checkbox rõ, hàng riêng `0 Đã chọn` + ✓/✕, badge không chồng Command; desktop sáng panel 501x63 như cũ, cây TASK58-Shell/Boolean1 nguyên.
- Live-log khớp phone390 panel 353x104 x19 y181 overflowX=false overlapPanelVp=false overlapKeepCount/Sel=false, checkbox/confirm/cancel bấm được; desktop overlap=false.
- Tự chạy lại rstest `commandContext.test.ts` 33/33 PASS (gồm ca phone-width panel không vượt trần 90%); test 169/169 là số ai thợ báo. Live health HTTP 200, version.json codeShort `aaad77e7` khớp deploy.
- Đóng TASK-59 DONE. TASK-28 giữ WAITING_REVIEW: toast phone Shell, điện thoại/Safari thật, chuột/tap thật, bản vẽ thật CHƯA KIỂM.

## Kiểm chéo muse quản lý 25/12/2026 — ĐẠT, đóng TASK-59 DONE
- Diff code `bbd983d8` đúng 3 file commandContext (ts/css/test), `aaad77e7` 1 file css +2 dòng tránh nhãn viewport; docs `fa485b72` chỉ ROADMAP/PLAN/phiếu/evidence. Không đụng logic Boolean/Go/bản thật.
- Tự chạy lại rstest commandContext 33/33 PASS; live root HTTP 200, version.json live codeShort `aaad77e7` khớp deploy.
- Tự xem evidence phone390 sáng + tối: panel Subtract rõ, `Giữ lại công cụ` + checkbox, `0 Đã chọn` + ✓/✕ hàng riêng không chồng, nhãn `[Khối đặc & Khung dây]` hiện đủ phía trên, badge không chồng Command; desktop-light panel như cũ. Live-log khớp panel phone 353x104/desktop 501x63, overlap*/overflowX=false, checkbox/confirm/cancel bấm được.
- Đóng TASK-59 DONE. TASK-28 giữ WAITING_REVIEW: toast phone Shell, điện thoại/Safari thật, bản vẽ thật CHƯA KIỂM.
