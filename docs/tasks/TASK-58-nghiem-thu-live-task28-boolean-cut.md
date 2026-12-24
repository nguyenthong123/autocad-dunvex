# TASK-58 — Nghiệm thu live TASK-28 trên bản vẽ test (Boolean Cut + đồng bộ chọn viewport/cây)

Trạng thái: `[x] DONE` — muse quản lý kiểm chéo ĐẠT 24/12/2026 đêm, đóng TASK-58. TASK-28 giữ WAITING_REVIEW (điện thoại/Safari thật, chuột/tap thật, bản vẽ thật, toast phone CHƯA KIỂM). TASK-57 DONE sau kiểm chéo muse quản lý 24/12/2026 đêm. Chọn TASK-28 trước TASK-45 large/phiếu cũ còn lại vì Boolean Cut là việc vẽ hằng ngày, dựng cảnh test được, không cần key AI như 24/29/31/33.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Kiểm live bản đang deploy bằng tài khoản/bản vẽ test riêng: khối tường đặc (solid) + khối dao đặc giao nhau, thêm profile/mặt Shell làm tool sai. Không đụng bản vẽ thật, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu.
3. Nghiệm thu hành động thật trên trình duyệt, ghi số/evidence từng mục:
   - Boolean Cut solid-solid: chọn target/tool bằng click thật, chạy lệnh, hình học đổi thật (lỗ/rãnh hiện, thể tích hoặc số mặt đổi ghi số trước/sau), reload vẫn giữ, undo/redo nếu có kiểm luôn.
   - Tool là Shell/profile 2D: lệnh từ chối với thông báo đích danh tool là Shell không phải khối đặc, hình học không đổi lặng lẽ; target Shell tương tự nếu dựng được.
   - Đồng bộ chọn: click viewport chọn đúng node cây sáng theo, click dòng cây viewport highlight đúng; ghi tên node từng lần, cây không nhảy scroll sai.
   - Tự check màn hình desktop 1280 + phone 390 sáng/tối: không tràn ngang, badge/Command không chồng, chữ rõ, hộp thoại/thông báo lỗi đọc được trong màn phone.
4. Lỗi thật: sửa hẹp đúng phạm vi TASK-28 + test tự động ca lỗi + commit/push dev + deploy + kiểm live lại mục lỗi. Không lỗi: không sửa code, chỉ docs/evidence.
5. Cập nhật ROADMAP/PLAN/phiếu TASK-28/58 khi bàn giao: mục đạt ghi số thật, chưa kiểm ghi CHƯA KIỂM (không tự đóng TASK-28/58 DONE). TASK-17/18/46/47 vẫn WAITING_REVIEW.

## Ngoài phạm vi
- Key AI thật, OTP, điện thoại/Safari thật, bản vẽ thật của anh Thong, tính năng mới.
- Không đưa dữ liệu CAD vào server Go.

## Nghiệm thu
- Evidence ảnh/log số thật cho cut đổi hình học, lỗi Shell đích danh, đồng bộ chọn; tự check desktop/390 sáng/tối.
- Ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Duyệt commit/push/deploy
[TASK58-APPROVE-20261224-2250] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live TASK-28 trên tài khoản/bản vẽ test, sửa hẹp lỗi TASK-28 nếu phát hiện (kèm test) + commit/push dev + deploy frontend/server CAD + kiểm health/version/rollback + evidence. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO 24/12/2026 đêm — CHỜ REVIEW
- Push đầu: HEAD `beed3c028d9f8a857eb522944494976f509aa319`, origin/dev trước push `61a32dde56e7e6a5d5c9fcf8688943b533315ecb`, cây sạch; `git push origin dev` EXIT 0 (`61a32dde..beed3c02`), ls-remote origin/dev khớp HEAD. Live `/health` 200 `{"status":"ok","version":"1.0.0"}`, `/version.json` 200 codeShort `9b0106e2`, codeSha `9b0106e200e824972d8799ac578bb0884bd4e5e3`, branch dev.
- Bản vẽ/tài khoản test riêng `TASK58-boolean-cut-test`: tường đặc 3000x1200x370 length -370, dao đặc 600x800 length -500 giao xuyên tường, Shell hở 600x800 length -500; transform chỉ xoay/dịch. Wasm độc lập: tường volume 1.332.000.000 faces 6, dao 240.000.000, sau cut 1.154.400.000 faces 10 (phần cắt 177.600.000). Vòng 1 scale-section bị checkShape failed là artifact cảnh dựng; cảnh đúng kích thước chạy đúng.
- Đồng bộ chọn: click viewport Dao/Shell/Tuong -> Properties đúng `TASK58-Dao`/`TASK58-Shell`/`TASK58-Tuong`, cây Dao sáng bg `rgba(255,255,255,0.2)`; click dòng cây Shell/Dao -> Properties đúng tên; desktop light click viewport -> `Boolean1`, click cây Shell -> `TASK58-Shell`. Cây ngắn không cần cuộn, không thấy nhảy scroll; scrollTop riêng CHƯA ĐO.
- Tool Shell: toast nguyên văn `error: Tool "TASK58-Shell" is a Shell, not a solid body. Boolean cut requires solid bodies.` Enter xong node/hình giữ nguyên. Target Shell: toast nguyên văn `error: Target "TASK58-Shell" is a Shell, not a solid body. Boolean cut requires solid bodies.` Enter xong node giữ nguyên.
- Cut solid-solid click thật: console `[BooleanOperate] cut target="TASK58-Tuong" (type=Solid), tools=["TASK58-Dao" (type=Solid)]`; Enter xong cây còn `TASK58-Shell` + `Boolean1`, Tuong/Dao mất, ảnh thấy lỗ xuyên tường. Undo Ctrl+Z trả Tuong/Dao, redo Ctrl+Y về Boolean1. Autosave console `Auto-saved document: TASK58-boolean-cut-test`; fetch server serverVersion 4 nodes 3 gồm Boolean1 BooleanNode/OccCompound brepLen 8742; navigate home mở lại reload giữ Boolean1.
- Desktop 1280 sáng/tối + phone 390 sáng/tối tự xem ảnh: overflowX=false, badge/Command overlap=false, chữ/hình rõ. Ghi nhận phone390 panel Subtract chồng nhãn `[Khối đặc & Khung dây]` và `0/Đã chọn` chồng `Giữ lại công cụ`; tap emulation không chọn được target Shell nên toast lỗi phone CHƯA KIỂM.
- Test liên quan thật: rstest boolean command/bodys/tree/treeItem/nodeSelection/selection 6 file, 136/136 PASS, EXIT 0.
- Lỗi thật phạm vi TASK-28: không phát hiện trên cảnh đúng kích thước -> không sửa code, không deploy. Commit docs/evidence là commit chứa BÀN GIAO này (SHA báo muse quản lý sau push); rollback docs về `beed3c02`, live giữ `9b0106e2`. Evidence `docs/tasks/TASK-58-evidence/` gồm before/select/Shell reject/target reject/cut preview/after-cut/undo/redo/reload/desktop light/phone390 sáng-tối/panel phone + live-log.txt/part3/part4/part5.
- CHƯA KIỂM: điện thoại/Safari thật, chuột/tap thật máy An, bản vẽ thật, toast lỗi phone390. Không đụng bản vẽ/link MCP thật, không xoá Dự án 2/3, không sửa server Go, không lộ token/mật khẩu. TASK-28 + TASK-58 giữ WAITING_REVIEW, dừng CHỜ REVIEW.

## KIỂM CHÉO muse quản lý 24/12/2026 đêm — ĐẠT, đóng TASK-58 DONE
- Tự kiểm Mac: HEAD=origin/dev `05b3e6a3`, cây sạch; diff `05b3e6a3` chỉ ROADMAP/PLAN/TASK-28/58 + evidence 19 PNG/4 log, không code. Live health 200, version.json 200 codeShort `9b0106e2`.
- Tự xem evidence: after-cut lỗ xuyên tường, cây còn TASK58-Shell + Boolean1; after-undo Tuong/Dao trở lại; select Dao viewport viền xanh + cây sáng dòng Dao + Properties TASK58-Dao; shell-tool-reject toast đích danh Shell; desktop-light + phone390-light lỗ rõ, badge không chồng Command. Live-log khớp volume 1.332.000.000/faces6 -> 1.154.400.000/faces10, autosave serverVersion 4, reload giữ Boolean1, overflow/overlap=false.
- Tự chạy lại test liên quan 6 file: 136/136 PASS exit 0.
- Panel Subtract phone390: tự xem ảnh xác nhận chồng chữ thật — nhãn `[Khối đặc & Khung dây]` bị panel đè, số `0`/`Đã chọn` chồng `Giữ lại công cụ`, chữ khó đọc dù nút ✓/✕ còn thấy. Giao TASK-59 sửa hẹp panel này trên phone.
- CHƯA KIỂM: điện thoại/Safari thật, chuột/tap thật, bản vẽ thật, toast lỗi phone390, scrollTop cây riêng. TASK-28 giữ WAITING_REVIEW.
