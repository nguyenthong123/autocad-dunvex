# Dunvex CAD MCP relay

This package is a Streamable HTTP MCP relay for the browser-based CAD application. The MCP
process does not recreate CAD geometry or read the document database directly: it forwards
tools to the signed-in browser, where the existing application tools, document model, and
shape provider run.

## Current boundary

The document runtime is in the browser. The browser must be open to the app with
`?bridge=remote`, signed in to any Dunvex account, and connected to the document to edit. The
bridge exposes that tab's active document, not a server-side drawing catalog; IDs returned by
these tools are document/node IDs from the current model. If multiple tabs are connected, MCP
calls are routed to the most recently connected tab.

The current document model has no general CAD layer collection or single polyline entity.
Consequently, this relay does **not** claim to provide the original 17-tool CAD API:
`list_drawings`, `get_drawing`, `get_drawing_state`, `get_entities`, `get_entity`, `render_preview`,
`create_drawing`, `save_drawing`, layer CRUD, `update_entity`, `transform_entity`,
`delete_entity`, `undo`, `redo`, and `validate_drawing` are not exposed as MCP façades.
Polyline is not supported by `add_entity`/`batch_add_entities`. Use the existing node, command,
selection, camera, and `run_program` tools when they are advertised by the active app.

The app's exporter supports DXF and PDF (as well as its advertised 3D formats), but not SVG.
`export_nodes` normally downloads in the browser; `returnBase64:true` returns small files through
the relay, capped at 700 KiB raw size.

## Endpoint and authentication

- Streamable HTTP: `https://<APP_DOMAIN>/mcp`
- Health: `https://<APP_DOMAIN>/health` → `{"status":"ok","version":"1.0.0"}`
- Browser relay WebSocket: `wss://<APP_DOMAIN>/mcp/ws`
- MCP auth header: `Authorization: Bearer <MCP_API_KEY_READ|MCP_API_KEY_WRITE>`

Read and write keys are separate, must each be at least 32 bytes, and must not be equal. The
read key only sees the server's read-only allowlist; the write key can call advertised app tools.
Read-key calls to `export_nodes` are forced into `returnBase64:true` mode so they never trigger a
browser download. Deleting a node through `delete_node` requires `confirm:true`. Error responses use
`{code,message,details}` and never include server stack traces. Keys are compared using a
constant-length timing-safe digest comparison and are not logged.

The browser bridge sends the app's current session token over its TLS-protected WebSocket
handshake. The relay verifies the token against `/api/auth/me` both when connecting and before
each tool call, but does not bind the browser to a particular user ID. Any valid signed-in
account may connect. Multiple tabs can stay connected; the latest connection receives MCP calls,
and if it disconnects, routing falls back to the most recently connected tab still online.
Protect the MCP API keys: a client with a write key can operate on the active document of the
currently selected browser tab.

Tool-call errors are structured `{code,message,details}`: `BROWSER_NOT_CONNECTED` when no
signed-in `?bridge=remote` tab is connected (added in TASK-42, deployed to the live relay
in TASK-43 on 2026-12-21 and verified live with both keys while no tab was connected),
`UNKNOWN_TOOL` for a name the connected tab does not advertise,
`SCOPE_FORBIDDEN` when a read key calls a write tool, `CONFIRMATION_REQUIRED` for
`delete_node` without `confirm:true`, and `OUTPUT_TOO_LARGE` for oversized text/image/base64
output. Browser-supplied error text is relayed without stack-trace lines and with an
allowlisted `details` shape (`index`, `bytes`, `limitBytes`, `parameter`, `deniedNodeIds`).

## Reconciliation status (TASK-42, 2026-12-21)

In TASK-43 (2026-12-21) the TASK-42 relay fix was committed as `db6b9382`, pushed to
`origin/dev`, and deployed with `scripts/deploy-mcp.sh` (only `mcp-server` + `caddy`;
the frontend release and `/version.json` remain at `6f22630e`, 2026-11-23). Live checks
after deploy: `/health` ok, `GET /mcp` 405, `POST /mcp` without/with a wrong key 401 with
a structured body and no stack trace, and both real keys returned
`BROWSER_NOT_CONNECTED` with zero advertised tools while no browser tab was connected.
End-to-end live drawing verification with a test account/drawing (read-key write block,
pristine `new_document` and its non-pristine guard, rectangle+dimension with measured
bounds, screenshot, DXF/PDF export, confirmed delete, newest-tab routing/fallback) was
completed in TASK-44 on 2026-12-21 on an empty test drawing, ending with the test
document cleaned to zero nodes. One caveat: the first PDF export timed out
(`TOOL_TIMEOUT`, cold exporter exceeding the relay timeout); immediate retries of
rectangle-only and rectangle+dimension PDF exports succeeded in under 2 seconds. Those
paths are also covered locally by `mcp-server` tests (fake browser) and the
`packages/ai` bridge/entity/file/document tests. See
`docs/tasks/TASK-42-mcp-live-reconciliation.md`,
`docs/tasks/TASK-43-mcp-deploy-live-acceptance.md`, and
`docs/tasks/TASK-44-mcp-live-e2e-test-drawing.md` for the full table and what of TASK-20
remains unimplemented (per-project session gateway, selection events, audit log,
rate limiting, in-browser write confirmation).

## Available tools

The server advertises the tool catalog sent by the active browser. The following tools are
available in the current app build; other tools may be present according to app/plugin setup.

| Tool | Purpose and inputs | Result |
|---|---|---|
| `new_document` | Create the active document; optional `name`. Replaces only a verified pristine, empty, never-saved new document; refuses existing work or loaded documents. | `documentId`, `name`, `creation`; replacement includes the old ID and name in `details.replacedDocument` |
| `add_entity` | Add one supported 2D entity. See entity inputs below. | `documentId`, created node ID |
| `batch_add_entities` | Add 1–100 supported entities in one undoable transaction. | `documentId`, each created node ID and input index |
| `get_document_state` | Summarize the active document and its nodes. | Current document state |
| `get_selection` | Read current selection. | Selected node information |
| `get_node_properties` | Read node properties; requires the node ID. | Property values |
| `run_program` | Execute the app's existing modeling/query operations. Consult its tool description and load the relevant modeling skill before use. | Created/removed nodes and query results |
| `export_nodes` | Export selected node IDs or all top-level nodes. `format` is required. `returnBase64:true` opts into relay-safe file content. | Filename, size, node IDs; optional base64 |
| `capture_screenshot` / `capture_views` | Capture the current viewport as one or more images. | Image content |
| `get_ribbon`, `list_materials`, `get_material`, `measure_nodes`, `bom_report` | Existing read tools, with schemas supplied by the app. | Tool-specific read result |

`new_document` also refuses a document that was edited and then undone, saved, loaded, or serialized
for export. If the app cannot establish that the document is pristine, it leaves it open.

### `add_entity` and `batch_add_entities`

Coordinates are `{x,y}` in millimetres on the XY plane (`z=0`). Angles are degrees
counter-clockwise. The supported `type` values and required fields are:

| `type` | Required fields | Optional fields |
|---|---|---|
| `line` | `start`, `end` | `name` |
| `rectangle` | `origin`, `width`, `height` | `name` |
| `circle` | `center`, `radius` | `name` |
| `arc` | `center`, `radius`, `startAngle`, `endAngle` | `name` |
| `text` | `content`, `position` | `textHeight`, `color`, `name` |
| `dimension` | `startPoint`, `endPoint`, `textPoint` | `textHeight`, `textOverride`, `color`, `name` |

Lengths and radii must be positive; line endpoints and dimension endpoints must differ. Arc angles
must satisfy `0 <= startAngle < endAngle <= 360`. `color` is an integer RGB value from 0 to
16777215. The batch validates all inputs before mutation; if a creation fails, its transaction
rolls back and the response identifies the input index when available. Created geometry uses the
existing core `run_program` capability; annotations use the existing `TextAnnotation` and
`DimensionAnnotation` model classes.

Example:

```json
{
  "entities": [
    {"type":"rectangle","origin":{"x":0,"y":0},"width":100,"height":50},
    {"type":"circle","center":{"x":50,"y":25},"radius":15},
    {
      "type":"dimension",
      "startPoint":{"x":0,"y":0},
      "endPoint":{"x":100,"y":0},
      "textPoint":{"x":50,"y":-10},
      "textOverride":"100 mm"
    },
    {"type":"text","content":"MCP TEST 100x50","position":{"x":0,"y":65}}
  ]
}
```

### Export example

Call `export_nodes` with `{"format":".dxf","returnBase64":true}`. Decode the returned `base64`
field and save it under the returned `filename`. `.pdf` is also supported by the current app
exporter. The browser download behavior remains the default when `returnBase64` is omitted.

## Local tests

```sh
npm test --prefix mcp-server
npx rstest packages/ai/test/entityTools.test.ts packages/ai/test/fileTools.test.ts
```

The live workflow test requires a running server and an authenticated browser with
`?bridge=remote` connected to any signed-in Dunvex account:

```sh
MCP_URL=https://<APP_DOMAIN>/mcp \
MCP_API_KEY_WRITE='<write-key>' \
MCP_OUTPUT_DIR=./mcp-test-output \
npm run test:e2e --prefix mcp-server
```

It creates `MCP Test`, draws a 100 × 50 mm rectangle, a centered radius-15 circle, a horizontal
dimension and text, captures a preview, exports DXF/PDF, and prints `get_document_state`. It notes
that `validate_drawing` is unavailable in this app build. Output files are written to
`MCP_OUTPUT_DIR`; they are not checked into the repository.

## MCP Inspector

Start the app in a browser with `?bridge=remote`, sign in to any Dunvex account, then run:

```sh
npx @modelcontextprotocol/inspector
```

Choose **Streamable HTTP**, enter `https://<APP_DOMAIN>/mcp`, and add the header
`Authorization: Bearer <MCP_API_KEY_WRITE>` (or the read key to inspect read-only tools). The
browser must remain connected while invoking tools.

## VPS deployment

The relay runs as a separate Compose project service on the existing app network. Its process is
not published on a public port. Caddy listens on 443 only; the existing app's port 80 mapping is
unchanged. Set DNS for `APP_DOMAIN` to the VPS and allow inbound TCP/UDP 443.

The local deployment files are `.env.deploy` (SSH target and account binding) and
`mcp-server/.env` (runtime API keys). Keep both local files at mode 600 and out of Git. The
committed templates are `.env.deploy.example` and `mcp-server/.env.example`.

Run `bash scripts/deploy-mcp.sh` from the repository root. It tests the `dunvex-cad-vps` SSH
alias, confirms the current `releases/current_release` already contains `/mcp/ws`, syncs the MCP
package without `node_modules` or `.env`, copies the runtime `.env` separately, then targets only
the `mcp-server` and `caddy` Compose services. It checks `/health` and stores a local log under
`$TMPDIR`. It does not target or restart `chili3d` or `storage-api`.

**Frontend deployment constraint:** the existing `scripts/deploy-vps.sh` activates a frontend
release by rebuilding and recreating `chili3d`, then restarts `storage-api`. This conflicts with
the no-restart requirement. `deploy-mcp.sh` therefore refuses to deploy the relay if the active
release lacks the remote browser bridge; it does not pretend that the frontend was updated or
silently replace the current app deployment. A separate approved frontend release path is needed
before a new bridge build can be activated under the no-restart constraint.
For the existing local release build, `SKIP_TYPECHECK=true` applies to both the frontend and
plugins. It does not fix TypeScript errors; run type checking separately when a checked build is
required.

After deployment, visit `https://<APP_DOMAIN>/?bridge=remote`, sign in to any Dunvex account,
and check `https://<APP_DOMAIN>/health`. View relay logs with
`sudo docker compose --project-name autocad-dunvex --env-file mcp-server/.env
-f mcp-server/compose.yml logs -f mcp-server caddy`; restart only MCP with the same options and
`restart mcp-server`.

## Known limitations and operational notes

- The MCP relay depends on a live, signed-in browser and its active document. If it disconnects,
  tool calls fail with a structured error; geometry execution is not moved to the VPS.
- Any authenticated Dunvex account can connect a browser tab. With multiple connected tabs, the
  most recently connected tab receives tool calls; a disconnected active tab falls back to the
  newest remaining connection. MCP keys therefore authorize control of whichever account's tab is
  currently active, so do not share the write key.
- Drawings and entities are not exposed as a server-side list of stable CAD entities. The
  persistent project/document format and current browser model remain unchanged.
- Generic layers, open polylines, update/transform/delete entity façades, entity validation,
  undo/redo façades, SVG export and server-side preview rendering are not implemented.
- Base64 exports are limited to 700 KiB raw file size. Larger files return `OUTPUT_TOO_LARGE`;
  use the browser's normal `export_nodes` download instead.
- Do not expose port 17374 publicly. Route HTTPS only through the configured reverse proxy and
  keep both API keys in a secret store or protected deployment environment.
