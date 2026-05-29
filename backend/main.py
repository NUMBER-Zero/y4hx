import asyncio
import base64
import hashlib
import io
import json
import os
import threading
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from typing import Optional

import docker
import psutil
import pyotp
import qrcode
import yaml
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from fastapi import (Depends, FastAPI, HTTPException, Request, WebSocket,
                     WebSocketDisconnect)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from ldap3 import ALL, Connection, Server
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

# ── Config ────────────────────────────────────────────────────────────────────

SECRET_KEY = os.getenv("JWT_SECRET", "y4hx-jwt-secret-change-in-production-please")
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "8"))
ALGORITHM = "HS256"

LDAP_HOST = os.getenv("LDAP_HOST", "192.168.25.140")
LDAP_PORT = int(os.getenv("LDAP_PORT", "389"))
LDAP_USERS_OU = os.getenv("LDAP_USERS_OU", "ou=users,dc=eniad,dc=local")
LDAP_ADMIN_DN = os.getenv("LDAP_ADMIN_DN", "cn=admin,dc=eniad,dc=local")
LDAP_ADMIN_PASSWORD = os.getenv("LDAP_ADMIN_PASSWORD", "")

DATA_DIR = "/data"
BACKUPS_DIR = "/backups"
TOTP_SECRETS_FILE = f"{DATA_DIR}/totp_secrets.json"
TEMPLATES_FILE = f"{DATA_DIR}/templates.json"
SCHEDULES_FILE = f"{DATA_DIR}/schedules.json"

# ── In-memory stores ──────────────────────────────────────────────────────────

stats_history: dict = {}        # container_id → deque(maxlen=60)
events_log: deque = deque(maxlen=50)
activity_log: deque = deque(maxlen=100)
active_sessions: dict = {}      # token_hash → session_info
temp_tokens: dict = {}          # temp_token → username
container_prev_states: dict = {}
schedules_store: dict = {}      # id → schedule_info
totp_secrets: dict = {}         # username → b32 secret
templates_store: list = []

# ── Utilities ─────────────────────────────────────────────────────────────────

def _load_json(path: str, default):
    try:
        with open(path) as f:
            return json.load(f)
    except Exception:
        return default


def _save_json(path: str, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f, indent=2)


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()[:16]


def log_activity(username: str, action: str, target: str, ip: str = "-"):
    activity_log.appendleft({
        "id": str(uuid.uuid4()),
        "timestamp": datetime.utcnow().isoformat(),
        "username": username,
        "action": action,
        "target": target,
        "ip": ip,
    })


def _add_event(container_name: str, event_type: str, detail: str = ""):
    events_log.appendleft({
        "id": str(uuid.uuid4()),
        "timestamp": datetime.utcnow().isoformat(),
        "container": container_name,
        "event": event_type,
        "detail": detail,
    })


# ── Background tasks ──────────────────────────────────────────────────────────

async def bg_collect_stats():
    if not docker_client:
        return
    try:
        containers = await asyncio.to_thread(docker_client.containers.list)
    except Exception:
        return

    async def _sample(c):
        if c.status != "running":
            return
        try:
            raw = await asyncio.wait_for(
                asyncio.to_thread(c.stats, stream=False), timeout=2.0
            )
            cpu_delta = (
                raw["cpu_stats"]["cpu_usage"]["total_usage"]
                - raw["precpu_stats"]["cpu_usage"].get("total_usage", 0)
            )
            sys_delta = raw["cpu_stats"].get("system_cpu_usage", 0) - raw[
                "precpu_stats"
            ].get("system_cpu_usage", 0)
            num_cpus = raw["cpu_stats"].get("online_cpus") or 1
            cpu_pct = (
                (cpu_delta / sys_delta * num_cpus * 100.0)
                if sys_delta > 0 and cpu_delta > 0
                else 0.0
            )
            mem = raw.get("memory_stats", {})
            cache = mem.get("stats", {}).get("cache", 0)
            mem_usage = max(0, mem.get("usage", 0) - cache)
            mem_limit = mem.get("limit", 1) or 1
            mem_pct = mem_usage / mem_limit * 100

            cid = c.short_id
            if cid not in stats_history:
                stats_history[cid] = deque(maxlen=60)
            stats_history[cid].append({
                "timestamp": datetime.utcnow().isoformat(),
                "cpu_pct": round(min(cpu_pct, 100.0), 1),
                "cpu_percent": round(min(cpu_pct, 100.0), 1),
                "mem_mb": round(mem_usage / (1024 ** 2), 1),
                "memory_percent": round(min(mem_pct, 100.0), 1),
            })
        except Exception:
            pass

    await asyncio.gather(*[_sample(c) for c in containers])


async def bg_health_monitor():
    if not docker_client:
        return
    try:
        containers = await asyncio.to_thread(
            docker_client.containers.list, all=True
        )
    except Exception:
        return

    for c in containers:
        prev = container_prev_states.get(c.short_id)
        curr = c.status
        if prev == "running" and curr in ("exited", "dead"):
            try:
                await asyncio.to_thread(c.start)
                _add_event(c.name, "restarted", f"auto-restarted after {curr}")
                log_activity("system", "restart", c.name, "auto")
            except Exception as e:
                _add_event(c.name, "stopped", str(e))
        elif prev is not None and prev != curr and curr == "running":
            _add_event(c.name, "started", "")
        container_prev_states[c.short_id] = curr


async def execute_scheduled_action(container_id: str, action: str, name: str):
    if not docker_client:
        return
    try:
        c = await asyncio.to_thread(docker_client.containers.get, container_id)
        if action == "start":
            await asyncio.to_thread(c.start)
        elif action == "stop":
            await asyncio.to_thread(c.stop)
        elif action == "restart":
            await asyncio.to_thread(c.restart)
        log_activity("scheduler", action, f"{c.name} ({name})", "cron")
        _add_event(c.name, action, f"scheduled: {name}")
    except Exception as e:
        print(f"Scheduled action error: {e}")


# ── App lifecycle ─────────────────────────────────────────────────────────────

scheduler = AsyncIOScheduler()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global totp_secrets, templates_store

    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(BACKUPS_DIR, exist_ok=True)

    totp_secrets = _load_json(TOTP_SECRETS_FILE, {})
    templates_store = _load_json(TEMPLATES_FILE, [])

    saved_schedules = _load_json(SCHEDULES_FILE, {})
    for sid, s in saved_schedules.items():
        schedules_store[sid] = s
        try:
            scheduler.add_job(
                execute_scheduled_action,
                CronTrigger.from_crontab(s["cron"]),
                args=[s["container_id"], s["action"], s["name"]],
                id=sid,
            )
        except Exception as e:
            print(f"Failed to restore schedule {sid}: {e}")

    scheduler.add_job(bg_collect_stats, "interval", seconds=10, id="stats_bg", max_instances=1)
    scheduler.add_job(bg_health_monitor, "interval", seconds=60, id="health_bg", max_instances=1)
    scheduler.start()
    psutil.cpu_percent(interval=None)  # seed the CPU sampler so first /stats call isn't 0.0

    yield

    scheduler.shutdown()


# ── App setup ─────────────────────────────────────────────────────────────────

app = FastAPI(title="y4hx Dashboard API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

try:
    docker_client = docker.from_env()
except Exception:
    docker_client = None

security = HTTPBearer()


# ── Auth helpers ──────────────────────────────────────────────────────────────

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(hours=JWT_EXPIRE_HOURS)
    to_encode["exp"] = expire
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def _decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(security),
) -> str:
    payload = _decode_token(creds.credentials)
    username = payload.get("sub", "unknown")
    th = _token_hash(creds.credentials)
    if th in active_sessions:
        active_sessions[th]["last_active"] = datetime.utcnow().isoformat()
    return username


def verify_token(creds: HTTPAuthorizationCredentials = Depends(security)):
    get_current_user(creds)


protected = [Depends(verify_token)]


def authenticate_ldap(username: str, password: str) -> bool:
    user_dn = f"cn={username},{LDAP_USERS_OU}"
    try:
        server = Server(LDAP_HOST, port=LDAP_PORT, get_info=ALL, connect_timeout=5)
        conn = Connection(server, user=user_dn, password=password, auto_bind=True)
        return conn.bound
    except Exception:
        return False


def require_docker():
    if not docker_client:
        raise HTTPException(status_code=503, detail="Docker socket not available")


def parse_port_mapping(mapping: str) -> dict:
    if mapping and ":" in mapping:
        host_port, container_port = mapping.split(":", 1)
        return {container_port.strip(): int(host_port.strip())}
    return {}


def _client_ip(req: Request) -> str:
    return req.client.host if req.client else "-"


# ── Request models ────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str

class Verify2FARequest(BaseModel):
    temp_token: str
    code: str

class DeployRequest(BaseModel):
    image: str
    container_name: str = ""
    port_mapping: str = ""

class AppDeployRequest(BaseModel):
    image: str
    name: str
    port_mapping: str = ""
    environment: dict = {}

class PullRequest(BaseModel):
    image: str

class NetworkCreateRequest(BaseModel):
    name: str
    driver: str = "bridge"

class StackDeployRequest(BaseModel):
    name: str
    compose_yaml: str

class ScheduleRequest(BaseModel):
    name: str
    container_id: str
    action: str       # start | stop | restart
    cron: str         # standard 5-field cron expression

class TemplateRequest(BaseModel):
    name: str
    image: str
    port_mapping: str = ""
    environment: dict = {}
    description: str = ""

class RestoreRequest(BaseModel):
    filename: str
    image_name: str = ""


# ── Auth ──────────────────────────────────────────────────────────────────────

@app.post("/auth/login")
async def login(request: LoginRequest, req: Request):
    if not authenticate_ldap(request.username, request.password):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    if request.username in totp_secrets:
        tt = str(uuid.uuid4())
        temp_tokens[tt] = request.username
        return {"requires_2fa": True, "temp_token": tt}

    token = create_access_token({"sub": request.username})
    th = _token_hash(token)
    active_sessions[th] = {
        "token_hash": th,
        "username": request.username,
        "ip": _client_ip(req),
        "login_time": datetime.utcnow().isoformat(),
        "last_active": datetime.utcnow().isoformat(),
    }
    log_activity(request.username, "login", "dashboard", _client_ip(req))
    return {"access_token": token, "token_type": "bearer"}


@app.post("/auth/verify-2fa")
async def verify_2fa(request: Verify2FARequest, req: Request):
    username = temp_tokens.get(request.temp_token)
    if not username:
        raise HTTPException(status_code=400, detail="Invalid or expired temporary token")

    secret = totp_secrets.get(username)
    if not secret:
        raise HTTPException(status_code=400, detail="2FA not configured")

    totp = pyotp.TOTP(secret)
    if not totp.verify(request.code, valid_window=1):
        raise HTTPException(status_code=400, detail="Invalid TOTP code")

    del temp_tokens[request.temp_token]

    token = create_access_token({"sub": username})
    th = _token_hash(token)
    active_sessions[th] = {
        "token_hash": th,
        "username": username,
        "ip": _client_ip(req),
        "login_time": datetime.utcnow().isoformat(),
        "last_active": datetime.utcnow().isoformat(),
    }
    log_activity(username, "login", "2fa", _client_ip(req))
    return {"access_token": token, "token_type": "bearer"}


@app.post("/auth/setup-2fa")
async def setup_2fa(current_user: str = Depends(get_current_user)):
    secret = pyotp.random_base32()
    totp_secrets[current_user] = secret
    _save_json(TOTP_SECRETS_FILE, totp_secrets)

    uri = pyotp.TOTP(secret).provisioning_uri(
        name=current_user, issuer_name="y4hx Dashboard"
    )
    img = qrcode.make(uri)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    qr_b64 = base64.b64encode(buf.read()).decode()

    return {
        "secret": secret,
        "qr_code": f"data:image/png;base64,{qr_b64}",
        "uri": uri,
    }


@app.get("/auth/2fa-status")
async def twofa_status(current_user: str = Depends(get_current_user)):
    return {"enabled": current_user in totp_secrets}


@app.delete("/auth/2fa")
async def disable_2fa(current_user: str = Depends(get_current_user)):
    totp_secrets.pop(current_user, None)
    _save_json(TOTP_SECRETS_FILE, totp_secrets)
    return {"message": "2FA disabled"}


# ── Containers ────────────────────────────────────────────────────────────────

@app.get("/containers", dependencies=protected)
async def list_containers():
    require_docker()
    containers = await asyncio.to_thread(docker_client.containers.list, all=True)
    result = []
    for c in containers:
        ports_list = []
        for port, bindings in (c.ports or {}).items():
            if bindings:
                for b in bindings:
                    ports_list.append(f"{b['HostPort']}->{port}")
            else:
                ports_list.append(port)
        image_name = c.image.tags[0] if c.image.tags else c.image.short_id
        result.append({
            "id": c.short_id,
            "name": c.name,
            "status": c.status,
            "image": image_name,
            "ports": ", ".join(ports_list) if ports_list else "-",
            "compose_project": c.labels.get("com.docker.compose.project"),
        })
    return result


@app.post("/containers/deploy", dependencies=protected)
async def deploy_container(request: DeployRequest, req: Request,
                           current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        container = await asyncio.to_thread(
            docker_client.containers.run,
            request.image,
            name=request.container_name or None,
            ports=parse_port_mapping(request.port_mapping) or None,
            detach=True,
        )
        log_activity(current_user, "deploy", request.image, _client_ip(req))
        return {"message": "Container deployed", "id": container.short_id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/containers/{container_id}/logs", dependencies=protected)
async def container_logs(container_id: str):
    require_docker()
    try:
        container = await asyncio.to_thread(docker_client.containers.get, container_id)
        raw = await asyncio.to_thread(container.logs, tail=100, timestamps=True, stream=False)
        text = raw.decode("utf-8", errors="replace") if isinstance(raw, bytes) else raw
        return {"logs": text}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/containers/{container_id}/logs/stream")
async def stream_logs(container_id: str, token: str = ""):
    try:
        _decode_token(token)
    except HTTPException:
        raise HTTPException(status_code=401, detail="Invalid token")
    require_docker()

    async def generate():
        try:
            container = await asyncio.to_thread(docker_client.containers.get, container_id)
        except Exception as e:
            yield {"data": f"[error] {e}"}
            return

        # Send last 20 lines first
        try:
            past = await asyncio.to_thread(
                container.logs, tail=20, stream=False, timestamps=True
            )
            if isinstance(past, bytes):
                past = past.decode("utf-8", errors="replace")
            for line in past.splitlines():
                if line.strip():
                    yield {"data": line}
        except Exception:
            pass

        # Live tail via thread → asyncio queue
        queue: asyncio.Queue = asyncio.Queue(maxsize=200)
        loop = asyncio.get_event_loop()
        since = int(time.time())

        def _reader():
            try:
                for chunk in container.logs(
                    stream=True, follow=True, since=since, timestamps=True
                ):
                    line = (
                        chunk.decode("utf-8", errors="replace").strip()
                        if isinstance(chunk, bytes)
                        else chunk.strip()
                    )
                    if line:
                        asyncio.run_coroutine_threadsafe(queue.put(line), loop)
            except Exception:
                pass
            finally:
                asyncio.run_coroutine_threadsafe(queue.put(None), loop)

        t = threading.Thread(target=_reader, daemon=True)
        t.start()

        while True:
            try:
                item = await asyncio.wait_for(queue.get(), timeout=20.0)
            except asyncio.TimeoutError:
                yield {"data": ""}  # keepalive
                continue
            if item is None:
                break
            yield {"data": item}

    return EventSourceResponse(generate())


@app.get("/containers/{container_id}/stats", dependencies=protected)
async def container_stats(container_id: str):
    require_docker()
    try:
        container = docker_client.containers.get(container_id)
        if container.status != "running":
            return {"cpu_pct": 0.0, "mem_mb": 0.0, "cpu_percent": 0.0,
                    "memory_percent": 0.0, "memory_usage": 0, "memory_limit": 0}

        raw = await asyncio.to_thread(container.stats, stream=False)

        cpu_delta = (
            raw["cpu_stats"]["cpu_usage"]["total_usage"]
            - raw["precpu_stats"]["cpu_usage"].get("total_usage", 0)
        )
        sys_delta = raw["cpu_stats"].get("system_cpu_usage", 0) - raw[
            "precpu_stats"
        ].get("system_cpu_usage", 0)
        num_cpus = raw["cpu_stats"].get("online_cpus") or len(
            raw["cpu_stats"]["cpu_usage"].get("percpu_usage", [0])
        ) or 1
        cpu_pct = (
            (cpu_delta / sys_delta * num_cpus * 100.0)
            if sys_delta > 0 and cpu_delta > 0
            else 0.0
        )

        mem = raw.get("memory_stats", {})
        cache = mem.get("stats", {}).get("cache", 0)
        mem_usage = max(0, mem.get("usage", 0) - cache)
        mem_limit = mem.get("limit", 1) or 1
        mem_pct = mem_usage / mem_limit * 100
        mem_mb = mem_usage / (1024 ** 2)

        return {
            "cpu_pct": round(min(cpu_pct, 100.0), 1),
            "cpu_percent": round(min(cpu_pct, 100.0), 1),
            "mem_mb": round(mem_mb, 1),
            "memory_usage": mem_usage,
            "memory_limit": mem_limit,
            "memory_percent": round(min(mem_pct, 100.0), 1),
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/containers/stats/all", dependencies=protected)
async def all_container_stats():
    """Return the latest cached stat snapshot for every container."""
    result = {}
    for cid, hist in stats_history.items():
        if hist:
            result[cid] = hist[-1]
    return result


@app.get("/containers/{container_id}/stats/history", dependencies=protected)
async def container_stats_history(container_id: str):
    history = stats_history.get(container_id, deque())
    return list(history)


@app.post("/containers/{container_id}/start", dependencies=protected)
async def start_container(container_id: str, req: Request,
                          current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        c = await asyncio.to_thread(docker_client.containers.get, container_id)
        await asyncio.to_thread(c.start)
        log_activity(current_user, "start", c.name, _client_ip(req))
        return {"message": "Container started"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/containers/{container_id}/stop", dependencies=protected)
async def stop_container(container_id: str, req: Request,
                         current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        c = await asyncio.to_thread(docker_client.containers.get, container_id)
        await asyncio.to_thread(c.stop, timeout=5)
        log_activity(current_user, "stop", c.name, _client_ip(req))
        return {"message": "Container stopped"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/containers/{container_id}", dependencies=protected)
async def remove_container(container_id: str, req: Request,
                           current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        c = await asyncio.to_thread(docker_client.containers.get, container_id)
        name = c.name
        await asyncio.to_thread(c.remove, force=True)
        log_activity(current_user, "remove", name, _client_ip(req))
        return {"message": "Container removed"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/containers/{container_id}/backup", dependencies=protected)
async def backup_container(container_id: str, req: Request,
                           current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        container = docker_client.containers.get(container_id)
        os.makedirs(BACKUPS_DIR, exist_ok=True)
        ts = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
        filename = f"{container.name}_{ts}.tar"
        filepath = os.path.join(BACKUPS_DIR, filename)

        def _export():
            with open(filepath, "wb") as f:
                for chunk in container.export():
                    f.write(chunk)

        await asyncio.to_thread(_export)
        size_mb = round(os.path.getsize(filepath) / (1024 ** 2), 1)
        log_activity(current_user, "backup", container.name, _client_ip(req))
        return {"message": f"Backup created", "filename": filename, "size_mb": size_mb}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ── Terminal (WebSocket) ──────────────────────────────────────────────────────

@app.websocket("/containers/{container_id}/terminal")
async def container_terminal(websocket: WebSocket, container_id: str, token: str = ""):
    try:
        _decode_token(token)
    except HTTPException:
        await websocket.close(code=4001)
        return

    if not docker_client:
        await websocket.close(code=4000)
        return

    await websocket.accept()

    try:
        container = docker_client.containers.get(container_id)
    except Exception as e:
        await websocket.send_bytes(f"\r\n\x1b[31mContainer error: {e}\x1b[0m\r\n".encode())
        await websocket.close()
        return

    try:
        exec_id = docker_client.api.exec_create(
            container.id, "sh",
            stdin=True, stdout=True, stderr=True, tty=True,
            environment={"TERM": "xterm-256color"},
        )
        sock = docker_client.api.exec_start(exec_id["Id"], detach=False, tty=True, socket=True)
    except Exception as e:
        await websocket.send_bytes(f"\r\n\x1b[31mFailed to start shell: {e}\x1b[0m\r\n".encode())
        await websocket.close()
        return

    sock._sock.setblocking(True)
    stop = asyncio.Event()

    async def docker_to_ws():
        loop = asyncio.get_event_loop()
        while not stop.is_set():
            try:
                # blocking recv in a thread — waits until data arrives
                data = await loop.run_in_executor(None, sock._sock.recv, 4096)
                if not data:
                    break
                await websocket.send_bytes(data)
            except Exception:
                break
        stop.set()

    async def ws_to_docker():
        while not stop.is_set():
            try:
                msg = await asyncio.wait_for(websocket.receive(), timeout=1.0)
                if msg.get("type") == "websocket.disconnect":
                    break
                if msg.get("bytes"):
                    sock._sock.sendall(msg["bytes"])
                elif msg.get("text"):
                    sock._sock.sendall(msg["text"].encode())
            except asyncio.TimeoutError:
                continue
            except Exception:
                break
        stop.set()

    await asyncio.gather(docker_to_ws(), ws_to_docker())
    try:
        sock._sock.close()
    except Exception:
        pass
    try:
        await websocket.close()
    except Exception:
        pass


# ── Images ────────────────────────────────────────────────────────────────────

@app.get("/images", dependencies=protected)
async def list_images():
    require_docker()
    images = await asyncio.to_thread(docker_client.images.list, all=False)
    result = []
    for img in images:
        tags = img.tags if img.tags else ["<none>:<none>"]
        size_mb = round(img.attrs.get("Size", 0) / (1024 ** 2), 1)
        full_id = img.id.replace("sha256:", "")
        result.append({
            "id": full_id,
            "short_id": full_id[:12],
            "tags": tags,
            "size_mb": size_mb,
            "created": img.attrs.get("Created", "")[:10],
        })
    return result


@app.post("/images/pull", dependencies=protected)
async def pull_image(request: PullRequest, req: Request,
                     current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        await asyncio.to_thread(docker_client.images.pull, request.image)
        log_activity(current_user, "pull", request.image, _client_ip(req))
        return {"message": f"Pulled {request.image} successfully"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/images/{image_id}", dependencies=protected)
async def remove_image(image_id: str, req: Request,
                       current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        await asyncio.to_thread(docker_client.images.remove, image_id, force=False)
        log_activity(current_user, "remove_image", image_id, _client_ip(req))
        return {"message": "Image removed"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ── Networks ──────────────────────────────────────────────────────────────────

@app.get("/networks", dependencies=protected)
async def list_networks():
    require_docker()
    def _fetch():
        result = []
        for net in docker_client.networks.list():
            net.reload()
            config = (net.attrs.get("IPAM") or {}).get("Config") or []
            subnet = config[0].get("Subnet", "-") if config else "-"
            result.append({
                "id": net.short_id,
                "name": net.name,
                "driver": net.attrs.get("Driver", "-"),
                "subnet": subnet,
                "containers": [c.name for c in net.containers],
            })
        return result
    return await asyncio.to_thread(_fetch)


@app.post("/networks", dependencies=protected)
async def create_network(request: NetworkCreateRequest, req: Request,
                         current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        net = await asyncio.to_thread(docker_client.networks.create, request.name, driver=request.driver)
        log_activity(current_user, "create_network", request.name, _client_ip(req))
        return {"message": "Network created", "id": net.short_id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/networks/{network_id}", dependencies=protected)
async def remove_network(network_id: str, req: Request,
                         current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        net = await asyncio.to_thread(docker_client.networks.get, network_id)
        await asyncio.to_thread(net.remove)
        log_activity(current_user, "remove_network", network_id, _client_ip(req))
        return {"message": "Network removed"}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ── App Store ─────────────────────────────────────────────────────────────────

@app.post("/appstore/deploy", dependencies=protected)
async def appstore_deploy(request: AppDeployRequest, req: Request,
                          current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        container = docker_client.containers.run(
            request.image,
            name=request.name or None,
            ports=parse_port_mapping(request.port_mapping) or None,
            environment=request.environment or None,
            detach=True,
            restart_policy={"Name": "unless-stopped"},
        )
        log_activity(current_user, "appstore_deploy", request.image, _client_ip(req))
        return {"message": f"{request.name} deployed", "id": container.short_id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ── Stacks ────────────────────────────────────────────────────────────────────

@app.get("/stacks", dependencies=protected)
async def list_stacks():
    require_docker()
    stacks: dict = {}
    for c in docker_client.containers.list(all=True):
        project = c.labels.get("com.docker.compose.project")
        if not project:
            continue
        if project not in stacks:
            stacks[project] = {"services": set(), "running": 0, "total": 0}
        svc = c.labels.get("com.docker.compose.service", "")
        if svc:
            stacks[project]["services"].add(svc)
        stacks[project]["total"] += 1
        if c.status == "running":
            stacks[project]["running"] += 1

    return [
        {
            "name": name,
            "services": len(d["services"]),
            "running": d["running"],
            "total": d["total"],
            "status": (
                "running" if d["running"] == d["total"]
                else "partial" if d["running"] > 0
                else "stopped"
            ),
        }
        for name, d in stacks.items()
    ]


@app.post("/stacks/deploy", dependencies=protected)
async def deploy_stack(request: StackDeployRequest, req: Request,
                       current_user: str = Depends(get_current_user)):
    require_docker()
    try:
        compose = yaml.safe_load(request.compose_yaml)
    except yaml.YAMLError as e:
        raise HTTPException(status_code=400, detail=f"Invalid YAML: {e}")

    services = compose.get("services") or {}
    deployed = []

    for svc_name, svc_cfg in services.items():
        image = svc_cfg.get("image")
        if not image:
            continue
        ports = {}
        for p in svc_cfg.get("ports", []):
            if isinstance(p, str) and ":" in p:
                hp, cp = p.split(":", 1)
                ports[cp.strip()] = int(hp.strip())
            elif isinstance(p, dict):
                pub = str(p.get("published", ""))
                tgt = str(p.get("target", ""))
                if pub and tgt:
                    ports[tgt] = int(pub)
        env = svc_cfg.get("environment", {})
        if isinstance(env, list):
            env = dict(e.split("=", 1) for e in env if "=" in e)

        cname = f"{request.name}_{svc_name}_1"
        try:
            docker_client.containers.get(cname).remove(force=True)
        except Exception:
            pass
        try:
            docker_client.containers.run(
                image, name=cname, ports=ports or None,
                environment=env or None,
                labels={"com.docker.compose.project": request.name,
                        "com.docker.compose.service": svc_name},
                detach=True,
            )
            deployed.append(svc_name)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to start {svc_name}: {e}")

    log_activity(current_user, "deploy_stack", request.name, _client_ip(req))
    return {"message": f"Stack '{request.name}' deployed", "services": deployed}


@app.delete("/stacks/{stack_name}", dependencies=protected)
async def remove_stack(stack_name: str, req: Request,
                       current_user: str = Depends(get_current_user)):
    require_docker()
    containers = docker_client.containers.list(
        all=True, filters={"label": f"com.docker.compose.project={stack_name}"}
    )
    if not containers:
        raise HTTPException(status_code=404, detail=f"Stack '{stack_name}' not found")
    for c in containers:
        c.remove(force=True)
    log_activity(current_user, "remove_stack", stack_name, _client_ip(req))
    return {"message": f"Stack '{stack_name}' removed", "count": len(containers)}


# ── Events ────────────────────────────────────────────────────────────────────

@app.get("/events", dependencies=protected)
async def get_events():
    return list(events_log)


# ── Activity ──────────────────────────────────────────────────────────────────

@app.get("/activity", dependencies=protected)
async def get_activity(
    username: Optional[str] = None,
    action: Optional[str] = None,
    limit: int = 100,
):
    items = list(activity_log)
    if username:
        items = [i for i in items if i["username"] == username]
    if action:
        items = [i for i in items if i["action"] == action]
    return items[:limit]


# ── Sessions ──────────────────────────────────────────────────────────────────

@app.get("/sessions", dependencies=protected)
async def list_sessions():
    return list(active_sessions.values())


@app.delete("/sessions/{token_hash}", dependencies=protected)
async def revoke_session(token_hash: str):
    if token_hash not in active_sessions:
        raise HTTPException(status_code=404, detail="Session not found")
    del active_sessions[token_hash]
    return {"message": "Session revoked"}


# ── Schedules ─────────────────────────────────────────────────────────────────

@app.get("/schedules", dependencies=protected)
async def list_schedules():
    result = []
    for sid, s in schedules_store.items():
        job = scheduler.get_job(sid)
        next_run = job.next_run_time.isoformat() if job and job.next_run_time else None
        result.append({**s, "next_run": next_run})
    return result


@app.post("/schedules", dependencies=protected)
async def create_schedule(request: ScheduleRequest, req: Request,
                          current_user: str = Depends(get_current_user)):
    sid = str(uuid.uuid4())[:8]
    try:
        scheduler.add_job(
            execute_scheduled_action,
            CronTrigger.from_crontab(request.cron),
            args=[request.container_id, request.action, request.name],
            id=sid,
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid cron: {e}")

    record = {
        "id": sid,
        "name": request.name,
        "container_id": request.container_id,
        "action": request.action,
        "cron": request.cron,
        "created_by": current_user,
    }
    schedules_store[sid] = record
    _save_json(SCHEDULES_FILE, schedules_store)
    log_activity(current_user, "create_schedule", request.name, _client_ip(req))
    return record


@app.delete("/schedules/{schedule_id}", dependencies=protected)
async def delete_schedule(schedule_id: str, req: Request,
                          current_user: str = Depends(get_current_user)):
    if schedule_id not in schedules_store:
        raise HTTPException(status_code=404, detail="Schedule not found")
    try:
        scheduler.remove_job(schedule_id)
    except Exception:
        pass
    name = schedules_store[schedule_id]["name"]
    del schedules_store[schedule_id]
    _save_json(SCHEDULES_FILE, schedules_store)
    log_activity(current_user, "delete_schedule", name, _client_ip(req))
    return {"message": "Schedule deleted"}


# ── Templates ─────────────────────────────────────────────────────────────────

@app.get("/templates", dependencies=protected)
async def list_templates():
    return templates_store


@app.post("/templates", dependencies=protected)
async def create_template(request: TemplateRequest, req: Request,
                          current_user: str = Depends(get_current_user)):
    tpl = {
        "id": str(uuid.uuid4())[:8],
        "name": request.name,
        "image": request.image,
        "port_mapping": request.port_mapping,
        "environment": request.environment,
        "description": request.description,
        "created_by": current_user,
        "created_at": datetime.utcnow().isoformat(),
    }
    templates_store.append(tpl)
    _save_json(TEMPLATES_FILE, templates_store)
    log_activity(current_user, "create_template", request.name, _client_ip(req))
    return tpl


@app.post("/templates/{template_id}/deploy", dependencies=protected)
async def deploy_template(template_id: str, req: Request,
                          current_user: str = Depends(get_current_user)):
    tpl = next((t for t in templates_store if t["id"] == template_id), None)
    if not tpl:
        raise HTTPException(status_code=404, detail="Template not found")
    require_docker()
    try:
        container = docker_client.containers.run(
            tpl["image"],
            ports=parse_port_mapping(tpl["port_mapping"]) or None,
            environment=tpl["environment"] or None,
            detach=True,
            restart_policy={"Name": "unless-stopped"},
        )
        log_activity(current_user, "deploy_template", tpl["name"], _client_ip(req))
        return {"message": f"Template '{tpl['name']}' deployed", "id": container.short_id}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/templates/{template_id}", dependencies=protected)
async def delete_template(template_id: str, req: Request,
                          current_user: str = Depends(get_current_user)):
    global templates_store
    tpl = next((t for t in templates_store if t["id"] == template_id), None)
    if not tpl:
        raise HTTPException(status_code=404, detail="Template not found")
    templates_store = [t for t in templates_store if t["id"] != template_id]
    _save_json(TEMPLATES_FILE, templates_store)
    log_activity(current_user, "delete_template", tpl["name"], _client_ip(req))
    return {"message": "Template deleted"}


# ── Backups ───────────────────────────────────────────────────────────────────

@app.get("/backups", dependencies=protected)
async def list_backups():
    os.makedirs(BACKUPS_DIR, exist_ok=True)
    result = []
    for fname in sorted(os.listdir(BACKUPS_DIR), reverse=True):
        if fname.endswith(".tar"):
            fpath = os.path.join(BACKUPS_DIR, fname)
            result.append({
                "filename": fname,
                "size_mb": round(os.path.getsize(fpath) / (1024 ** 2), 1),
                "created": datetime.utcfromtimestamp(
                    os.path.getmtime(fpath)
                ).isoformat(),
            })
    return result


@app.get("/backups/{filename}/download", dependencies=protected)
async def download_backup(filename: str):
    filepath = os.path.join(BACKUPS_DIR, filename)
    if not os.path.isfile(filepath):
        raise HTTPException(status_code=404, detail="Backup not found")
    return FileResponse(filepath, media_type="application/x-tar", filename=filename)


@app.post("/backups/restore", dependencies=protected)
async def restore_backup(request: RestoreRequest, req: Request,
                         current_user: str = Depends(get_current_user)):
    require_docker()
    filepath = os.path.join(BACKUPS_DIR, request.filename)
    if not os.path.isfile(filepath):
        raise HTTPException(status_code=404, detail="Backup file not found")
    image_name = request.image_name or request.filename.replace(".tar", "").replace("_", "-")
    try:
        with open(filepath, "rb") as f:
            image = await asyncio.to_thread(docker_client.images.load, f.read())
        log_activity(current_user, "restore_backup", request.filename, _client_ip(req))
        return {"message": f"Restored from {request.filename}", "image": str(image)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/backups/{filename}", dependencies=protected)
async def delete_backup(filename: str, req: Request,
                        current_user: str = Depends(get_current_user)):
    filepath = os.path.join(BACKUPS_DIR, filename)
    if not os.path.isfile(filepath):
        raise HTTPException(status_code=404, detail="Backup not found")
    os.remove(filepath)
    log_activity(current_user, "delete_backup", filename, _client_ip(req))
    return {"message": "Backup deleted"}


# ── Host stats ────────────────────────────────────────────────────────────────

@app.get("/stats", dependencies=protected)
async def get_stats():
    # cpu_percent(interval=None) is non-blocking — returns value since last call.
    # First call on startup returns 0.0 which is fine.
    cpu = await asyncio.to_thread(psutil.cpu_percent, interval=None)
    ram = psutil.virtual_memory()
    disk = psutil.disk_usage("/")
    containers_count = {"total": 0, "running": 0}
    if docker_client:
        all_c = await asyncio.to_thread(docker_client.containers.list, all=True)
        containers_count = {
            "total": len(all_c),
            "running": sum(1 for c in all_c if c.status == "running"),
        }
    return {
        "cpu_percent": round(cpu, 1),
        "ram_percent": round(ram.percent, 1),
        "ram_used_gb": round(ram.used / (1024 ** 3), 2),
        "ram_total_gb": round(ram.total / (1024 ** 3), 2),
        "disk_percent": round(disk.percent, 1),
        "disk_used_gb": round(disk.used / (1024 ** 3), 2),
        "disk_total_gb": round(disk.total / (1024 ** 3), 2),
        "containers": containers_count,
    }
