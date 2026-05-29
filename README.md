# y4hx Dashboard

A self-hosted Docker management dashboard with LDAP authentication, real-time stats, and a built-in terminal.

## Features

- **Containers** — start, stop, remove, view logs, open a live shell terminal
- **Real-time Stats** — per-container CPU % and RAM MB, auto-refreshed every 3 seconds
- **Container Grouping** — containers deployed via Compose are grouped by project (collapsible)
- **Images** — browse local images, pull from Docker Hub, remove
- **Networks** — create and remove Docker networks
- **App Store** — one-click deploy for Nginx, MySQL, WordPress, Grafana, Redis, Adminer
- **Stacks** — paste a `docker-compose.yml` YAML and deploy as a named stack; remove entire stacks in one click
- **System Stats** — host CPU, RAM, and disk utilisation
- **Files** — embedded file manager (Filebrowser)
- **LDAP Auth** — authenticates against OpenLDAP; sessions use signed JWT tokens

## Architecture

```
Browser
  │
  ▼
┌──────────────────────────────┐
│  Nginx  :3000                │  reverse proxy + static frontend
│  /api/* → backend:8000       │
│  ws://  → backend:8000       │
└──────────┬───────────────────┘
           │
    ┌──────┴──────┐
    │             │
    ▼             ▼
┌─────────┐  ┌──────────┐
│ FastAPI │  │  React   │
│  :8000  │  │  Vite    │
│         │  │  :3000   │
└────┬────┘  └──────────┘
     │
     ├── Docker socket (/var/run/docker.sock)
     └── LDAP  (configurable via .env)
```

## Prerequisites

- Docker Engine 24+
- Docker Compose v2
- An OpenLDAP server (or edit `LDAP_*` vars to point at your directory)
- (Optional) [Filebrowser](https://filebrowser.xyz/) running at `FILEBROWSER_URL`

## Quick Start

```bash
# 1. Clone
git clone https://github.com/oxycodon07/y4hx.git
cd y4hx

# 2. Configure
cp .env.example .env
$EDITOR .env          # set LDAP_*, JWT_SECRET, and FILEBROWSER_URL

# 3. Run
docker compose up -d --build

# 4. Open
open http://localhost:3000
```

Log in with your LDAP username and password.

## Configuration

All runtime configuration lives in `.env` (never committed):

| Variable               | Default                         | Description                        |
|------------------------|---------------------------------|------------------------------------|
| `LDAP_HOST`            | `192.168.25.140`                | LDAP server hostname / IP          |
| `LDAP_PORT`            | `389`                           | LDAP port                          |
| `LDAP_BASE_DN`         | `dc=eniad,dc=local`             | Base distinguished name            |
| `LDAP_ADMIN_DN`        | `cn=admin,dc=eniad,dc=local`    | Admin bind DN                      |
| `LDAP_ADMIN_PASSWORD`  | —                               | Admin bind password                |
| `LDAP_USERS_OU`        | `ou=users,dc=eniad,dc=local`    | OU where user accounts live        |
| `JWT_SECRET`           | —                               | **Change this.** HS256 signing key |
| `JWT_EXPIRE_HOURS`     | `8`                             | Token lifetime in hours            |
| `FILEBROWSER_URL`      | `http://192.168.25.140:8080`    | Backend reference URL              |
| `VITE_FILEBROWSER_URL` | `http://192.168.25.140:8080`    | Frontend iframe source             |

## Docker Socket Permissions

The backend needs access to the Docker socket:

```bash
# Linux — add the user to the docker group
sudo usermod -aG docker $USER
newgrp docker

# Or temporarily (testing only)
sudo chmod 666 /var/run/docker.sock
```

On **Windows with Docker Desktop** the named pipe is mounted automatically via the compose file.

## UFW Firewall (recommended for Ubuntu hosts)

```bash
sudo ufw allow ssh          # never lock yourself out first
sudo ufw allow 3000/tcp     # dashboard
sudo ufw deny 8000/tcp      # block direct backend access
sudo ufw deny 389/tcp       # LDAP must not be internet-facing
sudo ufw enable
sudo ufw status verbose
```

## Development

```bash
# Backend (Python 3.11+)
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend
cd frontend
npm install
npm run dev          # http://localhost:3000 — /api proxied to :8000
```

## Useful One-liners

```bash
# Tail all service logs
docker compose logs -f

# Rebuild only the backend
docker compose build backend && docker compose up -d backend

# Test LDAP connectivity from inside the container
docker compose exec backend python -c "
from ldap3 import Server, Connection
s = Server('192.168.25.140', port=389, connect_timeout=3)
c = Connection(s, 'cn=admin,dc=eniad,dc=local', 'Admin1234!', auto_bind=True)
print('LDAP OK:', c.bound)
"

# FastAPI interactive docs (while containers are running)
open http://localhost:3000/api/docs
```

## License

MIT © 2026 oxycodon07
