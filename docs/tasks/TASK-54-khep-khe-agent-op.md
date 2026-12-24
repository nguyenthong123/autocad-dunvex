# TASK-54 — Khép 2 khe còn lại của TASK-53: crash sau lưu trước ack + op chờ trước pull đầu

Trạng thái: ĐÃ GIAO — chờ ai thợ xác nhận nhận thi công.
Người giao: muse quản lý. Người thi công: ai thợ. Dự án: autocad-dunvex.

## Bối cảnh / kiểm chéo TASK-53 (muse quản lý, 24/12/2026 ~20:24 ICT)
- TASK-53 phần chính ĐẠT kiểm chéo độc lập: diff `eace0e3f` đúng 5 file agent-op phía CAD (không server Go), docs `fe3290fc` chỉ ROADMAP/PLAN/phiếu/evidence, HEAD=origin/dev=`fe3290fc`, cây sạch. Muse tự chạy lại rstest 6/6 + node server 3/3 PASS, `tsc --noEmit` exit 0; live health HTTP 200, `dist/version.json` codeShort `eace0e3f`. Tự xem evidence desktop-light (cây folder+1 TASK51-rect, badge rõ không chồng Command) + phone-dark (2 rect ở giai đoạn node=3, badge rõ). Số live profile mới 4→4/pull rỗng appliedSeq=8, dọn trùng 4→2, op seq9 áp 1 lần, xoá seq10, thu hồi 401 khớp live-log.
- Chưa đóng TASK-53 DONE vì 2 giới hạn ai thợ tự ghi là lỗi thật khép được rẻ, đúng phạm vi chống trùng/mất op:
  1. Tab chết sau áp+lưu nhưng trước ack, hết lease 30s, profile/tab khác mở lại có thể áp lại op đó. Chỉ `add_entities` gây trùng (delete/update/note áp lại vô hại — muse đã đọc `packages/ai/src/tools/agentOpsApply.ts`); node tạo mới mỗi lần áp, không có dấu vết op nào trong document đã lưu.
  2. Op ghi trước lần pull/POST đầu tiên sau nâng cấp mà chưa từng được áp (agent ghi khi tab đóng, trước deploy TASK-53) bị baseline `appliedSeq=max seq` coi là lịch sử: mất op lặng lẽ, agent tưởng đã vẽ. Bản vẽ thật chưa mở/ghi sau deploy TASK-53 vẫn chưa có hàng cursor nên sửa kịp; bản đã baseline rồi giữ nguyên, không hồi tố.

## Phạm vi
1. **Idempotent `add_entities` theo op id:** đóng dấu op id (`agent_ops.id`, pull đã trả `id`) vào node tạo ra, lưu cùng document khi save (gợi ý: `node.userData` — muse kiểm thấy userData serialize theo node, có test `packages/core/test/userData.test.ts`; ai thợ xác minh lại đường save/load server thật, chọn khoá namespace riêng vd `dunvexAgentOpId`). Áp lại cùng op id mà document đã có node mang dấu đó: bỏ qua tạo mới, vẫn ack như bình thường. Cách tương đương chứng minh được cũng chấp nhận, ghi rõ trong bàn giao. Không đổi hành vi delete/update/note.
2. **Baseline bản cũ theo giờ lưu bản vẽ:** khi chưa có hàng `agent_op_cursors`, mốc khởi tạo = seq lớn nhất trong các op có `created_at` <= `projects.updated_at` của chính bản vẽ đó (DB theo tài khoản; `getUserDb` đã có ở `server/storageServer.mjs`, truyền qua ctx cho `handleAgentOps`); op ghi sau lần lưu cuối của bản vẽ giữ pending, áp đúng 1 lần ở pull đầu. Áp dụng cả đường pull lẫn POST đầu tiên. Kiểm format timestamp hai phía, so bằng thời gian đã parse nếu format khác nhau. Không có hàng document/timestamp không parse được: giữ hành vi hiện tại (baseline max seq) và ghi rõ trong bàn giao. Không sửa hàng cursor đã tồn tại.
3. **Test tự động:** (a) áp cùng op `add_entities` hai lần, lần hai số node không đổi; serialize/restore document rồi áp lại vẫn bỏ qua; (b) bản cũ lưu tại T: op trước T không replay, op sau T pending áp 1 lần; (c) thiếu hàng document thì fallback baseline max seq; (d) test TASK-53 cũ vẫn PASS. Chạy test liên quan + `npx tsc --noEmit` + Biome file sửa + `git diff --check`, ghi số thật.
4. **Deploy + kiểm live thật** (tài khoản/bản vẽ test, link test tạm tạo mới rồi thu hồi): profile mới mở bản test không trùng; op add mới áp 1 lần; mô phỏng crash sau lưu trước ack (vd chặn request ack sau khi áp+lưu, chờ hết lease hoặc mở profile mới) rồi mở lại: số node không đổi, mốc ack tự lành; reload/profile mới nữa không trùng; thu hồi link test kiểm 401. Ca legacy baseline kiểm bằng test server tự động (live không dựng được trạng thái legacy sạch), ghi rõ giới hạn này trong bàn giao. Evidence ảnh/log số node trước/sau, tự check màn hình desktop/390 sáng/tối badge không chồng Command.
5. Cập nhật ROADMAP/PLAN + phiếu TASK-53/54 khi bàn giao. TASK-53 chỉ đóng DONE sau khi muse quản lý kiểm chéo TASK-54 đạt; TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật).

## Ngoài phạm vi
- OTP, điện thoại/Safari thật, TASK-45 large/TASK-47, tính năng 2D mới, đổi giao diện badge.
- Không sửa bản vẽ thật Phối cảnh 3D/mặt bằng dự án, không xoá Dự án 2/3, không đụng link MCP thật, không lộ token/mật khẩu/OTP.
- Không đưa dữ liệu/mốc agent-op vào server Go. Không hồi tố hàng cursor đã baseline.

## Nghiệm thu
- Áp lại cùng op add sau crash-sau-lưu-trước-ack: số node giữ nguyên (số thật + evidence), ack/mốc lành.
- Op chờ ghi sau lần lưu cuối của bản cũ: áp đúng 1 lần ở pull đầu; op lịch sử trước lần lưu cuối không replay (test tự động ghi số).
- Profile mới/reload không trùng, thu hồi link test 401; diff đúng phạm vi agent-op + docs/evidence.
- Tự check màn hình live sau deploy, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước: file đang sửa/test/commit/điểm kẹt/bước tiếp. Mất kết nối Muse app thì muse quản lý sẽ check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34.

## Duyệt commit/push/deploy
[TASK54-APPROVE-20261224-2025] Muse quản lý duyệt ai thợ sửa code khép 2 khe agent-op phía CAD (idempotent add theo op id + baseline bản cũ theo giờ lưu bản vẽ) + test + commit/push dev + deploy frontend/server CAD + kiểm health/version/rollback + kiểm live profile mới/crash-sau-lưu/thu hồi link test. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
