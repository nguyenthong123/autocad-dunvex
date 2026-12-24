# TASK-46: UI áp op agent + đăng ký/đăng nhập/quên mật khẩu OTP

Trạng thái: ĐANG LÀM — ai thợ UI/test, muse quản lý Go OTP/deploy duyệt.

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
