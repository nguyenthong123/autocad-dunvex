# TASK-53 — Chống trùng agent-op khi đổi máy/profile trình duyệt

Trạng thái: TODO — muse quản lý giao ai thợ thi công đêm 24/12/2026, Thong đi ngủ, vòng việc tự chạy.
Người giao: muse quản lý. Người thi công: ai thợ. Dự án: autocad-dunvex.

## Bối cảnh / bằng chứng
- TASK-52 kiểm live bằng profile Chrome mới: cursor=0 nên app áp lại 3 op cũ (seq 6/7/8) lên bản vẽ TEST `TASK51-agent-op-test` đã lưu trên server, cây đối tượng thêm `TASK51-text` + trùng `TASK51-rect` (evidence `docs/tasks/TASK-52-evidence/`, live-log ghi rõ).
- Nguyên nhân muse quản lý đã đọc code: cursor chỉ lưu `localStorage` khoá `dunvex_agent_ops_cursor:<user.id>:<doc.id>` trong `packages/builder/src/agentOpsSync.ts`; profile/máy mới hoặc xoá storage thì cursor về 0, pull toàn bộ op từ đầu và áp lên document đã chứa các op đó. Đây là nguy cơ thật trên bản vẽ thật khi Thong đổi máy/trình duyệt, không chỉ bản test.
- Kiến trúc lưu trữ chốt Thong 24/12: dữ liệu CAD ở phía VPS chứa web CAD, không dồn vào server Go.

## Phạm vi
1. Push commit đóng TASK-52 + phiếu này của muse quản lý lên origin/dev trước nếu chưa có trên origin, báo kết quả.
2. Sửa chống trùng tận gốc: mốc op đã áp phải đi theo document/tài khoản phía server CAD (ví dụ appliedSeq lưu cùng dữ liệu document khi save, hoặc bảng cursor phía server CAD theo account+document có ack sau khi áp+lưu thành công — ai thợ chọn cách ít xâm lấn nhất, ghi rõ lý do trong bàn giao). Yêu cầu cứng:
   - Profile/máy mới, xoá localStorage, mở lại bản vẽ đã có op cũ: không áp lại op cũ, số đối tượng không đổi, badge báo đã cập nhật.
   - Op mới ghi sau đó vẫn được áp đúng 1 lần ở tab đang mở và ở profile mới mở sau.
   - Hai tab/profile cùng mở một bản vẽ không áp trùng cùng một op (nêu cơ chế chống race đã dùng; nếu chỉ giảm thiểu được thì ghi rõ giới hạn còn lại).
   - Áp op lỗi giữa chừng không được nhảy mốc qua op chưa áp thành công; reload áp tiếp đúng op còn thiếu, không trùng op đã xong.
   - Bản vẽ cũ chưa có mốc appliedSeq: khởi tạo mốc an toàn không áp lại lịch sử op đã nằm trong bản vẽ đã lưu (nêu cách suy mốc cho bản cũ).
3. Dọn node trùng trên bản vẽ TEST `TASK51-agent-op-test` bằng tài khoản test (xoá bản sao trùng, giữ 1 rect + 1 text như trạng thái cuối TASK-51), ghi số đối tượng trước/sau. Chỉ bản test, không đụng bản vẽ thật.
4. Test: thêm test tự động cho ca profile mới/cursor 0 không áp lại, op mới áp 1 lần, lỗi giữa chừng không nhảy mốc; chạy test agentOps liên quan + `npx tsc --noEmit` + Biome file sửa + `git diff --check`, ghi số thật.
5. Deploy frontend/server CAD theo phạm vi sửa, kiểm health/version/rollback, kiểm live thật: profile Chrome mới mở bản vẽ test không trùng thêm, ghi op mới qua link test tạm rồi thu hồi, op mới áp đúng 1 lần, reload/profile mới nữa không trùng; evidence ảnh/log số đối tượng trước/sau.
6. Cập nhật ROADMAP/PLAN trạng thái TASK-53 khi bàn giao; TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật còn nợ).

## Ngoài phạm vi
- OTP, điện thoại/Safari thật, TASK-45 large/TASK-47, tính năng 2D mới, đổi giao diện badge TASK-52.
- Không sửa bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link MCP thật (link test tạm tạo mới rồi thu hồi), không lộ token/mật khẩu/OTP.
- Không đưa dữ liệu/mốc agent-op vào server Go.

## Nghiệm thu
- Profile mới mở bản vẽ test: số đối tượng giữ nguyên, không áp lại op cũ (số thật trước/sau + evidence).
- Op mới áp đúng 1 lần, reload + profile mới không trùng; thu hồi link test kiểm 401.
- Test tự động ca chống trùng PASS ghi số; diff đúng phạm vi agent-op/cursor + docs/evidence.
- Tự check màn hình live sau deploy, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: file đang sửa/test/commit/điểm kẹt/bước tiếp. Mất kết nối Muse app thì muse quản lý sẽ check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34.

## Duyệt commit/push/deploy
[TASK53-APPROVE-20261224-1955] Muse quản lý duyệt ai thợ push commit đóng TASK-52/TASK-53 docs, sửa code chống trùng agent-op phía CAD + test + dọn node trùng bản vẽ test TASK51 + commit/push dev + deploy frontend/server CAD + kiểm health/version/rollback + kiểm live profile mới/op mới/thu hồi link test. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
