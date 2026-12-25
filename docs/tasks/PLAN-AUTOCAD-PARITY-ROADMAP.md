# Kế hoạch hoàn thiện Dunvex CAD so với AutoCAD

Ngày lập: 24/12/2026
Người lập/quản lý: muse quản lý
Người thực thi chính: ai thợ
Chủ dự án chốt hướng: anh Thong

## Vai trò bắt buộc

### muse quản lý
- Nắm kế hoạch tổng, thứ tự ưu tiên và trạng thái từng phiếu.
- Kiểm code/màn hình/live trước khi giao việc; viết phiếu hẹp có bằng chứng, phạm vi, ngoài phạm vi và tiêu chí nghiệm thu.
- Giao việc cho ai thợ qua kết nối Muse Network, theo dõi từng bước, không để hai AI đứng yên khi còn việc đã chốt.
- Kiểm chéo độc lập mọi bàn giao: đọc diff/commit/phiếu, chạy lại test cần thiết, kiểm live và test thật trên trình duyệt sau deploy bằng cách load lại tab.
- Tự duyệt deploy khi kiểm chéo đạt; chỉ hỏi anh Thong khi có quyết định thuộc về anh, dữ liệu thật, đăng nhập/mật khẩu, hoặc điểm kẹt chỉ anh xử lý được.
- Báo anh ngắn gọn: đang làm gì, đã kiểm gì, chưa kiểm gì, chờ ai/cái gì, bước tiếp.
- Trực tiếp phụ trách phần server Go khi anh Thong chốt; không giành phần UI CAD của ai thợ trừ khi ai thợ kẹt và anh đồng ý.

### ai thợ
- Nhận một phiếu hẹp tại một thời điểm, sửa code/test trong phạm vi phiếu.
- Báo muse quản lý theo từng bước: bước đang làm, file đang sửa, test đã chạy/kết quả, commit, điểm kẹt, bước tiếp. Không báo trạng thái chung chung.
- Tự kiểm màn hình thật khi làm xong; ghi BÀN GIAO ở cuối phiếu và nhắn báo cáo cho muse quản lý, không chỉ ghi file.
- Commit/push/deploy theo phê duyệt trong phiếu; ghi rõ release, health/version, rollback và phần CHƯA KIỂM.
- Không tự mở rộng scope, không tự đóng DONE, không đụng dữ liệu thật/token/mật khẩu ngoài phạm vi.
- Nếu mất kết nối Mac/máy không tới được: nhắn WhatsApp báo anh Thong chạy lại máy tính.

## Nguyên tắc nghiệm thu chung
- Một phiếu = một nhóm lỗi/tính năng hẹp; xong phiếu này mới sang phiếu tiếp.
- Test bằng hành động thật trên trình duyệt sau deploy: load lại tab, đăng nhập tài khoản test khi cần, thao tác như người dùng, kiểm desktop/điện thoại, sáng/tối khi phiếu chạm giao diện.
- Số liệu/kích thước/đối tượng phải đối chiếu được; không relay claim của ai thợ thành kết quả đã kiểm.
- Phần chưa kiểm thật phải ghi CHƯA KIỂM, không gọi là xong.
- File dùng lại được giữ có tổ chức; file test/dùng một lần xoá sau khi xong; không lộ token/mật khẩu/secret trong phiếu, log hay báo cáo.

## Kiến trúc lưu trữ — chốt của anh Thong 24/12/2026

Anh Thong chốt 19:25 ICT 24/12/2026: bản vẽ CAD lưu ở VPS chứa web CAD, không dồn dữ liệu vào server Go; không dồn dữ liệu/tải của 2–3 dự án vào một chỗ, sau này server Go chịu không nổi. Hai AI không làm ngược chốt này.

Hiện trạng đã kiểm chứng trên code 24/12/2026 (đúng chốt, giữ nguyên):
- Nội dung bản vẽ (projects.document_json, thumbnail, cad_entities, project_snapshots, recents) nằm ở server Node CAD `server/storageServer.mjs`, SQLite riêng từng tài khoản `DATA_DIR/users/<account>/dunvex_cad.sqlite` trong volume `chili3d-data` của compose CAD. Agent-ops (`agent_ops`) và link MCP phía CAD (`mcp_links`, `mcp_link_secrets` mã hoá) nằm trong `DATA_DIR/auth.sqlite` của cùng server CAD.
- Server Go `sever_vps` chỉ giữ phần nhẹ của CAD trong `master.db`: `cad_accounts`, `cad_sessions`, `cad_connections`, `cad_otp`, `cad_mcp_links` (hash token) — tài khoản/xác thực/OTP/profile/đổi mật khẩu/quản trị. Go không giữ nội dung bản vẽ, thumbnail hay agent-op; CAD gọi Go qua HTTPS `CAD_GO_AUTH_URL` để xác thực.
- Tách tiến trình/DB giữa các dự án: CAD (container web + storage-api Node, DB SQLite riêng), web app v2 + Go, app cũ dunvex.com (SQLite riêng). App cũ và web v2 đang chung một VPS vật lý nhưng khác tiến trình/DB; chưa xác nhận CAD có chung máy vật lý với Go/web hay không (host deploy nằm trong cấu hình triển khai).

Nguyên tắc bắt buộc từ nay:
- Không chuyển/lưu nội dung bản vẽ, thumbnail, agent-op, snapshot CAD vào server Go hay DB web app. Tính năng CAD mới cần lưu dữ liệu nặng thì lưu phía CAD.
- Go chỉ nhận phần nhẹ: tài khoản, xác thực, OTP, phiên, link MCP (hash), quản trị. Muốn thêm dữ liệu CAD vào Go phải có chốt mới của anh Thong.
- Khi tải/dữ liệu lớn dần: tách máy/volume cho CAD trước, không dồn thêm dự án vào server Go; đo tải thật trước khi kết luận cần tách máy vật lý.

## Thứ tự thực hiện

### Giai đoạn 0 — Nền tảng agent và đóng tồn đọng
1. TASK-49: link MCP lưu/copy lại sau reload, tab tự nối không cần `?bridge=remote`, presence khai báo rõ account/document/sync, tool `check_connection`. **DONE tại TASK-50 (24/12/2026): thu hồi link test, copy/agent HTTP 401, presence Dự án 3→Dự án 1; còn desktop sáng/điện thoại/Safari.**
2. Đóng/kiểm chéo TASK-45–48, cập nhật ROADMAP đúng trạng thái, sửa hết lỗi typecheck để build không phải bỏ qua kiểm tra kiểu. **TASK-50 đã rà: TASK-45 profile + TASK-48 DONE; TASK-45 large-drawing, TASK-46, TASK-47 giữ WAITING_REVIEW vì nghiệm thu thật còn nợ ghi trong phiếu; typecheck đã sửa ở `5a86d6ac`, TASK-50 tsc exit 0. TASK-50 DONE sau kiểm chéo muse quản lý 24/12/2026.**
3. Nghiệm thu thật các phiếu cũ còn WAITING_REVIEW theo nhóm: 17, 18, 24, 28, 29, 31, 32, 33, 34, 40; đạt thì đóng, chưa đạt tách phiếu sửa hẹp.
4. Chốt/đóng hoặc làm tiếp TASK-20, 21, 22, 23, 25, 26, 39 theo hướng hiện tại: agent ngoài qua MCP là chính, AI Assistant trong bản vẽ đã ẩn.

### Giai đoạn 1 — Vẽ 2D chuẩn AutoCAD
5. Lệnh vẽ/sửa 2D: line, polyline, circle, arc, rectangle, spline, point; move, copy, rotate, scale, mirror, offset, trim, extend, fillet, chamfer, explode, join, array.
6. Bắt điểm Osnap, Ortho, Polar, Grid/Snap, nhập kích thước/góc chính xác, command line và phím tắt nhất quán.
7. Layer: tạo/xoá/đổi tên, màu, kiểu nét, độ dày nét, bật/tắt, đóng băng, khoá, in/không in, layer hiện hành.
8. Block: tạo block, chèn, sửa, thuộc tính, block động cơ bản; xref gắn file ngoài, reload, bind/detach.
9. Dimension/annotation: linear, aligned, angular, radius, diameter, ordinate, leader, text/mtext, bảng, style kích thước/chữ.
10. Hatch/gradient, boundary, tô vật liệu 2D; wipeout và thứ tự hiển thị.
11. Layout/paper space, viewport, tỉ lệ in, plot style, xuất PDF đúng khổ/tỉ lệ/nét.
12. DWG/DXF tương thích: mở/lưu/xuất, giữ layer/block/dimension/hatch/text, kiểm bằng file mẫu thật và mở lại đối chiếu.

### Giai đoạn 2 — 3D và hình học
13. Solid/surface/mesh ổn định: extrude, revolve, sweep, loft, shell, fillet/chamfer 3D.
14. Boolean union/subtract/intersect đúng thể tích, báo lỗi rõ khi không giao nhau, hậu kiểm sau thao tác.
15. Chọn đối tượng/chi tiết nhỏ chính xác, hết z-fighting, cây đối tượng không nhảy/lag.
16. Vật liệu, ánh sáng, đổ bóng, mặt cắt, đo khoảng cách/diện tích/thể tích/BOM.

### Giai đoạn 3 — Hiệu năng, plugin, cộng tác
17. Bản vẽ lớn 1k/10k/50k đối tượng: đo fps/RAM thật trên trình duyệt, BVH picking, LOD/pattern wiring, worker meshing/Boolean, rebase toạ độ.
18. Đồng bộ/lưu trữ tin cậy: autosave, offline, hai máy, xung đột phiên bản, khôi phục, không mất dữ liệu khi đóng tab.
19. Plugin/API: manifest, quyền, version, nạp plugin thật, API cho agent ngoài, audit log/rate limit/xác nhận ghi.
20. Cộng tác: chia sẻ bản vẽ, quyền xem/sửa, bình luận, lịch sử phiên bản, nhiều người cùng sửa có kiểm soát xung đột.
21. Bảo mật/vận hành VPS: hardening, backup/restore đã kiểm thật, giám sát health, rollback.

## Cách chạy vòng việc
1. muse quản lý chọn phiếu tiếp theo trong kế hoạch, kiểm hiện trạng code/live, viết/cập nhật phiếu.
2. Giao ai thợ một phiếu; ai thợ báo từng bước và bàn giao CHỜ REVIEW.
3. muse quản lý kiểm chéo độc lập + test thật trình duyệt sau deploy.
4. Đạt: duyệt/đóng, cập nhật ROADMAP/kế hoạch, giao phiếu tiếp ngay.
5. Chưa đạt: ghi bằng chứng lỗi, giao lại phiếu sửa hẹp trong cùng lượt.
6. Mất kết nối: ai thợ nhắn WhatsApp anh Thong; muse quản lý ghi rõ đang chờ máy, không suy ra ai thợ đứng yên.

## Trạng thái khi lập kế hoạch
- TASK-49 đã có phiếu riêng và đang thực hiện; các giai đoạn sau chưa giao đồng loạt, chỉ giao từng phiếu hẹp theo thứ tự trên.

## Cập nhật TASK-50 (24/12/2026)
- Giai đoạn 0 mục 1 xong; mục 2 đã rà đóng một phần như trên. Việc kế theo thứ tự: TASK-51 nghiệm thu UI tự áp agent-op của TASK-46 trên bản vẽ test, rồi nghiệm thu nhóm WAITING_REVIEW cũ 17, 18, 24, 28, 29, 31, 32, 33, 34, 40 và các nợ TASK-45 large/TASK-46/TASK-47 bằng phiếu hẹp; không tự mở giai đoạn 1 trước khi quản lý giao.

## Cập nhật TASK-51 (24/12/2026) — DONE sau kiểm chéo muse quản lý
- UI tự áp agent-op của TASK-46 đã nghiệm thu live trên bản vẽ test `TASK51-agent-op-test`: add seq=6 nodeCount 1→3, update seq=7, delete seq=8 nodeCount 3→2, reload sau từng op không trùng, cursor cuối 8, pull cuối 0; desktop/390 sáng/tối overflowX=false; link test thu hồi UI 2 bước, link cũ 401. Evidence `docs/tasks/TASK-51-evidence/`.
- TASK-46 vẫn WAITING_REVIEW: còn OTP đúng mã hộp thư thật + điện thoại/Safari thật. Việc kế chờ quản lý giao phiếu hẹp (nhóm WAITING_REVIEW cũ 17, 18, 24, 28, 29, 31, 32, 33, 34, 40 và nợ TASK-45 large/TASK-47); không tự mở giai đoạn 1.
- Đóng TASK-51 DONE 24/12/2026 sau audit độc lập (diff docs/evidence, evidence khớp số, test chạy lại 9/9 + 6/6 + tsc 0). Badge đồng bộ chồng Command/khó đọc theme tối xác nhận trên evidence, giao TASK-52 sửa hẹp ngay; sau TASK-52 mới tới nhóm WAITING_REVIEW cũ/nợ TASK-45 large/TASK-47.

## Cập nhật TASK-52 (24/12/2026) — WAITING_REVIEW
- Badge đồng bộ agent (`packages/builder/src/agentOpsSync.ts`) sửa hẹp: bottom 36px trên statusbar/Command (gap đo live 12px), nền `--panel-background-color` đặc + chữ `--foreground-color` (biến cũ `--text-color` không tồn tại nên chữ tối trên nền tối), max-width theo viewport, pointer-events none; giữ nguyên nội dung/logic agent-op/cursor/poll.
- Commit code `8ddc4a10` push dev, deploy release `20261224_123918_8ddc4a10` (rollback `20261224_110701_f901a55d`), health 200, version khớp; live bản vẽ test desktop1280/390 sáng/tối overlap=false, overflowX=false, evidence `docs/tasks/TASK-52-evidence/`. Test rstest liên quan 8/8, tsc 0.
- TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật). Việc kế chờ muse quản lý review TASK-52 rồi giao phiếu hẹp tiếp (nhóm WAITING_REVIEW cũ/nợ TASK-45 large/TASK-47); không tự mở giai đoạn 1.

## Vận hành vòng việc — khắc phục mất kết nối ai thợ (chốt anh Thong 19:34 ICT 24/12/2026)
- Nguyên văn chốt: "Ứng dụng muse lâu lâu lại bị mất kết nối, để khắc phục, khi bạn nhận được, bạn check màn hình máy tính, nhắn vào app muse để kích hoạt lại nha, như vậy mới không làm dán đoạn công việc". Mục này thay cách xử lý mất kết nối ở "Cách chạy vòng việc" mục 6.
- Khi ai thợ báo node_offline/mất kết nối Muse–Mac, hoặc đã nhắc qua kết nối Muse Network mà vẫn không xác nhận nhận việc/không có bằng chứng hoạt động mới: muse quản lý tự SSH Tailscale vào Mac, check màn hình thật bằng accessibility (AX readback; screencapture qua SSH không dùng được), xác minh đúng app Muse khung chat "ai thợ" (window 1, AXTextArea "Nhắn tin", AXEnhancedUserInterface=true), project/phiếu đang chạy, input trống hay có text dở, hàng đợi.
- Đúng khung + input trống: nhắn một prompt kích hoạt ngắn kèm tag duy nhất + phiếu hiện tại, yêu cầu xác nhận kết nối đã lại, báo bước đang làm, tiếp tục thi công; paste UTF-8 (LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8), đọc lại toàn bộ, Enter ngay, re-read frame xác nhận prompt hiện + input trống + ai thợ đang respond mới coi là đã kích hoạt. Không nhắn trùng khi chưa xác nhận gửi, không ghi đè text dở, không nhắn vào Zalo/Telegram/Messages/email/ô tìm kiếm/khung muse quản lý.
- App không mở/khung không đúng/không đọc được màn hình: thử mở app Muse qua SSH rồi kiểm lại; vẫn không được thì nhắn WhatsApp ai thợ đúng cuộc trò chuyện (ô soạn tin); vẫn kẹt mới báo anh Thong ở WhatsApp rõ điểm kẹt + cần anh làm gì.
- Quy trình này nằm trong vòng kiểm cad-ticket-watch 3 phút; đang làm thật bình thường thì không chèn prompt kích hoạt.
- Đêm 24/12/2026 anh Thong đi ngủ, không ở gần máy, đã cài máy tính không khoá màn hình: vòng việc tự chạy cả đêm, rớt kết nối tự check màn hình + nhắn kích hoạt như trên, chỉ nhắn WhatsApp báo vấn đề thật/kẹt cần anh, không chờ anh xử lý mới làm tiếp phần tự làm được.

## Cập nhật TASK-52 DONE + TASK-53 (24/12/2026 đêm)
- Muse quản lý kiểm chéo TASK-52 đạt (evidence 4 ảnh tự xem, test chạy lại 8/8 + tsc 0, live health/version khớp 8ddc4a10), đóng DONE.
- Phát hiện chặn chất lượng: cursor agent-op chỉ lưu localStorage theo profile (`dunvex_agent_ops_cursor:<user>:<doc>`), profile Chrome mới cursor=0 đã áp lại 3 op cũ lên bản vẽ test gây trùng node. Đổi máy/profile/xoá storage trên bản vẽ thật cũng sẽ trùng. Giao ngay TASK-53 chống trùng phía server/document CAD (không dồn vào server Go) trước nhóm WAITING_REVIEW cũ/nợ TASK-45 large/TASK-47.

## Cập nhật TASK-53 (24/12/2026 đêm) — WAITING_REVIEW
- Mốc agent-op đã áp chuyển phía server CAD: bảng `agent_op_cursors(account_id,doc_id,applied_seq,claim_client,claim_until)` trong auth.sqlite CAD (không server Go), pull theo max(local,appliedSeq), ack `POST /api/agent-ops/ack` sau áp+lưu từng op, claim lease 30s/tab chống 2 tab áp trùng, bản cũ khởi tạo mốc=max seq cũ (op POST đầu tiên sau nâng cấp đặt baseline=max cũ nên op mới vẫn pending). Giới hạn còn lại: tab chết sau áp+lưu nhưng trước ack và hết lease thì tab khác có thể áp lại; op ghi trước lần pull đầu tiên sau nâng cấp mà chưa từng áp sẽ bị coi là lịch sử đã lưu.
- Commit `eace0e3f` push dev, deploy release `20261224_130624_eace0e3f` rollback `20261224_123918_8ddc4a10`, health 200 version khớp; live profile mới không áp lại (node 4→4, pull cursor0 rỗng appliedSeq=8), dọn trùng bản test TASK51 4→2, op mới seq9 áp đúng 1 lần reload/profile mới không trùng, xoá seq10, thu hồi link test 401, desktop1280/390 sáng/tối gap12 overlap/overflow false, evidence `docs/tasks/TASK-53-evidence/`. Test rstest 6/6 + node server 3/3 + tsc 0.
- TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật). Chờ muse quản lý kiểm chéo TASK-53 rồi giao phiếu hẹp tiếp; không tự mở giai đoạn 1.

## Cập nhật TASK-53 kiểm chéo + TASK-54 (24/12/2026 đêm)
- Muse quản lý kiểm chéo TASK-53 phần chính ĐẠT (diff đúng phạm vi CAD, test chạy lại 6/6+3/3, tsc 0, live health 200 version `eace0e3f`, evidence tự xem khớp số profile mới không trùng/op mới 1 lần/thu hồi 401) nhưng chưa đóng DONE: 2 giới hạn tự ghi là lỗi thật khép được rẻ — crash sau lưu trước ack hết lease áp lại `add_entities` gây trùng; op chờ chưa áp trước pull/POST đầu sau nâng cấp bị baseline max seq nuốt mất lặng lẽ.
- Giao TASK-54 khép cả hai (đóng dấu op id vào node/userData, áp lại bỏ qua; baseline bản cũ theo `projects.updated_at`, op sau lần lưu cuối pending áp 1 lần), duyệt `[TASK54-APPROVE-20261224-2025]`, dừng CHỜ REVIEW. TASK-53 đóng DONE sau TASK-54 đạt kiểm chéo. TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật).

## Cập nhật TASK-54 (24/12/2026 đêm) — WAITING_REVIEW
- Khép 2 khe TASK-53 phía CAD (không server Go): (1) add_entities đóng dấu op id vào node.userData.dunvexAgentOpId lưu cùng document, áp lại cùng op id bỏ qua tạo mới vẫn ack bình thường; (2) baseline bản cũ chưa có hàng cursor = seq lớn nhất có created_at <= projects.updated_at của chính bản vẽ (DB CAD theo tài khoản qua getUserDb, so timestamp đã parse, cả pull lẫn POST đầu; thiếu hàng document/không parse được fallback baseline max seq TASK-53; không hồi tố hàng cursor đã có).
- Commit cbad4407 push dev, deploy release 20261224_133243_cbad4407 rollback 20261224_130624_eace0e3f, health 200 version khớp; live bản test profile mới node 2 không replay, op add seq11 áp 1 lần node 3 dấu op id có trong document đã lưu, mô phỏng crash chặn ack seq12 áp+lưu node 4 appliedSeq còn 11, hết lease profile mới badge bỏ qua trùng node vẫn 4 crash-rect=1 ack lành appliedSeq=12, desktop1280/390 sáng/tối gap12 overlap/overflow false, xoá seq13 node về 2, thu hồi link test post/pull 401, evidence docs/tasks/TASK-54-evidence/. Test node server agentOps 5/5 + rstest liên quan 10/10 + tsc 0. Ca legacy baseline kiểm bằng test server tự động (live không dựng trạng thái legacy sạch).
- TASK-53 giữ WAITING_REVIEW, đóng DONE sau TASK-54 đạt kiểm chéo. TASK-46 vẫn WAITING_REVIEW (OTP hộp thư thật + điện thoại/Safari thật). Chờ muse quản lý kiểm chéo rồi giao phiếu hẹp tiếp; không tự mở giai đoạn 1.

## Cập nhật TASK-53+54 DONE + TASK-55 (24/12/2026 đêm)
- Muse quản lý kiểm chéo TASK-54 ĐẠT: diff cbad4407 đúng 6 file agent-op phía CAD không Go, chạy lại node server 5/5 + rstest liên quan 8/8 + tsc 0, live health 200 version cbad4407, tự xem evidence desktop-light/phone-dark khớp live-log crash seq12 node 4→4 crash-rect=1 ack lành applied12, xoá seq13 node2, thu hồi 401. Đóng TASK-53 + TASK-54 DONE, gỡ cảnh báo mở bản vẽ thật bằng profile/máy mới. Giới hạn: legacy baseline chỉ test server; xoá tay node mang dấu op id trước ack lành thì áp lại tạo lại. CHƯA KIỂM điện thoại/Safari thật + OTP hộp thư thật (TASK-46).
- Giao TASK-55 nghiệm thu TASK-47 trong bản vẽ test live 390px sáng/tối (toolbar dưới cuộn ngang tới nút cuối, bấm được, không tràn ngang, badge/Command không chồng; desktop 1280 không đổi), lỗi thì sửa hẹp + deploy, duyệt `[TASK55-APPROVE-20261224-2050]`, dừng CHỜ REVIEW. Điện thoại/Safari thật vẫn CHƯA KIỂM ghi rõ.

## Cập nhật TASK-54 DONE + TASK-53 DONE + TASK-55 (24/12/2026 đêm)
- Muse quản lý kiểm chéo TASK-54 ĐẠT: diff code `cbad4407` đúng 6 file agent-op phía CAD (không Go), docs `d7ae1573` chỉ ROADMAP/PLAN/phiếu/evidence; tự chạy lại node server agentOps 5/5 + rstest agentOpsApply/agentOpsSync/storage 8/8 + tsc exit 0; health live HTTP 200, dist version `cbad4407`; tự xem evidence desktop-light (cây folder+TASK51-rect+TASK54-rect+TASK54-crash-rect đúng 1, badge rõ không chồng Command) + phone-dark (3 rect, badge rõ); live-log khớp số profile mới node 2 không replay, op seq11 áp 1 lần node 3, crash chặn ack seq12 node 4 appliedSeq 11, hết lease profile mới bỏ qua trùng node vẫn 4 crash-rect=1 ack lành 12, xoá seq13 về node 2, thu hồi link post/pull 401, gap12 overlap/overflow false. Ca legacy baseline chỉ test server tự động (ghi thật). Đóng TASK-54 DONE, TASK-53 DONE theo (2 khe đã khép). Cảnh báo mở bản vẽ thật bằng profile/máy mới hết hiệu lực trong phạm vi đã nghiệm thu; CHƯA KIỂM điện thoại/Safari thật + OTP hộp thư thật (TASK-46 WAITING_REVIEW).
- Xếp TASK-56 nghiệm thu live TASK-17 sau TASK-55 nghiệm thu TASK-47 toolbar 390px, trên bản vẽ/tài khoản test (Home mở đúng dự án, cây ẩn/hiện hàng loạt + gom nhóm, BOM/TK/LI + CSV/copy) trước nhóm WAITING_REVIEW cũ còn lại; không cần key/bản vẽ thật, không tự mở giai đoạn 1.

## Cập nhật TASK-55 (24/12/2026 đêm) — WAITING_REVIEW
- Push 5af07557 origin/dev EXIT 0. Live bản vẽ test TASK51-agent-op-test phone390 sáng/tối: statusbar 1440/390 overflow-x auto cuộn 0→1050→0, nút lỗi cuối/AI bridge tới được, snap-tracking bấm/khôi phục, Command focus, overflowX=false, badge gap12 overlap=false chữ rõ. Acts bản test rỗng nên CHƯA KIỂM acts có dữ liệu live.
- Lỗi thật desktop1280: statusbar 1432/1280 nút lỗi/AI bridge ngoài viewport. Sửa hẹp min-width:0 .left/.left.tip commit 804a620b, test liên quan 37/37 + tsc/Biome/diff-check 0, deploy release 20261224_140002_804a620b rollback 20261224_133243_cbad4407 health/version khớp; live lại desktop1280/1280 nút lỗi 1163-1201 AI bridge 1213-1272, phone390 giữ đạt. Evidence docs/tasks/TASK-55-evidence/. TASK-47 giữ WAITING_REVIEW chờ muse quản lý kiểm chéo; CHƯA KIỂM điện thoại/Safari thật. Không làm TASK-56.

## Cập nhật TASK-55 DONE + giao TASK-56 (24/12/2026 đêm)
- Muse quản lý kiểm chéo TASK-55 ĐẠT: diff 804a620b 1 file CSS 2 dòng, test chạy lại 37/37, live health 200 version 804a620b, tự xem evidence phone/desktop sáng/tối khớp live-log. Đóng TASK-55 DONE.
- TASK-47 giữ WAITING_REVIEW: điện thoại/Safari thật + acts có dữ liệu live CHƯA KIỂM.
- Giao TASK-56 nghiệm thu live TASK-17 Home/cây/BOM trên bản vẽ test, duyệt [TASK56-APPROVE-20261224-2052], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-56 (24/12/2026 đêm) — WAITING_REVIEW
- Nghiệm thu live TASK-17 trên tài khoản/bản vẽ test: Home A/B/A đúng, cây Cha/Con + 1 click mắt ẩn/hiện 3 Lam + ISOLATE/SHOWALL + gom *_copy, BOM scope/tổng 8/9.00m/4.25m²/đơn giá 600.000đ/CSV UTF-8/copy/TK/ribbon đạt. Lỗi phone390 dialog BOM min-width:760px sửa hẹp commit 9b0106e2 test 6/6 deploy release 20261224_145244_9b0106e2 rollback 20261224_140002_804a620b health 200 version khớp, phone390 sáng/tối kiểm lại đạt. Evidence docs/tasks/TASK-56-evidence/.
- CHƯA KIỂM: Array tạo mảng thật, kéo-thả cây, cây phone display:none, điện thoại/Safari thật. TASK-17 giữ WAITING_REVIEW chờ kiểm chéo; TASK-46 vẫn WAITING_REVIEW.

## Cập nhật TASK-56 DONE + giao TASK-57 (24/12/2026 đêm)
- Muse quản lý kiểm chéo TASK-56 ĐẠT: diff 9b0106e2 đúng BOM CSS+test, chạy lại rstest bom 6/6, dist version 9b0106e2, tự xem evidence Home/cây/BOM desktop + phone390 sáng/tối khớp live-log (BOM 8/9.00m/4.25m², phone hộp trong màn overflowX=false overlap=false). Đóng TASK-56 DONE.
- TASK-17 giữ WAITING_REVIEW: Array thật/kéo-thả cây/cây panel phone/Safari thật CHƯA KIỂM. TASK-46 vẫn WAITING_REVIEW.
- Giao TASK-57 nghiệm thu live TASK-18 trên bản vẽ test (click chi tiết nhỏ đồng phẳng trên mặt tường lớn, z-fighting bằng mắt, cây không nhảy khi chọn, hover không lag đo được), duyệt [TASK57-APPROVE-20261224-2215], dừng CHỜ REVIEW; không cần key/bản vẽ thật, không tự mở giai đoạn 1.

## Cập nhật TASK-57 (24/12/2026 đêm) — WAITING_REVIEW
- Nghiệm thu live TASK-18 trên bản vẽ test (tường 3000x1200x370, 5 lam 210x1100x5 đồng phẳng, 61 node): click đúng lam/tường, cây không nhảy (scrollTop ghi số thật), z-fighting sáng/tối không sọc, hover 60,1fps, desktop/phone sáng/tối không tràn/chồng, test 281/281, không lỗi thật nên không sửa code/deploy. Evidence docs/tasks/TASK-57-evidence/.
- CHƯA KIỂM điện thoại/Safari thật + chuột thật + bản vẽ thật; TASK-18/57 WAITING_REVIEW chờ kiểm chéo, không tự mở giai đoạn 1.

## Cập nhật TASK-57 DONE + giao TASK-58 (24/12/2026 đêm)
- Kiểm chéo TASK-57 ĐẠT, đóng DONE; TASK-18 giữ WAITING_REVIEW (chuột thật/bản vẽ thật/Safari CHƯA KIỂM).
- Giao TASK-58 nghiệm thu live TASK-28 (Boolean Cut solid-solid, tool Shell báo lỗi đích danh, đồng bộ chọn viewport/cây) trên bản test, không cần key AI như 24/29/31/33, duyệt [TASK58-APPROVE-20261224-2250], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-58 (24/12/2026 đêm) — WAITING_REVIEW
- Nghiệm thu live TASK-28 bản test đúng kích thước: Shell tool/target bị từ chối đích danh không đổi hình, Boolean Cut solid-solid tạo Boolean1 lỗ xuyên tường, undo/redo/autosave/reload giữ, đồng bộ chọn viewport/cây đúng tên, desktop1280/phone390 sáng/tối không tràn/chồng badge-Command, test 136/136. Không lỗi thật nên không sửa code/deploy; evidence `docs/tasks/TASK-58-evidence/`.
- Panel Subtract phone390 chồng chữ + toast phone, điện thoại/Safari thật, bản vẽ thật CHƯA KIỂM. TASK-28/58 WAITING_REVIEW chờ kiểm chéo, không tự mở giai đoạn 1.

## Cập nhật TASK-58 DONE + giao TASK-59 (24/12/2026 đêm)
- TASK-58 kiểm chéo đạt đóng DONE (Boolean Cut/chọn viewport-cây nghiệm thu live bản test, test tự chạy lại 136/136); TASK-17/18/28/46/47 giữ WAITING_REVIEW.
- TASK-59 sửa hẹp panel Subtract phone390 chồng chữ, duyệt [TASK59-APPROVE-20261224-2330], dừng CHỜ REVIEW; không tự mở giai đoạn 1.


## Cập nhật TASK-59 (25/12/2026) — WAITING_REVIEW
- Panel Subtract phone390 không còn chồng chữ (cap width 90%, wrap thanh đếm/✓/✕, tránh nhãn viewport), deploy `aaad77e7` health 200, phone390/desktop1280 sáng/tối overflow/overlap=false, test 169/169, evidence `docs/tasks/TASK-59-evidence/`. CHƯA KIỂM toast phone Shell/Safari thật; TASK-59/28 WAITING_REVIEW, không tự mở giai đoạn 1.

## Cập nhật TASK-59 DONE + giao TASK-60 (25/12/2026 đêm)
- Kiểm chéo TASK-59 ĐẠT, đóng DONE: diff đúng 3 file panel, tự xem evidence phone390 sáng/tối không chồng chữ + desktop như cũ, live-log khớp panel 353x104/501x63 overlap=false, tự chạy lại commandContext 33/33, live health 200 version `aaad77e7`. TASK-28 giữ WAITING_REVIEW (toast phone Shell/Safari/chuột thật/bản thật CHƯA KIỂM); TASK-17/18/46/47 giữ WAITING_REVIEW.
- Giao TASK-60 nghiệm thu live Array tạo mảng thật (nợ TASK-17 + TASK-34 plan/apply array) trên bản vẽ test: mảng 50 bằng lệnh Array thật, đếm node/bbox, undo đúng 1 bước/redo, autosave/reload, fps, desktop/phone sáng/tối; chạy lại arrayTools test plan tràn biên. Không cần key AI như 24/29/31/33, duyệt [TASK60-APPROVE-20261225-0015], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-61 xếp sau TASK-60 (25/12/2026)
- TASK-61 nghiệm thu live TASK-32 trên bản test xếp sau TASK-60 Array thật, duyệt [TASK61-APPROVE-20261225-0012], chưa giao; không tự mở giai đoạn 1, không cần key AI/bản vẽ thật.

## Cập nhật TASK-60 Array thật — CHỜ REVIEW (25/12/2026 đêm)
- Array thật bản test đạt phần kiểm: 50 lam bbox7450x1100x5 pitch150 gap50, undo/redo/autosave/reload, fps45.4, desktop/phone390 sáng/tối; ca200 fps44.4; arrayTools14/14. Không sửa code/deploy, evidence TASK-60-evidence. TASK-60/17/34 WAITING_REVIEW, TASK-61 chưa giao.

## Cập nhật TASK-60 DONE + giao TASK-61 (25/12/2026 đêm)
- TASK-60 kiểm chéo đạt, đóng DONE: diff docs/evidence không code, tự xem evidence mảng 50 desktop/phone sáng/tối + ca 200, live-log nodes52/bbox7450/pitch150/gap50/undo-redo/reload/fps45.4-44.4, tự chạy arrayTools 14/14, live health ok version aaad77e7. TASK-17/34 giữ WAITING_REVIEW (Safari/chuột thật/tree drag CHƯA KIỂM).
- Giao TASK-61 nghiệm thu live TASK-32 Boolean Cut qua run_program/agent trên bản test, duyệt [TASK61-APPROVE-20261225-0012], dừng CHỜ REVIEW, không tự đóng TASK-61/32.

## Cập nhật TASK-61 nghiệm thu live TASK-32 Boolean Cut qua run_program — CHỜ REVIEW (25/12/2026 đêm)
- Push 82b36727 origin/dev EXIT:0, live health 200 version aaad77e7. Bản test TASK61 qua MCP link test riêng đã thu hồi: cut xuyên throughCut:true verified probed15 vol 1.332.000.000→1.154.400.000 faces 6→10, created/removed đúng, autosave/reload giữ; ca âm không giao/blind/Shell tool-target đều lỗi đích danh, node/volume nguyên; transform dịch +1000Y node agent tự tạo cut verified; desktop1280/phone390 sáng/tối lỗ xuyên rõ overflowX=false; test 108/108. Không sửa code/deploy. Evidence docs/tasks/TASK-61-evidence/. TASK-61/32 giữ WAITING_REVIEW chờ kiểm chéo; điện thoại/Safari/bản thật/chat AI/xoay transform CHƯA KIỂM.

## Cập nhật TASK-61 DONE + giao TASK-62 (25/12/2026 đêm)
- TASK-61 kiểm chéo đạt, đóng DONE: diff docs/evidence không code, tự xem evidence lỗ xuyên desktop/phone + ca âm nguyên trạng, live-log throughVerified probed15 vol 1.332→1.1544 tỷ faces 6→10/autosave-reload/link thu hồi 401, transform +1000Y chứng minh worldTransform, tự chạy test 108/108, live health 200 version aaad77e7. TASK-32 giữ WAITING_REVIEW (chat key/xoay transform/Safari/chuột/bản thật CHƯA KIỂM).
- Giao TASK-62 nghiệm thu live kéo-thả cây + panel cây phone390 (nợ TASK-17) trên bản test, duyệt [TASK62-APPROVE-20261225-0105], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-62 kéo-thả cây + panel phone390 — CHỜ REVIEW (25/12/2026 đêm)
- Bản test TASK62 10 node: kéo Lam-1 Con→Dich đúng, Cha→Con/Cha→Cha bị chặn, Lam-2→root, undo/redo/autosave/reload giữ server version 15 nodeCount 10. Panel phone390 display:none sửa drawer + nút Cây ca1cb92b test 45/45 deploy 01:32; nút bị gizmo che hạ top 64px ba0d5eaf deploy 01:54 rollback ca1cb92b; health/version 200 ba0d5eaf, Caddy/MCP khôi phục deploy-mcp sau deploy frontend.
- Phone390 sáng/tối nút Cây (326,215) mở drawer 320×324 đủ 10 node, chọn Lam-1 Properties đúng, đóng được; desktop1280 sáng/tối đủ node; overflowX=false badge-Command gap12 overlap=false. Evidence TASK-62-evidence. CHƯA KIỂM điện thoại/Safari/tap thật, touch drag phone, bản vẽ thật. TASK-62/17 WAITING_REVIEW, không tự đóng, không tự mở giai đoạn 1.

## Cập nhật TASK-62 DONE + giao TASK-63 (25/12/2026 đêm)
- TASK-62 kiểm chéo đạt, đóng DONE: diff code ca1cb92b+ba0d5eaf đúng phạm vi panel cây phone (editor.ts nút Cây, editor.module.css drawer, bỏ display:none projectView, test toggle), docs d98c7c37 chỉ ROADMAP/PLAN/phiếu/evidence; tự xem evidence phone390 sáng/tối drawer mở đủ 10 node chọn Lam-1 Properties đúng nút Cây rõ không bị gizmo che + desktop1280 sáng cây đủ badge không chồng Command; live-log khớp drag Lam-1→Dich, Cha→Con/Cha→Cha bị chặn, Lam-2→root, undo/redo, autosave version15 nodeCount10 reload giữ, phone drawer 320×324 aria-expanded false→true→false overflowX=false badge-Command gap12; tự chạy lại editorSidebarSplit 6/6 PASS; dist version ba0d5eaf, health/version 200 trong live-log. TASK-17 giữ WAITING_REVIEW (điện thoại/Safari/tap thật, touch drag phone, bản vẽ thật CHƯA KIỂM).
- Giao TASK-63 nghiệm thu live toast Shell reject phone390 (nợ TASK-28) trên bản test, duyệt [TASK63-APPROVE-20261225-0210], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-63 toast Shell phone390 — CHỜ REVIEW (25/12/2026 đêm)
- Push đầu ceccd521 origin/dev EXIT 0 (đã bằng nhau). Bản test TASK63-toast-shell-test 4 node: SU + click viewport tool/target Shell toast đích danh `is a Shell, not a solid body` đủ 8 ca phone390/desktop1280 sáng/tối, node/brepLen/cây nguyên trạng serverVersion 3. Phone toast tool 195×136/target 195×156 tại (98,253) đủ chữ, overlap panel/Command/badge/nút Cây false, overflowX=false, tự hết hạn sau Enter; desktop toast 640×76 overlap=false. Không lỗi thật, không sửa code/deploy, health 200 version ba0d5eaf, test boolean 26/26 + commandContext 33/33. Evidence docs/tasks/TASK-63-evidence/. CHƯA KIỂM điện thoại/Safari/tap thật, bản vẽ thật. TASK-63/28 WAITING_REVIEW chờ kiểm chéo, không tự đóng, không tự mở giai đoạn 1.

## Cập nhật TASK-63 DONE + giao TASK-64 (25/12/2026 đêm)
- Tự kiểm Mac HEAD=origin/dev=`ffe477ff`, cây sạch; diff `ceccd521..ffe477ff` chỉ ROADMAP/PLAN/TASK-28/63 + evidence 28 PNG/3 log, không code/deploy, dist version `ba0d5eaf`, health/version 200 trong live-log.
- Tự xem evidence target-stage phone390 sáng/tối + desktop1280 tối: toast `error: Target "TASK63-Shell" is a Shell, not a solid body. Boolean cut requires solid bodies.` đủ chữ, không chồng panel Subtract/nút Cây/badge/Command; ảnh tên *-toast chụp sau khi drawer mở nên toast không còn trong khung, đối chiếu DOM live-log lượt cuối đủ 8 ca tool/target phone390/desktop1280 sáng/tối: phone toast tool 195x136/target 195x156 tại (98,253), desktop 640x76, overlap panel/Command/badge/nút Cây false, overflowX=false, scrollW=clientW.
- Live-log khớp node nguyên trạng 4 node brepLen Tuong 780/Dao 764/Shell 519 trước/sau, serverVersion 4 trong lượt cuối (phiếu ghi 3 là lượt trước, không đổi trong từng ca), toast tự hết hạn, 8 CASE_DONE. Tự chạy lại boolean command 26/26 + commandContext 33/33 = 59/59 PASS.
- Đóng TASK-63 DONE. TASK-28 giữ WAITING_REVIEW: điện thoại/Safari thật, tap/chuột thật, bản vẽ thật CHƯA KIỂM.
- Giao TASK-64 nghiệm thu live xoay transform Boolean Cut qua run_program/agent (nợ TASK-32) trên bản test, duyệt [TASK64-APPROVE-20261225-0245], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-63 DONE chính thức sau fix evidence + tiếp TASK-64 (25/12/2026 đêm)
- Xung đột hai luồng đã khép một đầu mối: TASK-64 tạm giữ, ai thợ main chụp lại evidence TASK-63 trước. Commit bổ sung 6555710c chỉ phiếu + 8 ảnh *-toast-fix.png + live-log-fix.txt, không code/deploy.
- Muse quản lý tự xem phone390 sáng tool + tối target, desktop1280 sáng target + tối tool: toast Shell reject nguyên văn còn hiện rõ trong khung, drawer đóng phone, đủ chữ, không chồng panel Subtract/Command/badge/nút Cây. Live-log-fix 8/8 CASE_DONE, TASK63_FIX_LIVE_DONE, overlap/overflow false, node 4 brepLen 780/764/519 nguyên, serverVersion 5 giữ nguyên trước/sau 8 ca (đính chính phiếu đầu 3, lượt trước 4).
- Xác nhận TASK-63 DONE chính thức. TASK-28 giữ WAITING_REVIEW: điện thoại/Safari/tap/chuột thật, bản vẽ thật CHƯA KIỂM.
- Tiếp TASK-64 xoay transform Boolean Cut qua run_program/agent, duyệt [TASK64-APPROVE-20261225-0245]; ai thợ push 89af91ee + 6555710c + commit đóng chính thức bước đầu, một đầu mối ai thợ main, dừng CHỜ REVIEW.

## Cập nhật TASK-64 xoay transform Boolean Cut — CHỜ REVIEW (25/12/2026 đêm)
- Push đầu df218132 origin/dev EXIT 0 (ffe477ff..df218132, kèm 6555710c/89af91ee). Bản test TASK64-boolean-rotate-transform-test: dao 1000x1000x800 hở tường Y 230, ca âm cắt trước xoay + dao lệch xoay +30° đều does-not-intersect đích danh tường nguyên vol 1.332.000.000 faces 6; xoay dao -30° quanh trục Z qua pivot tâm về (0,185,600) rồi booleanCut throughCut:true verified probed 15, vol 990.215.937,15 khớp kỳ vọng clip footprint, faces 6->12, probe lỗ=false/đặc=true, autosave serverVersion 3 reload giữ đúng 1 node cắt, link test thu hồi POST 401. Desktop1280/phone390 sáng/tối overflowX=false tự xem ảnh lỗ rõ. Không lỗi thật, không sửa code/deploy, health 200 version ba0d5eaf, test 108/108. Evidence docs/tasks/TASK-64-evidence/. CHƯA KIỂM điện thoại/Safari/chuột-tap thật, bản vẽ thật, xoay target, undo/redo. TASK-64/32 WAITING_REVIEW chờ kiểm chéo, không tự đóng, không tự mở giai đoạn 1.

## Cập nhật TASK-64 DONE + giao TASK-65 (25/12/2026 đêm)
- TASK-64 kiểm chéo đạt, đóng DONE: diff docs/evidence không code, tự xem evidence lỗ xuyên xoay desktop/phone sáng/tối, live-log ca âm đích danh nguyên trạng/throughVerified probed15 vol 1.332.000.000->990.215.937,15 faces 6->12/autosave-reload/link thu hồi 401, tự chạy test 108/108, live health 200 version ba0d5eaf. TASK-32 giữ WAITING_REVIEW (Safari/tap/bản thật/xoay target/undo-redo/chat key CHƯA KIỂM).
- Giao TASK-65 sửa nút Cây phone390 đè nhãn Y gizmo (evidence TASK-64 phone sáng/tối) trên bản test, duyệt [TASK65-APPROVE-20261225-0310], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-65 nút Cây phone390 đè gizmo — CHỜ REVIEW (25/12/2026 đêm)
- Push đầu 11d10646 origin/dev EXIT 0. Tái hiện before ba0d5eaf phone390 sáng/tối nút Cây (326,215) 56x36 đè gizmo (270,171) 100x103 overlap=true, bóng Y che chữ C. Sửa hẹp ccd0044f: editor.module.css top nút phone 64->132px dưới gizmo + test hình học editorSidebarSplit 7/7 (top64 cũ FAIL đúng), push EXIT 0, deploy release 20261224_201306_ccd0044f rollback 20261224_185445_ba0d5eaf, khôi phục Caddy/MCP bằng deploy-mcp, health/version 200 ccd0044f.
- Live after desktop1280 + phone390 sáng/tối: phone nút (326,283) gap dưới gizmo 9px overlap gizmo/badge/Command=false overflowX=false chữ Cây đủ; desktop sidebar như cũ nút ẩn; drawer mở/đóng aria-expanded false->true->false, chọn TASK65-Hop-1 hiện Properties đúng (lượt drawer cùng phiên). Evidence docs/tasks/TASK-65-evidence/ 3 log + 10 PNG. CHƯA KIỂM điện thoại/Safari/tap thật, bản vẽ thật. TASK-65 WAITING_REVIEW chờ kiểm chéo, không tự đóng, không tự mở giai đoạn 1.

## Cập nhật TASK-65 DONE + giao TASK-66 (25/12/2026 đêm)
- TASK-65 kiểm chéo đạt, đóng DONE: diff code ccd0044f đúng 2 file top nút Cây phone 64->132px + test hình học, docs b7066e23 chỉ ROADMAP/PLAN/phiếu/evidence; tự xem before phone390 sáng/tối Y che chữ C, after sáng/tối nút Cây đủ chữ gap dưới gizmo 9px nhãn Y rõ, desktop sidebar như cũ, drawer tối selected Hop-1/Hop-2 Properties đúng; live-log overlap gizmo/badge/Command=false overflowX=false drawer aria false->true->false; tự chạy editorSidebarSplit 7/7 PASS; dist/health/version ccd0044f. Ảnh light selected trùng drawer (root) ghi thật, chọn node chứng minh lượt drawer tối.
- Lưu ý reload drawer chỉ root kết luận LỖI THẬT: ba lượt live initial nodeCount=0 -> tạo Hop-1/Hop-2 -> lượt sau lại 0; autosave 60s + pagehide save async không kịp reload nhanh nên node agent mất lặng lẽ. Giao TASK-66 sửa hẹp autosave/reload giữ node (tạo node reload ngay <5s còn nguyên, test hồi quy, deploy/kiểm live), duyệt [TASK66-APPROVE-20261225-0345], dừng CHỜ REVIEW; không tự mở giai đoạn 1.
- Nợ giao diện sau TASK-66: header drawer cây phone390 "Cây đối tượng bản vẽ" chồng nhãn "[ Khối đặc & Khung dây ]", badge chồng dòng Vật liệu Properties khi drawer mở (evidence TASK-65).
- CHƯA KIỂM điện thoại/Safari/tap thật, bản vẽ thật.

## Cập nhật TASK-66 autosave/reload mất node — CHỜ REVIEW (25/12/2026 đêm)
- Push đầu 1329deef origin/dev EXIT 0. Tái hiện bản test TASK66-autosave-reload-test: nodeCount 0 -> tạo TASK66-Hop-1/Hop-2 =2, reload sau 1227ms mở lại nodeCount=0, serverVersion giữ 1. Nguyên nhân: autosave cố định 60s, pagehide save async không kịp.
- Sửa hẹp packages/app/src/document.ts (commit b3faf33a): poll history revision 200ms, debounce 600ms gộp burst, max-wait 4000ms, undo về trạng thái đã lưu thì hủy lịch, lỗi autosave hiện displayError, executeSavePass không còn await storage.persist chặn ghi. Test documentAutosave 11/11 PASS (4 test TASK-66 thật: dirty save cửa sổ ngắn/không dirty không save/gộp burst 1 lần/lỗi hiện rõ giữ dirty); code cũ 3 fail/8 pass.
- Deploy frontend release 20261224_205343_b3faf33a EXIT 0, rollback 20261224_201306_ccd0044f; deploy-mcp khôi phục relay/Caddy, health race 443 EXIT 1 rồi kiểm lại health 200 version b3faf33a. Live after 2 chu kỳ: tạo Hop-1/Hop-2 reload 1229ms nodeCount 2 serverVersion 1->2; thêm Hop-3 reload 1802ms nodeCount 3 serverVersion 2->3. Desktop1280/phone390 sáng/tối overflowX=false overlap badge/Command=false tự xem ảnh 3 node rõ, link test thu hồi POST 401. Evidence docs/tasks/TASK-66-evidence/. CHƯA KIỂM điện thoại/Safari/tap thật, node vẽ tay, bản vẽ thật. TASK-66 WAITING_REVIEW chờ kiểm chéo, không tự đóng, không tự mở giai đoạn 1.

## Cập nhật TASK-66 DONE + giao TASK-67 (25/12/2026 đêm)
- Kiểm chéo muse quản lý ĐẠT: before 2 node reload 1227ms mất còn 0; after reload 1229ms giữ 2 serverVersion 2, thêm node reload 1802ms giữ 3 serverVersion 3; tự xem desktop/phone sáng/tối, chạy lại documentAutosave 11/11, health/version b3faf33a, link thu hồi 401. TASK-66 DONE.
- Còn cửa sổ mất dữ liệu thật <~600-800ms (poll 200 + debounce 600) khi reload/đóng tab tức thì, pagehide chưa chứng minh. Giao TASK-67 khép autosave tức thì/đóng tab trước nợ header drawer/badge Properties phone.
- CHƯA KIỂM: điện thoại/Safari/tap thật, node vẽ tay, đóng/mở tab thật, reload <600ms.

## Cập nhật TASK-67 autosave tức thì/đóng tab — CHỜ REVIEW (25/12/2026 đêm)
- Tái hiện before bản test TASK67: tạo Hop-B1/B2 reload 121ms mất còn nodeCount 0 serverVersion 1; tạo Hop-B3 đóng tab 121ms còn nodeCount 1 serverVersion 2. Sửa hẹp document.ts poll 50ms + save leading-edge ngay khi dirty, trailing throttle 1000ms chống storm, lỗi hiện rõ giữ dirty; apiCloudStorage PUT ≤60KB keepalive (bản vẽ lớn dựa IndexedDB/outbox). Test documentAutosave+apiCloudStorage 31/31 PASS, code cũ 4 fail/27 pass, biome EXIT 0, commit aa8a19de.
- Deploy frontend release 20261224_212321_aa8a19de EXIT 0, rollback 20261224_205343_b3faf33a; deploy-mcp health race 443 EXIT 1 rồi kiểm lại health 200 version aa8a19de. Live after: reload 121ms giữ nodeCount 3 serverVersion 2->3; đóng tab 121ms mở tab mới nodeCount 4 serverVersion 3->4. Desktop1280/phone390 sáng/tối overflowX=false overlap badge/Command=false tự xem ảnh 4 node rõ, link test thu hồi POST 401. Evidence docs/tasks/TASK-67-evidence/. CHƯA KIỂM điện thoại/Safari/tap thật, node vẽ tay, bản vẽ thật, bản vẽ lớn đóng tab giữa upload. TASK-67 WAITING_REVIEW chờ kiểm chéo, không tự đóng, không tự mở giai đoạn 1.

## Cập nhật TASK-67 DONE + giao TASK-68 (25/12/2026 đêm)
- Kiểm chéo muse quản lý ĐẠT: code aa8a19de poll50/leading-edge/throttle1s/keepalive≤60KB đúng phạm vi, storage.put ghi IndexedDB+outbox trước upload, pagehide save bỏ throttle; tự xem desktop/phone evidence, live-log reload121ms giữ3 v3 đóng tab121ms giữ4 v4, tự chạy test 31/31, health/version aa8a19de, link thu hồi 401. TASK-67 DONE.
- Giới hạn thật còn: bản lớn >60KB đóng giữa serialize/IndexedDB/upload chưa chứng minh. Giao TASK-68 nghiệm thu/sửa hẹp autosave bản lớn trước nợ header drawer/badge Properties phone. CHƯA KIỂM điện thoại/Safari/tap/vẽ tay/bản thật.

## Cập nhật TASK-68 autosave bản lớn đóng tab — CHỜ REVIEW (25/12/2026 đêm)
- Push đầu b22a90c7 EXIT 0. Bản test TASK68 seed 160 hộp: JSON 819870 gzip 68306 PUT 67827 keepalive=false (probe chứng minh keepalive tính body sau gzip). Cycle1 reload 121ms serverVersion 12->13, cycle2 đóng tab 122ms 13->14, node cuối còn local+server outbox 0. Burst chặt Burst7 + Burst8/9 song song 815ms trong throttle 1s đóng tab 1ms: MẤT Burst8/9 thật (node 169, outbox 0, server 20->21) vì enqueue await cả upload PUT lớn, burst còn trong RAM chưa ghi IndexedDB.
- Sửa hẹp outbox.ts: enqueue trả về khi IndexedDB+_outbox bền, upload nền một runner, item mới giữa upload không bị dequeue/ghi đè và kế thừa baseVersion. Test thật +3 TASK-68: 24/24, rộng 45/45, code cũ 4 fail, Biome EXIT 0. Commit/push fa6b3316 EXIT 0, deploy release 20261224_220243_fa6b3316 EXIT 0 rollback 20261224_212321_aa8a19de, deploy-mcp health race 443 EXIT 1 kiểm lại health 200 version fa6b3316.
- Retest burst4 đúng kịch bản mất: Burst10 + Burst11/12 song song 720ms đóng tab 0ms, mở lại node 172 đủ Burst10/11/12 local 856860 outbox 0, PUT 70881 keepalive=false 200, serverVersion 21->23 fetch chứa Burst12. Evidence docs/tasks/TASK-68-evidence/ desktop1280/phone390 sáng/tối main+after tự xem overflowX=false không chồng badge/Command/Cây, link thu hồi POST 401. CHƯA KIỂM điện thoại/Safari/tap thật, vẽ tay, bản thật, profile khác trước flush. TASK-68 WAITING_REVIEW chờ kiểm chéo, không tự đóng, không tự mở giai đoạn 1.

## Kiểm chéo muse quản lý — TASK-68 DONE (25/12/2026 đêm)
- Mac HEAD=origin/dev=5957b9a9 cây sạch lúc kiểm. Diff code fa6b3316 đúng phạm vi: packages/storage/src/outbox.ts (enqueue trả về khi IndexedDB document + hàng _outbox bền, upload nền một runner, force chạy lại một lần, item mới giữa upload không bị dequeue/ghi đè và kế thừa baseVersion) + 2 test + evidence trước sửa; docs 5957b9a9 chỉ ROADMAP/PLAN/phiếu/evidence burst4. Không vào Go.
- Tự xem evidence after desktop1280 tối + phone390 sáng/tối: 160 hộp seed rõ, cây TASK68, badge "Đồng bộ agent: đã cập nhật" không chồng Command, nút Cây phone đủ chữ dưới gizmo.
- Live-log khớp: main seed160 JSON 819870 gzip 68306 keepalive=false, cycle1 reload 121ms node161 v12->13, cycle2 đóng tab node162 v13->14; burst3 chặt trước sửa mất Burst8/9 (node169 v20->21, FLUSH_TIMEOUT 47320ms); burst4 sau sửa Burst10 + Burst11/12 song song 720ms đóng tab 0ms, mở lại node172 đủ Burst10/11/12, PUT 70881 keepalive=false 200, serverVersion 21->23 fetch gzip 71431 chứa Burst12, outbox 0, overflowX=false overlap badge/Command=false, health 200 version fa6b3316 trong log + dist khớp, link thu hồi POST 401.
- Tự chạy lại rstest outbox+apiCloudStorage+outboxOwnerIsolation+documentAutosave: 45/45 PASS EXIT 0.
- Giới hạn đánh giá: profile/máy khác mở trước flush thấy bản cũ trên server là giới hạn cơ chế (hàng outbox bền ở profile gốc, 409 thì park conflict + emitStatus conflict, local giữ) — không mất lặng lẽ, ghi nhận không chase. Còn cửa sổ thật chưa chứng minh: nhiều bản dirty cùng lúc pagehide — saveAllDirtyDocuments await tuần tự từng bản (serialize+IndexedDB từng bản lớn), bản sau có thể chưa kịp ghi khi tab đóng. Giao TASK-69 nghiệm thu/sửa hẹp ca đó trước nợ header drawer/badge Properties phone.
- CHƯA KIỂM điện thoại/Safari/tap thật, node vẽ tay, bản vẽ/link thật, nhiều bản dirty pagehide (TASK-69). TASK-68 DONE.

## Cập nhật TASK-69 autosave nhiều bản dirty đóng tab — CHỜ REVIEW (25/12/2026 đêm)

- Push đầu phiếu: `git push origin dev` EXIT 0, `5957b9a9..5d81e754 dev -> dev`, origin/dev=`5d81e75456a73efb0868ed059436679d928f23dd`, cây sạch.
- Hai bản TEST riêng mở cùng một tab/profile, mỗi bản 160 hộp seed: A `TASK69-A-multidirty-test` nodeCount 162, JSON 820531 byte, gzip 68414, serverVersion 18, local IndexedDB 820460 byte, stringify 1-2ms; B `TASK69-B-multidirty-test` nodeCount 161, JSON 819385, gzip 68688, serverVersion 16, local 819321, stringify 1-3ms. PUT cuối baseline A 67937 byte/B 68177 byte, gzip, `keepalive=false`, 200, outbox 0.
- Trước sửa (live fa6b3316) chu kỳ 1 MẤT DỮ LIỆU THẬT: burst prime+final cả hai 962ms, đóng tab 0ms sau burst; mở lại A mất cả Prime+Final (nodeCount 163, marker chu kỳ rỗng), B còn Prime mất Final, flush timeout 61919ms, server A 18->19/B 16->17 fetch thiếu đúng các marker mất. Chu kỳ 2 burst 953ms đóng 0ms đủ Prime/Final local+server, A 19->21/B 17->18, outbox 0 — race chập chờn, không xóa bằng chứng chu kỳ 1.
- Nguyên nhân: `saveAllDirtyDocuments()` await tuần tự từng bản dirty ở pagehide/visibility, mỗi save gồm serialize+IndexedDB+enqueue rồi thumbnail/recents courtesy; bản sau chờ bản trước, đóng tab ngay chưa kịp ghi.
- Sửa hẹp 1 (commit `f3fa0c58303f518ca1b84d4e1949b89b3cc0d9d8`, push EXIT 0): application.ts snapshot dirty + `Promise.all(document.save(true))` song song, lỗi từng bản Logger.warn không chặn bản khác, bản sạch không ghi, một runner upload giữ nguyên; document.ts closing save bỏ thumbnail/recents courtesy sau khi document+outbox bền. Test thật: baseline 73/73, sau sửa 75/75, stash code cũ đúng 2 test mới FAIL/73 cũ PASS, rộng 106/106, Biome EXIT 0. Deploy release `20261224_224303_f3fa0c58` EXIT 0, rollback `20261224_220243_fa6b3316`, version khớp full SHA, recents 12 bản nguyên vẹn, LLM proxy 401 đúng kỳ vọng; deploy-mcp health race EXIT 1, kiểm lại health 200/version f3fa0c58.
- Live sau sửa 1 chu kỳ 3 phát hiện lỗi thật tiếp: local đủ Prime/Final cả hai nhưng outbox A park `VERSION_CONFLICT` attempts 1 — save burst chụp baseVersion cũ trước khi upload prime của chính mình đáp, enqueue sau khi hàng prime đã dequeue nên tự 409 với chính mình. Sửa hẹp 2 (commit `2da8d6a0e04918a0689ec69c6e789dbffc0464bc`, push EXIT 0): apiCloudStorage nhớ version tự kiếm được từ upload thành công của chính session, lúc gửi nâng baseVersion stale lên version đó; conflict thật từ máy/tab khác vẫn 409. Test thật 107/107 (apiCloudStorage+outbox+outboxOwnerIsolation+application+documentAutosave), stash code cũ test mới FAIL đúng (Final baseVersion 6 bị 409), pop EXIT 0. Deploy release `20261224_225918_2da8d6a0` EXIT 0, rollback `20261224_224303_f3fa0c58`, version/deploy-version khớp full SHA, JS 200 637644 byte, recents 12, LLM 401; deploy-mcp health race EXIT 1, kiểm lại health 200/version 2da8d6a0.
- Live after3 (log `docs/tasks/TASK-69-evidence/live-log-after3.txt`, EXIT 0): conflict cũ chu kỳ 3 được giải phóng bằng nút "Ghi đè lên máy chủ" trước burst chu kỳ 5 (dialog hiện muộn, lượt after2 burst lỗi rename input do dialog chặn — log after2 giữ làm bằng chứng). Chu kỳ 5 burst 1011ms đóng tab 0ms: mở lại nodeCount A 169/B 168, local A 821731/B 820595 byte đủ Prime+Final, outbox 0 ngay, flush OK 1100ms, server A 22->25/B 19->20 fetch đủ Prime+Final, gzip A 68752/B 68978. Chu kỳ 6 burst 766ms đóng 0ms: nodeCount A 171/B 170, local A 822077/B 820941 đủ Prime+Final, outbox 0, flush OK 957ms, server A 25->27/B 20->21 fetch đủ Prime+Final, gzip A 68808/B 69035. PUT A ghi nhận 68231 byte (chu kỳ 5, 903ms) và 68290 byte (chu kỳ 6, 630ms), gzip `keepalive=false` 200.
- Evidence `docs/tasks/TASK-69-evidence/`: live-log-probe2/probe4/main/after/after2/after3, ảnh main + after3 desktop1280/phone390 sáng/tối đã tự xem đủ: hai tab A/B, cây B, 160 hộp seed, badge "Đồng bộ agent: đã cập nhật" không chồng COMMAND, phone nút Cây dưới gizmo không chồng; layout 4 lượt after3 overflowX=false, overlapBadgeCommand=false, phone overlapBtnGizmo/Badge/Command=false. Ghi nhận giao diện có sẵn ngoài phạm vi: chữ "Quản lý" che một phần tab A desktop khi mở hai bản. Link test thu hồi 200 (kể cả link after/after2 còn sót), POST /mcp sau thu hồi 401.
- CHƯA KIỂM: điện thoại/Safari/tap thật, node vẽ tay, bản vẽ/link thật, profile/máy khác mở trước flush, đóng cả trình duyệt/tắt máy giữa serialize, nhiều hơn 2 bản dirty cùng lúc. TASK-69 CHỜ REVIEW, không tự đóng, không mở giai đoạn 1.

## KIỂM CHÉO MUSE QUẢN LÝ — TASK-69 DONE (25/12/2026 06:19 ICT)

- Tự kiểm Mac: HEAD=origin/dev=`ef6d7c23`, cây sạch trước commit đóng/giao; diff `5d81e754..ef6d7c23` đúng phạm vi ROADMAP/PLAN/phiếu/evidence + 3 file code (`application.ts`, `document.ts`, `apiCloudStorage.ts`) + 3 file test, không Go/bản vẽ/link thật.
- Tự đọc code: `saveAllDirtyDocuments()` snapshot dirty rồi `Promise.all(document.save(true))`, lỗi từng bản không chặn bản khác; closing save bỏ thumbnail/recents sau khi document+outbox bền; `_selfEarnedVersions` chỉ nâng stale `baseVersion` bằng version chính session kiếm được, conflict máy/tab khác vẫn 409.
- Tự đối chiếu log: trước sửa 2 bản 160 hộp gzip A 68.414/B 68.688, burst 962ms đóng 0ms mất A Prime+Final/B Final. After3 chu kỳ 5 burst 1011ms đóng 0ms A169/B168 outbox0 server A22→25/B19→20; chu kỳ 6 burst 766ms đóng 0ms A171/B170 outbox0 server A25→27/B20→21, fetch đủ Prime+Final, revoke 200/POST 401, `TASK69_LIVE_AFTER3_DONE` exit 0.
- Tự xem 4 ảnh after3 desktop1280/phone390 sáng/tối: 160 hộp seed + cây B rõ, badge không chồng COMMAND, phone nút Cây dưới gizmo; nợ cũ chữ "Quản lý" che một phần tab A desktop ghi nhận ngoài phạm vi.
- Tự chạy lại application+documentAutosave+apiCloudStorage+outbox+outboxOwnerIsolation **107/107 PASS**, `tsc --noEmit` exit 0. Tự fetch live `/health` ok, `/version.json` codeShort `2da8d6a0` khớp deploy.
- Kết luận: **TASK-69 DONE**. CHƯA KIỂM điện thoại/Safari/tap thật, vẽ tay, bản vẽ/link thật, profile/máy khác trước flush, đóng cả trình duyệt/tắt máy giữa serialize, >2 bản dirty, conflict park sẵn từ trước bản sửa tự giải phóng.
- TASK-70 refactor `commandGuide.ts` 2792 dòng thành Types+4 module <1000, facade 111 dòng giữ API/thứ tự/97 card: BÀN GIAO CHỜ REVIEW, commit/deploy `3fc02602`, test liên quan 37/37, tsc/Biome exit 0.

## KIỂM CHÉO MUSE QUẢN LÝ — TASK-70 DONE (25/12/2026 ~06:50 ICT)
- Tự kiểm Mac HEAD=origin/dev=`c3b64fee` cây sạch; diff code `3fc02602` đúng 7 file (facade+Types+4 module card+test), docs `c3b64fee` chỉ ROADMAP/PLAN/phiếu/evidence. `wc -l` tự đo: Types33/Create534/Modify663/Sketch603/ParametricPro886/facade111 — đều <1000; card 16/23/24/34=97, category create16/modify16/boolean3/convert4/measure4/annotate3/sketch17/parametric23/pro11.
- Bảo toàn nội dung/thứ tự tự chứng minh: dãy string literal file cũ (a64cbe6a) vs Types+4 module+facade = 2119 vs 2119, 0 diff vị trí, sha256 rút gọn trùng `6e1ca92b40a6cbb7`. Facade nối đúng thứ tự Create→Modify→Sketch→ParametricPro, API `CommandGuideCard`/`COMMAND_GUIDE_CARDS`/`findCommandGuide`/`searchCommandGuides`/`commandGuide` giữ nguyên.
- Tự chạy lại rstest commandGuide+commandTools+appGuide+skillTool 37/37 PASS, `tsc --noEmit` exit 0, Biome 7 file exit 0.
- Live tự fetch: `http://136.66.95.155.sslip.io/version.json` 200 codeShort `3fc02602` khớp deploy; bundle live main.230bfec3.js 637644B + chunk 984/914 chứa đủ 97/97 commandKey (11 card pro nằm chunk lazy, không mất). HTTPS sslip rỗng reply — giới hạn hạ tầng có sẵn, ghi nhận. Evidence ảnh desktop1280-dark/phone390-light tự xem: Home Dunvex CAD rõ không tràn/chồng, nhưng là dist local cùng bundle (Chrome live bị chặn như BÀN GIAO ghi) — phân biệt rõ, không tính là kiểm UI live.
- Kết luận: **TASK-70 DONE** (refactor dữ liệu thuần, nội dung/API/thứ tự bảo toàn tuyệt đối + live version/bundle đủ chứng minh). CHƯA KIỂM UI live bằng Chrome, điện thoại/Safari/tap thật, bản vẽ/link thật, chat AI thật.
- TASK-71 refactor lát 2 tách `patternCommand.ts` 1110 dòng thành shared+linear/circular/curve+facade <1000, giữ đăng ký decorator 3 lệnh pattern: duyệt `[TASK71-APPROVE-20261225-0655]`, giao ai thợ main, push commit đóng/giao trước.
- TASK-71 refactor patternCommand.ts 1110 dòng thành shared339+linear409+circular113+curve308+facade8, giữ đăng ký 3 lệnh: BÀN GIAO CHỜ REVIEW, commit/deploy 6016450c, test 113/113, tsc/Biome exit 0, evidence desktop/phone sáng/tối overflowX=false.

## KIỂM CHÉO MUSE QUẢN LÝ — TASK-71 DONE (25/12/2026 ~07:10 ICT)
- Tự kiểm Mac HEAD=origin/dev=`84c03a6e` cây sạch; diff code `6016450c` đúng 6 file patternCommand/shared/linear/circular/curve + test đăng ký, docs chỉ ROADMAP/PLAN/phiếu/evidence. `wc -l` tự đo shared339/linear409/circular113/curve308/facade8 đều <1000.
- Facade import đủ 3 module con + re-export 3 class; decorator giữ `feature.patternLinear/Circular/Curve`. Tự chạy lại patternCommand+registration+pattern+patternPath 109/109 + patternSources 4/4 = 113/113 PASS, `tsc --noEmit` exit 0, Biome 6 file exit 0 (1 info noNonNullAssertion có sẵn).
- Live tự fetch version.json codeShort `6016450c` khớp deploy; bundle live `main.94189e90.js` chứa đủ 3 key pattern. Tự xem evidence desktop1280-dark + phone390-light Home rõ không tràn/chồng; ảnh là Home live profile chưa đăng nhập, không phải UI pattern trong bản test.
- Kết luận: **TASK-71 DONE**. CHƯA KIỂM 3 lệnh pattern trong UI bản test live, điện thoại/Safari/tap thật, bản vẽ/link thật.
- TASK-72 refactor lát 3 tách `patternSession.ts` 1226 dòng thành shared/preview/drag/curve-path+facade <1000, giữ API import cũ: duyệt `[TASK72-APPROVE-20261225-0715]`, giao ai thợ main, push commit đóng/giao trước.
- TASK-72 refactor patternSession.ts 1226 dòng thành shared99+preview552+drag439+curve-path182+facade13, giữ API import cũ: BÀN GIAO CHỜ REVIEW, commit/deploy 46ce67bf, test 118/118, tsc/Biome exit 0, evidence desktop/phone sáng/tối overflowX=false.

## KIỂM CHÉO MUSE QUẢN LÝ — TASK-72 DONE (25/12/2026 ~07:42 ICT)
- Tự kiểm Mac HEAD=origin/dev=`7182dde3` cây sạch; diff code `46ce67bf` đúng 6 file, docs `7182dde3` chỉ ROADMAP/PLAN/phiếu/evidence. `wc -l` tự đo shared99/preview552/drag439/curvePath182/facade13 đều <1000.
- Facade re-export đủ 12 export cũ; import cũ patternLinear/Circular/Curve/patternCommandShared/test vẫn qua `./patternSession`. So thân code cũ/mới bỏ import/license/dòng trống: 1064↔1064 dòng, multiset hash trùng `80b47330b1274a25`, 0 dòng chỉ cũ/chỉ mới — hành vi/API bảo toàn.
- Tự chạy lại patternSession+patternCommand+registration+pattern+patternPath+patternSources **118/118 PASS**, `tsc --noEmit` exit 0, Biome 6 file exit 0 (1 info noNonNullAssertion có sẵn), diff-check exit 0.
- Live tự fetch HTTPS `/health` 200 ok, `/version.json` 200 codeShort `46ce67bf`; bundle live `main.ee956063.js` 637644B chứa đủ `feature.patternLinear/Circular/Curve`. Tự xem evidence desktop1280-dark + phone390-light Home rõ không tràn/chồng; ảnh là Home live profile chưa đăng nhập, không phải pattern UI trong bản test.
- Kết luận: **TASK-72 DONE**. CHƯA KIỂM pattern UI bản test live, điện thoại/Safari/tap thật, bản vẽ/link thật.
- TASK-73 refactor lát 4 tách `annotation.ts` 1031 dòng thành types/base/dimension/text/reference+facade <1000, giữ API/serializable/association: duyệt `[TASK73-APPROVE-20261225-0745]`, giao ai thợ main, push commit đóng/giao trước.
- TASK-73 refactor annotation.ts 1031 dòng thành types68+base492+dimension329+text96+reference83+facade17, giữ 13 export/API/serializable/association: BÀN GIAO CHỜ REVIEW, commit/deploy 80182e38, test liên quan 194/194, tsc/Biome exit 0, evidence desktop/phone sáng/tối overflowX=false.

## KIỂM CHÉO MUSE QUẢN LÝ — TASK-73 DONE (25/12/2026 ~08:00 ICT)
- Tự kiểm Mac HEAD=origin/dev=`bd39c809` cây sạch; diff code `80182e38` đúng 8 file, docs `bd39c809` chỉ ROADMAP/PLAN/phiếu/evidence. `wc -l` tự đo Types68/Base492/Dimension329/Text96/Reference83/facade17 đều <1000.
- Facade đủ 13 export cũ (6 runtime + 7 type), `model/index.ts` và import cũ giữ nguyên; dimensionLayout chỉ đổi import type DimensionType. Thân code cũ/mới bỏ import/license/dòng trống/export: 746↔746, multiset hash trùng `14f14913c320388e`, 0 dòng chỉ cũ/chỉ mới — API/serializable/association bảo toàn.
- Tự chạy lại annotationFacade+annotation+annotationAssociation+annotationBatch+threeAnnotation+threeComponentAnnotation+annotationAssociation.kernel+pdfLayout+modelManager **194/194 PASS**, `tsc --noEmit` exit 0, Biome 8 file exit 0 (2 warning/5 info như bàn giao), diff-check exit 0.
- Live tự fetch HTTPS `/health` 200 ok, `/version.json` 200 codeShort `80182e38`; bundle live `main.70e9b75e.js` 638878B chứa Dimension/Text/RefInfiniteLine/RefSegment/AnnotationTypes. Tự xem evidence desktop1280-dark + phone390-light Home live rõ không tràn/chồng; profile chưa đăng nhập, không phải annotation UI trong bản test.
- Kết luận: **TASK-73 DONE**. CHƯA KIỂM annotation UI bản test live, điện thoại/Safari/tap thật, bản vẽ/link thật, đăng nhập thật. Còn 23 source viết tay >1000 dòng (generated miễn).
- TASK-74 refactor lát 5 gom `sketchModel.ts` 1076 + `autoConstraints.ts` 1152 dòng (cùng package parametric/sketch, liên quan chặt, test khóa rõ), 2 commit code riêng, duyệt `[TASK74-APPROVE-20261225-0800]`, giao ai thợ main, push commit đóng/giao trước.
- TASK-74 refactor sketchModel.ts 1076 + autoConstraints.ts 1152 dòng thành entity208/constraint317/data231/geometry334/facade7 + base197/apply216/search341/geometry462/facade20, giữ API/hành vi/dữ liệu: BÀN GIAO CHỜ REVIEW, commit 0bc4f2f3+1d8c2e6d, deploy 20261225_011208_1d8c2e6d rollback 20261225_004843_80182e38, test liên quan 457/457, tsc/Biome exit 0, evidence desktop/phone sáng/tối overflowX=false.

## KIỂM CHÉO MUSE QUẢN LÝ — TASK-74 DONE (25/12/2026 ~08:30 ICT)
- Tự kiểm Mac HEAD=origin/dev=`d988eff9` cây sạch; 2 commit code riêng đúng phạm vi: A `0bc4f2f3` sketchModel 6 file, B `1d8c2e6d` autoConstraints 6 file; docs `d988eff9` chỉ ROADMAP/PLAN/phiếu/evidence 4 PNG+live-log. `wc -l` tự đo entity208/constraint317/data231/geometry334/facade7 + base197/apply216/search341/geometry462/facade20, đều <1000.
- Facade sketchModel export * 4 module, đủ export cũ gồm ConstraintKind/DimensionLabel, import cũ không đổi; facade autoConstraints explicit đủ 13 export cũ (9 runtime + 4 type), helper nội bộ không re-export. Thân code cũ/mới bỏ import/license/dòng trống/export: sketchModel 984↔984, autoConstraints 1034↔1034, multiset hash trùng, 0 dòng chỉ cũ/chỉ mới — hành vi/API/dữ liệu bảo toàn.
- Tự chạy lại 12 file test autoConstraints/facade+sketchModel/facade+solver/solverCurves/solverFixed+sketchArrayCommand+sketchDimensions+sketchExternalConstraints+sketchMirrorCommand+sketchConstraintCommands **457/457 PASS**, `tsc --noEmit` exit 0, Biome 12 file exit 0, diff-check exit 0.
- Live tự fetch HTTPS `/health` 200 ok, `/version.json` 200 codeShort `1d8c2e6d`; bundle live `main.05c599cb.js` 638874B, chunk `80.c9d36f96.js` 913008B chứa "Not a datum axis"+"Not a datum entity". Tự xem evidence desktop1280-dark + phone390-light Home live rõ, không tràn/chồng; profile chưa đăng nhập, không phải sketch/snap UI trong bản test.
- Kết luận: **TASK-74 DONE**. CHƯA KIỂM sketch/snap UI bản test live, điện thoại/Safari/tap thật, bản vẽ/link thật, đăng nhập thật. Còn 21 source viết tay >1000 dòng (generated miễn).
- TASK-75 refactor lát 6 gom `packages/wasm/src/shape.ts` 1090 + `packages/wasm/src/factory.ts` 1237 dòng (cùng package wasm, liên quan chặt, test shape/factory khóa rõ), 2 commit code riêng, duyệt `[TASK75-APPROVE-20261225-0830]`, giao ai thợ main, push commit đóng/giao trước.
- TASK-75 refactor shape.ts 1090 + factory.ts 1237 dòng thành base434/primitives327/compounds208/mesher196/facade48 + helpers367/factory936, giữ API/hành vi/serializable: BÀN GIAO CHỜ REVIEW, commit 1c37f0e5+44840e14, deploy 20261225_014323_44840e14 rollback 20261225_011208_1d8c2e6d, test liên quan 345/345, tsc/Biome exit 0, evidence desktop/phone sáng/tối overflowX=false.

## KIỂM CHÉO MUSE QUẢN LÝ — TASK-75 DONE (25/12/2026 ~09:05 ICT)
- TASK-75 kiểm chéo muse quản lý ĐẠT, đóng DONE: shape base434/primitives327/compounds208/mesher196/facade48 đủ 25 export + factory helpers367/factory936 export duy nhất ShapeFactory, mọi file <1000; thân code chênh chỉ registry constructor nội bộ phá vòng wrap/mesh + 5 helper thuần trích nguyên văn (validateDraft/validateGordon/orientWires/facesFromEdgesResult/offsetFacesTrackedResult), logic/error message giữ nguyên, không import nào đi vòng qua facade, @serializable giữ trên từng class; tự chạy test 345/345 + tsc/Biome/diff-check exit 0, live health/version/bundle 44840e14 (chunk 357 chứa dấu vết registry + factoryHelpers); tự xem evidence desktop1280-dark/phone390-light Home chưa đăng nhập rõ không tràn/chồng, shape/factory UI live/phone/Safari/tap/bản-link thật CHƯA KIỂM. Còn 19 source viết tay >1000 dòng.
- TASK-76 refactor lát 7 gom 2 file sketch liên quan: `offsetOps.ts` 1247 + `sketchArray.ts` 1287 dòng thành module/facade <1000, giữ API/hành vi/đăng ký lệnh sketch.array, 2 commit code riêng + 1 deploy: duyệt `[TASK76-APPROVE-20261225-0905]`, giao ai thợ main, push commit đóng/giao trước.
- TASK-76 refactor offsetOps.ts 1247 + sketchArray.ts 1287 dòng thành shared110/geometry302/plan681/entities193/facade6 + shared104/session710/command503/facade6, giữ API/hành vi/đăng ký sketch.array: BÀN GIAO CHỜ REVIEW, commit 974779b8+3461ccd5, deploy 20261225_021910_3461ccd5 rollback 20261225_014323_44840e14, test hồi quy cuối 152/152, tsc/Biome/diff-check exit 0, evidence desktop/phone sáng/tối overflowX=false.
## KIỂM CHÉO MUSE QUẢN LÝ — TASK-76 DONE (25/12/2026 ~09:35 ICT)
- TASK-76 kiểm chéo muse quản lý ĐẠT, đóng DONE: offset shared110/geometry302/plan681/entities193/facade6 đủ 6 export cũ + array shared104/session710/command503/facade6 đủ 3 export, mọi file <1000, đăng ký sketch.array đúng 1 decorator trong sketchArrayCommand qua facade import từ commands/index, import cũ không đổi; thân code cũ/mới offset 1135↔1135 + array 1122↔1122, multiset hash trùng, 0 dòng chỉ cũ/chỉ mới; tự chạy lại 9 file test 152/152 PASS + tsc/Biome 11 file/diff-check exit 0; live tự fetch HTTPS health/version 200 codeShort 3461ccd5, bundle main.46923c6e.js + chunk 914/976 chứa sketch.array/sketch.offset; tự xem evidence desktop1280-dark/phone390-light Home chưa đăng nhập rõ không tràn/chồng, offset/array UI live/phone/Safari/tap/bản-link thật CHƯA KIỂM. Còn 17 source viết tay >1000 dòng.
- TASK-77 refactor lát 8 tách `packages/parametric/src/features/feature.ts` 1272 dòng thành featureData/featureContext/featureRegistry + facade <1000, giữ đủ 54 export/API/registry/import cũ, duyệt `[TASK77-APPROVE-20261225-0935]`, giao ai thợ main, push commit đóng/giao trước.
- TASK-77 refactor feature.ts 1272 dòng thành featureData595/featurePatternData359/featureContext252/featureRegistry99/facade59, giữ đủ 54 export (9 runtime+45 type)/API/registry một Map/import cũ: BÀN GIAO CHỜ REVIEW, commit 3516b47d, deploy 20261225_024349_3516b47d rollback 20261225_021910_3461ccd5, test hồi quy 198/198, thân code 1184↔1184 hash trùng 0 diff, tsc/Biome/diff-check exit 0, evidence desktop/phone sáng/tối overflowX=false.
- TASK-77 kiểm chéo muse quản lý ĐẠT, đóng DONE: featureData595/featurePatternData359/featureContext252/featureRegistry99/facade59 đều <1000 (wc tự đo), diff code 3516b47d đúng 6 file, docs 5532642e/95f18915 chỉ ROADMAP/PLAN/phiếu/evidence; tự chạy lại 9 file test 198/198 PASS + tsc exit 0 + diff-check 0; tự xem evidence desktop1280-dark/phone390-light Home chưa đăng nhập rõ không tràn/chồng, live-log overflowX=false 4 ca version 3516b47d. CHƯA KIỂM feature UI live/Safari/tap/bản-link thật. Còn 16 source viết tay >1000 dòng.
- TASK-78 refactor lát 9 gom reselectSession.ts 1394 + agent.ts 1047 dòng thành module/facade <1000, giữ API/hành vi/export/import cũ, 2 commit code riêng + 1 deploy: duyệt [TASK78-APPROVE-20261225-1000], giao ai thợ main, push commit đóng/giao trước.
- TASK-78 refactor reselectSession1394+agent1047 thành module/facade <1000 (reselect Shared157/EdgeFace453/ProfilePath198/PlaneAxis175/PatternEnd179/HoleChain321/facade24; agent Nudges139/Verify230/Ending142/Errors57/facade562), giữ đủ 18+22 export/API/import cũ: BÀN GIAO CHỜ REVIEW, commit A d542082c + B 946e833d, deploy 20261225_031135_946e833d rollback 20261225_024349_3516b47d, test hồi quy 114/114, tsc/Biome/diff-check exit 0, evidence desktop/phone sáng/tối overflowX=false.
- TASK-78 kiểm chéo muse quản lý ĐẠT, đóng DONE: reselect Shared157/EdgeFace453/ProfilePath198/PlaneAxis175/PatternEnd179/HoleChain321/facade24 đủ 18 export; agent Nudges139/Verify230/Ending142/Errors57/facade562 đủ 22 export gồm re-export createProvider/redactDataUrls/dropSupersededThinking + runAgent; diff A d542082c đúng 8 file, B 946e833d đúng 6 file, docs 100f4f05 chỉ ROADMAP/PLAN/phiếu/evidence; thân code cũ/mới reselect chỉ lệch license lặp ở module con, agent chỉ license lặp + 1 câu push tách dòng format, không lệch logic; tự chạy lại 8 file test 114/114 PASS, tsc exit 0, Biome 14 file exit 0 (4 warning có sẵn), diff-check code exit 0; live HTTPS health/version/deploy-version 200 codeShort 946e833d, main.b8f04558.js 638878B chứa reselect, chunk 341.4bb767e9.js chứa extractVerifiedEvidence; tự xem desktop1280-dark/phone390-light Home chưa đăng nhập rõ không tràn/chồng, live-log overflowX=false 4 ca. CHƯA KIỂM reselect/agent UI live sau đăng nhập, chat key thật, điện thoại/Safari/tap thật, bản vẽ/link thật. Còn 14 source viết tay >1000 dòng.
- TASK-79 refactor lát 10 tách `packages/parametric/src/sketch/commands/sketchTransform.ts` 1739 dòng thành shared/glyphs/session-command + facade <1000, giữ đủ 5 export/API/đăng ký `sketch.transform` đúng 1 lần/import cũ, duyệt `[TASK79-APPROVE-20261225-1035]`, giao ai thợ main, push commit đóng/giao trước.
- TASK-79 refactor sketchTransform1739 thành shared321/glyphs390/session917/facade190, giữ đủ 5 export/API/import cũ, đăng ký `sketch.transform` đúng 1 lần: DONE, code 5359ad72, deploy 20261225_033701_5359ad72 rollback 20261225_031135_946e833d, test hồi quy 85/85, tsc/Biome/diff-check exit 0, evidence desktop/phone sáng/tối overflowX=false. CHƯA KIỂM sketch transform UI live sau đăng nhập, điện thoại/Safari/tap thật, bản vẽ/link thật.
- Muse quản lý kiểm chéo độc lập ĐẠT, đóng TASK-79 DONE: Mac HEAD=origin/dev=5ed8818f cây sạch; code 5359ad72 đúng 5 file, docs 5ed8818f chỉ ROADMAP/PLAN/phiếu/evidence; wc shared321/glyphs390/session917/facade190 đều <1000, đủ 5 export cũ, decorator sketch.transform đúng 1 lần trong facade, commands/index.ts import cũ không đổi, không import vòng qua facade; thân code cũ/mới bỏ license/import/export/dòng trống 1565↔1583, lệch duy nhất 4 chữ ký dài được Biome tách dòng format, không đổi logic/API; tự chạy lại sketchTransformCommand35+facade2+transformOps30+sketchEditor.session18=85/85 PASS, tsc/Biome/diff-check exit 0; live HTTPS health/version/deploy-version 200 codeShort 5359ad72, main.06522254.js 638877B chứa sketch.transform; tự xem desktop1280-dark/phone390-light Home chưa đăng nhập rõ không tràn/chồng, live-log overflowX=false 4 ca. CHƯA KIỂM transform UI live sau đăng nhập, điện thoại/Safari/tap thật, bản vẽ/link thật. Còn 13 source viết tay >1000 dòng.
- TASK-80 refactor lát 11 tách `packages/parametric/src/sketch/curveEval.ts` 1840 dòng thành module/facade <1000, giữ đủ 53 export/API/import cũ, duyệt [TASK80-APPROVE-20261225-1030], giao ai thợ main sau TASK-79 DONE, push commit đóng/giao trước.
