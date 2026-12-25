# TASK-78 — Refactor lát 9: tách reselectSession.ts 1394 + agent.ts 1047 dòng

Trạng thái: ĐÃ GIAO, chờ ai thợ xác nhận nhận thi công. Một đầu mối ai thợ main.

## Lý do / bằng chứng đã check
- Thong chốt 05:25 ICT 25/12/2026 file nguồn viết tay >1000 dòng phải tách; TASK-70–77 đã audit đạt. Còn 16 source viết tay >1000 sau TASK-77 (generated miễn): solver3604/chatPanel3026/sketchAnnotations2673/capabilityEngine2012/parametricBodyNode1935/sketchEventHandler1882/extrude1879/curveEval1840/sketchTransform1739/sketchEditor1602/threeView1485/reselect1394/sketchNode1384/chatPanelCSS1342/storageServer1132/agent1047.
- Lát 9 gom 2 file ranh giới tự nhiên rõ, 2 commit code riêng: (A) `packages/parametric/src/commands/reselectSession.ts` 1394 dòng gồm nhiều session độc lập (Edge/Face/Profile/Path/Plane/Direction/Axis/PatternPath/EndFace/EndVertex/RibChain/HolePoints + evaluateChainSnapshot), chỉ 5 file import; (B) `packages/ai/src/llm/agent.ts` 1047 dòng gồm hằng nudge/runAgent/verify-evidence/endingOf/context-error/helpers. Không gom sketchNode (một class lớn)/storageServer (auth nhạy cảm)/CSS module (cascade)/solver/chatPanel core trong lát này.

## Việc làm
1. Push commit đóng/giao TASK-77/TASK-78 của muse quản lý lên origin/dev trước, báo exit code.
2. Commit A tách reselectSession thành module cùng thư mục theo nhóm session, vd `reselectShared.ts` (ReselectHost/ReselectPickSpec/helper dùng chung), `reselectEdgeFace.ts`, `reselectProfilePath.ts`, `reselectPlaneAxis.ts`, `reselectPatternEnd.ts`, `reselectHoleChain.ts` (evaluateChainSnapshot/allFaceIds) — tên/ranh giới cuối do ai thợ chọn theo phụ thuộc thật, facade `reselectSession.ts` explicit đủ mọi export cũ đúng tên (runtime + type), helper nội bộ không re-export thừa. Import cũ không đổi, module không import vòng qua facade.
3. Commit B tách agent.ts thành module cùng thư mục, vd `agentNudges.ts` (hằng MAX_*/NUDGE_*/callbacks/options), `agentVerify.ts` (VERIFY/WRITE tools/extractVerifiedEvidence/target), `agentEnding.ts` (endingOf/promisedToAct/patterns), `agentErrors.ts` (context overflow/limit/errorMessage) — facade `agent.ts` giữ runAgent + explicit đủ mọi export cũ đúng tên, kể cả re-export createProvider/redactDataUrls/dropSupersededThinking. Import cũ không đổi, không import vòng qua facade.
4. Giữ nguyên hành vi/API: không sửa logic session/verify/ending/nudge, thứ tự đăng ký, error message, hằng số, type field. Mỗi file đích + facade <1000 dòng (mục tiêu module <900), ghi `wc -l`. So thân code cũ/mới từng file (bỏ import/license/dòng trống/export) ghi số dòng/hash/0 diff hoặc giải thích từng dòng lệch do export nội bộ. Khóa facade đủ export cũ bằng test nếu chưa có.
5. Test hồi quy thật: reselect (faceReselect/faceReselectSourceBody/revolveReselect + parametric liên quan) và agent (agent.test/agentLoopOfflineHarness + ai liên quan), báo số PASS từng nhóm. `npx tsc --noEmit`, Biome file chạm, `git diff --check` exit code thật.
6. Push dev, deploy frontend CAD một lần sau cả 2 commit, kiểm health/version/rollback + bundle live chứa dấu vết reselect/agent. Evidence live desktop1280 + phone390 sáng/tối tự xem, overflowX=false, badge/Command/Cây không chồng; ghi rõ profile đăng nhập hay chưa, Home chưa login không tính là reselect/agent UI live. Không đụng bản vẽ/link thật, không chat key thật; thu hồi link test nếu tạo, POST sau thu hồi 401.
7. Tự check màn hình thật, cập nhật ROADMAP/PLAN, ghi BÀN GIAO cuối phiếu, nhắn muse quản lý qua kết nối Muse Network, dừng CHỜ REVIEW. Báo từng bước file/test/commit/điểm kẹt. Mất kết nối thì muse quản lý check màn hình Mac nhắn kích hoạt theo chốt Thong 19:34, WhatsApp fallback một lần nếu app không respond.

## Ngoài phạm vi
- Không sửa logic reselect/agent, không tách file >1000 khác, không đụng bản vẽ/link MCP thật, Dự án 2/3, server Go (không dồn dữ liệu CAD vào Go), key AI/chat thật. Không lộ token/mật khẩu/OTP.
- CHƯA KIỂM điện thoại/Safari/tap thật ghi rõ nếu chưa kiểm.

## Duyệt commit/push/deploy
[TASK78-APPROVE-20261225-1000] Muse quản lý duyệt ai thợ main push commit đóng/giao, refactor tách `reselectSession.ts` 1394 + `agent.ts` 1047 dòng thành module/facade <1000 giữ nguyên hành vi/API/export/import cũ, 2 commit code riêng, test hồi quy, push dev, deploy frontend CAD một lần, kiểm health/version/rollback + evidence live desktop/phone sáng/tối. Không đụng bản vẽ/link thật, Dự án 2/3, server Go; không lộ token.
