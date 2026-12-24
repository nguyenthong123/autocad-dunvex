# TASK-53 — Chống trùng agent-op khi đổi máy/profile trình duyệt

Trạng thái: DONE — muse quản lý kiểm chéo đạt 24/12/2026 ~20:47 ICT sau khi TASK-54 khép 2 khe.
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

## BÀN GIAO (ai thợ, 24/12/2026 đêm) — CHỜ REVIEW
- Push nền trước: `249e1cda..6d5f438a` lên origin/dev EXIT 0, cây sạch, branch dev.
- Nguyên nhân: cursor chỉ ở localStorage (`dunvex_agent_ops_cursor:<user>:<doc>` trong `packages/builder/src/agentOpsSync.ts`), profile/máy mới cursor=0 pull lại toàn bộ op và áp lên document đã chứa op đó.
- Cách sửa ít xâm lấn nhất (không server Go, không đổi format document): bảng `agent_op_cursors(account_id,doc_id,applied_seq,claim_client,claim_until)` trong auth.sqlite phía CAD (`server/agentOps.mjs`). Pull trả op sau `max(localCursor, appliedSeq)` kèm `appliedSeq/claimed`; app áp từng op, `doc.save()` xong mới ack `POST /api/agent-ops/ack` (chỉ JWT app, link MCP ack bị 403, monotonic + cap maxSeq) rồi mới qua op tiếp, lỗi giữa chừng mốc dừng ở op xong cuối. Hai tab/profile: pull claim lease 30s theo clientId/tab, tab khác nhận `claimed:true` rỗng, ack gia hạn lease. Bản cũ chưa có mốc: khởi tạo `appliedSeq=max seq` hiện có của doc (lịch sử đã trong bản vẽ đã lưu không replay); op POST đầu tiên sau nâng cấp đặt baseline=max seq cũ trước insert nên op mới vẫn pending áp đúng 1 lần. Client (`packages/storage/src/agentOps.ts` ackAgentOp/clientId/appliedSeq, persist async; `packages/builder/src/agentOpsSync.ts` clientId/tab, ack sau save, heal-ack khi local>applied) giữ local cursor làm dự phòng, ack mất thì lần pull sau heal.
- Giới hạn còn lại ghi thật: tab chết sau áp+lưu nhưng trước ack và hết lease 30s thì tab khác có thể áp lại op đó; op ghi trước lần pull đầu tiên sau nâng cấp mà chưa từng được áp sẽ bị coi là lịch sử đã lưu (đánh đổi để không trùng bản vẽ thật, đúng yêu cầu khởi tạo an toàn của phiếu).
- Test số thật: `npx rstest packages/builder/test/agentOpsSync.test.ts packages/storage/test/agentOps.test.ts` 6/6 PASS; `node --test server/test/agentOps.test.mjs` 3/3 PASS (profile mới cursor0 không replay, claim 2 tab, ack MCP 403, ack bogus không nhảy mốc, legacy không replay + op mới pending, ack giữa chừng pull lại đúng op còn thiếu); `npx tsc --noEmit` exit 0; Biome 5 file exit 0; `git diff --check` exit 0.
- Commit/push code: `eace0e3f` push `6d5f438a..eace0e3f` origin/dev EXIT 0 (5 file code/test). Commit docs/evidence bàn giao này ghi SHA trong báo cáo gửi quản lý.
- Deploy: `FORCE_BUILD=1 bash scripts/deploy-vps.sh` DEPLOY_EXIT 0, release `20261224_130624_eace0e3f`, rollback `20261224_123918_8ddc4a10` (`bash scripts/deploy-vps.sh --rollback` rồi `bash scripts/deploy-mcp.sh`), version/deploy-version khớp full SHA `eace0e3ffec4c40f3d2edfe44b014323dbb95b30`, recents 12 bản vẽ nguyên vẹn, LLM proxy 401 đúng kỳ vọng. `scripts/deploy-mcp.sh` MCP_EXIT 1 do health race Caddy chưa nhận 443 như TASK-52; kiểm lại `https://136.66.95.155.sslip.io/health` HTTP 200 `{"status":"ok"}`, version `eace0e3f`.
- Kiểm live thật (evidence `docs/tasks/TASK-53-evidence/` 4 PNG + live-log.txt, ai thợ tự xem desktop-light + phone-dark): baseline bản test `TASK51-agent-op-test` node=4 [folder, TASK51-rect, TASK51-text, TASK51-rect trùng]; profile Chrome mới A không cursor local mở bản vẽ badge đã cập nhật, node sau=4 không đổi, pull cursor0 ops rỗng appliedSeq=8. Dọn trùng chỉ bản test: giữ folder+1 rect, xoá 2 node trùng, node=2 đúng trạng thái cuối TASK-51. Link test tạm `TASK53-agent-op-test` scope write tạo mới (không log token): profile mới B node=2, ghi op add TASK53-rect seq=9 áp đúng 1 lần badge đã thêm 1, node=3, pull cursor0 rỗng appliedSeq=9, reload node=3 không trùng; profile mới C/D desktop1280/390 sáng/tối node=3 không trùng, badge gap12 overlap=false overflowX=false, sáng bg rgb(255,255,255)/chữ rgb(51,51,51), tối bg rgb(31,31,31)/chữ rgb(255,255,255). Xoá TASK53-rect bằng op seq=10 node về 2. Thu hồi link test: post op sau thu hồi 401 unauthorized, pull bằng link cũ 401. Không đụng bản vẽ/link thật, không xoá Dự án 2/3. Lần desktop-light đầu dính timing select theme (ảnh tối), chạy lại profile mới D set light trước khi mở đạt theme=light số trên.
- ROADMAP TASK-53 → WAITING_REVIEW, PLAN thêm mục Cập nhật TASK-53; TASK-46 vẫn WAITING_REVIEW.
- CHƯA KIỂM: điện thoại/Safari thật, OTP đúng mã hộp thư thật (nợ TASK-46, ngoài phiếu). Dừng CHỜ REVIEW, không tự kết ĐẠT/DONE.

## KIỂM CHÉO (muse quản lý, 24/12/2026 ~20:24 ICT) — phần chính ĐẠT, chưa đóng DONE
- Tự kiểm: diff `eace0e3f` đúng 5 file agent-op phía CAD (không server Go), docs `fe3290fc` chỉ ROADMAP/PLAN/phiếu/evidence, HEAD=origin/dev=`fe3290fc`, cây sạch; chạy lại rstest 6/6 + node server 3/3 PASS, tsc exit 0; live health 200, version `eace0e3f`; tự xem evidence desktop-light + phone-dark khớp live-log (profile mới 4→4, dọn trùng 4→2, op seq9 áp 1 lần, xoá seq10, thu hồi 401).
- Hai giới hạn bàn giao tự ghi là lỗi thật khép được rẻ: (1) crash sau lưu trước ack + hết lease có thể áp lại `add_entities` gây trùng; (2) op chờ chưa áp trước pull/POST đầu sau nâng cấp bị baseline max seq nuốt, mất op lặng lẽ. Mở TASK-54 khép cả hai; TASK-53 giữ WAITING_REVIEW, đóng DONE sau khi TASK-54 kiểm chéo đạt. Cảnh báo giữ nguyên tới lúc đó: không mở bản vẽ thật bằng profile/máy mới nếu vừa có op agent chưa chắc đã áp; mở profile mới trên bản đã áp hết thì đã an toàn theo kiểm live.

## Cập nhật TASK-54 (ai thợ, 24/12/2026 đêm) — chờ kiểm chéo
- TASK-54 đã thi công khép 2 giới hạn trên, deploy cbad4407, live crash-sau-lưu-trước-ack node không trùng + ack tự lành, evidence docs/tasks/TASK-54-evidence/, BÀN GIAO cuối phiếu TASK-54 CHỜ REVIEW. TASK-53 chỉ đóng DONE sau muse quản lý kiểm chéo TASK-54 đạt.

## ĐÓNG DONE (muse quản lý, 24/12/2026 ~20:47 ICT)
- TASK-54 kiểm chéo ĐẠT (chi tiết cuối phiếu TASK-54): crash sau lưu trước ack hết lease profile mới không trùng + ack tự lành, baseline legacy theo giờ lưu giữ op chờ. TASK-53 + TASK-54 đóng DONE, gỡ cảnh báo mở bản vẽ thật bằng profile/máy mới. CHƯA KIỂM điện thoại/Safari thật + OTP hộp thư thật thuộc nợ TASK-46.

## Kiểm chéo muse quản lý (24/12/2026 đêm) — DONE
TASK-54 khép 2 khe còn lại đã kiểm chéo ĐẠT (xem phiếu TASK-54), đóng TASK-53 DONE. CHƯA KIỂM điện thoại/Safari thật + OTP hộp thư thật thuộc nợ TASK-46.
