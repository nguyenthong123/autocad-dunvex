# TASK-46: UI áp op agent + đăng ký/đăng nhập/quên mật khẩu OTP

Trạng thái: WAITING_REVIEW — đã deploy; UI tự áp op/reload + trong bản vẽ desktop/390 sáng/tối đã nghiệm thu đạt tại TASK-51 (24/12/2026); chưa đóng DONE vì OTP đúng mã qua hộp thư thật và điện thoại/Safari thật còn CHƯA KIỂM.

## Phạm vi
1. App tự pull agent-ops theo cursor cho document đang mở, áp add_entities/delete_nodes/update_entities(note) vào document, lưu document (IndexedDB/outbox qua đường save hiện có), cursor chỉ tiến sau khi áp+lưu thành công, hiện trạng thái đồng bộ trên UI, không áp trùng khi mở lại.
2. Thiết kế lại đăng ký/đăng nhập/quên mật khẩu có OTP theo contract Go của muse quản lý; không lộ mật khẩu/OTP; test tài khoản test desktop/điện thoại sáng/tối.
3. Không đụng tài khoản/bản vẽ thật. Commit/push/deploy theo duyệt muse quản lý ghi tại phiếu/báo cáo.

## Nghiệm thu
- Test thật hàm áp op + cursor/idempotent, build/test liên quan PASS ghi số thật.
- Live tài khoản test: agent ghi op khi tab đóng/mở, app áp đúng 1 lần, reload không trùng, trạng thái đồng bộ hiện rõ.
- Auth: đăng ký OTP, đăng nhập, quên/đặt lại mật khẩu, lỗi OTP sai/hết hạn/gửi lại; desktop/phone sáng/tối không tràn.
- CHƯA KIỂM ghi rõ, không báo đạt giả.

4. Ẩn tab/panel AI Assistant Settings/API Key trong bản vẽ, giữ MCP trang cá nhân. Rà logo ớt còn sót thay DV đồng nhất.

## BÀN GIAO 24/12/2026 — CHỜ REVIEW
- UI tự áp agent op: poll 5s/focus/online/đổi view/đăng nhập, cursor theo tài khoản+document, áp tuần tự add/update/delete/note, lưu document sau từng op, cursor chỉ tiến sau áp+lưu thành công, badge trạng thái đồng bộ.
- Auth OTP theo Go 981440b: đăng ký username/email/store/password/confirm -> request-otp -> verify-otp; đăng nhập; quên mật khẩu email -> OTP + mật khẩu mới -> reset-password; gửi lại đếm 60s; lỗi tiếng Việt theo code. CAD server proxy 5 endpoint, giữ code/retryAfter, verify/reset mint CAD JWT + lưu Go session mã hóa, không lộ Go token.
- Ẩn AI Assistant: không tự mở panel, bỏ nút ribbon ai.toggleChat, toggle chỉ đóng; giữ MCP trang cá nhân. Rà icon-chili trong packages/public/server: rỗng; icon-dv/DV cam đồng nhất home/ribbon/auth/favicon.
- Test thật: rstest agentOps+entityTools+elements 35/35 PASS; node agentOps+profileMcp 5/5 PASS; mock Go OTP proxy request 202, sai OTP 400 INVALID_OTP, verify 200 CAD JWT, forgot 202, reset 200. Build production exit 0. git diff --check PASS.
- Evidence docs/tasks/TASK-46-evidence/: auth desktop/phone 1280/390 sáng/tối, overflow=false, DV=true, AI Assistant/API Key=false trên home/auth.
- CHƯA KIỂM: Go OTP 981440b chưa deploy nên OTP email thật/live chưa kiểm; agent op áp trên document thật đang mở/reload không trùng chưa kiểm live; trong bản vẽ desktop/phone sáng/tối chưa chụp sau deploy; điện thoại/Safari thật chưa kiểm. Không commit/deploy CAD trước kiểm chéo muse quản lý.

## BÀN GIAO DEPLOY 24/12/2026 — CHỜ REVIEW
- Muse quản lý duyệt deploy qua kết nối. Go 981440bfd9e22a658609b1047a0120347f977378: push origin, release gate staging+production PASS, go vet + go test -race ./... PASS, backup production /opt/dunvex/backups/gate-production-20261224T084441Z-2973373.
- CAD d074f01ddba0f3b349f8919bc52f7de53581cf33: FORCE_BUILD=1 deploy release 20261224_084629_d074f01d, version.json khớp full SHA, rollback 20261224_081837_634dd129 (bash scripts/deploy-vps.sh --rollback, rồi bash scripts/deploy-mcp.sh). Relay deploy lại, health kiểm lại 200 ok, favicon DV 200.
- Live OTP tài khoản test: request-otp 202 (300s/60s), resend ngay 429 RESEND_TOO_SOON, verify sai 400 INVALID_OTP, forgot email lạ 202, reset sai 400 INVALID_OTP. Không lộ mật khẩu/OTP.
- Live agent op tài khoản test: login 200, POST op 201 seq 5, trùng 200 duplicate, pull cursor 1 op, pull tiếp 0, anon 401.
- Màn thật Chrome Mac desktop sáng: DV DUNVEX CAD, favicon DV, không logo ớt, không AI Assistant/API Key trên home.
- CHƯA KIỂM: verify/reset OTP đúng mã qua hộp thư thật (Gmail chưa nối ở máy kiểm, không đọc OTP hộ), UI tự áp op trên document thật đang mở/reload, trong bản vẽ desktop/phone sáng/tối, điện thoại/Safari thật.

## RÀ ĐÓNG TASK-50 (24/12/2026) — CHƯA ĐÓNG DONE
- Đã đạt: Go `981440b`, CAD `d074f01d`, release `20261224_084629_d074f01d`; test rstest 35/35, node 5/5; live OTP request/resend/sai mã/forgot/reset sai và agent-op POST/trùng/pull/anon; ẩn AI Assistant/API Key, logo DV.
- Chưa đạt nghiệm thu gốc: OTP đúng mã qua hộp thư thật, UI tự áp op đúng 1 lần trên document thật đang mở + reload không trùng, trong bản vẽ desktop/phone sáng/tối, điện thoại/Safari. Giữ WAITING_REVIEW, giao phiếu kiểm hẹp riêng.

## CẬP NHẬT TASK-51 (24/12/2026) — UI ÁP OP ĐẠT, VẪN WAITING_REVIEW
- Bản vẽ test `TASK51-agent-op-test` (docId `eN6XR_DV1DOl91THTzvVu`, tài khoản test, Chrome SwiftShader): nền nodeCount=1; add seq=6 nodeCount 1→3 cursor 6; reload vẫn 3; update seq=7 nodeCount 3; reload vẫn 3; delete seq=8 nodeCount 3→2 cursor 8; reload vẫn 2, pull cuối 0 op. Badge áp/lưu đúng từng op, không trùng.
- Trong bản vẽ desktop 1280 + viewport 390, sáng rgb(238,238,238)/tối rgb(24,24,24), overflowX=false; evidence `docs/tasks/TASK-51-evidence/`. Badge chồng nhẹ dòng Command, tối khó đọc — nợ giao diện chờ quản lý chốt.
- Link MCP test đã thu hồi UI 2 bước, link cũ POST/GET 401. Test rstest 9/9, node 6/6, tsc exit 0.
- Còn CHƯA KIỂM: OTP đúng mã qua hộp thư thật, điện thoại/Safari thật. Giữ WAITING_REVIEW, không đóng miệng.
