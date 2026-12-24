# LỘ TRÌNH PHÁT TRIỂN & TÙY BIẾN HỆ THỐNG CAD CHILI3D (MASTER ROADMAP)

Tài liệu này đóng vai trò là **Bảng điều khiển trung tâm (Master Tracker)** phục vụ công tác nghiên cứu kiến trúc, tùy biến tính năng theo luồng công việc AutoCAD 2D/3D và triển khai hệ thống **Chili3D** lên hạ tầng đám mây.

---

## 1. Tổng quan kiến trúc Chili3D (Architecture Overview)

**Chili3D** là hệ thống Web CAD 3D/2D tham số (Parametric CAD) chạy trực tiếp trên trình duyệt, kết hợp nhân hình học **OpenCascade (OCCT v8.0.0)** biên dịch sang **WebAssembly** và engine đồ họa **Three.js**. Dự án được tổ chức theo mô hình **Monorepo** (npm workspaces) nằm trong thư mục `packages/` và được đóng gói bằng **Rspack + SWC** (`rspack.config.ts`).

### Sơ đồ phân tầng các Package trong Monorepo

```
packages/web ──> packages/builder ──> packages/app ────────> packages/core
                                  ──> packages/i18n ───────> packages/core
                                  ──> packages/three ──────> packages/core
                                  ──> packages/wasm ───────> packages/core
                                  ──> packages/storage ────> packages/core
                                  ──> packages/ui ─────────> packages/core + packages/element
                                  ──> packages/parametric ─> packages/core
                                  ──> packages/ai ─────────> packages/core
```

### Vai trò chi tiết của từng Package

| Package | Đường dẫn thực tế | Vai trò & Thành phần cốt lõi |
| :--- | :--- | :--- |
| **`@chili3d/core`** | `packages/core/` | **Tầng trừu tượng trung tâm (Core Abstractions):** Định nghĩa toàn bộ Interfaces (`IApplication`, `IDocument`, `IShape`, `ICommand`, `IStorage`, `IDataExchange`, `ICameraController`), cấu hình toàn cục (`Config`, `VisualConfig`), hệ thống phản ứng dữ liệu (`Observable`, `Binding`, `PubSub`), quản lý lệnh (`CommandStore`, `ShortcutProfiles`), bắt điểm (`ObjectSnapTypes`, `ISnap`), đa ngôn ngữ (`I18n`, `I18N_KEYS`) và Serialization (`@serializable`, `Serializer`). |
| **`@chili3d/app`** | `packages/app/` | **Tầng thực thi nghiệp vụ (Application & Commands):** Chứa lớp `Application`, `Document`, các đối tượng hình học cơ sở (`bodys/`: `LineNode`, `RectNode`, `CircleNode`, `BoxNode`...), toàn bộ các lệnh vẽ/chỉnh sửa/đo kích thước (`commands/create/*`, `commands/modify/*`, `commands/annotate/*`), cùng hai dịch vụ nền tảng là `CommandService` và `HotkeyService`. |
| **`@chili3d/parametric`** | `packages/parametric/` | **Tầng thiết kế tham số & Sketch 2D:** Quản lý danh sách thuộc tính lịch sử khối (`ParametricBodyNode`, feature-list) và môi trường phác thảo 2D (`src/sketch/`, tích hợp bộ giải ràng buộc hình học `garlic` Wasm). |
| **`@chili3d/wasm`** | `packages/wasm/` | **Tầng lõi hình học C++ OCCT (WebAssembly):** Đóng gói thư viện `lib/chili-wasm.wasm` (biên dịch từ thư mục `cpp/`), cung cấp `OccShapeProvider`, `OccShapeFactory` (tạo khối, boolean, fillet, chamfer, extrude) và `OccShapeConverter` (chuyển đổi STEP, IGES, BREP, STL). |
| **`@chili3d/three`** | `packages/three/` | **Tầng hiển thị đồ họa 3D/2D (Three.js):** Triển khai `ThreeVisulFactory`, `ThreeView`, `CameraController` (chuyển đổi camera Perspective/Orthographic, Pan/Zoom/Rotate, Fit Content), `ViewGizmo` (khối điều hướng góc nhìn), `ThreeHighlighter` và `MeshExporter` (xuất OBJ, PLY). |
| **`@chili3d/ui`** | `packages/ui/` | **Tầng giao diện người dùng (UI Chrome):** Xây dựng cửa sổ chính (`MainWindow`), màn hình khởi động (`Home`), không gian làm việc (`Editor`), thanh công cụ (`Ribbon`, `RibbonUI`), cây thư mục bản vẽ (`ProjectView`, `Tree`), bảng thuộc tính (`PropertyView`), khung nhìn (`Viewport`, `Flyout`), và thanh trạng thái (`Statusbar`, `SnapConfig`). |
| **`@chili3d/element`** | `packages/element/` | **Tầng DOM Reactive:** Cung cấp các hàm khởi tạo Web Components và gắn kết dữ liệu hai chiều (`div`, `button`, `input`, `select`, `svg`, `collection`, `RadioGroup`, `Expander`). |
| **`@chili3d/i18n`** | `packages/i18n/` | **Tầng dữ liệu ngôn ngữ:** Lưu trữ các từ điển dịch thuật (`en.ts`, `zh-cn.ts`, `pt-br.ts`, `ru.ts`) dựa trên tập khóa chuẩn `I18N_KEYS` của `@chili3d/core`. |
| **`@chili3d/storage`** | `packages/storage/` | **Tầng lưu trữ cục bộ:** Triển khai `IndexedDBStorage` thực thi giao diện `IStorage` để lưu trữ bản vẽ (`documents`) và danh sách mở gần đây (`recents`) trên trình duyệt. |
| **`@chili3d/ai`** | `packages/ai/` | **Tầng trợ lý AI & MCP Bridge:** Tích hợp khung chat AI (`ChatPanel`), bộ công cụ dựng hình bằng ngôn ngữ tự nhiên (`capabilityEngine`) và kết nối WebSocket (`?bridge=<port>`). |
| **`@chili3d/builder`** | `packages/builder/` | **Tầng khởi tạo & lắp ghép (Dependency Wiring):** Cung cấp `AppBuilder` theo mẫu thiết kế Fluent API (`.useIndexedDB().useWasmOcc().useParametric().useThree().useUI().build()`), định nghĩa cấu hình thanh công cụ `DefaultRibbon` và bộ chuyển đổi tệp `DefaultDataExchange`. |
| **`@chili3d/web`** | `packages/web/` | **Điểm vào ứng dụng (Entry Point):** File `packages/web/src/index.ts` hiển thị màn hình chờ `Loading`, kích hoạt `AppBuilder` và xử lý các tham số URL (`?url=`, `?plugin=`). |

---

## 2. Bảng theo dõi công việc (Master Task Table)

| ID | Tiêu đề | Trạng thái | File hướng dẫn chi tiết |
| :--- | :--- | :---: | :--- |
| **TASK-01** | Thiết lập môi trường Local, cấu hình Build & tối ưu Deploy cho VPS 1GB RAM | `[x] DONE` | [docs/tasks/TASK-01-setup-and-deploy.md](./docs/tasks/TASK-01-setup-and-deploy.md) |
| **TASK-02** | Việt hóa toàn diện giao diện (i18n) và Tùy biến thương hiệu / Giao diện | `[x] DONE` | [docs/tasks/TASK-02-i18n-and-branding.md](./docs/tasks/TASK-02-i18n-and-branding.md) |
| **TASK-03** | Tùy biến hệ thống Phím tắt (Hotkeys) và Thanh nhập lệnh (Command Bar) chuẩn AutoCAD | `[x] DONE` | [docs/tasks/TASK-03-autocad-command-hotkey.md](./docs/tasks/TASK-03-autocad-command-hotkey.md) |
| **TASK-04** | Tối ưu chế độ vẽ kỹ thuật 2D (Orthographic Top View, Bắt điểm OsSnap, quản lý Layer & Dim kích thước) | `[x] DONE` | [docs/tasks/TASK-04-2d-drafting-workflow.md](./docs/tasks/TASK-04-2d-drafting-workflow.md) |
| **TASK-05** | Tích hợp tính năng Đọc / Xuất bản vẽ định dạng `.DXF` (AutoCAD) | `[x] DONE` | [docs/tasks/TASK-05-dxf-import-export.md](./docs/tasks/TASK-05-dxf-import-export.md) |
| **TASK-06** | Chuyển đổi cơ chế lưu trữ từ IndexedDB (Trình duyệt) sang Backend API / Cloud Storage trên VPS | `[x] DONE` | [docs/tasks/TASK-06-cloud-storage-api.md](./docs/tasks/TASK-06-cloud-storage-api.md) |
| **TASK-07** | Bổ sung lệnh `P` (`PAN`) kéo màn hình bằng chuột trái & Khắc phục lỗi khựng khi nhập số kích thước lúc vẽ | `[x] DONE` | [docs/tasks/TASK-07-pan-and-smooth-numeric-input.md](./docs/tasks/TASK-07-pan-and-smooth-numeric-input.md) |
| **TASK-08** | Đồng bộ chọn đối tượng trên Cây bản vẽ (`Face1`), Chống Z-Fighting mặt đồng phẳng (`Prism1` vs `Face1`) & Hoàn thiện xác nhận lệnh `Extrude` / `Shell` | `[x] DONE` | [docs/tasks/TASK-08-tree-selection-and-coplanar-extrude.md](./docs/tasks/TASK-08-tree-selection-and-coplanar-extrude.md) |
| **TASK-09** | Khắc phục lỗi công cụ Hình chữ nhật (`Rect` / `Box`) khi bật chế độ 2D + `ORTHO (F8)` và Hỗ trợ phím `Tab` nhập kích thước 2 chiều $[dx, dy]$ | `[x] DONE` | [docs/tasks/TASK-09-fix-rect-ortho-and-tab-input.md](./docs/tasks/TASK-09-fix-rect-ortho-and-tab-input.md) |
| **TASK-10** | Rà soát & Khắc phục tổng thể các lỗi Hệ thống (Phím tắt đơn AutoCAD, Bắt điểm ORTHO trên bề mặt, Chống suy biến Extrude/Offset = 0, Đồng bộ Pre-selection & Reset Workplane 2D/3D) | `[x] DONE` | [docs/tasks/TASK-10-system-wide-stability-and-workflow-audit.md](./docs/tasks/TASK-10-system-wide-stability-and-workflow-audit.md) |
| **TASK-11** | Tách biệt Vật liệu theo từng Đối tượng (Per-Object Material Isolation) & Đồng bộ Hiển thị Đa vật liệu trên 2D/3D | `[x] DONE` | [docs/tasks/TASK-11-per-object-material-isolation.md](./docs/tasks/TASK-11-per-object-material-isolation.md) |
| **TASK-12** | Khắc phục Đổi tên Dự án (Inline Rename), Ổn định Sao chép mảng (`Array`), Chống mất dữ liệu Hình học (`*_copy`) & Tích hợp Lưu trữ SQLite + Xác thực Tài khoản (Auth) | `[x] DONE` | [docs/tasks/TASK-12-inline-rename-array-fix-and-sqlite-auth.md](./docs/tasks/TASK-12-inline-rename-array-fix-and-sqlite-auth.md) |
| **TASK-13** | Đồng bộ chọn Đối tượng từ Cây bản vẽ (Model Tree) cho lệnh Đùn khối (`Extrude`) & Tối ưu Raycasting Lọc biên dạng 2D trên Viewport 3D | `[x] DONE` | [docs/tasks/TASK-13-extrude-tree-selection-and-raycast-2d-filter.md](./docs/tasks/TASK-13-extrude-tree-selection-and-raycast-2d-filter.md) |
| **TASK-14** | Hỗ trợ Đổi màu Đường kẻ (`Line`, `Wire`, `Arc`, `Circle` khung dây) & Đổi màu Hàng loạt khi Quét chọn Nhiều Vật thể (Multi-Selection Material Sync) | `[x] DONE` | [docs/tasks/TASK-14-line-wire-color-and-material-sync.md](./docs/tasks/TASK-14-line-wire-color-and-material-sync.md) |
| **TASK-15** | Khắc phục Triệt để Lỗi Mất Hiển thị Khối (`Prism` / `Mesh`), Đồng bộ Mở Mắt (`Visibility`) & Tự động Căn chỉnh Camera 2D/3D khi Tải lại Dự án | `[x] DONE` | [docs/tasks/TASK-15-fix-project-load-camera-fit-and-3d-visibility.md](./docs/tasks/TASK-15-fix-project-load-camera-fit-and-3d-visibility.md) |
| **TASK-16** | Khắc phục Lỗi Văng Camera 6.000.000mm do Đường đo kích thước lạc tọa độ (`AnnotationBatch` Outlier) khiến Toàn bộ 90 Khối `Prism` bị Thu Nhỏ thành 1 Chấm Li Ti dưới đáy màn hình | `[x] DONE` | [docs/tasks/TASK-16-fix-outlier-annotation-camera-fit.md](./docs/tasks/TASK-16-fix-outlier-annotation-camera-fit.md) |
| **TASK-17** | **[Ưu tiên 1]** Sửa lỗi Home nhảy nhầm Dự án + **[Ưu tiên 2]** Cây đối tượng Phân cấp Thông minh (`Cha -> Con -> Cháu`), Ẩn/Hiện Hàng loạt 1 Click & Tự gom nhóm `Array` + **[Ưu tiên 3]** Bảng Thống kê Vật tư (`BOM` / `TK` / `LI`) | `[?] WAITING_REVIEW` | [docs/tasks/TASK-17-material-bom-takeoff-and-terminal-command.md](./docs/tasks/TASK-17-material-bom-takeoff-and-terminal-command.md) |
| **TASK-18** | Khắc phục Lỗi Không Chọn Được Chi Tiết Nhỏ Nằm Trên Mặt Tường (`Prism12` Đỏ trên `Prism3` Xám), Xử lý Sọc Caro Đỏ-Xám (Z-Fighting), Chống Nhảy Loạn Xạ Cây Thư Mục & Tối Ưu Chống Lag Khi Rê Chuột | `[?] WAITING_REVIEW` | [docs/tasks/TASK-18-fix-coplanar-selection-zfighting-and-tree-jump-lag.md](./docs/tasks/TASK-18-fix-coplanar-selection-zfighting-and-tree-jump-lag.md) |
| **TASK-20** | Cổng Agent bên ngoài (Agent Gateway): nghiên cứu & thiết kế để agent đọc bản vẽ, chạy lệnh, tính BOM, vẽ/đổi màu, nhận sự kiện chọn. Chia 3 giai đoạn; giai đoạn 2 (VPS) cần phê duyệt bảo mật. **Đối chiếu TASK-42 (21/12/2026): một phần đã triển khai/deploy qua MCP relay (`?bridge=remote`, khóa read/write, tab mới nhất) nhưng phạm vi gốc chưa đạt hết (chưa cổng phiên theo dự án/người dùng, chưa sự kiện chọn, chưa audit/rate-limit, chưa xác nhận ghi trong trình duyệt) nên vẫn TODO, không đóng** | `[ ] TODO` (đã có MCP relay một phần — xem TASK-42) | [docs/tasks/TASK-20-agent-gateway-research-and-design.md](./docs/tasks/TASK-20-agent-gateway-research-and-design.md) · [docs/AGENT-GATEWAY-GUIDE.md](./docs/AGENT-GATEWAY-GUIDE.md) |
| **TASK-21** | Đường đọc nhanh cho agent: đo dài/rộng/cao, phân loại vật liệu, tính Array (số bản sao, pitch, leftover), BOM. Lưu sẵn số liệu khi lưu bản vẽ để đọc không cần kernel | `[ ] TODO` | [docs/tasks/TASK-21-agent-measure-and-array-fast-path.md](./docs/tasks/TASK-21-agent-measure-and-array-fast-path.md) |
| **TASK-22** | Củng cố đa mô hình cho agent trong app: bảng năng lực mô hình, phân loại lỗi trung lập, lịch sử gắn nhà cung cấp, kiểm thử hợp đồng với API thật | `[ ] TODO` | [docs/tasks/TASK-22-multi-provider-hardening.md](./docs/tasks/TASK-22-multi-provider-hardening.md) |
| **TASK-23** | Nâng cấp agent trong app: bộ đánh giá bằng số liệu, công cụ kế hoạch, bước kiểm chứng bắt buộc sau khi ghi | `[ ] TODO` | [docs/tasks/TASK-23-agent-maturity-eval-plan-verify.md](./docs/tasks/TASK-23-agent-maturity-eval-plan-verify.md) · [docs/AGENT-DEVELOPMENT-GUIDE.md](./docs/AGENT-DEVELOPMENT-GUIDE.md) |
| **TASK-19** | Khắc phục Triệt để Hiện tượng Sọc Caro Đỏ-Xám (Z-Fighting) giữa Bức Tường (`Prism3`) và Các Thanh Lam / Tấm Ốp (`Prism10`, `Prism11`, `Prism12`) | `[x] DONE` | [docs/tasks/TASK-19-fix-wall-slat-zfighting.md](./docs/tasks/TASK-19-fix-wall-slat-zfighting.md) |
| **TASK-24** | Kết nối API tự động (dán khóa là nhận danh sách mô hình) qua VPS LLM Proxy, chống chặn CORS trình duyệt, tự động lọc mô hình Chat & bảo mật khóa | `[?] WAITING_REVIEW` | [docs/tasks/TASK-24-auto-discover-api-models.md](./docs/tasks/TASK-24-auto-discover-api-models.md) |
| **TASK-25** | Gia cố Năng lực Phục vụ & Chống Sập VPS (Server Capacity Hardening): Chuyển Pipe Streaming không đệm cho LLM Proxy, Giới hạn Đồng thời Proxy (503), Giới hạn Kích thước Body Storage (413), Tự động Khởi động lại `storage-api` khi Deploy & Cập nhật Thông số VPS trong `MAINTENANCE.md` | `[~] IN_PROGRESS` | [docs/tasks/TASK-25-server-capacity-hardening.md](./docs/tasks/TASK-25-server-capacity-hardening.md) |
| **TASK-26** | Chống mất dữ liệu bản vẽ (Sync Data Safety): Đọc/ghi Local an toàn không ghi đè, Outbox hàng đợi thử lại, Lưu tức thì khi ẩn tab/đóng tab, Versioning & 409 Conflict trên Server, Snapshot thưa & Bỏ ghi trùng (Chưa deploy, chưa kiểm chứng trên trình duyệt thật) | `[~] IN_PROGRESS` (Reviewer 03/11: 409 chưa chạy thật → xem TASK-27) | [docs/tasks/TASK-26-sync-data-safety.md](./docs/tasks/TASK-26-sync-data-safety.md) |
| **TASK-27** | Sửa dứt điểm đồng bộ phiên bản & xung đột (sequel TASK-26): client giữ `version` server, gửi `baseVersion` đúng trong body, hộp thoại xử lý 409, bỏ ghi `cad_entities`, test tích hợp client↔server thật & kiểm chứng trình duyệt K1–K8 đạt 100% | `[x] DONE` | [docs/tasks/TASK-27-version-sync-conflict-wiring.md](./docs/tasks/TASK-27-version-sync-conflict-wiring.md) |
| **TASK-28** | Điều tra và khắc phục lỗi Boolean Cut với khối đùn và hồi quy đồng bộ chọn Viewport ↔ Cây đối tượng (chỉ sửa sau khi tái hiện/xác định nguyên nhân) | `[?] WAITING_REVIEW` | [docs/tasks/TASK-28-boolean-cut-and-selection-sync-investigation.md](./docs/tasks/TASK-28-boolean-cut-and-selection-sync-investigation.md) |
| **TASK-29** | Sửa lỗi chat AI `Invalid URL` khi dùng Base URL proxy cùng origin dạng đường dẫn tương đối (`/api/llm-proxy/...`) dù kiểm tra API key thành công | `[?] WAITING_REVIEW` | [docs/tasks/TASK-29-ai-chat-relative-proxy-url.md](./docs/tasks/TASK-29-ai-chat-relative-proxy-url.md) |
| **TASK-30** | Làm gọn và tìm kiếm danh sách model AI; chỉ ưu tiên model phù hợp với provider và agent, phân biệt catalog công khai với model đã xác minh dùng được bằng API key | `[x] DONE` | [docs/tasks/TASK-30-ai-model-picker-and-key-compatibility.md](./docs/tasks/TASK-30-ai-model-picker-and-key-compatibility.md) |
| **TASK-31** | Bổ sung/tích hợp NVIDIA NIM làm provider AI: nhận diện `nvapi-`, discovery model, proxy allowlist an toàn và chat Completions đúng endpoint | `[?] WAITING_REVIEW` | [docs/tasks/TASK-31-nvidia-nim-provider.md](./docs/tasks/TASK-31-nvidia-nim-provider.md) |
| **TASK-32** | Điều tra AI báo hoàn thành Boolean Cut nhưng tường không đổi: kiểm tra giao nhau thực tế, transform world-space và xác minh thể tích sau thao tác | `[?] WAITING_REVIEW` | [docs/tasks/TASK-32-ai-boolean-cut-noop-and-verification.md](./docs/tasks/TASK-32-ai-boolean-cut-noop-and-verification.md) |
| **TASK-33** | Cấu hình trợ lý AI được lưu qua lần tải lại và kho API key mã hóa theo tài khoản, có tùy chọn ghi nhớ/xóa an toàn | `[?] WAITING_REVIEW` | [docs/tasks/TASK-33-ai-credential-persistence.md](./docs/tasks/TASK-33-ai-credential-persistence.md) |
| **TASK-34** | Tăng tốc tạo nhiều chi tiết bằng công cụ đo/lập mảng/áp dụng mảng có kiểm tra vùng và dùng bản sao hình học hiệu quả | `[?] WAITING_REVIEW` | [docs/tasks/TASK-34-ai-large-array-performance.md](./docs/tasks/TASK-34-ai-large-array-performance.md) |
| **TASK-35** | Xây dựng bộ tri thức lệnh và quy trình thao tác cho AI: hiểu precondition/ràng buộc hình học từ Sổ tay đã Việt hóa, hướng dẫn người dùng, kiểm chứng sau lệnh, báo cáo lỗi runtime vào file và bộ nhớ ngắn hạn | `[x] DONE` | [docs/tasks/TASK-35-ai-command-knowledge-and-diagnostics.md](./docs/tasks/TASK-35-ai-command-knowledge-and-diagnostics.md) |
| **TASK-36** | Cổng Hậu kiểm Bắt buộc sau khi Ghi (`Verification Gate`), Bổ sung Tool `bom_report` / `classify_material` / `run_command` (có Precheck từ `command-guide`) & Thanh trạng thái Bộ nhớ / Báo lỗi trên `ChatPanel` | `[x] DONE` | [docs/tasks/TASK-36-ai-verification-gate-bom-and-command-tools.md](./docs/tasks/TASK-36-ai-verification-gate-bom-and-command-tools.md) |
| **TASK-37** | Bằng chứng thực tế trên app thật: Parity 100% giữa bom_report (AI) và computeBomReport (UI), kiểm thử an toàn run_command và đánh giá Cổng hậu kiểm | `[x] DONE` | [docs/tasks/TASK-37-ai-run-command-and-bom-parity-evidence.md](./docs/tasks/TASK-37-ai-run-command-and-bom-parity-evidence.md) |
| **TASK-38** | Kiểm thử Offline Agent Loop & Cổng Hậu kiểm: Test Harness với Scripted Provider không cần mạng/khóa LLM, đo lường xác minh và giới hạn thực thi | `[x] DONE` | [docs/tasks/TASK-38-ai-agent-loop-offline-harness.md](./docs/tasks/TASK-38-ai-agent-loop-offline-harness.md) |
| **TASK-39** | Đổi thương hiệu hiển thị Chili3D → ZBuild và logo quả ớt đỏ → chữ Z màu vàng (chỉ phần người dùng thấy; giữ nguyên tên nội bộ, khóa lưu trữ, đuôi file, giấy phép) | `[ ] TODO` | [docs/tasks/TASK-39-rebrand-chili3d-to-zbuild.md](./docs/tasks/TASK-39-rebrand-chili3d-to-zbuild.md) |
| **TASK-40** | Quy tắc thiết kế, bảo vệ dữ liệu nguồn, kiểm soát quyền công cụ và hậu kiểm theo yêu cầu cho agent CAD. Đợt B: bảo vệ nguồn + cổng quyền + nạp quy tắc (chờ duyệt SHA trước VPS) | `[?] WAITING_REVIEW` — Batch B + C1+C1.1 (C1: `8ab2c4ab` + UI evidence `3de3d40a`; C1.1: marker đọc-lại + vô hiệu hóa bảo thủ + card cập nhật ngoài agent; C1.2: signature identity+volume, ca đổi-hình-học-giữ-hộp-bao — **chờ nghiệm thu VPS, chưa deploy**) | [docs/tasks/TASK-40-agent-design-governance-and-verification.md](./docs/tasks/TASK-40-agent-design-governance-and-verification.md) · [C1 UI evidence](./docs/tasks/TASK-40-batch-C-evidence/c1-ui/README.txt) · [docs/tasks/TASK-40-architecture-design-proposal.md](./docs/tasks/TASK-40-architecture-design-proposal.md) · ✅ [ticket localStorage — ĐÓNG 08/11/2026 tại `1d2ef2a0`](./docs/tasks/TASK-40-bug-localstorage-suite-pollution.md) · [Bộ quy tắc CAD bắt buộc](./docs/tasks/TASK-40-cad-agent-standard.md) |
| **TASK-42** | Đối chiếu MCP/live và nghiệm thu đầu-cuối an toàn: 4 commit ahead `origin/dev` (`e063a30b`→`6f22630e`) đã deploy live 23/11/2026 (health/version khớp HEAD, kiểm lại 21/12/2026 không khóa); sửa hẹp lỗi relay trả `UNKNOWN_TOOL`/`SCOPE_FORBIDDEN` khi chưa có tab bridge → `BROWSER_NOT_CONNECTED` + lọc stack khỏi lỗi trình duyệt. **TASK-43 (21/12/2026): đã commit `db6b9382`, push `origin/dev`, deploy riêng MCP relay (health ok, cả 2 khóa khi chưa có tab đều `BROWSER_NOT_CONNECTED` live); e2e vẽ bằng tài khoản/bản vẽ TEST riêng đã nghiệm thu đạt ở TASK-44 (21/12/2026)** — read chặn ghi, pristine/guard, rectangle+dimension, screenshot, DXF/PDF (PDF cold-start timeout lần đầu, retry đạt), xóa confirm, fallback tab; chờ review nên chưa DONE | `[x] DONE` | [docs/tasks/TASK-42-mcp-live-reconciliation.md](./docs/tasks/TASK-42-mcp-live-reconciliation.md) · [TASK-43](./docs/tasks/TASK-43-mcp-deploy-live-acceptance.md) · [TASK-44](./docs/tasks/TASK-44-mcp-live-e2e-test-drawing.md) · [README-MCP.md](./README-MCP.md) |
| **TASK-44** | Nghiệm thu MCP live đầu-cuối trên bản vẽ test trống (tài khoản test, tab `?bridge=remote` Connected): khóa read/write scope, `new_document` pristine/guard, rectangle 120×60 + dimension 120, measure/screenshot, export DXF/PDF, xóa node confirm, tab mới nhất/fallback; cuối bản vẽ test sạch, không sửa code/deploy | `[x] DONE` | [docs/tasks/TASK-44-mcp-live-e2e-test-drawing.md](./docs/tasks/TASK-44-mcp-live-e2e-test-drawing.md) |
| **TASK-45** | Trang cá nhân/link MCP/logo DV/home + tối ưu bản vẽ lớn/plugin/agent: phần profile/MCP/logo DONE; phần bản vẽ lớn 7 đợt nền đã deploy nhưng fps/RAM/OCC thật, BVH/LOD wiring/worker/plugin manifest/hai máy còn nợ | `[?] WAITING_REVIEW` (profile DONE, large-drawing chưa DONE) | [profile](./docs/tasks/TASK-45-profile-mcp-logo-home.md) · [large drawing](./docs/tasks/TASK-45-large-drawing-optimization-plugin-agent.md) |
| **TASK-46** | UI tự áp agent-ops + auth OTP + ẩn AI Assistant/logo DV; đã deploy, UI áp op/reload + desktop/390 sáng/tối đạt tại TASK-51, còn OTP đúng mã hộp thư thật và điện thoại/Safari thật | `[?] WAITING_REVIEW` | [docs/tasks/TASK-46-agent-ops-ui-auth-otp.md](./docs/tasks/TASK-46-agent-ops-ui-auth-otp.md) · [TASK-51](./docs/tasks/TASK-51-task46-agent-ops-apply-live-test.md) |
| **TASK-47** | Thanh công cụ dưới trượt ngang màn nhỏ; TASK-55 nghiệm thu bản vẽ test live 390 sáng/tối đạt (statusbar 1440/390 cuộn 0→1050→0, nút cuối/AI bridge tới được, overflowX=false, badge gap12), sửa hẹp desktop1280 statusbar tràn 1432→1280 commit 804a620b deploy live; còn điện thoại/Safari thật + acts có dữ liệu live | `[?] WAITING_REVIEW` | [docs/tasks/TASK-47-bottom-toolbar-scroll-small-screen.md](./docs/tasks/TASK-47-bottom-toolbar-scroll-small-screen.md) · [TASK-55](./docs/tasks/TASK-55-nghiem-thu-task47-toolbar-390.md) · [evidence](./docs/tasks/TASK-55-evidence/) |
| **TASK-48** | Khôi phục Bản vẽ gần đây ở Home sau lưu; live tài khoản thật lưu/Home/mở lại/reload đạt | `[x] DONE` | [docs/tasks/TASK-48-home-recent-documents-empty.md](./docs/tasks/TASK-48-home-recent-documents-empty.md) |
| **TASK-49** | MCP link copy lại sau reload + tab tự nối agent + presence/check_connection; thu hồi/copy/agent/presence kiểm thật tại TASK-50 | `[x] DONE` | [docs/tasks/TASK-49-mcp-link-copy-auto-bridge-presence.md](./docs/tasks/TASK-49-mcp-link-copy-auto-bridge-presence.md) |
| **TASK-50** | Đóng nốt TASK-49 (confirm thu hồi 2 bước, deploy, thu hồi link test, copy/agent chặn, presence đổi document) + rà đóng TASK-45–48/ROADMAP/PLAN | `[x] DONE` | [docs/tasks/TASK-50-close-task49-and-review-task45-48.md](./docs/tasks/TASK-50-close-task49-and-review-task45-48.md) |
| **TASK-51** | Nghiệm thu TASK-46 UI tự áp agent-op trên bản vẽ test TASK51 (add/update/delete đúng 1 lần, reload không trùng, cursor/badge, desktop/390 sáng/tối, thu hồi link 401); muse quản lý kiểm chéo đạt đóng DONE, badge chồng Command/khó đọc tối chuyển TASK-52; còn điện thoại/Safari thật thuộc nợ TASK-46 | `[x] DONE` | [docs/tasks/TASK-51-task46-agent-ops-apply-live-test.md](./docs/tasks/TASK-51-task46-agent-ops-apply-live-test.md) · [evidence](./docs/tasks/TASK-51-evidence/) |
| **TASK-52** | Sửa badge đồng bộ agent chồng dòng Command + khó đọc theme tối: badge nâng trên statusbar (gap 12px), nền panel đặc + chữ foreground theo theme; deploy 8ddc4a10, live desktop1280/390 sáng/tối gap 12/overlap=false/overflowX=false, evidence TASK-52 | `[x] DONE` | [docs/tasks/TASK-52-badge-dong-bo-agent.md](./docs/tasks/TASK-52-badge-dong-bo-agent.md) · [evidence](./docs/tasks/TASK-52-evidence/) |
| **TASK-53** | Chống trùng agent-op khi đổi máy/profile: mốc applied_seq + claim lease phía server CAD (agent_op_cursors), ack sau áp+lưu, bản cũ khởi tạo mốc=max seq cũ; deploy eace0e3f, profile mới không áp lại (4→4, pull cursor0 rỗng appliedSeq=8), dọn trùng bản test 4→2, op mới seq9 áp 1 lần reload/profile mới không trùng, thu hồi link 401, evidence TASK-53 | `[x] DONE` | [docs/tasks/TASK-53-chong-trung-agent-op-doi-profile.md](./docs/tasks/TASK-53-chong-trung-agent-op-doi-profile.md) · [evidence](./docs/tasks/TASK-53-evidence/) |
| **TASK-54** | Khép 2 khe TASK-53: idempotent `add_entities` theo op id đóng dấu `node.userData.dunvexAgentOpId` (crash sau lưu trước ack, hết lease, profile mới áp lại bỏ qua trùng, ack tự lành) + baseline bản cũ theo `projects.updated_at` (op chờ sau lần lưu cuối pending áp 1 lần, thiếu hàng document fallback max seq); deploy cbad4407, live crash seq12 node 4→4 crash-rect=1 appliedSeq lành 12, xoá seq13 về node 2, thu hồi link 401, evidence TASK-54 | `[x] DONE` | [docs/tasks/TASK-54-khep-khe-agent-op.md](./docs/tasks/TASK-54-khep-khe-agent-op.md) · [evidence](./docs/tasks/TASK-54-evidence/) |
| **TASK-55** | Nghiệm thu TASK-47 toolbar bản vẽ test live 390 sáng/tối + desktop1280; phát hiện/sửa hẹp desktop statusbar tràn (min-width:0 .left/.tip) commit 804a620b, test 37/37 + tsc/Biome/diff-check 0, deploy release 20261224_140002_804a620b health/version khớp, live lại phone390 cuộn/bấm đạt + desktop1280/1280 nút cuối/AI bridge trong viewport; CHƯA KIỂM điện thoại/Safari thật + acts có dữ liệu | `[x] DONE` | [docs/tasks/TASK-55-nghiem-thu-task47-toolbar-390.md](./docs/tasks/TASK-55-nghiem-thu-task47-toolbar-390.md) · [evidence](./docs/tasks/TASK-55-evidence/) |
| **TASK-56** | Nghiệm thu live TASK-17 bản vẽ test: Home A/B/A đúng, cây Cha/Con + 1 click mắt ẩn/hiện 3 + ISOLATE/SHOWALL + gom *_copy, BOM scope/tổng 8/9.00m/4.25m²/đơn giá/CSV UTF-8/copy/TK đạt; sửa hẹp dialog BOM phone390 tràn commit 9b0106e2 test 6/6 deploy release 20261224_145244_9b0106e2 health/version khớp, phone390 sáng/tối đạt; CHƯA KIỂM Array thật/kéo-thả cây/điện thoại-Safari thật | `[?] WAITING_REVIEW` | [docs/tasks/TASK-56-nghiem-thu-live-task17-bom-cay.md](./docs/tasks/TASK-56-nghiem-thu-live-task17-bom-cay.md) · [evidence](./docs/tasks/TASK-56-evidence/) |

---

## 3. Hồ sơ Vận hành, Cấu hình `.env` & Bảo trì Hạ tầng

- **Địa chỉ máy chủ Live trên VPS (Google Cloud):** [http://136.66.95.155](http://136.66.95.155)
- **Sổ tay vận hành & bảo trì VPS / GitHub / `.env`:** [docs/MAINTENANCE.md](./docs/MAINTENANCE.md)

---

## 4. Quy ước Trạng thái & Quy tắc Bắt buộc dành cho AI Thực thi (Worker AI Workflow Rules)

### 4.1. Vòng đời Trạng thái Công việc (Task Lifecycle)
- `[ ] TODO`: Đã phân tích nguyên nhân gốc rễ và lập hồ sơ kỹ thuật chi tiết trong `docs/tasks/TASK-XX-*.md`, chờ giao việc.
- `[~] IN_PROGRESS`: AI thực thi đang tiến hành sửa code và viết kiểm thử.
- `[?] WAITING_REVIEW` (**Chờ Review / Nghiệm thu**): AI thực thi đã hoàn thành code, pass 100% test & build, đã deploy lên VPS và **đã ghi đầy đủ Nhật ký Thực thi (Execution Log)** vào cuối file `docs/tasks/TASK-XX-*.md`.
- `[x] DONE`: Đã được Người dùng và AI Kiến trúc sư kiểm tra nghiệm thu và xác nhận đóng task.

### 4.2. Quy tắc Bắt buộc để Lưu vết (Traceability Rules — Tuyệt đối tuân thủ)
1. **Không tự ý nhảy cóc sang `[x] DONE`:**
   - Khi AI thực thi làm xong một `TASK-XX`, chỉ được chuyển trạng thái trong `ROADMAP.md` và trong file `docs/tasks/TASK-XX-*.md` từ `[ ] TODO` / `[~] IN_PROGRESS` sang **`[?] WAITING_REVIEW`**.
   - Chỉ khi Người dùng xác nhận nghiệm thu đạt yêu cầu thì mới chuyển sang `[x] DONE`.
2. **Bắt buộc ghi "Nhật ký Thực thi & Báo cáo Thay đổi (Execution Log)" vào cuối file `docs/tasks/TASK-XX-*.md`:**
   - Trước khi commit kết thúc nhiệm vụ, AI thực thi **BẮT BUỘC** phải cập nhật mục **`## 5. Nhật ký Thực thi & Báo cáo Thay đổi (Execution Log)`** ở cuối file `docs/tasks/TASK-XX-*.md` với đầy đủ các thông tin:
     - **Ngày giờ thực hiện & Mã Commit (`git rev-parse --short HEAD`)**.
     - **Danh sách chi tiết từng file đã sửa / thêm mới** (kèm tên hàm/class và mô tả rõ đã sửa logic gì để sau này truy vết lỗi nhanh chóng).
     - **Danh sách các bài Unit Test đã thêm/cập nhật** và kết quả chạy `npm run test` + `npm run build`.
     - **Trạng thái Deploy lên VPS** (`http://136.66.95.155`).

## Cập nhật TASK-56 DONE + giao TASK-57 (24/12/2026 đêm)
- Kiểm chéo TASK-56 ĐẠT, đóng DONE (chi tiết cuối phiếu TASK-56). TASK-17 giữ WAITING_REVIEW nợ Array thật/kéo cây/cây phone/Safari.
- Giao TASK-57 nghiệm thu live TASK-18 bản vẽ test, duyệt [TASK57-APPROVE-20261224-2215], CHỜ REVIEW.

## Cập nhật TASK-57 (24/12/2026 đêm) — WAITING_REVIEW
- Nghiệm thu live TASK-18 bản vẽ test 61 node tường xám + 5 lam đỏ mỏng đồng phẳng cuối cây: click viewport đúng Lam-5/3/1/4 + tường trống đúng Tuong, cây scrollTop Lam-5 0->1204/Lam-3+Lam-1 giữ 1204/tường ->28/click dòng cây giữ 28/Lam-4 ->1180, z-fighting crop sáng/tối không sọc caro, hover 280 bước 60,1fps maxGap 17ms, desktop1280/phone390 sáng/tối overflowX=false overlap=false, test liên quan 281/281. Không lỗi thật, không sửa code/deploy. Evidence docs/tasks/TASK-57-evidence/.
- CHƯA KIỂM: điện thoại/Safari thật, chuột thật máy An, bản vẽ thật Prism12/Prism3. TASK-18 + TASK-57 giữ WAITING_REVIEW chờ muse quản lý kiểm chéo.

## Cập nhật TASK-57 DONE + giao TASK-58 (24/12/2026 đêm)
- Muse quản lý kiểm chéo TASK-57 ĐẠT (diff docs/evidence, tự xem click Lam-5/z-fighting sáng-tối/phone, live-log khớp số, health 200 version 9b0106e2). Đóng TASK-57 DONE; TASK-18 giữ WAITING_REVIEW nợ chuột thật/bản thật/Safari.
- Giao TASK-58 nghiệm thu live TASK-28 Boolean Cut + đồng bộ chọn viewport/cây trên bản test, duyệt [TASK58-APPROVE-20261224-2250], CHỜ REVIEW.

## Cập nhật TASK-58 (24/12/2026 đêm) — WAITING_REVIEW
- Nghiệm thu live TASK-28 bản test: push `beed3c02` origin/dev EXIT 0, health 200 version `9b0106e2`. Tường 3000x1200x370 + dao 600x800 + Shell hở: tool/target Shell bị từ chối đích danh, cut solid tạo Boolean1 lỗ xuyên tường, undo/redo đúng, autosave serverVersion 4, reload giữ; wasm volume 1.332.000.000/faces6 -> 1.154.400.000/faces10; đồng bộ chọn viewport/cây đúng tên; desktop1280/phone390 sáng/tối overflowX=false overlap=false; test 136/136. Không lỗi thật TASK-28, không sửa code/deploy. Evidence `docs/tasks/TASK-58-evidence/`.
- Ghi nhận panel Subtract phone390 chồng chữ, toast phone CHƯA KIỂM. CHƯA KIỂM điện thoại/Safari thật, chuột/tap thật, bản vẽ thật. TASK-28 + TASK-58 giữ WAITING_REVIEW chờ muse quản lý kiểm chéo.

## Cập nhật TASK-58 DONE + giao TASK-59 (24/12/2026 đêm)
- Kiểm chéo muse quản lý ĐẠT: diff docs/evidence không code, tự xem evidence cut lỗ xuyên/undo/chọn Dao/toast Shell/desktop+phone sáng, tự chạy lại test 136/136, live health/version 200 `9b0106e2`. Đóng TASK-58 DONE; TASK-28 giữ WAITING_REVIEW (Safari/chuột thật/bản thật/toast phone CHƯA KIỂM).
- Giao TASK-59 sửa hẹp panel Subtract chồng chữ trên phone390 (evidence TASK-58), duyệt [TASK59-APPROVE-20261224-2330], CHỜ REVIEW.

## Cập nhật TASK-59 (25/12/2026) — WAITING_REVIEW
- Sửa panel Subtract phone390 chồng chữ: cap width theo trần 90%, media ≤640px wrap thanh đếm/✓/✕ xuống hàng riêng + panel tránh nhãn viewport. Commit `bbd983d8`+`aaad77e7` push origin/dev, deploy release `20261224_165247_aaad77e7` rollback `20261224_163321_bbd983d8`, health/version 200 `aaad77e7`. Phone390 sáng/tối panel 353x104 overflowX=false overlapPanelVp=false checkbox/✓/✕ bấm được; desktop1280 panel 501x63 như cũ; test 169/169, tsc/Biome format/diff-check exit 0. Evidence `docs/tasks/TASK-59-evidence/`.
- CHƯA KIỂM toast phone Shell, điện thoại/Safari thật, bản vẽ thật. TASK-59 + TASK-28 giữ WAITING_REVIEW chờ muse quản lý kiểm chéo.

## Cập nhật TASK-59 DONE + giao TASK-60 (25/12/2026 đêm)
- Kiểm chéo TASK-59 ĐẠT, đóng DONE: diff đúng 3 file panel, tự xem evidence phone390 sáng/tối không chồng chữ + desktop như cũ, live-log khớp panel 353x104/501x63 overlap=false, tự chạy lại commandContext 33/33, live health 200 version `aaad77e7`. TASK-28 giữ WAITING_REVIEW (toast phone Shell/Safari/chuột thật/bản thật CHƯA KIỂM); TASK-17/18/46/47 giữ WAITING_REVIEW.
- Giao TASK-60 nghiệm thu live Array tạo mảng thật (nợ TASK-17 + TASK-34 plan/apply array) trên bản vẽ test: mảng 50 bằng lệnh Array thật, đếm node/bbox, undo đúng 1 bước/redo, autosave/reload, fps, desktop/phone sáng/tối; chạy lại arrayTools test plan tràn biên. Không cần key AI như 24/29/31/33, duyệt [TASK60-APPROVE-20261225-0015], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-59 DONE + giao TASK-60 (25/12/2026)
- Kiểm chéo muse quản lý ĐẠT: diff code đúng commandContext, tự chạy lại test 33/33, tự xem evidence phone390 sáng/tối + desktop sáng panel không chồng, live 200 version `aaad77e7`. Đóng TASK-59 DONE; TASK-28 giữ WAITING_REVIEW (toast phone/Safari/bản thật CHƯA KIỂM).
- TASK-61 nghiệm thu live TASK-32 Boolean Cut qua run_program/agent xếp sau TASK-60 Array thật (hai luồng cùng đóng TASK-59, đã chốt số tránh trùng), duyệt [TASK61-APPROVE-20261225-0012], chưa giao.

## Cập nhật TASK-60 Array thật — CHỜ REVIEW (25/12/2026 đêm)
- Nghiệm thu live Array bản test TASK60-array-test: lam 100x1100x5, ribbon Array Linear offsetX150 count50, tổng 50 lam (gốc + folder 49), bbox 7450x1100x5 pitch150 gap50, undo 1 bước/redo, autosave server nodes52/reload giữ, fps45.4, desktop/phone390 sáng/tối không tràn; ca200 folder199+gốc fps44.4; arrayTools 14/14. Không sửa code/deploy. Evidence docs/tasks/TASK-60-evidence/. TASK-60/17/34 giữ WAITING_REVIEW chờ kiểm chéo, TASK-61 xếp sau chưa giao.

## Cập nhật TASK-60 DONE + giao TASK-61 (25/12/2026 đêm)
- TASK-60 kiểm chéo đạt, đóng DONE: diff docs/evidence không code, tự xem evidence mảng 50 desktop/phone sáng/tối + ca 200, live-log nodes52/bbox7450/pitch150/gap50/undo-redo/reload/fps45.4-44.4, tự chạy arrayTools 14/14, live health ok version aaad77e7. TASK-17/34 giữ WAITING_REVIEW (Safari/chuột thật/tree drag CHƯA KIỂM).
- Giao TASK-61 nghiệm thu live TASK-32 Boolean Cut qua run_program/agent trên bản test, duyệt [TASK61-APPROVE-20261225-0012], dừng CHỜ REVIEW, không tự đóng TASK-61/32.

## Cập nhật TASK-61 nghiệm thu live TASK-32 Boolean Cut qua run_program — CHỜ REVIEW (25/12/2026 đêm)
- Push 82b36727 origin/dev EXIT:0, live health 200 version aaad77e7. Bản test TASK61 qua MCP link test riêng đã thu hồi: cut xuyên throughCut:true verified probed15 vol 1.332.000.000→1.154.400.000 faces 6→10, created/removed đúng, autosave/reload giữ; ca âm không giao/blind/Shell tool-target đều lỗi đích danh, node/volume nguyên; transform dịch +1000Y node agent tự tạo cut verified; desktop1280/phone390 sáng/tối lỗ xuyên rõ overflowX=false; test 108/108. Không sửa code/deploy. Evidence docs/tasks/TASK-61-evidence/. TASK-61/32 giữ WAITING_REVIEW chờ kiểm chéo; điện thoại/Safari/bản thật/chat AI/xoay transform CHƯA KIỂM.

## Cập nhật TASK-61 DONE + giao TASK-62 (25/12/2026 đêm)
- TASK-61 kiểm chéo đạt, đóng DONE: diff docs/evidence không code, tự xem evidence lỗ xuyên desktop/phone + ca âm nguyên trạng, live-log throughVerified probed15 vol 1.332→1.1544 tỷ faces 6→10/autosave-reload/link thu hồi 401, transform +1000Y chứng minh worldTransform, tự chạy test 108/108, live health 200 version aaad77e7. TASK-32 giữ WAITING_REVIEW (chat key/xoay transform/Safari/chuột/bản thật CHƯA KIỂM).
- Giao TASK-62 nghiệm thu live kéo-thả cây + panel cây phone390 (nợ TASK-17) trên bản test, duyệt [TASK62-APPROVE-20261225-0105], dừng CHỜ REVIEW; không tự mở giai đoạn 1.

## Cập nhật TASK-62 kéo-thả cây + panel phone390 — CHỜ REVIEW (25/12/2026 đêm)
- Bản test TASK62 10 node: kéo Lam-1 Con→Dich đúng, Cha→Con/Cha→Cha bị chặn nguyên trạng, Lam-2→root, undo/redo/autosave/reload giữ (server version 15, nodeCount 10). Lỗi phone390 panel cây display:none không nút mở: sửa drawer + nút Cây commit ca1cb92b test 45/45 deploy 01:32, nút bị gizmo che sửa hạ top 64px commit ba0d5eaf deploy 01:54 rollback ca1cb92b, health/version 200 khớp ba0d5eaf (Caddy/MCP khôi phục bằng deploy-mcp sau deploy frontend).
- Live after ba0d5eaf phone390 sáng/tối nút Cây 56×36 (326,215) mở drawer 320×324 hiện 10 node, chọn Lam-1 hiện Properties, đóng lại được; desktop1280 sáng/tối sidebar 360 hiện đủ; overflowX=false, badge-Command gap12 overlap=false. Evidence docs/tasks/TASK-62-evidence/. CHƯA KIỂM điện thoại/Safari/tap thật, kéo-thả touch phone, bản vẽ thật. TASK-62/17 WAITING_REVIEW chờ kiểm chéo, không tự đóng, không tự mở giai đoạn 1.
