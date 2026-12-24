# TASK-63 — Nghiệm thu live toast Shell reject phone390 (nợ TASK-28)

Trạng thái: WAITING_REVIEW / CHỜ REVIEW — ai thợ đã nghiệm thu live toast Shell phone390, ghi BÀN GIAO cuối phiếu. TASK-28 giữ WAITING_REVIEW. Không tự đóng TASK-63/28, không tự mở giai đoạn 1.

## Việc làm
1. Push commit đóng/giao của muse quản lý lên origin/dev trước, báo kết quả.
2. Trên tài khoản/bản vẽ TEST riêng (tên chứa TASK63, không bản vẽ/link thật, không Dự án 2/3): dựng cảnh có node Shell (hoặc node thường làm target) rồi kích hoạt đúng đường người dùng/agent đã nghiệm thu ở TASK-58/61 để Shell bị từ chối đích danh cả hai ca: (a) chọn công cụ Shell (tool reject), (b) chọn node Shell làm target Boolean (target reject). Ghi nguyên văn toast/lỗi hiện ra, node/volume/cây nguyên trạng trước/sau.
3. Phone390 sáng + tối: toast hiện đủ chữ, đọc được, không bị cắt/tràn ngang, không chồng panel Subtract/Command/badge/nút Cây; toast tự hết hạn hoặc đóng được, sau đó thao tác tiếp được. Desktop1280 sáng/tối đối chiếu. Ghi số đo rect toast/overflow/overlap + tự xem ảnh evidence.
4. Lỗi thật mới sửa hẹp đúng phạm vi toast/panel + test hồi quy + commit/push/deploy/health/version/rollback + kiểm lại live phone390/desktop sáng/tối. Không lỗi thì không sửa code/deploy.
5. Tự check màn hình thật khi xong, cập nhật ROADMAP/PLAN/phiếu, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW, không tự đóng TASK-63/28. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Bản vẽ/link MCP thật, Dự án 2/3, server Go, điện thoại/Safari thật (CHƯA KIỂM ghi rõ), key AI thật. Không lộ token/mật khẩu/OTP.

## Duyệt commit/push/deploy
[TASK63-APPROVE-20261225-0210] Muse quản lý duyệt ai thợ push commit đóng/giao, nghiệm thu live toast Shell reject phone390 trên bản test; lỗi thật thì sửa hẹp kèm test, commit/push dev, deploy frontend CAD, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.

## BÀN GIAO (25/12/2026 đêm) — CHỜ REVIEW

Trạng thái: WAITING_REVIEW / CHỜ REVIEW. Không tự đóng TASK-63/28, không tự mở giai đoạn 1.

### Kết quả từng mục
- Push đầu: branch dev, HEAD=origin/dev=`ceccd521ccfd041515b5ac74c10dee5803b0224a` trước push đã bằng nhau, `git push origin dev` Everything up-to-date PUSH_EXIT:0, ls-remote khớp (evidence `git-push-start.txt`). Live health 200 `{"status":"ok","version":"1.0.0"}`, version.json codeShort `ba0d5eaf`.
- Bản vẽ TEST `TASK63-toast-shell-test` (tài khoản test TASK51, không bản vẽ/link thật, không Dự án 2/3): 4 node root/TASK63-Tuong/TASK63-Dao/TASK63-Shell, tường đặc 3000x1200x370 (thể tích hình học 1.332.000.000), dao 600x800, Shell hở OccWire. Kích hoạt SU (Subtract) + click viewport thật cả hai ca, 8 lượt desktop1280/phone390 × sáng/tối × tool/target:
  - Tool reject nguyên văn: `error: Tool "TASK63-Shell" is a Shell, not a solid body. Boolean cut requires solid bodies.`
  - Target reject nguyên văn: `error: Target "TASK63-Shell" is a Shell, not a solid body. Boolean cut requires solid bodies.`
  - Trước/sau mỗi ca node/cây nguyên trạng: serverVersion 3, 4 node đúng tên, brepLen Tuong 780/Dao 764/Shell 519 không đổi, labels cây không đổi, không Boolean1 sinh ra.
- Phone390 sáng + tối (tự xem ảnh tool + target-stage): toast đủ chữ, đọc rõ, không cắt/tràn. Tool toast rect (98,253) 195×136, target toast rect (98,253) 195×156, font 16.8px, scrollW=clientW 193, scrollH=clientH; panel Subtract (19,121) 353×104, Command (8,820) 348×24, badge (12,775) 184×33, nút Cây (326,215) 56×36; overlapPanel/Command/Badge/TreeBtn đều false, overflowX=false scrollW=390.
- Desktop1280 sáng + tối đối chiếu (tự xem ảnh): toast rect (320,270) 640×76, panel (570,155) 501×63, Command (8,876), badge (12,831); overlap đều false (nút Cây display:none desktop), overflowX=false scrollW=1280.
- Toast tự hết hạn: sau Enter toast còn hiện, poll 1 giây sau đã mất ở cả 8 ca; Escape xong chạy tiếp ca SU kế tiếp được (8 ca liên tiếp trong một lượt live).
- Lỗi thật: không phát hiện lỗi toast/panel nên không sửa code, không deploy, không rollback. Test liên quan thật: boolean command 26/26 + commandContext 33/33 PASS. Quét evidence không token (grep eyJ/Bearer/auth_token sạch).
- Evidence: `docs/tasks/TASK-63-evidence/` 28 PNG (initial/target-stage/toast/after-enter × 4 view-theme-ca) + `live-log.txt` (lượt cuối đủ 8 ca) + `live-log-main.txt` (lượt song song) + `git-push-start.txt`.

### CHƯA KIỂM
- Điện thoại/Safari thật, tap/chuột thật trên máy An, bản vẽ thật — CHƯA KIỂM. Nghiệm thu bằng Chrome headless CDP emulation phone390/desktop1280, click viewport thật.
- TASK-28 giữ WAITING_REVIEW chờ muse quản lý kiểm chéo TASK-63.

## Kiểm chéo muse quản lý 25/12/2026 đêm — TASK-63 DONE
- Tự kiểm Mac HEAD=origin/dev=`ffe477ff`, cây sạch; diff `ceccd521..ffe477ff` chỉ ROADMAP/PLAN/TASK-28/63 + evidence 28 PNG/3 log, không code/deploy, dist version `ba0d5eaf`, health/version 200 trong live-log.
- Tự xem evidence target-stage phone390 sáng/tối + desktop1280 tối: toast `error: Target "TASK63-Shell" is a Shell, not a solid body. Boolean cut requires solid bodies.` đủ chữ, không chồng panel Subtract/nút Cây/badge/Command; ảnh tên *-toast chụp sau khi drawer mở nên toast không còn trong khung, đối chiếu DOM live-log lượt cuối đủ 8 ca tool/target phone390/desktop1280 sáng/tối: phone toast tool 195x136/target 195x156 tại (98,253), desktop 640x76, overlap panel/Command/badge/nút Cây false, overflowX=false, scrollW=clientW.
- Live-log khớp node nguyên trạng 4 node brepLen Tuong 780/Dao 764/Shell 519 trước/sau, serverVersion 4 trong lượt cuối (phiếu ghi 3 là lượt trước, không đổi trong từng ca), toast tự hết hạn, 8 CASE_DONE. Tự chạy lại boolean command 26/26 + commandContext 33/33 = 59/59 PASS.
- Đóng TASK-63 DONE. TASK-28 giữ WAITING_REVIEW: điện thoại/Safari thật, tap/chuột thật, bản vẽ thật CHƯA KIỂM.
- Giao TASK-64 nghiệm thu live xoay transform Boolean Cut qua run_program/agent (nợ TASK-32) trên bản test, duyệt [TASK64-APPROVE-20261225-0245], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## BÀN GIAO BỔ SUNG fix evidence (25/12/2026 đêm) — CHỜ REVIEW

Trạng thái: CHỜ REVIEW phần evidence bổ sung. Không tự đóng TASK-63/28, chưa push `89af91ee`, chưa thi công TASK-64.

- Lý do bổ sung: ảnh `*-toast.png` lượt trước chụp sau khi drawer mở nên toast không còn trong khung. Lượt này chụp lại riêng 8 ảnh `*-toast-fix.png` (phone390/desktop1280 × sáng/tối × tool/target) ngay lúc toast còn hiện, drawer đóng (`treeExpanded=false` cả 8 ca; phone thấy nút Cây, desktop sidebar cây bình thường), log riêng `live-log-fix.txt` không đè log cũ, không chạy live song song.
- Tự xem ảnh phone390 sáng/tối tool+target và desktop1280 sáng + tối: nguyên văn toast trong khung, đủ chữ, không cắt/tràn, không chồng panel Subtract/Command/badge/nút Cây.
  - Tool: `error: Tool "TASK63-Shell" is a Shell, not a solid body. Boolean cut requires solid bodies.`
  - Target: `error: Target "TASK63-Shell" is a Shell, not a solid body. Boolean cut requires solid bodies.`
- Số đo lượt fix: phone390 tool toast (98,253) 195×136, target toast (98,253) 195×156, panel (19,121) 353×104, Command (8,820) 348×24, badge (12,775) 184×33, nút Cây (326,215) 56×36; desktop1280 toast (320,270) 640×76, panel (570,155) 501×63; overlap panel/Command/badge/nút Cây false, overflowX=false, scrollW=clientW. 8/8 CASE_DONE, `TASK63_FIX_LIVE_DONE`, health 200, version `ba0d5eaf`.
- Node nguyên trạng trước/sau từng ca: 4 node root/TASK63-Tuong/TASK63-Dao/TASK63-Shell, brepLen 780/764/519 không đổi, không Boolean1.
- Đính chính serverVersion: BÀN GIAO đầu ghi 3 (lượt trước), kiểm chéo ghi lượt cuối 4, lượt fix này là 5 và giữ nguyên 5 trước/sau cả 8 ca. Số tăng do mở/autosave bản vẽ giữa các lượt, không đổi trong từng ca reject.
- Không sửa code, không deploy. CHƯA KIỂM: điện thoại/Safari thật, tap/chuột thật, bản vẽ thật.

## Cập nhật TASK-63 DONE chính thức sau fix evidence + tiếp TASK-64 (25/12/2026 đêm)
- Xung đột hai luồng đã khép một đầu mối: TASK-64 tạm giữ, ai thợ main chụp lại evidence TASK-63 trước. Commit bổ sung 6555710c chỉ phiếu + 8 ảnh *-toast-fix.png + live-log-fix.txt, không code/deploy.
- Muse quản lý tự xem phone390 sáng tool + tối target, desktop1280 sáng target + tối tool: toast Shell reject nguyên văn còn hiện rõ trong khung, drawer đóng phone, đủ chữ, không chồng panel Subtract/Command/badge/nút Cây. Live-log-fix 8/8 CASE_DONE, TASK63_FIX_LIVE_DONE, overlap/overflow false, node 4 brepLen 780/764/519 nguyên, serverVersion 5 giữ nguyên trước/sau 8 ca (đính chính phiếu đầu 3, lượt trước 4).
- Xác nhận TASK-63 DONE chính thức. TASK-28 giữ WAITING_REVIEW: điện thoại/Safari/tap/chuột thật, bản vẽ thật CHƯA KIỂM.
- Tiếp TASK-64 xoay transform Boolean Cut qua run_program/agent, duyệt [TASK64-APPROVE-20261225-0245]; ai thợ push 89af91ee + 6555710c + commit đóng chính thức bước đầu, một đầu mối ai thợ main, dừng CHỜ REVIEW.
