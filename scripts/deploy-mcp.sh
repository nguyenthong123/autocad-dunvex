#!/usr/bin/env bash
# Part of the Chili3d Project, under the AGPL-3.0 License.
# See LICENSE file in the project root for full license information.

set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f .env.deploy || ! -f mcp-server/.env ]]; then
    echo "Missing .env.deploy or mcp-server/.env; prepare both local config files first." >&2
    exit 1
fi

chmod 600 .env.deploy mcp-server/.env
source .env.deploy
source mcp-server/.env

if [[ -z "$DEPLOY_SSH_HOST" || -z "$DEPLOY_SSH_PORT" || -z "$DEPLOY_SSH_USER" ||
    -z "$DEPLOY_SSH_KEY_PATH" || -z "$DEPLOY_APP_DIR" || -z "$DEPLOY_COMPOSE_PROJECT" ||
    -z "$APP_DOMAIN" || -z "$MCP_USER_ID" || -z "$MCP_API_KEY_READ" || -z "$MCP_API_KEY_WRITE" ]]; then
    echo "A required deployment or MCP runtime variable is empty." >&2
    exit 1
fi

if [[ "$APP_DOMAIN" != "136.66.95.155.sslip.io" ||
    "$MCP_USER_ID" != "f475072d00964fa53d5b4deaecb30225" ||
    "$APP_DOMAIN" != "$(awk -F= '$1 == "APP_DOMAIN" { print $2 }' .env.deploy)" ||
    "$MCP_USER_ID" != "$(awk -F= '$1 == "MCP_USER_ID" { print $2 }' .env.deploy)" ]]; then
    echo "Runtime MCP identity/domain does not match .env.deploy." >&2
    exit 1
fi

if [[ ! "$MCP_API_KEY_READ" =~ ^[[:xdigit:]]{64}$ ||
    ! "$MCP_API_KEY_WRITE" =~ ^[[:xdigit:]]{64}$ ||
    "$MCP_API_KEY_READ" == "$MCP_API_KEY_WRITE" ]]; then
    echo "MCP API keys must be distinct 64-character hexadecimal values." >&2
    exit 1
fi

case "$DEPLOY_SSH_KEY_PATH" in
    "~/"*) SSH_KEY_PATH="$HOME/${DEPLOY_SSH_KEY_PATH#~/}" ;;
    *) SSH_KEY_PATH="$DEPLOY_SSH_KEY_PATH" ;;
esac
if [[ ! -r "$SSH_KEY_PATH" ]]; then
    echo "SSH identity file is not readable: $SSH_KEY_PATH" >&2
    exit 1
fi

if [[ ! "$DEPLOY_APP_DIR" =~ ^/[A-Za-z0-9._/-]+$ ||
    ! "$DEPLOY_COMPOSE_PROJECT" =~ ^[A-Za-z0-9_-]+$ ||
    ! "$DEPLOY_SSH_PORT" =~ ^[0-9]+$ ]]; then
    echo "Deployment path, project name, or SSH port has an invalid format." >&2
    exit 1
fi

if [[ -z "${TMPDIR:-}" ]]; then
    echo "TMPDIR is required for a local, non-repository deployment log." >&2
    exit 1
fi
LOG_FILE="${TMPDIR%/}/deploy-mcp-$(date -u +%Y%m%dT%H%M%SZ).log"
exec > >(tee -a "$LOG_FILE") 2>&1
on_error() {
    local status=$?
    echo "MCP deployment stopped (exit $status). Log: $LOG_FILE" >&2
    exit "$status"
}
trap on_error ERR

SSH_ALIAS="dunvex-cad-vps"
SSH_TARGET="${DEPLOY_SSH_USER}@${DEPLOY_SSH_HOST}"
SSH_ARGS=(-i "$SSH_KEY_PATH" -p "$DEPLOY_SSH_PORT" -o BatchMode=yes -o IdentitiesOnly=yes)
SCP_ARGS=(-i "$SSH_KEY_PATH" -P "$DEPLOY_SSH_PORT" -o BatchMode=yes -o IdentitiesOnly=yes)
REMOTE_MCP_DIR="${DEPLOY_APP_DIR}/mcp-server"
COMPOSE_ARGS=(
    sudo docker compose
    --project-name "$DEPLOY_COMPOSE_PROJECT"
    --env-file "$REMOTE_MCP_DIR/.env"
    -f "$REMOTE_MCP_DIR/compose.yml"
)

echo "Checking SSH identity for the configured VPS..."
identity="$(ssh -o BatchMode=yes -o ConnectTimeout=10 "$SSH_ALIAS" "whoami && hostname")"
printf '%s\n' "$identity"
actual_user="${identity%%$'\n'*}"
actual_host="${identity#*$'\n'}"
if [[ "$actual_user" != "$DEPLOY_SSH_USER" || "$actual_host" != cad-server* ]]; then
    echo "SSH identity did not match the expected user and cad-server hostname." >&2
    exit 1
fi

echo "Checking that the active frontend release already contains the remote browser bridge..."
if ! ssh "${SSH_ARGS[@]}" "$SSH_TARGET" \
    "set -eu; cd '$DEPLOY_APP_DIR'; release=\$(tr -d '[:space:]' < current_release); case \"\$release\" in ''|*[!A-Za-z0-9._-]*) exit 1 ;; esac; test -d \"releases/\$release/dist\"; grep -R -F -q '/mcp/ws' \"releases/\$release/dist\" --include='*.js'"; then
    echo "The active release is missing the remote bridge. Refusing to stage an unusable MCP relay." >&2
    echo "The existing frontend release procedure rebuilds/recreates chili3d and restarts storage-api;" >&2
    echo "this script will not do that because this deployment explicitly forbids restarting either service." >&2
    echo "Install the bridge frontend in an approved release window, then rerun this script." >&2
    exit 2
fi

echo "Preparing remote MCP directory..."
ssh "${SSH_ARGS[@]}" "$SSH_TARGET" "mkdir -p '$REMOTE_MCP_DIR'"

echo "Syncing MCP package files (excluding dependencies and runtime secrets)..."
rsync -az --archive --no-owner --no-group \
    --exclude='node_modules/' \
    --exclude='.env' \
    -e "ssh -i '$SSH_KEY_PATH' -p '$DEPLOY_SSH_PORT' -o BatchMode=yes -o IdentitiesOnly=yes" \
    mcp-server/ "$SSH_TARGET:$REMOTE_MCP_DIR/"

echo "Copying runtime environment and protecting its permissions..."
scp "${SCP_ARGS[@]}" mcp-server/.env "$SSH_TARGET:$REMOTE_MCP_DIR/.env"
ssh "${SSH_ARGS[@]}" "$SSH_TARGET" "chmod 600 '$REMOTE_MCP_DIR/.env'"

echo "Building only the MCP server image..."
ssh "${SSH_ARGS[@]}" "$SSH_TARGET" \
    "cd '$DEPLOY_APP_DIR' && ${COMPOSE_ARGS[*]} build mcp-server"

echo "Starting only mcp-server..."
ssh "${SSH_ARGS[@]}" "$SSH_TARGET" \
    "cd '$DEPLOY_APP_DIR' && ${COMPOSE_ARGS[*]} up -d mcp-server"

echo "Starting only Caddy with the HTTPS profile..."
ssh "${SSH_ARGS[@]}" "$SSH_TARGET" \
    "cd '$DEPLOY_APP_DIR' && ${COMPOSE_ARGS[*]} --profile https up -d caddy"

echo "Checking HTTPS health endpoint..."
if ! curl --fail --show-error --max-time 25 "https://${APP_DOMAIN}/health"; then
    echo
    echo "Health check failed. Remote service logs can be appended to the local log with:"
    echo "ssh ${SSH_ALIAS} \"cd ${DEPLOY_APP_DIR} && sudo docker compose --project-name ${DEPLOY_COMPOSE_PROJECT} --env-file ${REMOTE_MCP_DIR}/.env -f ${REMOTE_MCP_DIR}/compose.yml logs --tail=100 mcp-server caddy\""
    echo "Deployment log: $LOG_FILE" >&2
    exit 1
fi
echo
echo "MCP relay health check succeeded: https://${APP_DOMAIN}/health"
echo "Deployment log: $LOG_FILE"
echo "The chili3d and storage-api services were not targeted or restarted."
